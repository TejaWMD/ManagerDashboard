import { QueryAttachment } from '../types';

export const STORAGE_KEY_CREATE_QUERY_DRAFT = 'wm_portal_create_query_draft_v1';

export interface CreateQueryDraft {
  userId: string;
  isOpen: boolean;
  selectedManagerId: string;
  selectedAppointmentId: string;
  selectedCcUserIds: string[];
  queryTitleInput: string;
  queryInput: string;
  isUrgentDraft: boolean;
  attachedFiles: QueryAttachment[];
  updatedAtMs: number;
}

// In-memory store preserves full drafts (including large attachments) across in-app tab switches
let inMemoryDraft: CreateQueryDraft | null = null;

function sanitizeDraft(raw: unknown, expectedUserId?: string): CreateQueryDraft | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<CreateQueryDraft>;
  if (typeof obj.userId !== 'string' || !obj.userId.trim()) return null;
  if (expectedUserId && obj.userId !== expectedUserId) return null;
  if (obj.isOpen !== true) return null;

  return {
    userId: obj.userId,
    isOpen: true,
    selectedManagerId: typeof obj.selectedManagerId === 'string' ? obj.selectedManagerId : '',
    selectedAppointmentId:
      typeof obj.selectedAppointmentId === 'string' ? obj.selectedAppointmentId : '',
    selectedCcUserIds: Array.isArray(obj.selectedCcUserIds)
      ? obj.selectedCcUserIds.filter((id): id is string => typeof id === 'string')
      : [],
    queryTitleInput: typeof obj.queryTitleInput === 'string' ? obj.queryTitleInput : '',
    queryInput: typeof obj.queryInput === 'string' ? obj.queryInput : '',
    isUrgentDraft: Boolean(obj.isUrgentDraft),
    attachedFiles: Array.isArray(obj.attachedFiles) ? obj.attachedFiles : [],
    updatedAtMs: typeof obj.updatedAtMs === 'number' ? obj.updatedAtMs : Date.now(),
  };
}

export function readCreateQueryDraft(userId: string): CreateQueryDraft | null {
  if (!userId) return null;

  const mem = sanitizeDraft(inMemoryDraft, userId);
  if (mem) return mem;

  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(STORAGE_KEY_CREATE_QUERY_DRAFT);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const sanitized = sanitizeDraft(parsed, userId);
    if (sanitized) {
      inMemoryDraft = sanitized;
      return sanitized;
    }
  } catch {
    // Ignore storage/parse errors
  }

  return null;
}

export function saveCreateQueryDraft(draft: CreateQueryDraft): void {
  inMemoryDraft = {
    ...draft,
    selectedCcUserIds: [...draft.selectedCcUserIds],
    attachedFiles: [...draft.attachedFiles],
  };

  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.setItem(STORAGE_KEY_CREATE_QUERY_DRAFT, JSON.stringify(inMemoryDraft));
  } catch {
    // QuotaExceededError fallback (e.g. large base64 attachments): still persist all form fields
    try {
      const lightweightDraft: CreateQueryDraft = {
        ...inMemoryDraft,
        attachedFiles: [],
      };
      sessionStorage.setItem(STORAGE_KEY_CREATE_QUERY_DRAFT, JSON.stringify(lightweightDraft));
    } catch {
      // Ignore storage errors
    }
  }
}

export function clearCreateQueryDraft(): void {
  inMemoryDraft = null;
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(STORAGE_KEY_CREATE_QUERY_DRAFT);
    }
  } catch {
    // Ignore storage errors
  }
}

export function hasOpenCreateQueryDraft(userId?: string): boolean {
  if (sanitizeDraft(inMemoryDraft, userId)) return true;
  try {
    if (typeof sessionStorage === 'undefined') return false;
    const raw = sessionStorage.getItem(STORAGE_KEY_CREATE_QUERY_DRAFT);
    if (!raw) return false;
    return Boolean(sanitizeDraft(JSON.parse(raw), userId));
  } catch {
    return false;
  }
}
