import { createContext, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/gridApi';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem('smartgrid_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('smartgrid_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('smartgrid_token')));

  useEffect(() => {
    let active = true;
    async function verifySession() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await authApi.me();
        if (active && res?.user) {
          setUser(res.user);
          localStorage.setItem('smartgrid_user', JSON.stringify(res.user));
        }
      } catch {
        if (active) {
          setToken(null);
          setUser(null);
          localStorage.removeItem('smartgrid_token');
          localStorage.removeItem('smartgrid_user');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    verifySession();
    return () => {
      active = false;
    };
  }, [token]);

  const persistAuth = (data) => {
    localStorage.setItem('smartgrid_token', data.token);
    localStorage.setItem('smartgrid_user', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
  };

  const login = async (credentials) => {
    const data = await authApi.login(credentials);
    persistAuth(data);
    return data;
  };

  const register = async (payload) => {
    const data = await authApi.register(payload);
    persistAuth(data);
    return data;
  };

  const logout = () => {
    localStorage.removeItem('smartgrid_token');
    localStorage.removeItem('smartgrid_user');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
