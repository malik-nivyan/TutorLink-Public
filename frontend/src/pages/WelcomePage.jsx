import { Link } from 'react-router-dom';

function WelcomePage() {
  return (
    <main className="landing-page">
      <section className="hero-section" aria-labelledby="hero-heading">
        <div className="hero-copy">
          <p className="eyebrow">A better way to connect</p>
          <h1 id="hero-heading">Find the right tutor.<br /><span>Unlock better learning.</span></h1>
          <p className="introduction">TutorLink brings parents seeking tuition support and tutors looking for teaching opportunities into one organized platform.</p>
          <div className="welcome-actions"><Link className="button" to="/register?role=parent">Find a Tutor</Link><Link className="button button-outline" to="/register?role=tutor">Become a Tutor</Link></div>
          <p className="hero-note">Online and home tuition. Clear requirements. A shared path forward.</p>
        </div>
        <aside className="hero-panel" aria-labelledby="journey-heading">
          <p className="eyebrow">Made for your tuition journey</p>
          <h2 id="journey-heading">From a learning need<br />to a new connection.</h2>
          <ol className="journey-list">
            <li><span className="journey-number" aria-hidden="true">1</span><div><strong>Parents share their needs</strong><p>Start with the subjects and schedule.</p></div></li>
            <li><span className="journey-number" aria-hidden="true">2</span><div><strong>Tutors bring their experience</strong><p>Apply to opportunities that fit.</p></div></li>
            <li><span className="journey-number" aria-hidden="true">3</span><div><strong>A booking brings it together</strong><p>Follow decisions and updates in your account.</p></div></li>
          </ol>
          <div className="hero-panel-note">Thoughtful requests. Organized applications. Clear decisions.</div>
        </aside>
      </section>

    </main>
  );
}

export default WelcomePage;
