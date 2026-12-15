import { RealtimeChannel } from '@supabase/supabase-js';
import { supabase, getCachedUsers, SUPABASE_URL, SUPABASE_ANON_KEY } from './supabase';
import { formatDate, parseDateToMs } from './dateUtils';
import {
  ActivityActionType,
  ActivityCategory,
  Appointment,
  PageView,
  Query,
  UserAccount,
  UserActivity,
  UserPresence,
} from '../types';

export const ACTIVITIES_STORAGE_KEY = 'wm_portal_activities_v3';
export const PRESENCE_STORAGE_KEY = 'wm_portal_presence_v2';

try {
  localStorage.removeItem('wm_portal_activities_v1');
  localStorage.removeItem('wm_portal_activities_v2');
} catch {
  // Ignore
}

const DB_ACTIVITIES_UNAVAILABLE_KEY = 'wm_portal_db_activities_missing';
const DB_PRESENCE_UNAVAILABLE_KEY = 'wm_portal_db_presence_missing';

let isActivitiesTableMissing: boolean = (() => {
  try {
    return sessionStorage.getItem(DB_ACTIVITIES_UNAVAILABLE_KEY) === 'true';
  } catch {
    return false;
  }
})();

let isPresenceTableMissing: boolean = (() => {
  try {
    return sessionStorage.getItem(DB_PRESENCE_UNAVAILABLE_KEY) === 'true';
  } catch {
    return false;
  }
})();

function markActivitiesTableMissing() {
  isActivitiesTableMissing = true;
  try {
    sessionStorage.setItem(DB_ACTIVITIES_UNAVAILABLE_KEY, 'true');
  } catch {
    // Ignore
  }
}

function markPresenceTableMissing() {
  isPresenceTableMissing = true;
  try {
    sessionStorage.setItem(DB_PRESENCE_UNAVAILABLE_KEY, 'true');
  } catch {
    // Ignore
  }
}

export function resetDbTableAvailability(): void {
  isActivitiesTableMissing = false;
  isPresenceTableMissing = false;
  try {
    sessionStorage.removeItem(DB_ACTIVITIES_UNAVAILABLE_KEY);
    sessionStorage.removeItem(DB_PRESENCE_UNAVAILABLE_KEY);
  } catch {
    // Ignore
  }
}

export function detectDeviceType(): 'desktop' | 'mobile' | 'tablet' {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent;
  if (/(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(ua)) {
    return 'tablet';
  }
  if (
    /Mobile|Android|iP(hone|od)|IEMobile|BlackBerry|Kindle|Silk-Accelerated|(hpw|web)OS|Opera M(obi|ini)/i.test(
      ua
    )
  ) {
    return 'mobile';
  }
  return 'desktop';
}

function formatCurrentTimestamp(date = new Date()): { formatted: string; epochMs: number } {
  const pad = (n: number) => String(n).padStart(2, '0');
  const formatted = `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()} ${pad(
    nowHours(date)
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  return { formatted, epochMs: date.getTime() };
}

function nowHours(d: Date): number {
  return d.getHours();
}

// Local storage cache helpers
export function readCachedActivities(): UserActivity[] {
  try {
    const raw = localStorage.getItem(ACTIVITIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeCachedActivities(activities: UserActivity[]): void {
  try {
    const trimmed = activities.slice(0, 150);
    localStorage.setItem(ACTIVITIES_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota
  }
}

export function readCachedPresences(): Record<string, UserPresence> {
  try {
    const raw = localStorage.getItem(PRESENCE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function writeCachedPresences(presences: Record<string, UserPresence>): void {
  try {
    localStorage.setItem(PRESENCE_STORAGE_KEY, JSON.stringify(presences));
  } catch {
    // Ignore storage quota
  }
}

// Cross-Tab Broadcast Channel (Instant 0ms sync between multiple tabs/windows in the browser)
let crossTabBus: BroadcastChannel | null = null;
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  try {
    crossTabBus = new BroadcastChannel('wmd_cross_tab_sync');
  } catch {
    crossTabBus = null;
  }
}

export function getCrossTabBus(): BroadcastChannel | null {
  return crossTabBus;
}

/**
 * Shared Supabase Realtime Channel for Multi-Device Broadcast & Presence.
 * Works WITHOUT ANY DATABASE TABLES OR SQL MIGRATIONS!
 */
let sharedTrackingChannel: RealtimeChannel | null = null;
let isChannelSubscribed = false;
const pendingBroadcastQueue: Array<{ event: string; payload: any }> = [];

export function getOrCreateTrackingChannel(): RealtimeChannel {
  if (!sharedTrackingChannel) {
    sharedTrackingChannel = supabase.channel('wmd_realtime_tracking', {
      config: {
        broadcast: { ack: false, self: false },
        presence: { key: '' },
      },
    });

    sharedTrackingChannel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        isChannelSubscribed = true;
        // Flush any queued broadcasts that happened during connection
        while (pendingBroadcastQueue.length > 0) {
          const item = pendingBroadcastQueue.shift();
          if (item) {
            try {
              sharedTrackingChannel?.send({
                type: 'broadcast',
                event: item.event,
                payload: item.payload,
              });
            } catch {
              // Ignore
            }
          }
        }
      } else {
        isChannelSubscribed = false;
      }
    });
  }
  return sharedTrackingChannel;
}

function safeBroadcast(event: string, payload: any): void {
  const channel = getOrCreateTrackingChannel();
  if (isChannelSubscribed) {
    try {
      channel.send({
        type: 'broadcast',
        event,
        payload,
      });
    } catch {
      pendingBroadcastQueue.push({ event, payload });
    }
  } else {
    pendingBroadcastQueue.push({ event, payload });
  }
}

/**
 * Broadcasts a query creation or update across all connected devices/tabs via Supabase WebSockets
 * (without heavy attachment blobs to stay well within WebSocket payload limits).
 */
export function broadcastQueryUpdate(query: Query): void {
  const lightweightQuery: Query = {
    ...query,
    attachments: undefined,
    managerAttachments: undefined,
  };
  safeBroadcast('query_updated', lightweightQuery);
}

/**
 * Broadcasts a permanent query deletion across all connected devices via Supabase WebSocket
 * so every open session immediately removes the query and purges its local caches.
 */
export function broadcastQueryDelete(queryId: string): void {
  const normalizedId = (queryId || '').trim().toUpperCase();
  if (!normalizedId) return;
  safeBroadcast('query_deleted', { queryId: normalizedId });
}

/**
 * Log a user action.
 * 1. Dispatches locally in 0ms (current tab).
 * 2. Broadcasts to other tabs via BroadcastChannel (0ms).
 * 3. Broadcasts across devices via Supabase WebSockets (Zero DB tables needed!).
 * 4. Silently saves to DB if table exists.
 */
export async function logUserActivity(payload: {
  userId: string;
  userName: string;
  userEmail: string;
  userRole: UserAccount['role'];
  actionType: ActivityActionType;
  actionTitle: string;
  actionDetails?: string;
  targetId?: string | null;
  targetType?: 'query' | 'appointment' | 'auth' | 'navigation' | null;
  deviceType?: 'desktop' | 'mobile' | 'tablet';
}): Promise<UserActivity> {
  const { formatted, epochMs } = formatCurrentTimestamp();
  const id = `act-${epochMs}-${Math.random().toString(36).substring(2, 7)}`;
  const device = payload.deviceType || detectDeviceType();

  let category: ActivityCategory = 'query';
  if (payload.actionType.startsWith('APPOINTMENT_')) category = 'appointment';
  else if (payload.actionType.startsWith('USER_')) category = 'auth';
  else if (payload.actionType === 'PAGE_VIEW') category = 'navigation';

  const activity: UserActivity = {
    id,
    userId: payload.userId,
    userName: payload.userName,
    userEmail: payload.userEmail,
    userRole: payload.userRole,
    actionType: payload.actionType,
    category,
    actionTitle: payload.actionTitle,
    actionDetails: payload.actionDetails || '',
    targetId: payload.targetId || null,
    targetType: payload.targetType || null,
    deviceType: device,
    createdAt: formatted,
    createdAtMs: epochMs,
  };

  // 1. Instant local persistence & current tab dispatch
  const cached = readCachedActivities();
  writeCachedActivities([activity, ...cached]);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wm_activity_logged', { detail: activity }));
  }

  // 2. Instant cross-tab broadcast (for other tabs open on the same machine)
  try {
    crossTabBus?.postMessage({
      type: 'activity',
      data: activity,
    });
  } catch {
    // Silent
  }

  // 3. Multi-device broadcast via Supabase Realtime WebSocket (No DB tables needed!)
  safeBroadcast('user_activity', activity);

  // 4. Optional DB insert if table exists
  if (!isActivitiesTableMissing) {
    try {
      supabase
        .from('user_activities')
        .insert({
          id: activity.id,
          user_id: activity.userId,
          user_name: activity.userName,
          user_email: activity.userEmail,
          user_role: activity.userRole,
          action_type: activity.actionType,
          action_title: activity.actionTitle,
          action_details: activity.actionDetails,
          target_id: activity.targetId,
          target_type: activity.targetType,
          device_type: activity.deviceType,
          created_at: activity.createdAt,
          created_at_ms: activity.createdAtMs,
        })
        .then(
          ({ error }) => {
            if (error && (error.code === 'PGRST205' || error.code === '42P01')) {
              markActivitiesTableMissing();
            }
          },
          () => {
            // Transient network error — do not permanently disable DB writes for this session
          }
        );
    } catch {
      // Transient error
    }
  }

  return activity;
}

// Throttle presence updates
let lastHeartbeatMs = 0;
let lastHeartbeatPage: PageView | null = null;
let lastDbPresenceWriteMs = 0;

export async function updateUserPresence(
  user: UserAccount,
  currentPage: PageView,
  currentAction?: string,
  force = false
): Promise<void> {
  // Pause heartbeat writes when browser tab is hidden/minimized to save egress
  if (typeof document !== 'undefined' && document.hidden && !force) {
    return;
  }

  const nowMs = Date.now();
  if (!force && lastHeartbeatPage === currentPage && nowMs - lastHeartbeatMs < 35000) {
    return;
  }
  lastHeartbeatMs = nowMs;
  lastHeartbeatPage = currentPage;

  const { formatted, epochMs } = formatCurrentTimestamp();
  const device = detectDeviceType();

  const presence: UserPresence = {
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    userRole: user.role,
    currentPage,
    currentAction: currentAction || `Viewing ${currentPage.toUpperCase()}`,
    deviceType: device,
    lastSeenAt: formatted,
    lastSeenAtMs: epochMs,
    isOnline: true,
  };

  // 1. Cache locally & dispatch to current tab
  const currentMap = readCachedPresences();
  currentMap[user.id] = presence;
  writeCachedPresences(currentMap);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wm_presence_updated', { detail: presence }));
  }

  // 2. Cross-tab broadcast (updates Admin tab immediately when user logs in on another tab!)
  try {
    crossTabBus?.postMessage({
      type: 'presence',
      data: presence,
    });
  } catch {
    // Silent
  }

  // 3. Multi-device broadcast via Supabase Realtime WebSockets (in-memory, 0 DB writes, 0 disk IO)
  safeBroadcast('user_presence', presence);

  // 4. Optional DB write - throttled to at most once every 10 minutes (or on initial force login/navigation)
  // WebSockets and BroadcastChannel already keep all tabs and devices 100% in sync without database disk IO!
  const shouldWriteDb = force || (nowMs - lastDbPresenceWriteMs > 10 * 60 * 1000);
  if (!isPresenceTableMissing && shouldWriteDb) {
    lastDbPresenceWriteMs = nowMs;
    try {
      supabase
        .from('user_presence')
        .upsert({
          user_id: presence.userId,
          user_name: presence.userName,
          user_email: presence.userEmail,
          user_role: presence.userRole,
          current_page: presence.currentPage,
          current_action: presence.currentAction,
          device_type: presence.deviceType,
          last_seen_at: presence.lastSeenAt,
          last_seen_at_ms: presence.lastSeenAtMs,
          is_online: true,
        })
        .then(
          ({ error }) => {
            if (error && (error.code === 'PGRST205' || error.code === '42P01')) {
              markPresenceTableMissing();
            }
          },
          () => {
            // Transient network error — do not permanently disable presence sync
          }
        );
    } catch {
      // Transient error
    }
  }
}

export async function setUserOffline(userId: string): Promise<void> {
  const { formatted, epochMs } = formatCurrentTimestamp();
  const currentMap = readCachedPresences();
  if (currentMap[userId]) {
    currentMap[userId].isOnline = false;
    currentMap[userId].lastSeenAt = formatted;
    currentMap[userId].lastSeenAtMs = epochMs;
    writeCachedPresences(currentMap);
  }

  const payload = { userId, isOnline: false, lastSeenAt: formatted, lastSeenAtMs: epochMs };

  // Current tab
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('wm_presence_updated', {
        detail: currentMap[userId] || { userId, isOnline: false, lastSeenAtMs: epochMs },
      })
    );
  }

  // Cross-tab
  try {
    crossTabBus?.postMessage({
      type: 'offline',
      data: payload,
    });
  } catch {
    // Silent
  }

  // Multi-device broadcast
  safeBroadcast('user_presence_offline', payload);

  // Persist offline state to Supabase DB so user_presence doesn't stay stuck is_online=true
  if (!isPresenceTableMissing && userId) {
    try {
      await supabase
        .from('user_presence')
        .update({
          is_online: false,
          last_seen_at: formatted,
          last_seen_at_ms: epochMs,
        })
        .eq('user_id', userId);
    } catch {
      // Non-blocking
    }
  }
}

/**
 * Best-effort keepalive request for pagehide/tab close so closing a tab
 * marks the user offline in Supabase without being cancelled by browser unload.
 */
export function setUserOfflineBeacon(userId: string): void {
  if (!userId || !SUPABASE_URL || !SUPABASE_ANON_KEY || isPresenceTableMissing) return;
  const { formatted, epochMs } = formatCurrentTimestamp();
  try {
    const url = `${SUPABASE_URL}/rest/v1/user_presence?user_id=eq.${encodeURIComponent(userId)}`;
    fetch(url, {
      method: 'PATCH',
      keepalive: true,
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        is_online: false,
        last_seen_at: formatted,
        last_seen_at_ms: epochMs,
      }),
    }).catch(() => {});
  } catch {
    // Ignore unload errors
  }
}

export interface ActivityRow {
  id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  user_role: string;
  action_type: string;
  action_title: string;
  action_details?: string | null;
  target_id?: string | null;
  target_type?: string | null;
  device_type?: string | null;
  created_at: string;
  created_at_ms: number | string;
}

export function mapRowToActivity(row: ActivityRow): UserActivity {
  const actionType = row.action_type as ActivityActionType;
  let category: ActivityCategory = 'query';
  if (actionType.startsWith('APPOINTMENT_')) category = 'appointment';
  else if (actionType.startsWith('USER_')) category = 'auth';
  else if (actionType === 'PAGE_VIEW') category = 'navigation';

  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name,
    userEmail: row.user_email,
    userRole: row.user_role as any,
    actionType,
    category,
    actionTitle: row.action_title,
    actionDetails: row.action_details || '',
    targetId: row.target_id || null,
    targetType: (row.target_type as any) || null,
    deviceType: (row.device_type as any) || 'desktop',
    createdAt: row.created_at,
    createdAtMs: Number(row.created_at_ms) || Date.now(),
  };
}

export interface PresenceRow {
  user_id: string;
  user_name: string;
  user_email: string;
  user_role: string;
  current_page: string;
  current_action?: string | null;
  device_type?: string | null;
  last_seen_at: string;
  last_seen_at_ms: number | string;
  is_online?: boolean | null;
}

export function mapRowToPresence(row: PresenceRow): UserPresence {
  return {
    userId: row.user_id,
    userName: row.user_name,
    userEmail: row.user_email,
    userRole: row.user_role as any,
    currentPage: (row.current_page as PageView) || 'home',
    currentAction: row.current_action || '',
    deviceType: (row.device_type as any) || 'desktop',
    lastSeenAt: row.last_seen_at,
    lastSeenAtMs: Number(row.last_seen_at_ms) || Date.now(),
    isOnline: row.is_online !== false,
  };
}

/**
 * Fetch activities: merges synthesized historical events with live logged/cached events.
 */
export async function fetchRecentActivitiesFromDb(
  existingQueries: Query[] = [],
  existingAppointments: Appointment[] = []
): Promise<UserActivity[]> {
  const queryMap = new Map<string, number>();
  for (const q of existingQueries) {
    if (q.queryId) {
      queryMap.set(q.queryId.trim().toUpperCase(), q.createdAtMs || parseDateToMs(q.createdAt) || 0);
    }
  }

  const aptMap = new Map<string, number>();
  for (const a of existingAppointments) {
    if (a.id) {
      aptMap.set(a.id.trim().toUpperCase(), a.createdAtMs || parseDateToMs(a.createdAt) || 0);
    }
  }

  const activeUsers = getCachedUsers();
  const activeUserIds = new Set(activeUsers.map((u) => u.id));

  const isStaleOrOrphanQueryActivity = (act: UserActivity): boolean => {
    // Filter out activities belonging to removed/deleted users
    if (activeUserIds.size > 0 && act.userId && !activeUserIds.has(act.userId)) {
      return true;
    }

    if (!act.targetId) return false;
    const normTarget = act.targetId.trim().toUpperCase();

    if (act.category === 'query' || act.targetType === 'query' || normTarget.startsWith('QRY-')) {
      if (queryMap.size > 0) {
        const qCreatedMs = queryMap.get(normTarget);
        if (qCreatedMs === undefined) {
          return true; // Orphan activity for a deleted test query
        }
        if (qCreatedMs > 0 && act.createdAtMs > 0 && act.createdAtMs < qCreatedMs - 60000) {
          return true; // Stale activity from an older deleted test query with the same ID
        }
      }
      return false;
    }

    if (act.category === 'appointment' || act.targetType === 'appointment' || normTarget.startsWith('APT-')) {
      const aCreatedMs = aptMap.get(normTarget);
      if (aCreatedMs === undefined) {
        return true; // Orphan activity for a deleted appointment (even when appointments list is empty)
      }
      if (aCreatedMs > 0 && act.createdAtMs > 0 && act.createdAtMs < aCreatedMs - 60000) {
        return true; // Stale activity from an older deleted appointment with the same ID
      }
      return false;
    }

    return false;
  };

  const nowMs = Date.now();
  const localLogged = readCachedActivities().filter((a) => !isStaleOrOrphanQueryActivity(a));
  const synthesized = synthesizeHistoricalActivities(existingQueries, existingAppointments);

  // Fetch authoritative recent activities from DB
  if (!isActivitiesTableMissing) {
    try {
      const { data, error } = await supabase
        .from('user_activities')
        .select('*')
        .order('created_at_ms', { ascending: false })
        .limit(100);

      if (error) {
        if (error.code === 'PGRST205' || error.code === '42P01') {
          markActivitiesTableMissing();
        }
      } else if (Array.isArray(data)) {
        const dbActivities = data
          .map((row) => mapRowToActivity(row as ActivityRow))
          .filter((a) => !isStaleOrOrphanQueryActivity(a));
        // Only keep local-only activities created within the last 15s (still in-flight to DB)
        // so deleted DB rows are never resurrected from stale localStorage cache
        const recentInFlightLocal = localLogged.filter(
          (a) => nowMs - (a.createdAtMs || 0) <= 15000
        );
        const fresh = mergeUniqueActivities(dbActivities, recentInFlightLocal, synthesized);
        writeCachedActivities(fresh);
        return fresh;
      }
    } catch {
      // Transient network error — fall back to local cache without latching missing flag
    }
  }

  return mergeUniqueActivities(localLogged, synthesized);
}

function mergeUniqueActivities(...lists: UserActivity[][]): UserActivity[] {
  const map = new Map<string, UserActivity>();
  for (const list of lists) {
    for (const item of list) {
      if (!map.has(item.id)) {
        map.set(item.id, item);
      }
    }
  }
  const merged = Array.from(map.values());
  merged.sort((a, b) => b.createdAtMs - a.createdAtMs);
  return merged.slice(0, 150);
}

export async function fetchUserPresencesFromDb(): Promise<Record<string, UserPresence>> {
  const cached = readCachedPresences();
  if (typeof document !== 'undefined' && document.hidden) {
    return cached;
  }
  if (!isPresenceTableMissing) {
    try {
      const { data, error } = await supabase.from('user_presence').select('*');
      if (error) {
        if (error.code === 'PGRST205' || error.code === '42P01') {
          markPresenceTableMissing();
        }
      } else if (Array.isArray(data)) {
        // Replace cache with authoritative DB rows (filtered to active users) so deleted
        // users or stale offline states never linger in localStorage
        const activeUserIds = new Set(getCachedUsers().map((u) => u.id));
        const map: Record<string, UserPresence> = {};
        data.forEach((row) => {
          const pres = mapRowToPresence(row as PresenceRow);
          if (activeUserIds.size === 0 || activeUserIds.has(pres.userId)) {
            map[pres.userId] = pres;
          }
        });
        writeCachedPresences(map);
        return map;
      }
    } catch {
      // Transient network error — keep cached without latching missing flag
    }
  }
  return cached;
}

/**
 * Synthesizes historical activities directly from the existing queries and appointments.
 * Also includes initial profile onboarding entries for all authorized users (including Usha!)
 * so filtering by any team member is never completely blank.
 */
export function synthesizeHistoricalActivities(
  queries: Query[],
  appointments: Appointment[]
): UserActivity[] {
  const list: UserActivity[] = [];

  // 1. Queries
  const userRoleById = new Map(getCachedUsers().map((u) => [u.id, u.role]));
  for (const q of queries) {
    const senderRole = userRoleById.get(q.accountManagerId) || 'account_manager';
    const receiverRole = userRoleById.get(q.managerId) || 'manager';

    list.push({
      id: `syn-q-create-${q.queryId}`,
      userId: q.accountManagerId,
      userName: q.accountManagerName,
      userEmail: q.accountManagerEmail,
      userRole: senderRole,
      actionType: 'QUERY_CREATED',
      category: 'query',
      actionTitle: `Submitted Query ${q.queryId}`,
      actionDetails: `Assigned to ${q.managerName}: "${q.queryTitle || q.queryText.slice(0, 55)}"`,
      targetId: q.queryId,
      targetType: 'query',
      deviceType: 'desktop',
      createdAt: q.createdAt,
      createdAtMs: q.createdAtMs,
    });

    if (q.managerDone && q.managerDoneAtMs) {
      list.push({
        id: `syn-q-mgrdone-${q.queryId}`,
        userId: q.managerId,
        userName: q.managerName,
        userEmail: q.managerEmail,
        userRole: receiverRole,
        actionType: 'QUERY_MANAGER_DONE',
        category: 'query',
        actionTitle: `Marked Query ${q.queryId} Done`,
        actionDetails: q.managerRemark ? `Remark: "${q.managerRemark.slice(0, 70)}..."` : 'Tasks resolved',
        targetId: q.queryId,
        targetType: 'query',
        deviceType: 'desktop',
        createdAt: q.managerDoneAt || q.createdAt,
        createdAtMs: q.managerDoneAtMs,
      });
    }

    if (q.accountManagerDone && q.completedAtMs) {
      list.push({
        id: `syn-q-completed-${q.queryId}`,
        userId: q.accountManagerId,
        userName: q.accountManagerName,
        userEmail: q.accountManagerEmail,
        userRole: senderRole,
        actionType: 'QUERY_COMPLETED',
        category: 'query',
        actionTitle: `Closed Query ${q.queryId}`,
        actionDetails: q.rating ? `Closed with ${q.rating} star rating` : 'Query verified and finalized',
        targetId: q.queryId,
        targetType: 'query',
        deviceType: 'desktop',
        createdAt: q.completedAt || q.createdAt,
        createdAtMs: q.completedAtMs,
      });
    }

    if (q.extensionStatus && q.extensionStatus !== 'NONE' && q.extensionRequestedAt) {
      list.push({
        id: `syn-q-ext-${q.queryId}`,
        userId: q.managerId,
        userName: q.managerName,
        userEmail: q.managerEmail,
        userRole: receiverRole,
        actionType: 'QUERY_EXTENSION_REQUESTED',
        category: 'query',
        actionTitle: `Requested Extension for ${q.queryId}`,
        actionDetails: q.extensionReason || 'Requested target due date extension',
        targetId: q.queryId,
        targetType: 'query',
        deviceType: 'desktop',
        createdAt: q.extensionRequestedAt,
        createdAtMs: parseDateToMs(q.extensionRequestedAt) || q.createdAtMs + 3600000,
      });
    }
  }

  // 2. Appointments
  for (const apt of appointments) {
    list.push({
      id: `syn-apt-book-${apt.id}`,
      userId: apt.requesterId,
      userName: apt.requesterName,
      userEmail: apt.requesterEmail,
      userRole: apt.requesterRole,
      actionType: 'APPOINTMENT_BOOKED',
      category: 'appointment',
      actionTitle: `Booked Appointment ${apt.id}: ${apt.title}`,
      actionDetails: `Scheduled for ${apt.scheduledAt} (${apt.meetingType})`,
      targetId: apt.id,
      targetType: 'appointment',
      deviceType: 'desktop',
      createdAt: apt.createdAt,
      createdAtMs: apt.createdAtMs,
    });

    if (apt.status === 'CONFIRMED' && apt.updatedAt) {
      list.push({
        id: `syn-apt-accept-${apt.id}`,
        userId: apt.receiverId || 'unknown',
        userName: apt.receiverName || 'Attendee',
        userEmail: apt.receiverEmail || '',
        userRole: apt.receiverRole || 'manager',
        actionType: 'APPOINTMENT_ACCEPTED',
        category: 'appointment',
        actionTitle: `Accepted Appointment ${apt.id}`,
        actionDetails: `Confirmed attendance for ${apt.title}`,
        targetId: apt.id,
        targetType: 'appointment',
        deviceType: 'desktop',
        createdAt: apt.updatedAt,
        createdAtMs: apt.createdAtMs + 60000,
      });
    }
  }

  // 3. Baseline profile registration entries for any user that does not have recent activities yet (e.g. Usha)
  const existingUserIds = new Set(list.map((act) => act.userId));
  for (const u of getCachedUsers()) {
    if (!existingUserIds.has(u.id)) {
      list.push({
        id: `syn-profile-${u.id}`,
        userId: u.id,
        userName: u.name,
        userEmail: u.email,
        userRole: u.role,
        actionType: 'PAGE_VIEW',
        category: 'auth',
        actionTitle: `${u.name} registered as ${u.roleLabel}`,
        actionDetails: `Portal account ready for ${u.roleLabel} duties.`,
        targetId: null,
        targetType: 'auth',
        deviceType: 'desktop',
        createdAt: '20-10-2026 09:00:00',
        createdAtMs: 1792458000000,
      });
    }
  }

  list.sort((a, b) => b.createdAtMs - a.createdAtMs);
  return list.slice(0, 150);
}

export function formatRelativeTime(epochMs: number): string {
  if (!epochMs) return 'Unknown';
  const diffSec = Math.floor((Date.now() - epochMs) / 1000);
  if (diffSec < 30) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay}d ago`;
  return formatDate(epochMs);
}
