import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../api';
import { useAuth } from '../AuthContext';

export default function Login() {
  const { org, saveSession } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (org) return <Navigate to="/dashboard" replace />;

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.email || !form.password) return setError('Email and password are required');

    setLoading(true);
    try {
      const res = await api.post('/auth/login', form);
      saveSession(res.data);
      navigate('/dashboard');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={onSubmit}>
        <h2>Organizer Login</h2>
        {error && <div className="error">{error}</div>}

        <label>Email</label>
        <input type="email" name="email" value={form.email} onChange={onChange} />

        <label>Password</label>
        <input type="password" name="password" value={form.password} onChange={onChange} />

        <button className="btn btn-primary btn-block" disabled={loading}>
          {loading ? 'Logging in...' : 'Login'}
        </button>
        <p className="muted">
          New organization? <Link to="/signup">Create an account</Link>
        </p>
      </form>
    </div>
  );
}