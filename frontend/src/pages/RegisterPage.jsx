import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { registerAccount } from '../services/api.js';
import { dashboardPath, useAuth } from '../context/AuthContext.jsx';
import { SessionStatus } from '../components/ProtectedRoute.jsx';
import PasswordInput from '../components/PasswordInput.jsx';

function RegisterPage() {
  const location = useLocation();
  const requestedRole = new URLSearchParams(location.search).get('role');
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '', role: requestedRole === 'tutor' ? 'tutor' : 'parent' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { user, loading, sessionError } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (['parent', 'tutor'].includes(requestedRole)) setForm((current) => ({ ...current, role: requestedRole }));
  }, [requestedRole]);

  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    setError('');
    if (form.name.trim().length < 2 || form.name.trim().length > 80) return setError('Enter a full name between 2 and 80 characters.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) || form.email.trim().length > 254) return setError('Enter a valid email address.');
    if ([...form.password].length < 8 || !form.password.trim() || new TextEncoder().encode(form.password).length > 72) {
      return setError('Use at least 8 characters and at most 72 UTF-8 bytes for your password.');
    }
    if (form.password !== form.confirmPassword) return setError('The passwords do not match.');
    if (!['parent', 'tutor'].includes(form.role)) return setError('Choose a parent or tutor account.');

    setSubmitting(true);
    try {
      await registerAccount({ name: form.name.trim(), email: form.email.trim(), password: form.password, role: form.role });
      navigate('/login', { replace: true, state: { message: 'Your account is ready. Log in to continue.' } });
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
        <p className="eyebrow">Make your first connection</p>
        <h1>A good start for <span>better learning.</span></h1>
        <p className="introduction">Join TutorLink as a parent or tutor. Your account gives you a personal space for the next step in your tuition journey.</p>
        <p className="auth-note">Already part of TutorLink? <Link to="/login">Log in to your account.</Link></p>
      </aside>
      <section className="form-card" aria-labelledby="register-heading">
        <h2 id="register-heading">Create your account</h2>
        <p className="form-description">A few details to get you started.</p>
        {error && <p className="form-message error" role="alert">{error}</p>}
        <form onSubmit={handleSubmit}>
          <fieldset disabled={submitting}>
            <label htmlFor="name">Full name</label>
            <input id="name" name="name" autoComplete="name" value={form.name} onChange={handleChange} required minLength={2} maxLength={80} />
            <label htmlFor="email">Email address</label>
            <input id="email" name="email" type="email" autoComplete="email" value={form.email} onChange={handleChange} required maxLength={254} />
            <label htmlFor="role">Account type</label>
            <select id="role" name="role" value={form.role} onChange={handleChange}>
              <option value="parent">Parent</option><option value="tutor">Tutor</option>
            </select>
            <label htmlFor="password">Password</label>
            <PasswordInput id="password" name="password" autoComplete="new-password" value={form.password} onChange={handleChange} required minLength={8} maxLength={72} aria-describedby="password-help" />
            <p id="password-help" className="field-help">At least 8 characters; up to 72 UTF-8 bytes.</p>
            <label htmlFor="confirmPassword">Confirm password</label>
            <PasswordInput id="confirmPassword" name="confirmPassword" label="confirm password" autoComplete="new-password" value={form.confirmPassword} onChange={handleChange} required minLength={8} maxLength={72} />
            <button className="button form-submit" type="submit">{submitting ? 'Creating account...' : 'Create account'}</button>
          </fieldset>
        </form>
        <p className="form-alternative">Have an account? <Link to="/login">Log in</Link></p>
      </section>
    </main>
  );
}

export default RegisterPage;
