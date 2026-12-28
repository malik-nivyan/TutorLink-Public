import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getAdminTuitionRequest, approveTuitionRequest, rejectTuitionRequest, closeTuitionListing, selectTutor } from '../services/api.js';
import DashboardHeader from '../components/DashboardHeader.jsx';
import TuitionDetails from '../components/TuitionDetails.jsx';
import ApplicantsSection from '../components/ApplicantsSection.jsx';

function AdminRequestDetailsPage() {
  const { id } = useParams();
  const location = useLocation();
  const { user, restoreSession } = useAuth();
  const [tuition, setTuition] = useState(null);
  const [booking, setBooking] = useState(null);
  const [applicantRefresh, setApplicantRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState(location.state?.message || '');
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setTuition(null);
    setBooking(null);
    getAdminTuitionRequest(id, controller.signal)
      .then((data) => { if (!controller.signal.aborted) { setTuition(data.tuition); setBooking(data.booking); } })
      .catch(async (requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.message);
        if ([401, 403].includes(requestError.status)) await restoreSession();
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [id, reloadVersion, user.id]);

  async function handleAction(action) {
    if (working) return;
    const prompts = { approve: 'Approve this request and publish it in the tutor directory?', reject: 'Reject this pending request? It cannot be reopened in this phase.', close: 'Close this listing? Pending applications will become unsuccessful and their tutors will be notified. This listing cannot be reopened.' };
    if (!window.confirm(prompts[action])) return;
    setWorking(true);
    setError('');
    setMessage('');
    try {
      const operations = { approve: approveTuitionRequest, reject: rejectTuitionRequest, close: closeTuitionListing };
      const result = await operations[action](id);
      setMessage(result.message);
      setApplicantRefresh((value) => value + 1);
      const refreshed = await getAdminTuitionRequest(id);
      setTuition(refreshed.tuition);
      setBooking(refreshed.booking);
    } catch (requestError) {
      setError(requestError.message);
      if ([401, 403].includes(requestError.status)) await restoreSession();
    } finally {
      setWorking(false);
    }
  }

  async function handleSelectTutor(application) {
    if (working) return;
    if (!window.confirm(`Select ${application.tutorId.name} and confirm this booking? Other pending applications will become unsuccessful and their tutors will be notified.`)) return;
    setWorking(true);
    setError('');
    setMessage('');
    try {
      const result = await selectTutor(application._id);
      setMessage(result.message);
      setApplicantRefresh((value) => value + 1);
      const refreshed = await getAdminTuitionRequest(id);
      setTuition(refreshed.tuition);
      setBooking(refreshed.booking);
    } catch (requestError) {
      setError(requestError.message);
      if ([401, 403].includes(requestError.status)) await restoreSession();
    } finally {
      setWorking(false);
    }
  }

  return (
    <main className="dashboard-page">
      <DashboardHeader title="Review tuition request" description="Review the parent's requirements and decide the request status. Only its parent can edit a pending request." />
      <Link className="text-link" to="/admin/requests">Back to Tuition Management</Link>
      {message && <p className="form-message success" role="status">{message}</p>}
      {loading && <p className="request-state" role="status">Loading request details...</p>}
      {error && <div className="request-state"><p className="form-message error" role="alert">{error}</p><button className="button button-outline" disabled={working} onClick={() => setReloadVersion((value) => value + 1)}>Reload details</button></div>}
      {!loading && tuition && <>
        <TuitionDetails tuition={tuition} showParent booking={booking} />
        <section className="management-actions" aria-label="Request actions">
          {tuition.status === 'pending_review' && <><button className="button" disabled={working} onClick={() => handleAction('approve')}>Approve and Publish</button><button className="button button-danger" disabled={working} onClick={() => handleAction('reject')}>Reject Request</button></>}
          {tuition.status === 'open' && <button className="button button-danger" disabled={working} onClick={() => handleAction('close')}>Close Listing</button>}
          {!['pending_review', 'open'].includes(tuition.status) && <p className="muted">This request is read-only.</p>}
          {working && <p role="status">Updating request...</p>}
        </section>
        <ApplicantsSection tuitionId={id} tuition={tuition} onSelect={handleSelectTutor} working={working} refreshVersion={applicantRefresh} />
      </>}
    </main>
  );
}

export default AdminRequestDetailsPage;
