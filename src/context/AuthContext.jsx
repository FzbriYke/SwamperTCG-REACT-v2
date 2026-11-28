import { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../services/api';

const AuthContext = createContext(null);
const SESSION_KEY = 'swamper_session';
const TOKEN_KEY = 'swamper_token';

const readSession = () => {
  try {
    if (!localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    return null;
  }
};

const normalizeRole = (role) => String(role || '').trim().toLowerCase();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readSession);

  useEffect(() => {
    const expireSession = () => {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(SESSION_KEY);
      setUser(null);
    };
    window.addEventListener('swamper:auth-expired', expireSession);
    return () => window.removeEventListener('swamper:auth-expired', expireSession);
  }, []);

  const startSession = (response, name = '') => {
    const token = response?.token;
    if (!token) throw new Error('La API no devolvió un token de acceso.');

    const email = response.correo || '';
    const session = {
      id: response.id ?? null,
      name: name || email || 'Usuario',
      email,
      role: normalizeRole(response.rol),
    };

    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    setUser(session);
  };

  const register = async ({ name, email, password }) => {
    try {
      const response = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: {
          nombre: name.trim(),
          correo: email.trim().toLowerCase(),
          password,
        },
      });
      startSession(response, name.trim());
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  };

  const login = async ({ email, password }) => {
    try {
      const response = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: {
          correo: email.trim().toLowerCase(),
          password,
        },
      });
      startSession(response);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, register, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
