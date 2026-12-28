import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { getTutorDirectory } from '../services/api.js';
import DashboardHeader from '../components/DashboardHeader.jsx';
import TuitionRequestCard from '../components/TuitionRequestCard.jsx';

const emptyFilters = { code: '', grade: '', subject: '', mode: '' };

function TutorDirectoryPage() {
  const { user, restoreSession } = useAuth();
  const [tuitions, setTuitions] = useState([]);
  const [filters, setFilters] = useState(emptyFilters);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getTutorDirectory(controller.signal)
      .then((data) => { if (!controller.signal.aborted) setTuitions(data.tuitions); })
      .catch(async (requestError) => {
        if (controller.signal.aborted) return;
        setError(requestError.message);
        if ([401, 403].includes(requestError.status)) await restoreSession();
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [reloadVersion, user.id]);

  const grades = [...new Set(tuitions.map((tuition) => tuition.studentGrade))].sort();
  // Every active filter must match; empty filters accept all published records.
  const visibleTuitions = tuitions.filter((tuition) =>
    (tuition.code || '').toLowerCase().includes(filters.code.trim().toLowerCase())
    && (!filters.grade || tuition.studentGrade === filters.grade)
    && tuition.subjects.some((subject) => subject.toLowerCase().includes(filters.subject.trim().toLowerCase()))
    && (!filters.mode || tuition.teachingMode === filters.mode));

  function handleFilterChange(event) {
    setFilters({ ...filters, [event.target.name]: event.target.value });
  }

  return (
    <main className="dashboard-page">
      <DashboardHeader description="Explore published tuition requirements that match your teaching interests." />
      <div className="request-section-heading"><h2>Available Tuition Opportunities</h2><button className="button button-outline" disabled={loading} onClick={() => setReloadVersion((value) => value + 1)}>Refresh opportunities</button></div>
      {loading && <p className="request-state" role="status">Loading tuition opportunities...</p>}
      {error && <div className="request-state"><p className="form-message error" role="alert">{error}</p><button className="button button-outline" onClick={() => setReloadVersion((value) => value + 1)}>Retry</button></div>}
      {!loading && !error && <>
        <section className="filter-panel directory-filters" aria-label="Filter tuition opportunities">
          <div><label htmlFor="code-filter">Search tuition code</label><input id="code-filter" name="code" value={filters.code} onChange={handleFilterChange} placeholder="For example, ONL-5716" maxLength={30} /></div>
          <div><label htmlFor="grade-filter">Educational level</label><select id="grade-filter" name="grade" value={filters.grade} onChange={handleFilterChange}><option value="">All levels</option>{grades.map((grade) => <option key={grade} value={grade}>{grade}</option>)}</select></div>
          <div><label htmlFor="subject-filter">Subject</label><input id="subject-filter" name="subject" value={filters.subject} onChange={handleFilterChange} placeholder="For example, Mathematics" maxLength={60} /></div>
          <div><label htmlFor="mode-filter">Teaching mode</label><select id="mode-filter" name="mode" value={filters.mode} onChange={handleFilterChange}><option value="">All modes</option><option value="online">Online</option><option value="physical">Physical / Home Tuition</option></select></div>
          <button className="button button-outline" type="button" onClick={() => setFilters(emptyFilters)}>Clear Filters</button>
        </section>
        <p className="muted" role="status">Showing {visibleTuitions.length} of {tuitions.length} published opportunities.</p>
        {visibleTuitions.length ? <section className="request-grid" aria-label="Published opportunities">{visibleTuitions.map((tuition) => <TuitionRequestCard key={tuition._id} tuition={tuition} detailsPath={`/tutor/tuitions/${tuition._id}`} budgetLabel="Monthly compensation" showAvailability />)}</section> : <p className="request-empty">{tuitions.length ? 'No opportunities match these filters. Try changing or clearing them.' : 'No tuition opportunities are available right now. Please check again later.'}</p>}
      </>}
    </main>
  );
}

export default TutorDirectoryPage;
