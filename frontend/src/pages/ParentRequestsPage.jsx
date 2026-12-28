import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getMyTuitionRequests } from '../services/api.js';
import ParentPageHeader from '../components/ParentPageHeader.jsx';
import TuitionRequestCard from '../components/TuitionRequestCard.jsx';

function ParentRequestsPage({ dashboard = false }) {
  const { user, restoreSession } = useAuth();
  const [requests, setRequests] = useState([]);
  const [serverTime, setServerTime] = useState(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadVersion, setReloadVersion] = useState(0);
  const location = useLocation();

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getMyTuitionRequests(controller.signal)
      .then((data) => { if (!controller.signal.aborted) { setRequests(data.tuitions); setServerTime(data.serverTime); } })
      .catch(async (requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.message);
        if ([401, 403].includes(requestError.status)) await restoreSession();
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [dashboard, reloadVersion, user.id]);

  // These counts come only from the authenticated parent's retrieved records.
  const counts = [
    ['Total submitted', requests.length],
    ['Active requests', requests.filter((request) => ['pending_review', 'open'].includes(request.status)).length],
    ['Awaiting review', requests.filter((request) => request.status === 'pending_review').length],
    ['Published', requests.filter((request) => request.status === 'open').length],
    ['Booked', requests.filter((request) => request.status === 'booked').length],
    ['Withdrawn', requests.filter((request) => request.status === 'withdrawn').length],
  ];

  function handleUpdated(result) {
    setRequests((current) => current.map((request) => request._id === result.tuition._id ? result.tuition : request));
    setServerTime(result.serverTime);
    setMessage(result.message);
  }

  return (
    <main className="dashboard-page">
      <ParentPageHeader
        title={dashboard ? <>Welcome, <span>{user.name}.</span></> : 'My Tuition Requests'}
        description={dashboard ? 'Submit your tuition needs and follow each request here.' : 'Your submitted requests, from review to their latest status.'}
      />
      {location.state?.message && <p className="form-message success" role="status">{location.state.message}</p>}
      {message && <p className="form-message success" role="status">{message}</p>}
      <div className="request-section-heading">
        <div><h2>{dashboard ? 'My Tuition Requests' : 'Your requests'}</h2><p className="muted">New submissions start with an administrator review.</p></div>
        <Link className="button" to="/parent/requests/new">Request a Tutor</Link>
      </div>
      {loading && <p className="request-state" role="status">Loading your tuition requests...</p>}
      {error && <div className="request-state"><p className="form-message error" role="alert">{error}</p><button className="button button-outline" onClick={() => setReloadVersion((version) => version + 1)}>Retry</button></div>}
      {!loading && !error && (
        <>
          {dashboard && <section className="request-statistics parent-statistics" aria-label="Your request counts">{counts.map(([label, count]) => <div className="stat-card" key={label}><span>{label}</span><strong>{count}</strong></div>)}</section>}
          {requests.length === 0 ? (
            <section className="request-empty"><h3>Your first tuition request starts here</h3><p>You have not submitted a request yet. Tell us the educational level, subjects and schedule you need.</p><Link className="button button-outline" to="/parent/requests/new">Submit your first request</Link></section>
          ) : <section className="request-grid" aria-label="Tuition requests">{requests.map((request) => <TuitionRequestCard tuition={request} key={request._id} parentActions serverTime={serverTime} onUpdated={handleUpdated} />)}</section>}
        </>
      )}
    </main>
  );
}

export default ParentRequestsPage;
