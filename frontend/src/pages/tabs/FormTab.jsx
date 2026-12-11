import { useState } from 'react';
import api, { errorMessage } from '../../api';

const TYPES = [
  ['text', 'Short text'], ['textarea', 'Long text'], ['email', 'Email'], ['phone', 'Phone'], ['number', 'Number'],
  ['dropdown', 'Dropdown'], ['radio', 'Radio'], ['checkbox', 'Checkbox'], ['date', 'Date'],
];
const OPTION_TYPES = ['dropdown', 'radio', 'checkbox'];
const RANGE_TYPES = ['text', 'textarea', 'number'];

const PRESETS = [
  { label: 'College / University', fieldType: 'text' },
  { label: 'Course / Branch', fieldType: 'text' },
  { label: 'Year of Study', fieldType: 'dropdown', options: ['1st', '2nd', '3rd', '4th'] },
  { label: 'Company', fieldType: 'text' },
  { label: 'Designation', fieldType: 'text' },
  { label: 'Age', fieldType: 'number', min: 1, max: 120 },
  { label: 'Gender', fieldType: 'radio', options: ['Male', 'Female', 'Other'] },
  { label: 'Address', fieldType: 'textarea' },
];

const toEditable = (f) => ({
  key: f.key, label: f.label, fieldType: f.fieldType, required: !!f.required,
  optionsText: (f.options || []).join(', '), min: f.min ?? '', max: f.max ?? '',
});

export default function FormTab({ event, reload }) {
  const [fields, setFields] = useState(event.formFields.map(toEditable));
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const update = (i, patch) => setFields(fields.map((f, idx) => (idx === i ? { ...f, ...patch } : f)));
  const move = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= fields.length) return;
    const copy = [...fields];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    setFields(copy);
  };
  const addPreset = (p) =>
    setFields([...fields, toEditable({ ...p, key: undefined, required: false })]);
  const hasLabel = (label) => fields.some((f) => f.label.trim().toLowerCase() === label.toLowerCase());

  const save = async () => {
    setError(''); setMsg('');
    if (fields.length === 0) return setError('Add at least one field');
    for (const f of fields) {
      if (!f.label.trim()) return setError('Every field needs a label');
      if (OPTION_TYPES.includes(f.fieldType) && !f.optionsText.split(',').some((o) => o.trim())) {
        return setError(`"${f.label}" needs at least one option`);
      }
    }
    const num = (v) => (v === '' || v == null ? undefined : Number(v));

    setSaving(true);
    try {
      const res = await api.put(`/events/${event._id}/form`, {
        formFields: fields.map((f) => ({
          ...(f.key ? { key: f.key } : {}),
          label: f.label,
          fieldType: f.fieldType,
          required: f.required,
          options: f.optionsText.split(',').map((o) => o.trim()).filter(Boolean),
          min: RANGE_TYPES.includes(f.fieldType) ? num(f.min) : undefined,
          max: RANGE_TYPES.includes(f.fieldType) ? num(f.max) : undefined,
        })),
      });
      setFields(res.data.map(toEditable)); // new fields now have their keys
      setMsg('Form saved. It appears automatically on the public page.');
      await reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card">
      <h3>Registration form</h3>
      <p className="muted">
        Choose what to collect. Keep an Email field to enable confirmation emails and duplicate-email protection, and a Phone field to make participants searchable by phone.
      </p>
      {error && <div className="error">{error}</div>}
      {msg && <div className="success">{msg}</div>}

      {fields.map((f, i) => (
        <div className="builder-item" key={f.key || `new-${i}`}>
          <div className="builder-head">
            <input value={f.label} placeholder="Field label" onChange={(e) => update(i, { label: e.target.value })} />
            <select value={f.fieldType} onChange={(e) => update(i, { fieldType: e.target.value })}>
              {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <label className="inline">
              <input type="checkbox" checked={f.required} onChange={(e) => update(i, { required: e.target.checked })} /> Required
            </label>
            <div className="toolbar">
              <button type="button" className="btn btn-small" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
              <button type="button" className="btn btn-small" onClick={() => move(i, 1)} disabled={i === fields.length - 1}>↓</button>
              <button type="button" className="btn btn-small btn-danger" onClick={() => setFields(fields.filter((_, idx) => idx !== i))}>✕</button>
            </div>
          </div>

          {OPTION_TYPES.includes(f.fieldType) && (
            <input placeholder="Options, separated by commas (e.g. 1st, 2nd, 3rd)" value={f.optionsText}
              onChange={(e) => update(i, { optionsText: e.target.value })} />
          )}
          {RANGE_TYPES.includes(f.fieldType) && (
            <div className="form-row" style={{ marginTop: 8 }}>
              <input type="number" placeholder={f.fieldType === 'number' ? 'Min value' : 'Min length'} value={f.min}
                onChange={(e) => update(i, { min: e.target.value })} />
              <input type="number" placeholder={f.fieldType === 'number' ? 'Max value' : 'Max length'} value={f.max}
                onChange={(e) => update(i, { max: e.target.value })} />
            </div>
          )}
        </div>
      ))}

      <div className="toolbar" style={{ marginTop: 8 }}>
        <button type="button" className="btn btn-small" onClick={() => setFields([...fields, toEditable({ label: '', fieldType: 'text', required: false })])}>
          + Add custom field
        </button>
      </div>

      <p className="muted" style={{ marginTop: 16 }}>Quick add:</p>
      <div className="toolbar">
        {PRESETS.map((p) => (
          <button key={p.label} type="button" className="btn btn-small" disabled={hasLabel(p.label)} onClick={() => addPreset(p)}>
            + {p.label}
          </button>
        ))}
      </div>

      <button className="btn btn-primary" style={{ marginTop: 20 }} onClick={save} disabled={saving}>
        {saving ? 'Saving...' : 'Save form'}
      </button>
    </div>
  );
}