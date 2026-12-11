import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../api';
import StatusBadge from '../components/StatusBadge';
import OverviewTab from './tabs/OverviewTab';
import ParticipantsTab from './tabs/ParticipantsTab';
import TicketsTab from './tabs/TicketsTab';
import FormTab from './tabs/FormTab';
import LandingTab from './tabs/LandingTab';

const TABS = [
  ['overview', 'Overview'],
  ['participants', 'Participants'],
  ['tickets', 'Tickets'],
  ['form', 'Registration form'],
  ['landing', 'Landing page'],
];

export default function ManageEvent() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [tab, setTab] = useState('overview');
  const [copied, setCopied] = useState(false);

  const load = useCallback(
    () => api.get(`/events/${id}`).then((r) => setEvent(r.data)).catch((e) => setError(errorMessage(e))),
    [id]
  );
  useEffect(() => { load(); }, [load]);

  const act = async (action, confirmText) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setActionError('');
    try {
      await api.patch(`/events/${id}/status`, { action });
      await load();
    } catch (e) {
      setActionError(errorMessage(e));
    }
  };

  const remove = async () => {
    if (!window.confirm('Delete this event and ALL its registrations? This cannot be undone.')) return;
    try {
      await api.delete(`/events/${id}`);
      navigate('/events');
    } catch (e) {
      setActionError(errorMessage(e));
    }
  };

  if (error) return <div className="error">{error}</div>;
  if (!event) return <p className="center">Loading event...</p>;

  const publicUrl = `${window.location.origin}/event/${event.slug}`;
  const cancelled = event.status === 'cancelled';

  const copyLink = () => {
    navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>{event.name} <StatusBadge status={event.status} /></h2>
          {event.registrationsClosed && <span className="badge badge-unpublished">registrations closed</span>}
        </div>
        <div className="toolbar">
          <Link to={`/events/${id}/preview`} target="_blank" className="btn">Preview</Link>
          {!cancelled && (
            event.status === 'published' ? (
              <button className="btn" onClick={() => act('unpublish')}>Unpublish</button>
            ) : (
              <button className="btn btn-primary" onClick={() => act('publish')}>Publish</button>
            )
          )}
          {!cancelled && (
            <button className="btn" onClick={() => act(event.registrationsClosed ? 'open' : 'close')}>
              {event.registrationsClosed ? 'Re-open registrations' : 'Close registrations'}
            </button>
          )}
          {!cancelled && (
            <button className="btn btn-danger" onClick={() => act('cancel', 'Cancel this event? It will be taken offline and cannot be published again.')}>
              Cancel event
            </button>
          )}
          <button className="btn btn-danger" onClick={remove}>Delete</button>
        </div>
      </div>

      {actionError && <div className="error">{actionError}</div>}
      {cancelled && <div className="notice">This event is cancelled and no longer visible to the public.</div>}

      {event.status === 'published' && (
        <div className="card toolbar" style={{ marginBottom: 12 }}>
          <span className="muted">Public link:</span>
          <a href={publicUrl} target="_blank" rel="noreferrer">{publicUrl}</a>
          <button className="btn btn-small" onClick={copyLink}>{copied ? 'Copied!' : 'Copy'}</button>
        </div>
      )}

      <div className="tabs">
        {TABS.map(([key, label]) => (
          <button key={key} className={tab === key ? 'tab active' : 'tab'} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>

      {tab === 'overview' && <OverviewTab event={event} reload={load} />}
      {tab === 'participants' && <ParticipantsTab event={event} />}
      {tab === 'tickets' && <TicketsTab event={event} reload={load} />}
      {tab === 'form' && <FormTab event={event} reload={load} />}
      {tab === 'landing' && <LandingTab event={event} reload={load} />}
    </>
  );
}