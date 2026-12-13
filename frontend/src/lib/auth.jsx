import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, setToken, getToken } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('ticketvault_user');
      if (getToken() && raw) setUser(JSON.parse(raw));
    } catch {
    }
    setBooting(false);
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAdmin: user?.role === 'admin',
      async login(payload) {
        const res = await api.login(payload);
        setToken(res.token);
        localStorage.setItem('ticketvault_user', JSON.stringify(res.user));
        setUser(res.user);
        return res.user;
      },
      async register(payload) {
        const res = await api.register(payload);
        setToken(res.token);
        localStorage.setItem('ticketvault_user', JSON.stringify(res.user));
        setUser(res.user);
        return res.user;
      },
      logout() {
        setToken(null);
        localStorage.removeItem('ticketvault_user');
        setUser(null);
      }
    }),
    [user]
  );

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" />
      </div>
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}