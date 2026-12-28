import { Link } from 'react-router-dom';

function ForgotPasswordPage() {
  return (
    <main className="auth-page">
      <aside className="auth-introduction">
        <p className="eyebrow">Account recovery</p>
        <h1>Get back to <span>your TutorLink account.</span></h1>
        <p className="introduction">Forgotten your password? Contact the TutorLink administrator for help recovering your account.</p>
      </aside>
      <section className="form-card" aria-labelledby="recovery-heading">
        <h2 id="recovery-heading">Forgot Password</h2>
        <p className="form-description">Ask the administrator to verify your account ownership and arrange a password reset. Never share your current password.</p>
        <p className="form-description">After recovery, sign in with your new password. Your profile and tuition records stay connected to the same account.</p>
        <Link className="button" to="/login">Back to Login</Link>
      </section>
    </main>
  );
}

export default ForgotPasswordPage;
