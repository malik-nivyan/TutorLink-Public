import { useState } from 'react';
import { checkBackend } from '../services/api.js';

function BackendStatus() {
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('Ready when you are. Click to check the connection.');

  async function handleCheckBackend() {
    setStatus('loading');
    setMessage('Connecting to the backend...');

    try {
      const responseMessage = await checkBackend();
      setStatus('success');
      setMessage(responseMessage);
    } catch {
      setStatus('error');
      setMessage('Unable to connect. Make sure the backend is running and try again.');
    }
  }

  return (
    <div className="connection-controls">
      <button type="button" onClick={handleCheckBackend} disabled={status === 'loading'}>
        {status === 'loading' ? 'Checking...' : 'Check Backend'}
      </button>
      <p className={`connection-status ${status}`} role="status" aria-live="polite">
        {message}
      </p>
    </div>
  );
}

export default BackendStatus;
