export const applicationStatusLabels = { pending: 'Pending Review', accepted: 'Accepted', rejected: 'Unsuccessful' };

function ApplicationStatus({ status }) {
  return <span className={`request-status application-status-${status}`}>{applicationStatusLabels[status] || 'Unknown status'}</span>;
}

export default ApplicationStatus;
