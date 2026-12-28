import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

function ParentPageHeader({ title, description }) {
  const { logout } = useAuth();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const inRequests = pathname.startsWith('/parent/requests') && pathname !== '/parent/requests/new';

  async function handleLogout() {
    setWorking(true);
    setError('');
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setWorking(false);
    }
  }

  return (
    <>
      <div className="dashboard-heading parent-heading">
        <div><p className="eyebrow">Your parent space</p><h1>{title}</h1><p className="muted">{description}</p></div>
        <button className="button button-outline" onClick={handleLogout} disabled={working}>{working ? 'Logging out...' : 'Log out'}</button>
      </div>
      {error && <p className="form-message error" role="alert">{error}</p>}
      <nav className="parent-nav" aria-label="Parent navigation">
        <NavLink to="/parent/dashboard" end>Dashboard</NavLink>
        <Link to="/parent/requests" className={inRequests ? 'active' : undefined} aria-current={inRequests ? 'page' : undefined}>My Requests</Link>
        <NavLink to="/parent/requests/new" end>Request a Tutor</NavLink>
      </nav>
    </>
  );
}

export default ParentPageHeader;
