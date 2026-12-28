import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getMyApplications } from '../services/api.js';
import DashboardHeader from '../components/DashboardHeader.jsx';
import ApplicationStatus from '../components/ApplicationStatus.jsx';
import { RequestStatus, formatBudget, formatSubmissionDate } from '../components/TuitionRequestCard.jsx';

function MyApplicationsPage() {
  const { user, restoreSession } = useAuth();
  const location = useLocation();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getMyApplications(controller.signal)
      .then((data) => { if (!controller.signal.aborted) setApplications(data.applications); })
      .catch(async (requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.message);
        if ([401, 403].includes(requestError.status)) await restoreSession();
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [reloadVersion, user.id]);

  return (
    <main className="dashboard-page">
      <DashboardHeader title="My Applications" description="Review your submitted qualifications and track each application." />
      {location.state?.message && <p className="form-message success" role="status">{location.state.message}</p>}
      <div className="request-section-heading"><Link className="text-link" to="/tutor/dashboard">Back to Directory</Link><button className="button button-outline" disabled={loading} onClick={() => setReloadVersion((value) => value + 1)}>Refresh applications</button></div>
      {loading && <p className="request-state" role="status">Loading your applications...</p>}
      {error && <div className="request-state"><p className="form-message error" role="alert">{error}</p><button className="button button-outline" onClick={() => setReloadVersion((value) => value + 1)}>Retry</button></div>}
      {!loading && !error && <>
        <p className="muted">Total submitted: {applications.length}</p>
        {applications.length ? <section className="request-grid" aria-label="Your applications">{applications.map((application) => {
          const tuition = application.tuitionId;
          return <article className="request-card" key={application._id}>
            <div className="request-card-heading"><div><p className="eyebrow">{tuition?.code || 'Tuition code unavailable'}</p><h2>{tuition?.studentGrade || 'Tuition no longer available'}</h2></div><ApplicationStatus status={application.status} /></div>
            <p className="request-subjects">{tuition?.subjects?.join(', ') || 'Tuition details are unavailable. Your application is kept in your history.'}</p>
            {application.status === 'accepted' && <p className="form-message success">{tuition?.status === 'booked' ? 'Booking confirmed! You are the selected tutor for this tuition.' : 'Your application has been accepted.'}</p>}
            {application.status === 'rejected' && <p className="muted">Your application was unsuccessful. See Notifications for updates and explore other available tuitions.</p>}
            <dl className="request-summary">
              <div><dt>Monthly compensation</dt><dd>{tuition ? formatBudget(tuition.minSalary, tuition.maxSalary) : 'Unavailable'}</dd></div>
              <div><dt>Teaching mode</dt><dd>{tuition ? tuition.teachingMode === 'physical' ? 'Physical / Home Tuition' : 'Online' : 'Unavailable'}</dd></div>
              <div><dt>Applied on</dt><dd>{formatSubmissionDate(application.createdAt)}</dd></div>
              <div><dt>Current tuition status</dt><dd>{tuition ? <RequestStatus status={tuition.status} /> : 'Unavailable'}</dd></div>
              <div><dt>Your qualification</dt><dd className="preserve-lines">{application.qualification}</dd></div>
              <div><dt>Your introduction</dt><dd className="preserve-lines">{application.introduction}</dd></div>
            </dl>
            {tuition?.status === 'open' ? <Link className="button button-outline" to={`/tutor/tuitions/${tuition._id}`}>View Tuition</Link> : <p className="muted">This tuition is no longer open. Your application remains in your history.</p>}
          </article>;
        })}</section> : <section className="request-empty"><h2>No applications yet</h2><p>Explore available tuitions and submit your first application.</p><Link className="button" to="/tutor/dashboard">Browse Available Tuitions</Link></section>}
      </>}
    </main>
  );
}

export default MyApplicationsPage;
