import { useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { dashboardPath, useAuth } from '../context/AuthContext.jsx';

function SiteHeader() {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();

  useEffect(() => {
    // A new page starts at the top instead of keeping the previous page's scroll.
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);

  return (
    <header className="site-header">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Link to="/" className="brand"><span className="brand-mark" aria-hidden="true">TL</span>TutorLink</Link>
      <nav className="site-nav" aria-label="Main navigation">
        <NavLink to="/" end>Home</NavLink>
        <NavLink to="/how-it-works">How It Works</NavLink>
        {loading ? <span className="muted">Checking session...</span> : user ? (
          <Link className="button button-small" to={dashboardPath(user.role)}>My dashboard</Link>
        ) : (
          <><NavLink to="/login">Login</NavLink><NavLink className="button button-small" to="/register">Register</NavLink></>
        )}
      </nav>
    </header>
  );
}

export default SiteHeader;
