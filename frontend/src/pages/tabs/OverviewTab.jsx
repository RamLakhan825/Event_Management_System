import { useEffect, useState } from 'react';
import api, { errorMessage, fileUrl } from '../../api';
import { CATEGORIES } from '../../utils';

const STATE_LABEL = {
  open: 'Open', closed: 'Closed by organizer', not_started: 'Not started yet', ended: 'Ended', sold_out: 'Sold out',
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function OverviewTab({ event, reload }) {
  const [stats, setStats] = useState(null);
  const [form, setForm] = useState({
    name: event.name, description: event.description, category: event.category, mode: event.mode,
    venue: event.venue || '', date: event.date.slice(0, 10),
    startTime: event.startTime || '', endTime: event.endTime || '',
    organizerName: event.organizerName || '', organizerEmail: event.organizerEmail || '',
    contactEmail: event.contactEmail || '', contactPhone: event.contactPhone || '',
  });
  const [banner, setBanner] = useState(null);
  const [logo, setLogo] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get(`/events/${event._id}/stats`).then((r) => setStats(r.data)).catch(() => {});
  }, [event._id]);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const categories = CATEGORIES.includes(form.category) ? CATEGORIES : [form.category, ...CATEGORIES];

  const onSave = async (e) => {
    e.preventDefault();
    setError(''); setMsg('');
    if (!form.name.trim() || !form.description.trim() || !form.date) return setError('Name, description and date are required');
    if (form.mode === 'offline' && !form.venue.trim()) return setError('Venue is required for offline events');
    if (form.startTime && form.endTime && form.endTime <= form.startTime) return setError('End time must be after start time');
    if (form.organizerEmail && !EMAIL_RE.test(form.organizerEmail)) return setError('Organizer email is not valid');
    if (form.contactEmail && !EMAIL_RE.test(form.contactEmail)) return setError('Contact email is not valid');
    if ((banner && banner.size > 2097152) || (logo && logo.size > 2097152)) return setError('Images must be under 2 MB');

    const data = new FormData();
    Object.entries(form).forEach(([k, v]) => data.append(k, v));
    if (banner) data.append('banner', banner);
    if (logo) data.append('logo', logo);

    setSaving(true);
    try {
      await api.put(`/events/${event._id}`, data);
      setMsg('Details saved');
      setBanner(null); setLogo(null);
      await reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const maxCount = stats ? Math.max(...stats.overTime.map((d) => d.count), 1) : 1;

  return (
    <>
      {stats && (
        <>
          <div className="grid">
            <div className="card stat"><div className="stat-num">{stats.totalRegistrations}</div>Registrations</div>
            <div className="card stat"><div className="stat-num">{stats.seatsRemaining}</div>Seats remaining (of {stats.maxRegistrations})</div>
            <div className="card stat"><div className="stat-num" style={{ fontSize: 20 }}>{STATE_LABEL[stats.registrationState]}</div>Registration status</div>
          </div>

          <div className="grid two-col" style={{ marginTop: 16 }}>
            <div className="card">
              <h3>By ticket category</h3>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Category</th><th>Registered</th><th>Capacity</th><th>Left</th></tr></thead>
                  <tbody>
                    {stats.perCategory.map((c) => (
                      <tr key={c._id}><td>{c.name}</td><td>{c.registered}</td><td>{c.quantity}</td><td>{c.remaining}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="card">
              <h3>Registrations over time</h3>
              {stats.overTime.length === 0 ? <p className="muted">No registrations yet.</p> : (
                stats.overTime.map((d) => (
                  <div className="bar-row" key={d.date}>
                    <span style={{ width: 90 }}>{d.date}</span>
                    <div className="bar" style={{ width: `${(d.count / maxCount) * 60}%` }} />
                    <span>{d.count}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}

      <form className="card" style={{ marginTop: 16 }} onSubmit={onSave}>
        <h3>Event details</h3>
        {error && <div className="error">{error}</div>}
        {msg && <div className="success">{msg}</div>}

        <label>Event name *</label>
        <input name="name" value={form.name} onChange={onChange} />
        <label>Description *</label>
        <textarea name="description" rows="4" value={form.description} onChange={onChange} />

        <div className="form-row">
          <div>
            <label>Category</label>
            <select name="category" value={form.category} onChange={onChange}>
              {categories.map((c) => <option key={c}>{c}</option>)}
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
          <div><label>Date *</label><input type="date" name="date" value={form.date} onChange={onChange} /></div>
          <div><label>Start time</label><input type="time" name="startTime" value={form.startTime} onChange={onChange} /></div>
          <div><label>End time</label><input type="time" name="endTime" value={form.endTime} onChange={onChange} /></div>
        </div>

        <label>Organizer name</label>
        <input name="organizerName" value={form.organizerName} onChange={onChange} />
        <div className="form-row">
          <div><label>Organizer email</label><input name="organizerEmail" value={form.organizerEmail} onChange={onChange} /></div>
          <div><label>Contact email</label><input name="contactEmail" value={form.contactEmail} onChange={onChange} /></div>
        </div>
        <label>Contact phone</label>
        <input name="contactPhone" value={form.contactPhone} onChange={onChange} />

        <div className="form-row">
          <div>
            <label>Banner</label>
            {event.banner && <img src={fileUrl(event.banner)} alt="" className="thumb" />}
            <input type="file" accept="image/*" onChange={(e) => setBanner(e.target.files[0])} />
          </div>
          <div>
            <label>Logo</label>
            {event.logo && <img src={fileUrl(event.logo)} alt="" className="thumb" />}
            <input type="file" accept="image/*" onChange={(e) => setLogo(e.target.files[0])} />
          </div>
        </div>

        <button className="btn btn-primary" style={{ marginTop: 16 }} disabled={saving}>
          {saving ? 'Saving...' : 'Save details'}
        </button>
      </form>
    </>
  );
}