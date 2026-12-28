import WelcomePage from './pages/WelcomePage.jsx';
import HowItWorksPage from './pages/HowItWorksPage.jsx';
import { Link, Route, Routes } from 'react-router-dom';
import SiteHeader from './components/SiteHeader.jsx';
import SiteFooter from './components/SiteFooter.jsx';
import DevelopmentPage from './pages/DevelopmentPage.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';
import AdminRequestDetailsPage from './pages/AdminRequestDetailsPage.jsx';
import TutorDirectoryPage from './pages/TutorDirectoryPage.jsx';
import TutorTuitionDetailsPage from './pages/TutorTuitionDetailsPage.jsx';
import ApplicationFormPage from './pages/ApplicationFormPage.jsx';
import MyApplicationsPage from './pages/MyApplicationsPage.jsx';
import NotificationsPage from './pages/NotificationsPage.jsx';
import ParentRequestsPage from './pages/ParentRequestsPage.jsx';
import ParentRequestFormPage from './pages/ParentRequestFormPage.jsx';
import ParentRequestDetailsPage from './pages/ParentRequestDetailsPage.jsx';
import './App.css';

function App() {
  return (
    <>
      <SiteHeader />
      <div id="main-content" className="page-content" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<WelcomePage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/parent/dashboard" element={<ProtectedRoute role="parent"><ParentRequestsPage dashboard /></ProtectedRoute>} />
          <Route path="/parent/requests" element={<ProtectedRoute role="parent"><ParentRequestsPage /></ProtectedRoute>} />
          <Route path="/parent/requests/new" element={<ProtectedRoute role="parent"><ParentRequestFormPage /></ProtectedRoute>} />
          <Route path="/parent/requests/:id" element={<ProtectedRoute role="parent"><ParentRequestDetailsPage /></ProtectedRoute>} />
          <Route path="/parent/requests/:id/edit" element={<ProtectedRoute role="parent"><ParentRequestFormPage editing /></ProtectedRoute>} />
          <Route path="/tutor/dashboard" element={<ProtectedRoute role="tutor"><TutorDirectoryPage /></ProtectedRoute>} />
          <Route path="/tutor/tuitions/:id" element={<ProtectedRoute role="tutor"><TutorTuitionDetailsPage /></ProtectedRoute>} />
          <Route path="/tutor/tuitions/:id/apply" element={<ProtectedRoute role="tutor"><ApplicationFormPage /></ProtectedRoute>} />
          <Route path="/tutor/applications" element={<ProtectedRoute role="tutor"><MyApplicationsPage /></ProtectedRoute>} />
          <Route path="/tutor/notifications" element={<ProtectedRoute role="tutor"><NotificationsPage /></ProtectedRoute>} />
          <Route path="/admin/dashboard" element={<ProtectedRoute role="admin"><AdminDashboardPage /></ProtectedRoute>} />
          <Route path="/admin/requests" element={<ProtectedRoute role="admin"><AdminDashboardPage management /></ProtectedRoute>} />
          <Route path="/admin/requests/:id" element={<ProtectedRoute role="admin"><AdminRequestDetailsPage /></ProtectedRoute>} />
          {import.meta.env.DEV && <Route path="/dev/connection" element={<DevelopmentPage />} />}
          <Route path="*" element={<main className="session-panel"><h1>Page not found</h1><Link to="/">Return to TutorLink</Link></main>} />
        </Routes>
      </div>
      <SiteFooter />
    </>
  );
}

export default App;
