import { Navigate } from 'react-router-dom';
import { dashboardPath, useAuth } from '../context/AuthContext.jsx';

export function SessionStatus() {
  const { loading, sessionError, restoreSession } = useAuth();
  if (loading) return <main className="session-panel" role="status">Restoring your session...</main>;
  if (sessionError) return (
    <main className="session-panel">
      <p role="alert">{sessionError}</p>
      <button className="button" onClick={() => restoreSession()}>Retry connection</button>
    </main>
  );
  return null;
}

function ProtectedRoute({ role, children }) {
  const { user, loading, sessionError } = useAuth();
  if (loading || sessionError) return <SessionStatus />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={dashboardPath(user.role)} replace />;
  return children;
}

export default ProtectedRoute;
