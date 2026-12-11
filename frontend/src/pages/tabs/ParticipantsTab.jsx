import { useCallback, useEffect, useState } from 'react';
import api, { errorMessage } from '../../api';
import { formatDateTime } from '../../utils';

const show = (v) => (Array.isArray(v) ? v.join(', ') : v === undefined || v === null || v === '' ? '-' : String(v));

export default function ParticipantsTab({ event }) {
  const empty = { search: '', ticket: '', from: '', to: '' };
  const [filters, setFilters] = useState(empty);
  const [applied, setApplied] = useState(empty);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  const params = useCallback(() => {
    const p = {};
    Object.entries(applied).forEach(([k, v]) => { if (v) p[k] = v; });
    return p;
  }, [applied]);

  useEffect(() => {
    setLoading(true);
    api
      .get(`/events/${event._id}/registrations`, { params: { ...params(), page, limit: 15 } })
      .then((r) => { setResult(r.data); setError(''); })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [event._id, page, params]);

  const apply = (e) => { e.preventDefault(); setPage(1); setApplied(filters); };
  const reset = () => { setFilters(empty); setApplied(empty); setPage(1); };

  const exportCsv = async () => {
    try {
      const res = await api.get(`/events/${event._id}/registrations/export`, { params: params(), responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${event.slug}-participants.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const detailRows = selected
    ? [
        ['Registration ID', selected.registrationId],
        ['Ticket', selected.ticketCategoryName],
        ['Registered', formatDateTime(selected.createdAt)],
        ...event.formFields.map((f) => [f.label, selected.data?.[f.key]]),
        // answers to fields that were removed from the form later
        ...Object.keys(selected.data || {})
          .filter((k) => !event.formFields.some((f) => f.key === k))
          .map((k) => [k, selected.data[k]]),
      ]
    : [];

  return (
    <div className="card">
      <form className="toolbar" onSubmit={apply} style={{ alignItems: 'flex-end' }}>
        <div style={{ flex: 1, minWidth: 180 }}>
          <label>Search</label>
          <input placeholder="Name, email or phone" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
        </div>
        <div>
          <label>Ticket</label>
          <select value={filters.ticket} onChange={(e) => setFilters({ ...filters, ticket: e.target.value })}>
            <option value="">All</option>
            {event.availability.categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        </div>
        <div><label>From</label><input type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} /></div>
        <div><label>To</label><input type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} /></div>
        <button className="btn btn-primary">Apply</button>
        <button type="button" className="btn" onClick={reset}>Reset</button>
        <button type="button" className="btn" onClick={exportCsv}>Export CSV</button>
      </form>

      {error && <div className="error">{error}</div>}
      {loading && !result && <p className="center">Loading participants...</p>}

      {result && (
        <>
          <p className="muted">{result.total} participant(s)</p>
          {result.items.length === 0 ? (
            <p className="center muted">No participants found.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Reg ID</th><th>Name</th><th>Email</th><th>Phone</th><th>Ticket</th><th>Registered</th></tr></thead>
                <tbody>
                  {result.items.map((r) => (
                    <tr key={r._id} className="clickable" onClick={() => setSelected(r)}>
                      <td>{r.registrationId}</td><td>{r.name || '-'}</td><td>{r.email || '-'}</td>
                      <td>{r.phone || '-'}</td><td>{r.ticketCategoryName}</td><td>{formatDateTime(r.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="toolbar" style={{ marginTop: 12 }}>
            <button className="btn btn-small" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span className="muted">Page {result.page} of {Math.max(result.pages, 1)}</span>
            <button className="btn btn-small" disabled={page >= result.pages} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </>
      )}

      {selected && (
        <div className="modal-overlay" onClick={() => setSelected(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Participant details</h3>
            {detailRows.map(([label, value]) => (
              <div key={label} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                <div className="muted">{label}</div>
                <div>{show(value)}</div>
              </div>
            ))}
            <button className="btn" style={{ marginTop: 16 }} onClick={() => setSelected(null)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}