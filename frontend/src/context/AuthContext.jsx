import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { tokenStore } from '../services/api';

const AuthContext = createContext(null);
const cachedUser = () => { try { return JSON.parse(localStorage.getItem('agrosmart_user')); } catch { return null; } };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(cachedUser);
  const [loading, setLoading] = useState(!!tokenStore.access);

  const persist = (data) => {
    tokenStore.set(data.access_token, data.refresh_token);
    if (data.user) { setUser(data.user); localStorage.setItem('agrosmart_user', JSON.stringify(data.user)); }
    return data;
  };

  useEffect(() => {
    if (!tokenStore.access) { setLoading(false); return; }
    api.get('/auth/me')
      .then(({ data }) => { const u = data.user || data; setUser(u); localStorage.setItem('agrosmart_user', JSON.stringify(u)); })
      .catch(() => { tokenStore.clear(); setUser(null); })
      .finally(() => setLoading(false));
  }, []);

  const login = async (payload) => persist((await api.post('/auth/login', payload)).data);
  const register = async (payload) => persist((await api.post('/auth/register', payload)).data);
  const logout = useCallback(async () => {
    try { if (tokenStore.refresh) await api.post('/auth/logout', { refresh_token: tokenStore.refresh }); } catch { /* clear locally regardless */ }
    tokenStore.clear(); setUser(null);
  }, []);
  const updateUser = (u) => { setUser(u); localStorage.setItem('agrosmart_user', JSON.stringify(u)); };

  return (
    <AuthContext.Provider value={{ user, loading, isAuthenticated: !!user && !!tokenStore.access, login, register, logout, updateUser, setUser: updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}
export const useAuth = () => useContext(AuthContext);
