import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage, fileUrl } from '../../api';

const KINDS = {
  about: 'About the Event', schedule: 'Event Schedule', speakers: 'Speakers / Guests', sponsors: 'Sponsors',
  venue: 'Venue Details', faqs: 'FAQs', contact: 'Contact Information',
};
const EMPTY = { about: '', venue: '', schedule: [], speakers: [], sponsors: [], faqs: [], contact: {} };
const FONTS = [
  ['Arial, sans-serif', 'Arial'], ['Georgia, serif', 'Georgia'], ['"Trebuchet MS", sans-serif', 'Trebuchet'],
  ['"Courier New", monospace', 'Courier'], ['system-ui, sans-serif', 'System'],
];

// uploads an image for this event and returns its URL
function ImageInput({ eventId, value, onChange }) {
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState('');

  const pick = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return setErr('Max 2 MB');
    const data = new FormData();
    data.append('image', file);
    setUploading(true); setErr('');
    try {
      const res = await api.post(`/events/${eventId}/upload`, data);
      onChange(res.data.url);
    } catch (e2) {
      setErr(errorMessage(e2));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      {value && <img src={fileUrl(value)} alt="" className="thumb" />}
      <input type="file" accept="image/*" onChange={pick} />
      {uploading && <span className="muted">Uploading...</span>}
      {err && <div className="field-error">{err}</div>}
    </div>
  );
}

// a repeatable list of items (schedule rows, speakers, sponsors, FAQs)
function ListEditor({ eventId, items, onChange, fields, addLabel }) {
  const list = Array.isArray(items) ? items : [];
  const setItem = (i, key, value) => onChange(list.map((it, idx) => (idx === i ? { ...it, [key]: value } : it)));

  return (
    <div>
      {list.map((item, i) => (
        <div className="sub-item" key={i}>
          {fields.map((f) => (
            <div key={f.name}>
              <label>{f.label}</label>
              {f.type === 'textarea' ? (
                <textarea rows="2" value={item[f.name] || ''} onChange={(e) => setItem(i, f.name, e.target.value)} />
              ) : f.type === 'image' ? (
                <ImageInput eventId={eventId} value={item[f.name]} onChange={(url) => setItem(i, f.name, url)} />
              ) : (
                <input value={item[f.name] || ''} onChange={(e) => setItem(i, f.name, e.target.value)} />
              )}
            </div>
          ))}
          <button type="button" className="btn btn-small btn-danger" style={{ marginTop: 8 }}
            onClick={() => onChange(list.filter((_, idx) => idx !== i))}>Remove</button>
        </div>
      ))}
      <button type="button" className="btn btn-small" onClick={() => onChange([...list, {}])}>+ {addLabel}</button>
    </div>
  );
}

function ContentEditor({ kind, content, onChange, eventId }) {
  if (kind === 'about' || kind === 'venue') {
    return <textarea rows="5" value={content || ''} onChange={(e) => onChange(e.target.value)} />;
  }
  if (kind === 'contact') {
    const c = content || {};
    return (
      <>
        <label>Contact email</label>
        <input value={c.email || ''} onChange={(e) => onChange({ ...c, email: e.target.value })} />
        <label>Contact phone</label>
        <input value={c.phone || ''} onChange={(e) => onChange({ ...c, phone: e.target.value })} />
      </>
    );
  }
  const config = {
    schedule: { addLabel: 'Add schedule item', fields: [
      { name: 'time', label: 'Time (e.g. 10:00 AM)' }, { name: 'title', label: 'Title' }, { name: 'description', label: 'Description', type: 'textarea' }] },
    speakers: { addLabel: 'Add speaker', fields: [
      { name: 'name', label: 'Name' }, { name: 'role', label: 'Role / Company' }, { name: 'bio', label: 'Short bio', type: 'textarea' }, { name: 'photo', label: 'Photo', type: 'image' }] },
    sponsors: { addLabel: 'Add sponsor', fields: [
      { name: 'name', label: 'Name' }, { name: 'link', label: 'Website link (https://...)' }, { name: 'logo', label: 'Logo', type: 'image' }] },
    faqs: { addLabel: 'Add FAQ', fields: [
      { name: 'question', label: 'Question' }, { name: 'answer', label: 'Answer', type: 'textarea' }] },
  }[kind];
  return <ListEditor eventId={eventId} items={content} onChange={onChange} {...config} />;
}

export default function LandingTab({ event, reload }) {
  const lp = event.landingPage;
  const [heading, setHeading] = useState(lp.heading || '');
  const [subheading, setSubheading] = useState(lp.subheading || '');
  const [highlights, setHighlights] = useState((lp.highlights || []).join('\n'));
  const [template, setTemplate] = useState(lp.template || 'classic');
  const [theme, setTheme] = useState({
    primaryColor: lp.theme?.primaryColor || '#4f46e5',
    backgroundColor: lp.theme?.backgroundColor || '#ffffff',
    fontFamily: lp.theme?.fontFamily || 'Arial, sans-serif',
  });
  const [sections, setSections] = useState(
    (lp.sections || []).map((s) => ({
      kind: s.kind, title: s.title || KINDS[s.kind], content: s.content ?? EMPTY[s.kind], visible: s.visible !== false,
    }))
  );
  const [newKind, setNewKind] = useState('about');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const updateSection = (i, patch) => setSections(sections.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));
  const move = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= sections.length) return;
    const copy = [...sections];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    setSections(copy);
  };

  const uploadBanner = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return setError('Banner must be under 2 MB');
    const data = new FormData();
    data.append('banner', file);
    try {
      await api.put(`/events/${event._id}`, data);
      await reload();
      setMsg('Banner updated');
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const save = async () => {
    setError(''); setMsg('');
    setSaving(true);
    try {
      await api.put(`/events/${event._id}/landing-page`, {
        template, heading, subheading,
        highlights: highlights.split('\n').map((h) => h.trim()).filter(Boolean),
        theme,
        sections, // the array ORDER is the page order
      });
      setMsg('Landing page saved. Use Preview to see it.');
      await reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="card">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <h3 style={{ margin: 0 }}>Page basics</h3>
          <Link to={`/events/${event._id}/preview`} target="_blank" className="btn">Preview (save first)</Link>
        </div>
        {error && <div className="error">{error}</div>}
        {msg && <div className="success">{msg}</div>}

        <label>Page heading</label>
        <input value={heading} onChange={(e) => setHeading(e.target.value)} />
        <label>Sub-heading</label>
        <input value={subheading} onChange={(e) => setSubheading(e.target.value)} />
        <label>Highlights (one per line)</label>
        <textarea rows="4" value={highlights} onChange={(e) => setHighlights(e.target.value)} />

        <label>Banner image</label>
        {event.banner && <img src={fileUrl(event.banner)} alt="" className="thumb" style={{ maxHeight: 100 }} />}
        <input type="file" accept="image/*" onChange={uploadBanner} />
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>Look and feel</h3>
        <label>Template</label>
        <select value={template} onChange={(e) => setTemplate(e.target.value)}>
          <option value="classic">Classic (left aligned)</option>
          <option value="modern">Modern (centered)</option>
        </select>
        <div className="form-row three">
          <div>
            <label>Accent colour</label>
            <input type="color" value={theme.primaryColor} onChange={(e) => setTheme({ ...theme, primaryColor: e.target.value })} />
          </div>
          <div>
            <label>Background colour</label>
            <input type="color" value={theme.backgroundColor} onChange={(e) => setTheme({ ...theme, backgroundColor: e.target.value })} />
          </div>
          <div>
            <label>Font</label>
            <select value={theme.fontFamily} onChange={(e) => setTheme({ ...theme, fontFamily: e.target.value })}>
              {FONTS.map(([v, l]) => <option key={l} value={v}>{l}</option>)}
            </select>
          </div>
        </div>
      </div>

      <h3 style={{ marginTop: 24 }}>Sections</h3>
      <p className="muted">Use the arrows to reorder. Hidden or empty sections are not shown to visitors.</p>
      {sections.map((s, i) => (
        <div className="card" key={i} style={{ marginBottom: 12 }}>
          <div className="builder-head" style={{ gridTemplateColumns: '1fr auto auto' }}>
            <input value={s.title} onChange={(e) => updateSection(i, { title: e.target.value })} />
            <label className="inline">
              <input type="checkbox" checked={s.visible} onChange={(e) => updateSection(i, { visible: e.target.checked })} /> Visible
            </label>
            <div className="toolbar">
              <button type="button" className="btn btn-small" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
              <button type="button" className="btn btn-small" onClick={() => move(i, 1)} disabled={i === sections.length - 1}>↓</button>
              <button type="button" className="btn btn-small btn-danger" onClick={() => setSections(sections.filter((_, idx) => idx !== i))}>Remove</button>
            </div>
          </div>
          <p className="muted" style={{ margin: '8px 0 0' }}>Type: {KINDS[s.kind]}</p>
          <ContentEditor kind={s.kind} content={s.content} eventId={event._id} onChange={(c) => updateSection(i, { content: c })} />
        </div>
      ))}

      <div className="card toolbar">
        <select value={newKind} onChange={(e) => setNewKind(e.target.value)} style={{ width: 'auto' }}>
          {Object.entries(KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <button type="button" className="btn" onClick={() => setSections([...sections, { kind: newKind, title: KINDS[newKind], content: EMPTY[newKind], visible: true }])}>
          + Add section
        </button>
      </div>

      <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={save} disabled={saving}>
        {saving ? 'Saving...' : 'Save landing page'}
      </button>
    </>
  );
}