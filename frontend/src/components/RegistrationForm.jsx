import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../api';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9]{7,15}$/;
const INPUT_TYPES = { text: 'text', email: 'email', phone: 'tel', number: 'number', date: 'date' };
const STATE_MESSAGES = {
  closed: 'Registrations are closed.',
  not_started: 'Registrations have not started yet.',
  ended: 'The registration period has ended.',
  sold_out: 'Sorry, this event is sold out.',
};

export default function RegistrationForm({ event, preview = false }) {
  const navigate = useNavigate();
  const { registration, formFields } = event;
  const [values, setValues] = useState({});
  const [ticketId, setTicketId] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  const notice = STATE_MESSAGES[registration.state];
  if (notice && !preview) return <div className="notice">{notice}</div>;

  const setValue = (key, v) => setValues((prev) => ({ ...prev, [key]: v }));
  const toggleCheckbox = (key, option) => {
    const current = values[key] || [];
    setValue(key, current.includes(option) ? current.filter((o) => o !== option) : [...current, option]);
  };

  // same rules as the server, for instant feedback (the server still re-checks everything)
  const validate = () => {
    const e = {};
    if (!ticketId) e.ticket = 'Please choose a ticket category';
    for (const f of formFields) {
      const v = values[f.key];
      const empty = v === undefined || v === '' || (Array.isArray(v) && v.length === 0);
      if (empty) {
        if (f.required) e[f.key] = `${f.label} is required`;
        continue;
      }
      if (f.fieldType === 'email' && !EMAIL_RE.test(String(v).trim())) e[f.key] = 'Enter a valid email';
      else if (f.fieldType === 'phone' && !PHONE_RE.test(String(v).replace(/[\s-]/g, ''))) e[f.key] = 'Enter a valid phone number';
      else if (f.fieldType === 'number') {
        const n = Number(v);
        if (Number.isNaN(n)) e[f.key] = 'Enter a number';
        else if (f.min != null && n < f.min) e[f.key] = `Must be at least ${f.min}`;
        else if (f.max != null && n > f.max) e[f.key] = `Must be at most ${f.max}`;
      } else if (f.fieldType === 'text' || f.fieldType === 'textarea') {
        if (f.min && String(v).trim().length < f.min) e[f.key] = `Must be at least ${f.min} characters`;
        else if (f.max && String(v).trim().length > f.max) e[f.key] = `Must be at most ${f.max} characters`;
      }
    }
    return e;
  };

  const onSubmit = async (ev) => {
    ev.preventDefault();
    if (preview) return;
    setServerError('');
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;

    setLoading(true);
    try {
      const res = await api.post(`/public/events/${event.slug}/register`, { ticketCategoryId: ticketId, data: values });
      navigate(`/registration/${res.data.registrationId}`);
    } catch (err) {
      setErrors(err.response?.data?.errors || {});
      setServerError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const renderField = (f) => {
    const v = values[f.key];
    if (f.fieldType === 'textarea') {
      return <textarea rows="3" value={v || ''} onChange={(e) => setValue(f.key, e.target.value)} />;
    }
    if (f.fieldType === 'dropdown') {
      return (
        <select value={v || ''} onChange={(e) => setValue(f.key, e.target.value)}>
          <option value="">Select...</option>
          {f.options.map((o) => <option key={o}>{o}</option>)}
        </select>
      );
    }
    if (f.fieldType === 'radio') {
      return f.options.map((o) => (
        <label key={o} className="opt">
          <input type="radio" name={f.key} checked={v === o} onChange={() => setValue(f.key, o)} /> {o}
        </label>
      ));
    }
    if (f.fieldType === 'checkbox') {
      return f.options.map((o) => (
        <label key={o} className="opt">
          <input type="checkbox" checked={(v || []).includes(o)} onChange={() => toggleCheckbox(f.key, o)} /> {o}
        </label>
      ));
    }
    return <input type={INPUT_TYPES[f.fieldType]} value={v || ''} onChange={(e) => setValue(f.key, e.target.value)} />;
  };

  return (
    <form className="reg-box" onSubmit={onSubmit} noValidate>
      {preview && <div className="notice">Preview only: the form cannot be submitted here.{notice && ` (${notice})`}</div>}
      <p><strong>{registration.seatsRemaining}</strong> seats remaining</p>

      <label>Ticket category *</label>
      {registration.categories.map((c) => (
        <label key={c._id} className={`ticket ${c.remaining < 1 ? 'disabled' : ''}`}>
          <input type="radio" name="ticket" disabled={c.remaining < 1} checked={ticketId === c._id} onChange={() => setTicketId(c._id)} />
          <span>{c.name}</span>
          <span className="lp-sub">{c.remaining < 1 ? 'Sold out' : `${c.remaining} left`}</span>
        </label>
      ))}
      {errors.ticket && <div className="field-error">{errors.ticket}</div>}

      {formFields.map((f) => (
        <div key={f.key}>
          <label>{f.label}{f.required && ' *'}</label>
          {renderField(f)}
          {errors[f.key] && <div className="field-error">{errors[f.key]}</div>}
        </div>
      ))}

      {serverError && <div className="error">{serverError}</div>}
      <button className="btn btn-primary btn-block" style={{ background: 'var(--lp-primary)', borderColor: 'var(--lp-primary)' }} disabled={loading}>
        {loading ? 'Registering...' : 'Register'}
      </button>
    </form>
  );
}