const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9]{7,15}$/;

// returns { errors: {fieldKey: message}, cleaned: {fieldKey: value} }
function validateRegistration(formFields,rawData) {
    const data = rawData && typeof rawData === 'object' ? rawData : {};
  const errors = {};
  const cleaned = {};

  for (const f of formFields) {
    let v = data[f.key];
    const empty = v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

    if (empty) {
      if (f.required) errors[f.key] = `${f.label} is required`;
      continue;
    }

    if (f.fieldType === 'text' || f.fieldType === 'textarea') {
      v = String(v).trim();
      if (f.min && v.length < f.min) errors[f.key] = `${f.label} must be at least ${f.min} characters`;
      else if (f.max && v.length > f.max) errors[f.key] = `${f.label} must be at most ${f.max} characters`;
    } else if (f.fieldType === 'email') {
      v = String(v).trim().toLowerCase();
      if (!EMAIL_RE.test(v)) errors[f.key] = `${f.label} must be a valid email`;
    } else if (f.fieldType === 'phone') {
      v = String(v).replace(/[\s-]/g, '');
      if (!PHONE_RE.test(v)) errors[f.key] = `${f.label} must be a valid phone number`;
    } else if (f.fieldType === 'number') {
      const n = Number(v);
      if (Number.isNaN(n)) errors[f.key] = `${f.label} must be a number`;
      else if (f.min !== undefined && f.min !== null && n < f.min) errors[f.key] = `${f.label} must be at least ${f.min}`;
      else if (f.max !== undefined && f.max !== null && n > f.max) errors[f.key] = `${f.label} must be at most ${f.max}`;
      v = n;
    } else if (f.fieldType === 'dropdown' || f.fieldType === 'radio') {
      if (!f.options.includes(v)) errors[f.key] = `${f.label} has an invalid choice`;
    } else if (f.fieldType === 'checkbox') {
      if (!Array.isArray(v) || !v.every((x) => f.options.includes(x))) {
        errors[f.key] = `${f.label} has an invalid choice`;
      }
    } else if (f.fieldType === 'date') {
      if (Number.isNaN(new Date(v).getTime())) errors[f.key] = `${f.label} must be a valid date`;
    }

    cleaned[f.key] = v;
  }

  return { errors, cleaned };
}

module.exports = { validateRegistration };