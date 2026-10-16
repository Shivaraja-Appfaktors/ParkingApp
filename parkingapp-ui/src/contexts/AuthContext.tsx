'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

const TOKEN_KEY = 'auth_token';

interface User {
  id: string;
  email: string;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem(TOKEN_KEY);
    if (stored) {
      setToken(stored);
      // Decode email from JWT payload (base64); fall back gracefully
      try {
        const payload = JSON.parse(atob(stored.split('.')[1]));
        setUser({ id: payload.sub ?? 'current', email: payload.email ?? '' });
      } catch {
        setUser({ id: 'current', email: '' });
      }
    }
    setIsLoading(false);
  }, []);

  const login = async (email: string, password: string): Promise<void> => {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!response.ok) {
      const msg = await response.text().catch(() => 'Login failed');
      throw new Error(msg);
    }
    const data = await response.json();
    const jwt: string = data.token ?? data.accessToken ?? data.access_token;
    if (!jwt) throw new Error('No token in response');
    localStorage.setItem(TOKEN_KEY, jwt);
    setToken(jwt);
    try {
      const payload = JSON.parse(atob(jwt.split('.')[1]));
      setUser({ id: payload.sub ?? 'current', email: payload.email ?? email });
    } catch {
      setUser({ id: 'current', email });
    }
  };

  const logout = (): void => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, isAuthenticated: !!token, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
