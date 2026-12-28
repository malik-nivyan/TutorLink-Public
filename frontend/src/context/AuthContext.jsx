import { createContext, useContext, useEffect, useState } from 'react';
import { getCurrentUser, loginAccount, logoutAccount } from '../services/api.js';

const AuthContext = createContext(null);

export function dashboardPath(role) {
  return { parent: '/parent/dashboard', tutor: '/tutor/dashboard', admin: '/admin/dashboard' }[role] || '/login';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState('');

  async function restoreSession(signal) {
    setLoading(true);
    setSessionError('');
    try {
      const data = await getCurrentUser(signal);
      if (!signal?.aborted) setUser(data.user);
    } catch (error) {
      if (signal?.aborted) return;
      if (error.status === 401) setUser(null);
      else setSessionError('Unable to check your session. Please retry.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    restoreSession(controller.signal);
    // Ignore an old response after unmount or React StrictMode's development retry.
    return () => controller.abort();
  }, []);

  async function login(credentials) {
    const data = await loginAccount(credentials);
    setUser(data.user);
    setSessionError('');
    return data.user;
  }

  async function logout() {
    // Keep the visible session if logout fails, so the user can retry clearing the cookie.
    await logoutAccount();
    setUser(null);
    setSessionError('');
  }

  return (
    <AuthContext.Provider value={{ user, loading, sessionError, restoreSession, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
