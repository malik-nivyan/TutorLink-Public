import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { getTuitionApplicants } from '../services/api.js';
import { formatSubmissionDate } from './TuitionRequestCard.jsx';
import ApplicationStatus from './ApplicationStatus.jsx';

function ApplicantsSection({ tuitionId, tuition, onSelect, working = false, refreshVersion = 0 }) {
  const { user, restoreSession } = useAuth();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getTuitionApplicants(tuitionId, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setApplications(data.applications); })
      .catch(async (requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.message);
        if ([401, 403].includes(requestError.status)) await restoreSession();
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [tuitionId, reloadVersion, refreshVersion, user.id]);

  return (
    <section className="applicants-section" aria-labelledby="applicants-heading">
      <div className="request-section-heading"><div><h2 id="applicants-heading">Applicants</h2>{!loading && !error && <p className="muted">Total applications: {applications.length}</p>}</div><button className="button button-outline" disabled={loading || working} onClick={() => setReloadVersion((value) => value + 1)}>Refresh applicants</button></div>
      {loading && <p className="request-state" role="status">Loading applicants...</p>}
      {error && <div className="request-state"><p className="form-message error" role="alert">{error}</p><button className="button button-outline" onClick={() => setReloadVersion((value) => value + 1)}>Retry</button></div>}
      {!loading && !error && (applications.length ? <div className="request-grid">{applications.map((application) => <article className="request-card" key={application._id}>
        <div className="request-card-heading"><div><h3>{application.tutorId?.name || 'Tutor account unavailable'}</h3><p className="muted">{application.tutorId?.email || 'Email unavailable'}</p></div><ApplicationStatus status={application.status} /></div>
        <dl className="request-summary"><div><dt>Qualification</dt><dd className="preserve-lines">{application.qualification}</dd></div><div><dt>Introduction</dt><dd className="preserve-lines">{application.introduction}</dd></div><div><dt>Applied on</dt><dd>{formatSubmissionDate(application.createdAt)}</dd></div></dl>
        {tuition?.status === 'booked' && application.status === 'accepted' && tuition.selectedTutor === application.tutorId?._id && <p className="form-message success">Selected tutor &mdash; booking confirmed.</p>}
        {tuition?.status === 'open' && !tuition.selectedTutor && application.status === 'pending' && application.tutorId?._id && <button className="button" disabled={working} onClick={() => onSelect(application)}>{working ? 'Processing...' : 'Select Tutor'}</button>}
      </article>)}</div> : <p className="request-empty">No applications have been submitted for this tuition yet.</p>)}
    </section>
  );
}

export default ApplicantsSection;
