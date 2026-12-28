import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getTutorTuitionDetails, getMyApplications } from '../services/api.js';
import DashboardHeader from '../components/DashboardHeader.jsx';
import TuitionDetails from '../components/TuitionDetails.jsx';

function TutorTuitionDetailsPage() {
  const { id } = useParams();
  const { user, restoreSession } = useAuth();
  const [tuition, setTuition] = useState(null);
  const [alreadyApplied, setAlreadyApplied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [unavailable, setUnavailable] = useState(false);
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setTuition(null);
    setAlreadyApplied(false);
    Promise.all([getTutorTuitionDetails(id, controller.signal), getMyApplications(controller.signal)])
      .then(([data, history]) => {
        if (controller.signal.aborted) return;
        setTuition(data.tuition);
        setAlreadyApplied(history.applications.some((application) => application.tuitionId?._id === id));
      })
      .catch(async (requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.message);
        setUnavailable([400, 404].includes(requestError.status));
        if ([401, 403].includes(requestError.status)) await restoreSession();
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [id, reloadVersion, user.id]);

  return (
    <main className="dashboard-page">
      <DashboardHeader title="Tuition opportunity" description="Review the published requirements and teaching schedule." />
      <div className="request-section-heading"><Link className="text-link" to="/tutor/dashboard">Back to Directory</Link><button className="button button-outline" disabled={loading} onClick={() => setReloadVersion((value) => value + 1)}>Refresh opportunity</button></div>
      {loading && <p className="request-state" role="status">Loading tuition details...</p>}
      {error && <section className="request-state"><h2>{unavailable ? 'Opportunity unavailable' : 'Unable to load opportunity'}</h2><p className="form-message error" role="alert">{error}</p>{!unavailable && <button className="button button-outline" onClick={() => setReloadVersion((value) => value + 1)}>Retry</button>}</section>}
      {!loading && !error && tuition && <>
        <TuitionDetails tuition={tuition} />
        <section className="management-actions" aria-label="Application actions">
          {alreadyApplied ? <><span className="request-status application-status-accepted">Already Applied</span><Link className="button button-outline" to="/tutor/applications">View My Applications</Link></> : <Link className="button" to={`/tutor/tuitions/${id}/apply`}>Apply for Tuition</Link>}
        </section>
      </>}
    </main>
  );
}

export default TutorTuitionDetailsPage;
