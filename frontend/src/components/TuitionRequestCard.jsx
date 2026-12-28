import { Link } from 'react-router-dom';
import ParentRequestActions from './ParentRequestActions.jsx';

export const statusLabels = { pending_review: 'Awaiting Review', open: 'Published', rejected: 'Rejected', booked: 'Booked', closed: 'Closed', withdrawn: 'Withdrawn' };

export function RequestStatus({ status }) {
  return <span className={`request-status status-${status}`}>{statusLabels[status] || 'Unknown status'}</span>;
}

export function formatBudget(minimum, maximum) {
  const currency = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 });
  return `PKR ${currency.format(minimum)} – ${currency.format(maximum)} / month`;
}

export function formatSubmissionDate(date) {
  return new Date(date).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' });
}

function TuitionRequestCard({ tuition, detailsPath = `/parent/requests/${tuition._id}`, showParent = false, budgetLabel = 'Monthly budget', showAvailability = false, parentActions = false, serverTime, onUpdated }) {
  return (
    <article className="request-card">
      <div className="request-card-heading"><div><p className="tuition-code">{tuition.code || (tuition.status === 'pending_review' ? 'Awaiting publication' : 'Not published')}</p><h3>{tuition.studentGrade}</h3></div><RequestStatus status={tuition.status} /></div>
      <p className="request-subjects">{tuition.subjects.join(', ')}</p>
      <dl className="request-summary">
        {showParent && <div><dt>Parent</dt><dd>{tuition.parentId?.name || 'Parent account unavailable'}</dd></div>}
        <div><dt>Teaching mode</dt><dd>{tuition.teachingMode === 'physical' ? 'Physical / Home Tuition' : 'Online'}</dd></div>
        <div><dt>{budgetLabel}</dt><dd>{formatBudget(tuition.minSalary, tuition.maxSalary)}</dd></div>
        <div><dt>Schedule</dt><dd>{tuition.daysPerWeek} {tuition.daysPerWeek === 1 ? 'day' : 'days'} per week · {tuition.timing}</dd></div>
        <div><dt>Submitted</dt><dd>{formatSubmissionDate(tuition.createdAt)}</dd></div>
      </dl>
      {!tuition.code && <p className="request-code">{tuition.status === 'pending_review' ? 'A tuition code will be assigned after publication.' : 'No tuition code was assigned to this request.'}</p>}
      {showAvailability && tuition.status === 'open' && <p className="availability-note">Open for applications</p>}
      {parentActions ? <ParentRequestActions tuition={tuition} serverTime={serverTime} onUpdated={onUpdated} showDetails /> : <Link className="button button-outline" to={detailsPath}>View Details</Link>}
    </article>
  );
}

export default TuitionRequestCard;
