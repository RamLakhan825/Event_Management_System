import { createContext, useContext, useEffect, useState } from 'react';
import api from './api';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [org, setOrg] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem('token'));

  // on page refresh: if a token exists, ask the server who we are
  useEffect(() => {
    if (!localStorage.getItem('token')) return;
    api
      .get('/auth/me')
      .then((res) => setOrg(res.data.organization))
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setLoading(false));
  }, []);

  const saveSession = (data) => {
    localStorage.setItem('token', data.token);
    setOrg(data.organization);
  };

  const logout = () => {
    localStorage.removeItem('token');
    setOrg(null);
  };

  return <AuthContext.Provider value={{ org, loading, saveSession, logout }}>{children}</AuthContext.Provider>;
}