import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

function DashboardHeader({ title, description }) {
  const { user, logout } = useAuth();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const inDirectory = pathname === '/tutor/dashboard' || pathname.startsWith('/tutor/tuitions/');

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
        <div><p className="eyebrow">Your {user.role === 'admin' ? 'administrator' : 'tutor'} space</p><h1>{title || <>Welcome, <span>{user.name}.</span></>}</h1><p className="muted">{description}</p></div>
        <button className="button button-outline" onClick={handleLogout} disabled={working}>{working ? 'Logging out...' : 'Log out'}</button>
      </div>
      {error && <p className="form-message error" role="alert">{error}</p>}
      <nav className="parent-nav" aria-label={user.role === 'admin' ? 'Administrator navigation' : 'Tutor navigation'}>
        {user.role === 'admin' ? <><NavLink to="/admin/dashboard" end>Dashboard</NavLink><NavLink to="/admin/requests">Tuition Management</NavLink></> : <>
          <Link to="/tutor/dashboard" className={inDirectory ? 'active' : undefined} aria-current={inDirectory ? 'page' : undefined}>Available Tuitions</Link>
          <NavLink to="/tutor/applications">My Applications</NavLink>
          <NavLink to="/tutor/notifications">Notifications</NavLink>
        </>}
      </nav>
    </>
  );
}

export default DashboardHeader;
