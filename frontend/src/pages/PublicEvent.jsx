import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api, { errorMessage } from '../api';
import PageRenderer from '../components/PageRenderer';
import RegistrationForm from '../components/RegistrationForm';

export default function PublicEvent() {
  const { slug } = useParams();
  const [event, setEvent] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/public/events/${slug}`)
      .then((res) => {
        setEvent(res.data);
        document.title = res.data.name;
      })
      .catch((err) => (err.response?.status === 404 ? setNotFound(true) : setError(errorMessage(err))));
  }, [slug]);

  if (notFound) return <div className="center"><h2>Event not found</h2><p className="muted">This event does not exist or is not published.</p></div>;
  if (error) return <div className="error">{error}</div>;
  if (!event) return <p className="center">Loading event...</p>;

  return <PageRenderer event={event} registrationSlot={<RegistrationForm event={event} />} />;
}