import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../api';
import { useAuth } from '../AuthContext';
import StatusBadge from '../components/StatusBadge';
import { formatDateTime, formatEventDate } from '../utils';

function EventList({ title, events, emptyText }) {
  return (
    <div className="card">
      <h3>{title}</h3>
      {events.length === 0 ? (
        <p className="muted">{emptyText}</p>
      ) : (
        events.slice(0, 5).map((e) => (
          <Link to={`/events/${e._id}`} key={e._id} className="list-row">
            <div>
              <strong>{e.name}</strong>
              <div className="muted">{formatEventDate(e.date)}</div>
            </div>
            <StatusBadge status={e.status} />
          </Link>
        ))
      )}
    </div>
  );
}

export default function Dashboard() {
  const { org } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => setError(errorMessage(err)));
  }, []);

  if (error) return <div className="error">{error}</div>;
  if (!data) return <p className="center">Loading dashboard...</p>;

  return (
    <>
      <div className="page-header">
        <h2>Welcome, {org.name}</h2>
        <Link to="/events/new" className="btn btn-primary">+ Create Event</Link>
      </div>

      <div className="grid">
        <div className="card stat"><div className="stat-num">{data.totalEvents}</div>Total events</div>
        <div className="card stat"><div className="stat-num">{data.activeEvents}</div>Active events</div>
        <div className="card stat"><div className="stat-num">{data.totalRegistrations}</div>Total registrations</div>
      </div>

      <div className="grid two-col" style={{ marginTop: 16 }}>
        <EventList title="Upcoming events" events={data.upcomingEvents} emptyText="No upcoming events. Create one to get started." />
        <EventList title="Past events" events={data.pastEvents} emptyText="No past events yet." />
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>Recent registrations</h3>
        {data.recentRegistrations.length === 0 ? (
          <p className="muted">No registrations yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Name</th><th>Event</th><th>Ticket</th><th>Registered</th></tr>
              </thead>
              <tbody>
                {data.recentRegistrations.map((r) => (
                  <tr key={r._id}>
                    <td>{r.name || r.email}</td>
                    <td>{r.event?.name}</td>
                    <td>{r.ticketCategoryName}</td>
                    <td>{formatDateTime(r.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}