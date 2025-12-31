import React, { useState, useEffect, ReactNode } from 'react';
import { authService, AuthResponse } from '../services/authService';
import AuthContext from './_AuthContextInstance';

interface User {
  id: string;
  email: string;
  name?: string;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Restore session from localStorage
    const accessToken = localStorage.getItem('accessToken');
    const userJson = localStorage.getItem('user');

    if (accessToken && userJson) {
      try {
        const parsed = JSON.parse(userJson);
        setUser(parsed);
      } catch {
        // ignore parse error
      }
    }
    setLoading(false);
  }, []);

  const handleAuthResponse = (response: AuthResponse) => {
    localStorage.setItem('accessToken', response.accessToken);
    localStorage.setItem('refreshToken', response.refreshToken);
    localStorage.setItem('user', JSON.stringify(response.user));
    setUser(response.user);
  };

  const login = async (email: string, password: string) => {
    const response = await authService.login({ email, password });
    handleAuthResponse(response);
  };

  const register = async (email: string, password: string, name?: string) => {
    const response = await authService.register({ email, password, name });
    handleAuthResponse(response);
  };

  const logout = async () => {
    await authService.logout();
    localStorage.removeItem('user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// useAuth moved to contexts/useAuth.tsx
// Keeping this file to only export components to satisfy react-refresh rule
// export function useAuth() {
