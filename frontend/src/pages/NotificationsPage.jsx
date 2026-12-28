import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getMyNotifications, markNotificationRead } from '../services/api.js';
import DashboardHeader from '../components/DashboardHeader.jsx';
import { formatSubmissionDate } from '../components/TuitionRequestCard.jsx';

function NotificationsPage() {
  const { user, restoreSession } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');
  const [readingId, setReadingId] = useState('');
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getMyNotifications(controller.signal)
      .then((data) => { if (!controller.signal.aborted) setNotifications(data.notifications); })
      .catch(async (requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.message);
        if ([401, 403].includes(requestError.status)) await restoreSession();
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [reloadVersion, user.id]);

  async function handleRead(id) {
    if (readingId) return;
    setReadingId(id);
    setActionError('');
    setMessage('');
    try {
      const result = await markNotificationRead(id);
      setNotifications((current) => current.map((notification) => notification._id === id ? result.notification : notification));
      setMessage(result.message);
    } catch (requestError) {
      setActionError(requestError.message);
      if ([401, 403].includes(requestError.status)) await restoreSession();
    } finally {
      setReadingId('');
    }
  }

  const unreadCount = notifications.filter((notification) => !notification.isRead).length;

  return (
    <main className="dashboard-page">
      <DashboardHeader title="Notifications" description="Updates about your tuition applications and bookings." />
      <div className="request-section-heading"><Link className="text-link" to="/tutor/applications">Back to My Applications</Link><button className="button button-outline" disabled={loading || Boolean(readingId)} onClick={() => setReloadVersion((value) => value + 1)}>Refresh notifications</button></div>
      {message && <p className="form-message success" role="status">{message}</p>}
      {actionError && <p className="form-message error" role="alert">{actionError}</p>}
      {loading && <p className="request-state" role="status">Loading notifications...</p>}
      {error && <div className="request-state"><p className="form-message error" role="alert">{error}</p><button className="button button-outline" onClick={() => setReloadVersion((value) => value + 1)}>Retry</button></div>}
      {!loading && !error && <>
        <p className="muted" role="status">Unread notifications: {unreadCount} &middot; Total: {notifications.length}</p>
        {notifications.length ? <section className="notification-list" aria-label="Your notifications">{notifications.map((notification) => <article className={`request-card notification-card${notification.isRead ? '' : ' notification-unread'}`} key={notification._id}>
          <div className="request-card-heading"><time dateTime={notification.createdAt}>{formatSubmissionDate(notification.createdAt)}</time><span className={`request-status ${notification.isRead ? 'status-closed' : 'application-status-pending'}`}>{notification.isRead ? 'Read' : 'Unread'}</span></div>
          <p className="notification-message">{notification.message}</p>
          {!notification.isRead && <button className="button button-outline" disabled={Boolean(readingId)} onClick={() => handleRead(notification._id)}>{readingId === notification._id ? 'Marking as read...' : 'Mark as Read'}</button>}
        </article>)}</section> : <p className="request-empty">No notifications yet. Application decisions and closed-opportunity updates will appear here.</p>}
      </>}
    </main>
  );
}

export default NotificationsPage;
