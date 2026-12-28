import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getAdminTuitionRequests } from '../services/api.js';
import DashboardHeader from '../components/DashboardHeader.jsx';
import TuitionRequestCard, { statusLabels } from '../components/TuitionRequestCard.jsx';

function AdminDashboardPage({ management = false }) {
  const { user, restoreSession } = useAuth();
  const [requests, setRequests] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getAdminTuitionRequests(controller.signal)
      .then((data) => { if (!controller.signal.aborted) setRequests(data.tuitions); })
      .catch(async (requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.message);
        if ([401, 403].includes(requestError.status)) await restoreSession();
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [management, reloadVersion, user.id]);

  const visibleRequests = requests.filter((request) => !statusFilter || request.status === statusFilter);
  const counts = [['Total requests', requests.length], ...Object.entries(statusLabels).map(([status, label]) => [label, requests.filter((request) => request.status === status).length])];

  return (
    <main className="dashboard-page">
      <DashboardHeader title={management ? 'Tuition Management' : undefined} description="Review tuition requirements, publish opportunities and manage listing status." />
      <div className="request-section-heading"><div><h2>{management ? 'Submitted tuition requests' : 'Request overview'}</h2>{!management && <Link className="text-link" to="/admin/requests">Open Tuition Management</Link>}</div><button className="button button-outline" onClick={() => setReloadVersion((value) => value + 1)} disabled={loading}>Refresh requests</button></div>
      {loading && <p className="request-state" role="status">Loading tuition requests...</p>}
      {error && <div className="request-state"><p className="form-message error" role="alert">{error}</p><button className="button button-outline" onClick={() => setReloadVersion((value) => value + 1)}>Retry</button></div>}
      {!loading && !error && <>
        {!management && <section className="request-statistics admin-statistics" aria-label="Tuition request counts">{counts.map(([label, count]) => <div className="stat-card" key={label}><span>{label}</span><strong>{count}</strong></div>)}</section>}
        <div className="filter-panel"><label htmlFor="admin-status">Filter by status</label><select id="admin-status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">All statuses</option>{Object.entries(statusLabels).map(([status, label]) => <option key={status} value={status}>{label}</option>)}</select></div>
        {visibleRequests.length ? <section className="request-grid" aria-label="Tuition requests">{visibleRequests.map((tuition) => <TuitionRequestCard key={tuition._id} tuition={tuition} showParent detailsPath={`/admin/requests/${tuition._id}`} />)}</section> : <p className="request-empty">{requests.length ? 'No requests match this status.' : 'No tuition requests have been submitted yet.'}</p>}
      </>}
    </main>
  );
}

export default AdminDashboardPage;
