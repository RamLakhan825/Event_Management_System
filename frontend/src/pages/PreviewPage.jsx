import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errorMessage } from '../api';
import PageRenderer from '../components/PageRenderer';
import RegistrationForm from '../components/RegistrationForm';

export default function PreviewPage() {
  const { id } = useParams();
  const [event, setEvent] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/events/${id}`)
      .then((res) => {
        const a = res.data.availability;
        // shape the data like the public API does, so the same components work
        setEvent({
          ...res.data,
          registration: {
            state: a.state,
            seatsRemaining: a.seatsRemaining,
            categories: a.categories.map((c) => ({ _id: c._id, name: c.name, remaining: c.remaining })),
          },
        });
      })
      .catch((err) => setError(errorMessage(err)));
  }, [id]);

  if (error) return <div className="error">{error}</div>;
  if (!event) return <p className="center">Loading preview...</p>;

  return (
    <>
      <div className="preview-bar">
        <span>Preview mode{event.status !== 'published' && ' (not published yet)'}</span>
        <Link to={`/events/${id}`}>← Back to editor</Link>
      </div>
      <PageRenderer event={event} registrationSlot={<RegistrationForm event={event} preview />} />
    </>
  );
}