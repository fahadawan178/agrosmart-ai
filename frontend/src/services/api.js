import axios from 'axios';

export const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/v1';
export const tokenStore = {
  get access() { return localStorage.getItem('agrosmart_access_token'); },
  get refresh() { return localStorage.getItem('agrosmart_refresh_token'); },
  set(access, refresh) {
    if (access) localStorage.setItem('agrosmart_access_token', access);
    if (refresh) localStorage.setItem('agrosmart_refresh_token', refresh);
  },
  clear() {
    localStorage.removeItem('agrosmart_access_token');
    localStorage.removeItem('agrosmart_refresh_token');
    localStorage.removeItem('agrosmart_user');
  },
};

const api = axios.create({ baseURL: API_URL, headers: { 'Content-Type': 'application/json' } });

api.interceptors.request.use((config) => {
  const token = tokenStore.access;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (config.data instanceof FormData) delete config.headers['Content-Type'];
  return config;
});

let refreshing = null;
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const isAuthCall = original?.url?.includes('/auth/login') || original?.url?.includes('/auth/register') || original?.url?.includes('/auth/refresh');
    if (error.response?.status === 401 && original && !original._retry && !isAuthCall && tokenStore.refresh) {
      original._retry = true;
      try {
        refreshing = refreshing || axios.post(`${API_URL}/auth/refresh`, { refresh_token: tokenStore.refresh });
        const { data } = await refreshing;
        refreshing = null;
        tokenStore.set(data.access_token, data.refresh_token);
        original.headers.Authorization = `Bearer ${data.access_token}`;
        return api(original);
      } catch {
        refreshing = null;
        tokenStore.clear();
        if (window.location.pathname !== '/login') window.location.assign('/login');
      }
    }
    return Promise.reject(error);
  }
);

export const downloadBlob = async (url, filename, params) => {
  const res = await api.get(url, { params, responseType: 'blob' });
  const href = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = href; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(href);
};

export default api;
