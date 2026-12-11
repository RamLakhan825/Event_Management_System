import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../api';

const CATEGORIES = ['Conference', 'Workshop', 'Hackathon', 'Meetup', 'Webinar', 'Cultural', 'Sports', 'Other'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_SIZE = 2 * 1024 * 1024;

export default function CreateEvent() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    name: '', description: '', category: 'Conference', mode: 'offline', venue: '',
    date: '', startTime: '', endTime: '',
    organizerName: '', organizerEmail: '', contactEmail: '', contactPhone: '',
  });
  const [banner, setBanner] = useState(null);
  const [logo, setLogo] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const validateStep1 = () => {
    if (!form.name.trim()) return 'Event name is required';
    if (!form.description.trim()) return 'Description is required';
    if (!form.date) return 'Event date is required';
    if (form.mode === 'offline' && !form.venue.trim()) return 'Venue is required for offline events';
    if (form.startTime && form.endTime && form.endTime <= form.startTime) return 'End time must be after start time';
    return '';
  };

  const validateStep2 = () => {
    if (form.organizerEmail && !EMAIL_RE.test(form.organizerEmail)) return 'Organizer email is not valid';
    if (form.contactEmail && !EMAIL_RE.test(form.contactEmail)) return 'Contact email is not valid';
    if (banner && banner.size > MAX_SIZE) return 'Banner must be under 2 MB';
    if (logo && logo.size > MAX_SIZE) return 'Logo must be under 2 MB';
    return '';
  };

  const next = () => {
    const problem = validateStep1();
    if (problem) return setError(problem);
    setError('');
    setStep(2);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (step === 1) return next(); // pressing Enter on step 1 just moves forward

    const problem = validateStep1() || validateStep2();
    if (problem) return setError(problem);
    setError('');

    const data = new FormData();
    Object.entries(form).forEach(([key, value]) => value && data.append(key, value));
    if (banner) data.append('banner', banner);
    if (logo) data.append('logo', logo);

    setLoading(true);
    try {
      const res = await api.post('/events', data);
      navigate(`/events/${res.data._id}`); // go straight to the manage page
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="card" onSubmit={onSubmit} style={{ maxWidth: 720, margin: '0 auto' }}>
      <h2>Create Event</h2>
      <div className="steps">
        <span className={step === 1 ? 'step active' : 'step'}>1. Event details</span>
        <span className={step === 2 ? 'step active' : 'step'}>2. Organizer & media</span>
      </div>

      {error && <div className="error">{error}</div>}

      {step === 1 && (
        <>
          <label>Event name *</label>
          <input name="name" value={form.name} onChange={onChange} />

          <label>Description *</label>
          <textarea name="description" rows="4" value={form.description} onChange={onChange} />

          <div className="form-row">
            <div>
              <label>Category</label>
              <select name="category" value={form.category} onChange={onChange}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label>Mode</label>
              <select name="mode" value={form.mode} onChange={onChange}>
                <option value="offline">Offline</option>
                <option value="online">Online</option>
              </select>
            </div>
          </div>

          <label>{form.mode === 'online' ? 'Platform / meeting link' : 'Venue / location *'}</label>
          <input name="venue" value={form.venue} onChange={onChange} />

          <div className="form-row three">
            <div>
              <label>Date *</label>
              <input type="date" name="date" value={form.date} onChange={onChange} />
            </div>
            <div>
              <label>Start time</label>
              <input type="time" name="startTime" value={form.startTime} onChange={onChange} />
            </div>
            <div>
              <label>End time</label>
              <input type="time" name="endTime" value={form.endTime} onChange={onChange} />
            </div>
          </div>

          <button type="button" className="btn btn-primary btn-block" onClick={next}>Next</button>
        </>
      )}

      {step === 2 && (
        <>
          <label>Organizer name</label>
          <input name="organizerName" value={form.organizerName} onChange={onChange} />

          <div className="form-row">
            <div>
              <label>Organizer email</label>
              <input type="email" name="organizerEmail" value={form.organizerEmail} onChange={onChange} />
            </div>
            <div>
              <label>Contact email</label>
              <input type="email" name="contactEmail" value={form.contactEmail} onChange={onChange} />
            </div>
          </div>

          <label>Contact phone</label>
          <input name="contactPhone" value={form.contactPhone} onChange={onChange} />

          <label>Event banner (optional, max 2 MB)</label>
          <input type="file" accept="image/*" onChange={(e) => setBanner(e.target.files[0])} />

          <label>Event logo (optional, max 2 MB)</label>
          <input type="file" accept="image/*" onChange={(e) => setLogo(e.target.files[0])} />

          <div className="actions">
            <button type="button" className="btn" onClick={() => { setError(''); setStep(1); }}>Back</button>
            <button className="btn btn-primary" disabled={loading}>
              {loading ? 'Creating...' : 'Create event'}
            </button>
          </div>
        </>
      )}
    </form>
  );
}