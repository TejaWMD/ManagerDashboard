import React, { useState, useEffect } from 'react';
import { UserAccount } from '../../types';
import {
  isSecureContextEnvironment,
  showWebNotification,
} from '../../lib/notifications';
import {
  checkPushStatus,
  subscribeUserToPush,
  unsubscribeUserFromPush,
} from '../../lib/pushSubscription';
import { dispatchQueryPushNotification } from '../../lib/pushDispatcher';
import './NotificationModal.css';

interface NotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserAccount;
}

export const NotificationModal: React.FC<NotificationModalProps> = ({
  isOpen,
  onClose,
  currentUser,
}) => {
  const [webPermission, setWebPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [isRegisteredInDb, setIsRegisteredInDb] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [checking, setChecking] = useState<boolean>(true);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'warning' | 'error';
    message: string;
  } | null>(null);
  const isSecure = isSecureContextEnvironment();

  const refreshStatus = async () => {
    setChecking(true);
    try {
      const status = await checkPushStatus(currentUser.id);
      setWebPermission(status.permission);
      setIsRegisteredInDb(status.isRegisteredInDb);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setFeedback(null);
    setChecking(true);
    checkPushStatus(currentUser.id)
      .then((status) => {
        if (cancelled) return;
        setWebPermission(status.permission);
        setIsRegisteredInDb(status.isRegisteredInDb);
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, currentUser.id]);

  if (!isOpen) return null;

  const handleEnablePush = async () => {
    setFeedback(null);

    if (!isSecure) {
      setFeedback({
        type: 'error',
        message: 'Notifications require HTTPS or localhost.',
      });
      return;
    }

    if (webPermission === 'denied') {
      setFeedback({
        type: 'warning',
        message: 'Blocked in browser settings. Allow notifications in the address bar and reload.',
      });
      return;
    }

    setLoading(true);
    const result = await subscribeUserToPush(currentUser.id, true);
    setLoading(false);

    await refreshStatus();

    if (result.success) {
      setFeedback({
        type: 'success',
        message: 'Notifications enabled.',
      });
      showWebNotification(
        '🔔 Notifications Active',
        'This device will now receive alerts.'
      );
    } else {
      setFeedback({
        type: 'error',
        message: result.error || 'Could not enable notifications.',
      });
    }
  };

  const handleDisablePush = async () => {
    setLoading(true);
    setFeedback(null);
    const result = await unsubscribeUserFromPush(currentUser.id);
    setLoading(false);
    await refreshStatus();

    if (result.success) {
      setFeedback({
        type: 'warning',
        message: 'Notifications disabled.',
      });
    } else {
      setFeedback({
        type: 'error',
        message: result.error || 'Could not disable notifications.',
      });
    }
  };

  const handleTestWebPush = async () => {
    try {
      await showWebNotification(
        '🔔 Portal Alert Test',
        'Alerts are working on this device.'
      );

      // Trigger test push dispatch through Supabase Edge Function
      await dispatchQueryPushNotification({
        event: 'TEST',
        query: {
          id: 'TEST-001',
          queryId: 'QRY-TEST',
          createdAt: '',
          createdAtMs: Date.now(),
          accountManagerId: currentUser.id,
          accountManagerName: currentUser.name,
          accountManagerEmail: currentUser.email,
          managerId: currentUser.id,
          managerName: currentUser.name,
          managerEmail: currentUser.email,
          queryTitle: 'Test Notification',
          queryText: 'Test notification alert',
          managerRemarkTitle: '',
          managerRemark: '',
          managerDone: false,
          accountManagerRemarkTitle: '',
          accountManagerRemark: '',
          accountManagerDone: false,
          status: 'Pending',
        },
        actor: currentUser,
      });

      setFeedback({
        type: 'success',
        message: 'Test alert sent.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: `Failed to trigger alert: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  };

  return (
    <div className="notif-modal-overlay" onClick={onClose}>
      <div className="notif-modal" onClick={(e) => e.stopPropagation()}>
        <div className="notif-modal-header">
          <div className="notif-header-title">
            <span className="notif-icon">🔔</span>
            <div>
              <h3>Notifications</h3>
            </div>
          </div>
          <button
            type="button"
            className="notif-close-btn"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="notif-modal-body">
          {!isSecure && (
            <div className="notif-feedback notif-feedback--error">
              ⚠️ Web notifications require HTTPS.
            </div>
          )}

          <section className="notif-section">
            <div className="notif-section-header">
              <h4>Push Alerts</h4>
              <span
                className={`notif-status-badge notif-status-badge--${
                  isRegisteredInDb
                    ? 'active'
                    : webPermission === 'denied'
                    ? 'blocked'
                    : 'inactive'
                }`}
              >
                {checking
                  ? 'Checking...'
                  : isRegisteredInDb
                  ? '● Enabled'
                  : webPermission === 'denied'
                  ? '✕ Blocked'
                  : '○ Off'}
              </span>
            </div>

            <p className="notif-desc">
              Receive alerts for queries, remarks, urgent reminders, and SLA delays.
            </p>

            <div className="notif-btn-row">
              {isRegisteredInDb ? (
                <>
                  <button
                    type="button"
                    className="notif-btn notif-btn--danger"
                    onClick={handleDisablePush}
                    disabled={loading || checking}
                  >
                    {loading ? 'Disabling...' : 'Disable'}
                  </button>
                  <button
                    type="button"
                    className="notif-btn notif-btn--secondary"
                    onClick={handleTestWebPush}
                    disabled={loading || checking}
                  >
                    🔔 Test Alert
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="notif-btn notif-btn--primary"
                  onClick={handleEnablePush}
                  disabled={loading || checking}
                >
                  {loading ? 'Activating...' : '🔔 Enable Alerts'}
                </button>
              )}
            </div>
          </section>

          <div className="notif-info-box">
            <strong>Triggers ({currentUser.roleLabel})</strong>
            <ul className="notif-triggers-list">
              {currentUser.role === 'account_manager' && (
                <>
                  <li>New &amp; urgent queries</li>
                  <li>Receiver remarks &amp; completions</li>
                  <li>Urgent reminders &amp; SLA delays</li>
                </>
              )}
              {currentUser.role === 'manager' && (
                <>
                  <li>New &amp; urgent queries assigned to you</li>
                  <li>10-minute urgent reminders until resolved</li>
                  <li>Sender remarks, verifications &amp; SLA delays</li>
                </>
              )}
              {currentUser.role === 'admin' && (
                <li>All queries, urgent reminders, and SLA alerts</li>
              )}
            </ul>
          </div>

          {feedback && (
            <div className={`notif-feedback notif-feedback--${feedback.type}`}>
              {feedback.message}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
