import BackendStatus from '../components/BackendStatus.jsx';

function DevelopmentPage() {
  return (
    <main className="dashboard-page">
      <p className="eyebrow">Local development utility</p><h1>Connection check</h1>
      <section className="connection-card"><div><h2>Frontend and backend</h2><p>Check that this Vite development session can reach Express.</p></div><BackendStatus /></section>
    </main>
  );
}

export default DevelopmentPage;
