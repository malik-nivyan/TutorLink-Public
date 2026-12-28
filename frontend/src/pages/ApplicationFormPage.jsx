import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getTutorTuitionDetails, getMyApplications, submitApplication } from '../services/api.js';
import DashboardHeader from '../components/DashboardHeader.jsx';
import { formatBudget } from '../components/TuitionRequestCard.jsx';

function ApplicationFormPage() {
  const { id } = useParams();
  const { user, restoreSession } = useAuth();
  const navigate = useNavigate();
  const [tuition, setTuition] = useState(null);
  const [alreadyApplied, setAlreadyApplied] = useState(false);
  const [form, setForm] = useState({ qualification: '', introduction: '' });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [unavailable, setUnavailable] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [blocked, setBlocked] = useState(false);
  const [sessionNeedsCheck, setSessionNeedsCheck] = useState(false);
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    // A different opportunity starts a new draft; a retry for the same ID keeps it.
    setForm({ qualification: '', introduction: '' });
    setError('');
    setBlocked(false);
    setSessionNeedsCheck(false);
  }, [id, user.id]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');
    setUnavailable(false);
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
        setLoadError(requestError.message);
        setUnavailable([400, 404].includes(requestError.status));
        if ([401, 403].includes(requestError.status)) await restoreSession();
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [id, reloadVersion, user.id]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting || blocked || alreadyApplied) return;
    setError('');
    setSessionNeedsCheck(false);
    const qualification = form.qualification.trim(), introduction = form.introduction.trim();
    if (!qualification || qualification.length > 500) return setError('Enter qualifications of up to 500 characters.');
    if (!introduction || introduction.length > 1000) return setError('Enter an introduction of up to 1,000 characters.');
    setSubmitting(true);
    try {
      await submitApplication({ tuitionId: id, qualification, introduction });
      navigate('/tutor/applications', { replace: true, state: { message: 'Your application was submitted. It is now pending review.' } });
    } catch (requestError) {
      // Keep the text visible, even if availability changed while the form was open.
      setError(requestError.status ? requestError.message : `${requestError.message} Check My Applications before resubmitting if the connection was interrupted.`);
      setBlocked(['ALREADY_APPLIED', 'TUITION_UNAVAILABLE'].includes(requestError.code));
      setSessionNeedsCheck([401, 403].includes(requestError.status));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="dashboard-page">
      <DashboardHeader title="Apply for Tuition" description="Introduce yourself and explain the qualifications you can bring to this opportunity." />
      <Link className="text-link" to={`/tutor/tuitions/${id}`}>Back to tuition details</Link>
      {loading && <p className="request-state" role="status">Checking the opportunity and your application history...</p>}
      {loadError && <section className="request-state"><h2>{unavailable ? 'Opportunity unavailable' : 'Unable to load application form'}</h2><p className="form-message error" role="alert">{loadError}</p>{!unavailable && <button className="button button-outline" onClick={() => setReloadVersion((value) => value + 1)}>Retry</button>}<p><Link to="/tutor/applications">View My Applications</Link></p></section>}
      {!loading && !loadError && tuition && <>
        <section className="request-details" aria-label="Selected tuition summary"><p className="eyebrow">{tuition.code}</p><h2>{tuition.studentGrade}</h2><p>{tuition.subjects.join(', ')}</p><p>{tuition.daysPerWeek} days per week &middot; {tuition.timing}</p><p>{formatBudget(tuition.minSalary, tuition.maxSalary)}</p></section>
        {alreadyApplied ? <section className="request-state"><h2>Already Applied</h2><p>You have already submitted an application for this tuition.</p><Link className="button" to="/tutor/applications">View My Applications</Link></section> : <section className="form-card tuition-form-card" aria-labelledby="application-heading">
          <h2 id="application-heading">Your application</h2><p className="form-description">Both fields are required. Include relevant teaching experience and a short introduction.</p>
          {error && <p className="form-message error" role="alert">{error}</p>}
          {blocked && <p className="session-retry-note">Your entries are kept below. <Link to="/tutor/applications">Check My Applications</Link> or <Link to="/tutor/dashboard">return to available tuitions</Link>.</p>}
          {sessionNeedsCheck && <p className="session-retry-note">Your entries remain until you leave. <button className="button button-outline" type="button" onClick={() => restoreSession()}>Check sign-in</button></p>}
          <form onSubmit={handleSubmit}>
            <fieldset disabled={submitting || blocked}>
              <label htmlFor="application-qualification">Qualification *</label><textarea id="application-qualification" value={form.qualification} onChange={(event) => setForm({ ...form, qualification: event.target.value })} rows={3} required maxLength={500} placeholder="BS Software Engineering, fifth semester, with experience teaching Mathematics." /><p className="field-help">Up to 500 characters.</p>
              <label htmlFor="application-introduction">Introduction *</label><textarea id="application-introduction" value={form.introduction} onChange={(event) => setForm({ ...form, introduction: event.target.value })} rows={5} required maxLength={1000} placeholder="Explain how you can help the student and why you are interested in this tuition." /><p className="field-help">Up to 1,000 characters.</p>
              {!blocked && <div className="request-form-actions"><button className="button" type="submit">{submitting ? 'Submitting...' : 'Submit Application'}</button><button className="button button-outline" type="button" onClick={() => navigate(`/tutor/tuitions/${id}`)}>Cancel</button></div>}
            </fieldset>
            {submitting && <p className="field-help" role="status">Submitting your application...</p>}
          </form>
        </section>}
      </>}
    </main>
  );
}

export default ApplicationFormPage;
