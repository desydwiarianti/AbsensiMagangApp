import React, { createContext, useContext, useState, ReactNode } from 'react';
import { Alert } from 'react-native';

// ─── Konstanta ────────────────────────────────────────────────────────────────
const BASE_URL = 'http://172.20.10.2:3001';

// ─── Tipe Data ────────────────────────────────────────────────────────────────
interface User {
  id   : string;
  name : string;
  email: string;
}

interface AuthContextType {
  isLoggedIn: boolean;
  user      : User | null;
  token     : string | null;
  login     : (email: string, password: string) => Promise<void>;
  signup    : (name: string, email: string, password: string) => Promise<void>;
  logout    : () => void;
}

// ─── Context ──────────────────────────────────────────────────────────────────
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// ─── Provider ─────────────────────────────────────────────────────────────────
export function AuthProvider({ children }: { children: ReactNode }) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [user,       setUser]       = useState<User | null>(null);
  const [token,      setToken]      = useState<string | null>(null);

  // ── API: Login ───────────────────────────────────────────────────────────────
  const login = async (email: string, password: string) => {
    try {
      const res  = await fetch(`${BASE_URL}/auth/login`, {
        method : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body   : JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        Alert.alert('Login Gagal', data.message ?? 'Terjadi kesalahan');
        return;
      }
      setUser(data.user);
      setToken(data.token);
      setIsLoggedIn(true);
    } catch {
      Alert.alert('Error', 'Tidak bisa terhubung ke server');
    }
  };

  // ── API: Register ────────────────────────────────────────────────────────────
  const signup = async (name: string, email: string, password: string) => {
    try {
      const res  = await fetch(`${BASE_URL}/auth/register`, {
        method : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body   : JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        Alert.alert('Daftar Gagal', data.message ?? 'Terjadi kesalahan');
        return;
      }
      setUser(data.user);
      setToken(data.token);
      setIsLoggedIn(true);
    } catch {
      Alert.alert('Error', 'Tidak bisa terhubung ke server');
    }
  };

  // ── Aksi: Logout ─────────────────────────────────────────────────────────────
  const logout = () => {
    setUser(null);
    setToken(null);
    setIsLoggedIn(false);
  };

  return (
    <AuthContext.Provider value={{ isLoggedIn, user, token, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}