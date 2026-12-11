import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../api';
import { useAuth } from '../AuthContext';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9]{7,15}$/;

export default function Signup() {
  const { org, saveSession } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', description: '' });
  const [logo, setLogo] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (org) return <Navigate to="/dashboard" replace />;

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const validate = () => {
    if (!form.name.trim()) return 'Organization name is required';
    if (!EMAIL_RE.test(form.email)) return 'Enter a valid email';
    if (!PHONE_RE.test(form.phone.replace(/[\s-]/g, ''))) return 'Enter a valid phone number (7-15 digits)';
    if (form.password.length < 6) return 'Password must be at least 6 characters';
    if (logo && logo.size > 2 * 1024 * 1024) return 'Logo must be under 2 MB';
    return '';
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const problem = validate();
    if (problem) return setError(problem);
    setError('');

    const data = new FormData();
    Object.entries(form).forEach(([key, value]) => data.append(key, value));
    if (logo) data.append('logo', logo);

    setLoading(true);
    try {
      const res = await api.post('/auth/register', data);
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
        <h2>Create Organization Account</h2>
        {error && <div className="error">{error}</div>}

        <label>Organization name</label>
        <input name="name" value={form.name} onChange={onChange} />

        <label>Email</label>
        <input type="email" name="email" value={form.email} onChange={onChange} />

        <label>Phone</label>
        <input name="phone" value={form.phone} onChange={onChange} />

        <label>Password</label>
        <input type="password" name="password" value={form.password} onChange={onChange} />

        <label>Description</label>
        <textarea name="description" rows="3" value={form.description} onChange={onChange} />

        <label>Logo (optional)</label>
        <input type="file" accept="image/*" onChange={(e) => setLogo(e.target.files[0])} />

        <button className="btn btn-primary btn-block" disabled={loading}>
          {loading ? 'Creating account...' : 'Sign up'}
        </button>
        <p className="muted">
          Already have an account? <Link to="/login">Login</Link>
        </p>
      </form>
    </div>
  );
}