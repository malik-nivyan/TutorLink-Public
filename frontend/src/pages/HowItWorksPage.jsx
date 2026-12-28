import { Link } from 'react-router-dom';

const steps = [
  { title: 'Share your requirements', description: 'Parents register, log in and submit the educational level, subjects, schedule and budget they need.' },
  { title: 'Review and publish', description: 'An administrator reviews the request and publishes approved opportunities with a unique tuition code.' },
  { title: 'Browse and apply', description: 'Tutors explore available opportunities and apply with their qualifications and an introduction.' },
  { title: 'Select a tutor', description: 'The administrator reviews the applications and selects a suitable tutor for the tuition.' },
  { title: 'Confirm the booking', description: 'The parent sees the booking confirmation. Applicants receive their decisions through in-app notifications.' },
];

const roles = [
  { title: 'Parent', description: 'Tell us what learning support you need, track your requests and view the selected tutor after booking.' },
  { title: 'Tutor', description: 'Find opportunities that suit you, submit applications and follow your application history and notifications.' },
  { title: 'Administrator', description: 'Review requirements, manage published listings, compare applicants and confirm the tutor selection.' },
];

const benefits = [
  { title: 'Opportunities in one place', description: 'Browse published tuition requirements using simple code, grade, subject and teaching-mode filters.' },
  { title: 'Applications you can track', description: 'Keep your submitted applications and their latest decisions together in your tutor account.' },
  { title: 'A code for every listing', description: 'Unique online and home-tuition codes make opportunities easier to find and discuss.' },
  { title: 'A space for every role', description: 'Parents, tutors and administrators have separate tools and protected access.' },
  { title: 'Clear booking updates', description: 'Follow booking decisions and relevant updates in your account, with application history kept for reference.' },
];

function HowItWorksPage() {
  return (
    <main className="landing-page how-it-works-page">
      <section className="public-page-introduction" aria-labelledby="how-it-works-heading">
        <p className="eyebrow">How it works</p>
        <h1 id="how-it-works-heading">A clear path to your next <span>learning connection.</span></h1>
        <p className="introduction">From a parent's tuition requirements to a confirmed tutor, each step has a clear purpose. Here is how TutorLink brings it together.</p>
      </section>

      <section className="landing-section" aria-labelledby="workflow-heading">
        <div className="section-introduction">
          <h2 id="workflow-heading">One journey, five clear steps.</h2>
          <p>Submit, review, apply, select and confirm. Follow the latest status in your account along the way.</p>
        </div>
        <ol className="workflow-grid">
          {steps.map((step, index) => (
            <li className="workflow-card" key={step.title}>
              <span className="step-number" aria-hidden="true">0{index + 1}</span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="landing-section" aria-labelledby="roles-heading">
        <div className="section-introduction">
          <h2 id="roles-heading">A role for everyone involved.</h2>
          <p>Parents and tutors can create their accounts here. Administrator accounts are set up separately by an authorized operator.</p>
        </div>
        <div className="roles-grid">
          {roles.map((role) => (
            <article className="workflow-card" key={role.title}>
              <h3>{role.title}</h3>
              <p>{role.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section benefits-section" aria-labelledby="benefits-heading">
        <div className="section-introduction">
          <p className="eyebrow">Why TutorLink</p>
          <h2 id="benefits-heading">Less searching.<br />More clarity.</h2>
          <p>A focused set of tools keeps tuition recruitment understandable for everyone involved.</p>
        </div>
        <div className="benefits-grid">
          {benefits.map((benefit) => (
            <article className="benefit-card" key={benefit.title}>
              <h3>{benefit.title}</h3>
              <p>{benefit.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-cta" aria-labelledby="join-heading">
        <div>
          <p className="eyebrow">Take the next step</p>
          <h2 id="join-heading">Your next learning connection starts here.</h2>
          <p>Submit tuition needs or explore your next teaching opportunity.</p>
        </div>
        <div className="welcome-actions">
          <Link className="button" to="/register?role=parent">Find a Tutor</Link>
          <Link className="button button-outline" to="/register?role=tutor">Become a Tutor</Link>
        </div>
      </section>
    </main>
  );
}

export default HowItWorksPage;
