import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { editTuitionRequest, getTuitionRequest, submitTuitionRequest } from '../services/api.js';
import ParentPageHeader from '../components/ParentPageHeader.jsx';

const educationalLevels = ['Nursery / Kindergarten'];
for (let grade = 1; grade <= 12; grade++) educationalLevels.push(`Grade ${grade}`);
educationalLevels.push('O Levels', 'A Levels', 'College', 'University', 'Other');

const emptyForm = { studentGrade: '', customGrade: '', subjects: '', daysPerWeek: '', timing: '', minSalary: '', maxSalary: '', teachingMode: 'online', location: '', requirements: '' };

function ParentRequestFormPage({ editing = false }) {
  const { id } = useParams();
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(editing);
  const [loaded, setLoaded] = useState(!editing);
  const [readOnly, setReadOnly] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reloadVersion, setReloadVersion] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [sessionNeedsCheck, setSessionNeedsCheck] = useState(false);
  const { user, restoreSession } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    setError('');
    setLoadError('');
    setSessionNeedsCheck(false);
    if (!editing) {
      setForm(emptyForm); setLoaded(true); setLoading(false); setReadOnly(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setLoaded(false);
    getTuitionRequest(id, controller.signal)
      .then(({ tuition }) => {
        if (controller.signal.aborted) return;
        const listedGrade = educationalLevels.includes(tuition.studentGrade) && tuition.studentGrade !== 'Other';
        setForm({ studentGrade: listedGrade ? tuition.studentGrade : 'Other', customGrade: listedGrade ? '' : tuition.studentGrade, subjects: tuition.subjects.join(', '), daysPerWeek: String(tuition.daysPerWeek), timing: tuition.timing, minSalary: String(tuition.minSalary), maxSalary: String(tuition.maxSalary), teachingMode: tuition.teachingMode, location: tuition.location || '', requirements: tuition.requirements || '' });
        setReadOnly(tuition.status !== 'pending_review' || tuition.selectedTutor != null);
        setLoaded(true);
      })
      .catch(async (requestError) => {
        if (controller.signal.aborted) return;
        setLoadError(requestError.message);
        if ([401, 403].includes(requestError.status)) await restoreSession();
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [editing, id, reloadVersion, user.id]);

  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting || loading || !loaded || readOnly) return;
    setError('');
    setSessionNeedsCheck(false);
    const studentGrade = (form.studentGrade === 'Other' ? form.customGrade : form.studentGrade).trim();
    const subjects = form.subjects.split(',').map((subject) => subject.trim()).filter(Boolean);
    const daysPerWeek = Number(form.daysPerWeek);
    const minSalary = Number(form.minSalary);
    const maxSalary = Number(form.maxSalary);
    if (!studentGrade || studentGrade.length > 80) return setError('Select an educational level or enter a custom level of up to 80 characters.');
    if (!subjects.length || subjects.length > 20 || subjects.some((subject) => subject.length > 60)) return setError('Enter 1 to 20 subjects, each up to 60 characters.');
    if (!form.daysPerWeek || !Number.isInteger(daysPerWeek) || daysPerWeek < 1 || daysPerWeek > 7) return setError('Choose 1 to 7 teaching days per week.');
    if (!form.timing.trim() || form.timing.trim().length > 120) return setError('Enter preferred teaching timings of up to 120 characters.');
    if (form.minSalary === '' || form.maxSalary === '' || !Number.isFinite(minSalary) || !Number.isFinite(maxSalary) || minSalary < 0 || maxSalary < minSalary) return setError('Enter non-negative budgets, with the maximum at least the minimum.');
    if (!['online', 'physical'].includes(form.teachingMode)) return setError('Choose online or physical tuition.');
    if (form.teachingMode === 'physical' && (!form.location.trim() || form.location.trim().length > 160)) return setError('Enter a general area of up to 160 characters for physical tuition.');
    if (form.requirements.trim().length > 1000) return setError('Keep additional requirements within 1,000 characters.');

    setSubmitting(true);
    try {
      const requirements = { studentGrade, subjects, daysPerWeek, timing: form.timing.trim(), minSalary, maxSalary, teachingMode: form.teachingMode, location: form.teachingMode === 'physical' ? form.location.trim() : '', requirements: form.requirements.trim() };
      if (editing) await editTuitionRequest(id, requirements);
      else await submitTuitionRequest(requirements);
      navigate(editing ? `/parent/requests/${id}` : '/parent/requests', { replace: true, state: { message: editing ? 'Your tuition requirements were updated. The original withdrawal deadline is unchanged.' : 'Your tuition request was submitted. It is now awaiting review.' } });
    } catch (requestError) {
      // Keep controlled input values in place so validation/network errors do not erase the form.
      setError(requestError.status ? requestError.message : `${requestError.message} Check My Requests before resubmitting if the connection was interrupted.`);
      setSessionNeedsCheck([401, 403].includes(requestError.status));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="dashboard-page">
      <ParentPageHeader title={editing ? 'Edit Request' : 'Request a Tutor'} description={editing ? 'Update your pending requirements. Editing does not restart the 24-hour withdrawal period.' : 'Tell us what your student needs. Your request will be submitted for review.'} />
      {editing && <Link className="text-link" to={`/parent/requests/${id}`}>Back to request details</Link>}
      {loading && <p className="request-state" role="status">Loading your requirements...</p>}
      {loadError && <div className="request-state"><p className="form-message error" role="alert">{loadError}</p><button className="button button-outline" onClick={() => setReloadVersion((value) => value + 1)}>Retry</button></div>}
      {!loading && loaded && readOnly && <p className="request-state">This request is read-only. Only your own requests awaiting review can be edited.</p>}
      {!loading && loaded && !readOnly && <section className="form-card tuition-form-card" aria-labelledby="request-form-heading">
        <h2 id="request-form-heading">Tuition requirements</h2>
        <p className="form-description">Fields marked * are required. Share a general area only, never a private home address.</p>
        {error && <p className="form-message error" role="alert">{error}</p>}
        {sessionNeedsCheck && <p className="session-retry-note">Your entries are kept here until you leave this page. <button className="button button-outline" type="button" onClick={() => restoreSession()}>Check sign-in</button></p>}
        <form onSubmit={handleSubmit}>
          <fieldset disabled={submitting}>
            <div className="request-form-grid">
              <h3 className="field-wide form-section-title">Student and subjects</h3>
              <div><label htmlFor="studentGrade">Educational level *</label><select id="studentGrade" name="studentGrade" value={form.studentGrade} onChange={handleChange} required><option value="">Select a level</option>{educationalLevels.map((grade) => <option key={grade} value={grade}>{grade}</option>)}</select></div>
              {form.studentGrade === 'Other' && <div><label htmlFor="customGrade">Custom educational level *</label><input id="customGrade" name="customGrade" value={form.customGrade} onChange={handleChange} maxLength={80} required placeholder="For example, Diploma Year 2" /></div>}
              <div className="field-wide"><label htmlFor="subjects">Subjects *</label><input id="subjects" name="subjects" value={form.subjects} onChange={handleChange} required maxLength={1500} placeholder="Mathematics, Physics, English" aria-describedby="subjects-help" /><p className="field-help" id="subjects-help">Separate subjects with commas. Up to 20 subjects, 60 characters each.</p></div>
              <h3 className="field-wide form-section-title">Teaching schedule</h3>
              <div><label htmlFor="daysPerWeek">Teaching days per week *</label><select id="daysPerWeek" name="daysPerWeek" value={form.daysPerWeek} onChange={handleChange} required><option value="">Select teaching days</option>{[1, 2, 3, 4, 5, 6, 7].map((day) => <option key={day} value={day}>{day} {day === 1 ? 'day' : 'days'} per week</option>)}</select></div>
              <div><label htmlFor="timing">Preferred timing *</label><input id="timing" name="timing" value={form.timing} onChange={handleChange} required maxLength={120} placeholder="7:00 PM - 8:30 PM" /></div>
              <h3 className="field-wide form-section-title">Monthly budget</h3>
              <div><label htmlFor="minSalary">Minimum monthly budget (PKR) *</label><input id="minSalary" name="minSalary" type="number" min="0" step="any" value={form.minSalary} onChange={handleChange} required placeholder="10000" /></div>
              <div><label htmlFor="maxSalary">Maximum monthly budget (PKR) *</label><input id="maxSalary" name="maxSalary" type="number" min="0" step="any" value={form.maxSalary} onChange={handleChange} required placeholder="15000" /></div>
              <h3 className="field-wide form-section-title">Teaching mode and location</h3>
              <div><label htmlFor="teachingMode">Teaching mode *</label><select id="teachingMode" name="teachingMode" value={form.teachingMode} onChange={handleChange}><option value="online">Online</option><option value="physical">Physical / Home Tuition</option></select></div>
              {form.teachingMode === 'physical' && <div><label htmlFor="location">General area *</label><input id="location" name="location" value={form.location} onChange={handleChange} required maxLength={160} placeholder="Satellite Town, Rawalpindi" aria-describedby="location-help" /><p className="field-help" id="location-help">An area or neighbourhood only; do not enter your home address.</p></div>}
              <h3 className="field-wide form-section-title">Additional requirements</h3>
              <div className="field-wide"><label htmlFor="requirements">Additional requirements</label><textarea id="requirements" name="requirements" rows={5} value={form.requirements} onChange={handleChange} maxLength={1000} placeholder="For example, experience preparing students for board examinations." /><p className="field-help">Optional, up to 1,000 characters.</p></div>
            </div>
            <div className="request-form-actions"><button className="button" type="submit">{submitting ? editing ? 'Saving changes...' : 'Submitting request...' : editing ? 'Save Changes' : 'Submit Request'}</button><button className="button button-outline" type="button" onClick={() => navigate(editing ? `/parent/requests/${id}` : '/parent/requests')}>Cancel</button></div>
          </fieldset>
          {submitting && <p className="field-help" role="status">{editing ? 'Saving your updated requirements...' : 'Submitting your request for review...'}</p>}
        </form>
      </section>}
    </main>
  );
}

export default ParentRequestFormPage;
