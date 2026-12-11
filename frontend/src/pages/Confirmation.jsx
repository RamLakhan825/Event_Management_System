import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api, { errorMessage } from '../api';
import { formatEventDate } from '../utils';

export default function Confirmation() {
  const { registrationId } = useParams();
  const [reg, setReg] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/public/registrations/${registrationId}`).then((r) => setReg(r.data)).catch((e) => setError(errorMessage(e)));
  }, [registrationId]);

  if (error) return <div className="center"><div className="error">{error}</div></div>;
  if (!reg) return <p className="center">Loading...</p>;

  return (
    <div className="auth-page">
      <div className="card auth-card center">
        <h2>🎉 Registration confirmed</h2>
        <p className="muted">Keep your registration ID safe.</p>
        <div className="reg-id">{reg.registrationId}</div>
        <p><strong>{reg.name}</strong><br />Ticket: {reg.ticket}</p>
        <hr />
        <p>
          <strong>{reg.event.name}</strong><br />
          {formatEventDate(reg.event.date)} {reg.event.startTime}<br />
          {reg.event.mode === 'online' ? 'Online' : reg.event.venue}
        </p>
        <button className="btn" onClick={() => window.print()}>Print</button>
      </div>
    </div>
  );
}