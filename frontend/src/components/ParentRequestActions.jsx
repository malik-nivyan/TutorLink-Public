import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { withdrawTuitionRequest } from '../services/api.js';

function ParentRequestActions({ tuition, serverTime, onUpdated, showDetails = false }) {
  const dialog = useRef(null);
  const cancelButton = useRef(null);
  const [remaining, setRemaining] = useState(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const active = ['pending_review', 'open'].includes(tuition.status) && tuition.selectedTutor == null;
  const deadline = tuition.withdrawalDeadline ? new Date(tuition.withdrawalDeadline).getTime() : NaN;

  useEffect(() => {
    if (!active || !Number.isFinite(deadline)) return;
    // Use the server clock received with this record, then tick locally without API polling.
    const offset = new Date(serverTime).getTime() - Date.now();
    const clockOffset = Number.isFinite(offset) ? offset : 0;
    const update = () => setRemaining(deadline - Date.now() - clockOffset);
    update();
    const interval = setInterval(update, 60000);
    const expiration = setTimeout(update, Math.max(0, deadline - Date.now() - clockOffset));
    return () => { clearInterval(interval); clearTimeout(expiration); };
  }, [active, deadline, serverTime]);

  async function confirmWithdrawal() {
    if (working) return;
    setWorking(true);
    setError('');
    try {
      const result = await withdrawTuitionRequest(tuition._id);
      dialog.current?.close();
      onUpdated(result);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setWorking(false);
    }
  }

  if (!active && !showDetails) return null;
  const minutes = remaining > 0 ? Math.ceil(remaining / 60000) : 0;
  const canWithdraw = active && remaining !== null && remaining > 0;

  return (
    <div className="parent-request-actions">
      {active && <p className="withdrawal-note">
        {!Number.isFinite(deadline) ? 'Withdrawal is unavailable because the original submission time could not be verified.'
          : remaining === null ? 'Checking the withdrawal period...'
            : remaining <= 0 ? 'The 24-hour withdrawal period has expired.'
              : `Withdrawal available for another ${Math.floor(minutes / 60)} hours ${minutes % 60} minutes.`}
      </p>}
      <div className="request-action-buttons">
        {showDetails && <Link className="button button-outline" to={`/parent/requests/${tuition._id}`}>View Details</Link>}
        {tuition.status === 'pending_review' && active && <Link className="button button-outline" to={`/parent/requests/${tuition._id}/edit`}>Edit Request</Link>}
        {canWithdraw && <button className="button button-danger" disabled={working} onClick={() => { setError(''); dialog.current.showModal(); cancelButton.current?.focus(); }}>Withdraw Request</button>}
      </div>
      {active && <dialog className="withdrawal-dialog" ref={dialog} aria-labelledby={`withdraw-heading-${tuition._id}`} onCancel={(event) => { if (working) event.preventDefault(); }}>
        <h2 id={`withdraw-heading-${tuition._id}`}>Withdraw this tuition request?</h2>
        <p>Are you sure you want to withdraw this tuition request? It will no longer be available to tutors, and pending applicants will be informed. This action cannot be undone.</p>
        {error && <p className="form-message error" role="alert">{error}</p>}
        {remaining !== null && remaining <= 0 && <p role="status">The 24-hour withdrawal period has expired.</p>}
        <div className="request-action-buttons">
          <button className="button button-danger" disabled={working || !canWithdraw} onClick={confirmWithdrawal}>{working ? 'Withdrawing...' : 'Confirm Withdrawal'}</button>
          <button className="button button-outline" disabled={working} ref={cancelButton} onClick={() => dialog.current.close()}>Cancel</button>
        </div>
      </dialog>}
    </div>
  );
}

export default ParentRequestActions;
