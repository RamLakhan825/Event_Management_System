import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL;

const api = axios.create({ baseURL: API_URL + '/api' });

// attach the token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// if the token expired while logged in, send the user back to login
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && localStorage.getItem('token')) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// "/uploads/abc.png" -> "http://localhost:5000/uploads/abc.png"
export const fileUrl = (path) => (path ? (path.startsWith('http') ? path : API_URL + path) : '');

// pull a readable message out of an axios error
export const errorMessage = (err) => err.response?.data?.message || 'Something went wrong. Please try again.';

export default api;