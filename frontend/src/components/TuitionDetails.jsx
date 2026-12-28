import { RequestStatus, formatBudget, formatSubmissionDate } from './TuitionRequestCard.jsx';

function TuitionDetails({ tuition, showParent = false, booking = null }) {
  return (
    <article className="request-details">
      <div className="request-card-heading"><div><p className="eyebrow">{tuition.code || 'Unpublished request'}</p><h2>{tuition.studentGrade}</h2></div><RequestStatus status={tuition.status} /></div>
      <dl className="request-detail-grid">
        {showParent && <><div><dt>Parent name</dt><dd>{tuition.parentId?.name || 'Parent account unavailable'}</dd></div><div><dt>Parent email</dt><dd>{tuition.parentId?.email || 'Unavailable'}</dd></div></>}
        <div><dt>Subjects</dt><dd>{tuition.subjects.join(', ')}</dd></div>
        <div><dt>Teaching days</dt><dd>{tuition.daysPerWeek} {tuition.daysPerWeek === 1 ? 'day' : 'days'} per week</dd></div>
        <div><dt>Preferred timing</dt><dd>{tuition.timing}</dd></div>
        <div><dt>{showParent ? 'Monthly budget' : 'Monthly compensation'}</dt><dd>{formatBudget(tuition.minSalary, tuition.maxSalary)}</dd></div>
        <div><dt>Teaching mode</dt><dd>{tuition.teachingMode === 'physical' ? 'Physical / Home Tuition' : 'Online'}</dd></div>
        {tuition.teachingMode === 'physical' && <div><dt>General area</dt><dd>{tuition.location}</dd></div>}
        <div><dt>Submitted</dt><dd>{formatSubmissionDate(tuition.createdAt)}</dd></div>
        <div><dt>Tuition code</dt><dd>{tuition.code || (tuition.status === 'pending_review' ? 'A tuition code will be assigned after publication.' : 'No tuition code was assigned to this request.')}</dd></div>
        {tuition.withdrawnAt && <div><dt>Withdrawn on</dt><dd>{new Date(tuition.withdrawnAt).toLocaleString('en-PK')}</dd></div>}
        <div className="field-wide"><dt>Additional requirements</dt><dd className="preserve-lines">{tuition.requirements || 'No additional requirements provided.'}</dd></div>
      </dl>
      {showParent && tuition.status === 'booked' && <section className="booking-note"><h3>Booking confirmed</h3>{booking ? <><p><strong>Selected tutor:</strong> {booking.tutorName}</p><p className="preserve-lines"><strong>Qualification:</strong> {booking.qualification}</p></> : <p>The selected tutor details are currently unavailable.</p>}</section>}
    </article>
  );
}

export default TuitionDetails;
