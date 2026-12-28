import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getTuitionRequest } from '../services/api.js';
import ParentPageHeader from '../components/ParentPageHeader.jsx';
import ParentRequestActions from '../components/ParentRequestActions.jsx';
import { RequestStatus, formatBudget, formatSubmissionDate } from '../components/TuitionRequestCard.jsx';

function ParentRequestDetailsPage() {
  const { id } = useParams();
  const location = useLocation();
  const { user, restoreSession } = useAuth();
  const [tuition, setTuition] = useState(null);
  const [serverTime, setServerTime] = useState(null);
  const [message, setMessage] = useState(location.state?.message || '');
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [errorStatus, setErrorStatus] = useState(null);
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setTuition(null);
    setBooking(null);
    getTuitionRequest(id, controller.signal)
      .then((data) => { if (!controller.signal.aborted) { setTuition(data.tuition); setBooking(data.booking); setServerTime(data.serverTime); } })
      .catch(async (requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.message);
        setErrorStatus(requestError.status);
        if ([401, 403].includes(requestError.status)) await restoreSession();
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [id, reloadVersion, user.id]);

  return (
    <main className="dashboard-page">
      <ParentPageHeader title="Tuition request details" description="Review your submitted requirements and current request status." />
      <Link className="text-link" to="/parent/requests">Back to My Requests</Link>
      {message && <p className="form-message success" role="status">{message}</p>}
      {loading && <p className="request-state" role="status">Loading your request...</p>}
      {error && <section className="request-state"><h2>{[400, 404].includes(errorStatus) ? 'Request not found' : 'Unable to load this request'}</h2><p className="form-message error" role="alert">{error}</p>{![400, 404].includes(errorStatus) && <button className="button button-outline" onClick={() => setReloadVersion((version) => version + 1)}>Retry</button>}</section>}
      {!loading && !error && tuition && (
        <article className="request-details">
          <div className="request-card-heading"><div><p className="eyebrow">Submitted tuition request</p><h2>{tuition.studentGrade}</h2></div><RequestStatus status={tuition.status} /></div>
          <dl className="request-detail-grid">
            <div><dt>Subjects</dt><dd>{tuition.subjects.join(', ')}</dd></div>
            <div><dt>Teaching days</dt><dd>{tuition.daysPerWeek} {tuition.daysPerWeek === 1 ? 'day' : 'days'} per week</dd></div>
            <div><dt>Preferred timing</dt><dd>{tuition.timing}</dd></div>
            <div><dt>Monthly budget</dt><dd>{formatBudget(tuition.minSalary, tuition.maxSalary)}</dd></div>
            <div><dt>Teaching mode</dt><dd>{tuition.teachingMode === 'physical' ? 'Physical / Home Tuition' : 'Online'}</dd></div>
            {tuition.teachingMode === 'physical' && <div><dt>General area</dt><dd>{tuition.location}</dd></div>}
            <div><dt>Submission date</dt><dd>{formatSubmissionDate(tuition.createdAt)}</dd></div>
            {tuition.withdrawnAt && <div><dt>Withdrawn on</dt><dd>{new Date(tuition.withdrawnAt).toLocaleString('en-PK')}</dd></div>}
            <div><dt>Tuition code</dt><dd>{tuition.code || (tuition.status === 'pending_review' ? 'A tuition code will be assigned after publication.' : 'No tuition code was assigned to this request.')}</dd></div>
            <div className="field-wide"><dt>Additional requirements</dt><dd className="preserve-lines">{tuition.requirements || 'No additional requirements provided.'}</dd></div>
          </dl>
          <ParentRequestActions tuition={tuition} serverTime={serverTime} onUpdated={(result) => { setTuition(result.tuition); setServerTime(result.serverTime); setMessage(result.message); }} />
          {tuition.status === 'booked' && <section className="booking-note"><h3>Your tuition booking is confirmed</h3>{booking ? <><p><strong>Selected tutor:</strong> {booking.tutorName}</p><p className="preserve-lines"><strong>Qualification:</strong> {booking.qualification}</p></> : <p>This request is booked. Contact the administrator if you need help with unavailable tutor details.</p>}</section>}
        </article>
      )}
    </main>
  );
}

export default ParentRequestDetailsPage;
