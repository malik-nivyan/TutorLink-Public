import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { dashboardPath, useAuth } from '../context/AuthContext.jsx';
import { SessionStatus } from '../components/ProtectedRoute.jsx';
import PasswordInput from '../components/PasswordInput.jsx';

function LoginPage() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { user, loading, sessionError, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    setError('');
    if (!form.email.trim() || !form.password) return setError('Enter your email address and password.');
    setSubmitting(true);
    try {
      const signedInUser = await login({ email: form.email.trim(), password: form.password });
      navigate(dashboardPath(signedInUser.role), { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading || sessionError) return <SessionStatus />;
  if (user) return <Navigate to={dashboardPath(user.role)} replace />;

  return (
    <main className="auth-page">
      <aside className="auth-introduction">
        <p className="eyebrow">Your next connection starts here</p>
        <h1>Welcome back <span>to TutorLink.</span></h1>
        <p className="introduction">Log in to your personal dashboard. Parents, tutors and administrators all use this same secure sign-in.</p>
        <p className="auth-note">New to TutorLink? <Link to="/register">Create a parent or tutor account.</Link></p>
      </aside>
      <section className="form-card" aria-labelledby="login-heading">
        <h2 id="login-heading">Log in</h2>
        <p className="form-description">Continue with your email and password.</p>
        {location.state?.message && !error && <p className="form-message success" role="status">{location.state.message}</p>}
        {error && <p className="form-message error" role="alert">{error}</p>}
        <form onSubmit={handleSubmit}>
          <fieldset disabled={submitting}>
            <label htmlFor="login-email">Email address</label>
            <input id="login-email" type="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required maxLength={254} />
            <label htmlFor="login-password">Password</label>
            <PasswordInput id="login-password" autoComplete="current-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required maxLength={72} />
            <button className="button form-submit" type="submit">{submitting ? 'Logging in...' : 'Log in'}</button>
          </fieldset>
        </form>
        <p className="form-alternative"><Link to="/forgot-password">Forgot Password?</Link></p>
        <p className="form-alternative">Need an account? <Link to="/register">Join TutorLink</Link></p>
      </section>
    </main>
  );
}

export default LoginPage;
