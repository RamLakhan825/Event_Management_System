import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../api';
import StatusBadge from '../components/StatusBadge';
import { formatEventDate } from '../utils';

export default function Events() {
  const [events, setEvents] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/events')
      .then((res) => setEvents(res.data))
      .catch((err) => setError(errorMessage(err)));
  }, []);

  if (error) return <div className="error">{error}</div>;
  if (!events) return <p className="center">Loading events...</p>;

  return (
    <>
      <div className="page-header">
        <h2>My Events</h2>
        <Link to="/events/new" className="btn btn-primary">+ Create Event</Link>
      </div>

      {events.length === 0 ? (
        <div className="card center">
          <p>You have not created any events yet.</p>
          <Link to="/events/new" className="btn btn-primary">Create your first event</Link>
        </div>
      ) : (
        <div className="card">
          {events.map((e) => (
            <Link to={`/events/${e._id}`} key={e._id} className="list-row">
              <div>
                <strong>{e.name}</strong>
                <div className="muted">
                  {formatEventDate(e.date)} · {e.mode === 'online' ? 'Online' : e.venue || 'Offline'} · {e.category}
                </div>
              </div>
              <StatusBadge status={e.status} />
            </Link>
          ))}
        </div>
      )}
    </>
  );
}