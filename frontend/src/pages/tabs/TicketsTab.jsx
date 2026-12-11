import { useState } from 'react';
import api, { errorMessage } from '../../api';
import { fromLocalInput, toLocalInput } from '../../utils';

export default function TicketsTab({ event, reload }) {
  const registered = Object.fromEntries(event.availability.categories.map((c) => [c._id, c.registered]));
  const toRows = (list) => list.map((c) => ({ _id: c._id, name: c.name, quantity: c.quantity }));

  const [cats, setCats] = useState(toRows(event.ticketCategories));
  const [max, setMax] = useState(event.maxRegistrations);
  const [start, setStart] = useState(toLocalInput(event.registrationStart));
  const [end, setEnd] = useState(toLocalInput(event.registrationEnd));
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const update = (i, key, value) => setCats(cats.map((c, idx) => (idx === i ? { ...c, [key]: value } : c)));
  const total = cats.reduce((sum, c) => sum + (Number(c.quantity) || 0), 0);

  const save = async () => {
    setError(''); setMsg('');
    if (cats.length === 0) return setError('Add at least one ticket category');
    if (cats.some((c) => !c.name.trim() || !(Number(c.quantity) >= 1))) return setError('Each category needs a name and a quantity of 1 or more');
    if (!(Number(max) >= 1)) return setError('Maximum registrations must be 1 or more');
    if (start && end && new Date(start) >= new Date(end)) return setError('Registration start must be before the end');

    setSaving(true);
    try {
      const res = await api.put(`/events/${event._id}/tickets`, {
        ticketCategories: cats.map((c) => ({ ...(c._id ? { _id: c._id } : {}), name: c.name, quantity: Number(c.quantity) })),
        maxRegistrations: Number(max),
        registrationStart: fromLocalInput(start),
        registrationEnd: fromLocalInput(end),
      });
      setCats(toRows(res.data.ticketCategories)); // new categories now have ids
      setMsg('Saved');
      await reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card">
      <h3>Ticket categories</h3>
      <p className="muted">All tickets are free. Categories decide who can register and how many seats each group gets.</p>
      {error && <div className="error">{error}</div>}
      {msg && <div className="success">{msg}</div>}

      {cats.map((c, i) => (
        <div className="builder-item" key={c._id || i}>
          <div className="ticket-row">
            <div>
              <label>Name</label>
              <input value={c.name} onChange={(e) => update(i, 'name', e.target.value)} placeholder="General, Student Pass, VIP..." />
            </div>
            <div>
              <label>Quantity</label>
              <input type="number" min="1" value={c.quantity} onChange={(e) => update(i, 'quantity', e.target.value)} />
            </div>
            <div>
              {c._id && <span className="muted">{registered[c._id] || 0} registered</span>}
              <button
                type="button" className="btn btn-small btn-danger" style={{ marginLeft: 8 }}
                disabled={registered[c._id] > 0}
                onClick={() => setCats(cats.filter((_, idx) => idx !== i))}
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      ))}
      <button type="button" className="btn btn-small" onClick={() => setCats([...cats, { name: '', quantity: 50 }])}>+ Add category</button>

      <h3 style={{ marginTop: 24 }}>Limits and dates</h3>
      <label>Maximum registrations for the whole event</label>
      <input type="number" min="1" value={max} onChange={(e) => setMax(e.target.value)} />
      <p className="muted">Categories add up to {total} seats. Registration stops when either a category or this limit is full.</p>

      <div className="form-row">
        <div>
          <label>Registration opens (optional)</label>
          <input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />
        </div>
        <div>
          <label>Registration closes (optional)</label>
          <input type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} />
        </div>
      </div>

      <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={save} disabled={saving}>
        {saving ? 'Saving...' : 'Save tickets'}
      </button>
    </div>
  );
}