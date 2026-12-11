import { fileUrl } from '../api';
import { formatEventDate, isDark, safeLink } from '../utils';

const LIST_KINDS = ['schedule', 'speakers', 'sponsors', 'faqs'];

const isEmpty = (c) => {
  if (!c) return true;
  if (Array.isArray(c)) return c.length === 0;
  if (typeof c === 'object') return Object.values(c).every((v) => !v);
  return false;
};

function SectionBody({ section }) {
  const c = section.content;
  switch (section.kind) {
    case 'about':
    case 'venue':
      return <p className="pre">{c}</p>;

    case 'schedule':
      return c.map((item, i) => (
        <div className="lp-row" key={i}>
          <div className="lp-time">{item.time}</div>
          <div>
            <strong>{item.title}</strong>
            <div>{item.description}</div>
          </div>
        </div>
      ));

    case 'speakers':
      return (
        <div className="lp-cards">
          {c.map((s, i) => (
            <div className="lp-person" key={i}>
              {s.photo && <img src={fileUrl(s.photo)} alt={s.name} />}
              <strong>{s.name}</strong>
              <div className="lp-sub">{s.role}</div>
              <p>{s.bio}</p>
            </div>
          ))}
        </div>
      );

    case 'sponsors':
      return (
        <div className="lp-sponsors">
          {c.map((s, i) => {
            const inner = s.logo ? <img src={fileUrl(s.logo)} alt={s.name} /> : <span>{s.name}</span>;
            const link = safeLink(s.link);
            return link ? (
              <a key={i} href={link} target="_blank" rel="noreferrer">{inner}</a>
            ) : (
              <div key={i}>{inner}</div>
            );
          })}
        </div>
      );

    case 'faqs':
      return c.map((f, i) => (
        <details key={i} className="lp-faq">
          <summary>{f.question}</summary>
          <p>{f.answer}</p>
        </details>
      ));

    case 'contact':
      return (
        <div>
          {c.email && <div>Email: <a href={`mailto:${c.email}`}>{c.email}</a></div>}
          {c.phone && <div>Phone: {c.phone}</div>}
        </div>
      );

    default:
      return null;
  }
}

export default function PageRenderer({ event, registrationSlot }) {
  const lp = event.landingPage;
  const theme = lp.theme || {};
  const style = {
    '--lp-primary': theme.primaryColor,
    background: theme.backgroundColor,
    color: isDark(theme.backgroundColor) ? '#f9fafb' : '#111827',
    fontFamily: theme.fontFamily,
  };

  // hidden or empty sections are not shown to visitors
  const sections = (lp.sections || []).filter((s) => {
  if (!s.visible || isEmpty(s.content)) return false;
  if (LIST_KINDS.includes(s.kind)) return Array.isArray(s.content);
  if (s.kind === 'contact') return typeof s.content === 'object' && !Array.isArray(s.content);
  return typeof s.content === 'string'; // about, venue
});

  return (
    <div className={`lp lp-${lp.template || 'classic'}`} style={style}>
      {event.banner && <img className="lp-banner" src={fileUrl(event.banner)} alt="" />}

      <div className="lp-hero">
        {event.logo && <img className="lp-logo" src={fileUrl(event.logo)} alt="" />}
        <h1>{lp.heading || event.name}</h1>
        {lp.subheading && <p className="lp-subheading">{lp.subheading}</p>}
        <div className="lp-meta">
          <span>📅 {formatEventDate(event.date)}</span>
          {event.startTime && (
            <span>🕒 {event.startTime}{event.endTime ? ` - ${event.endTime}` : ''}</span>
          )}
          <span>📍 {event.mode === 'online' ? `Online${event.venue ? ' · ' + event.venue : ''}` : event.venue}</span>
        </div>
        <a href="#register" className="lp-cta">Register now</a>
      </div>

      <div className="lp-body">
        <p className="pre">{event.description}</p>

        {lp.highlights?.length > 0 && (
          <ul className="lp-highlights">
            {lp.highlights.map((h, i) => <li key={i}>{h}</li>)}
          </ul>
        )}

        {sections.map((s, i) => (
          <section className="lp-section" key={i}>
            <h2>{s.title}</h2>
            <SectionBody section={s} />
          </section>
        ))}

        <section className="lp-section" id="register">
          <h2>Register</h2>
          {registrationSlot}
        </section>
      </div>
    </div>
  );
}