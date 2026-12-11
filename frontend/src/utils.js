// event dates are stored as midnight UTC, so format them in UTC to avoid showing the wrong day
export const formatEventDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '';

// registration time is a real moment, so show it in the viewer's timezone
export const formatDateTime = (d) =>
  d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

// <input type="datetime-local"> <-> ISO string
export const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
export const fromLocalInput = (v) => (v ? new Date(v).toISOString() : '');

export const CATEGORIES = ['Conference', 'Workshop', 'Hackathon', 'Meetup', 'Webinar', 'Cultural', 'Sports', 'Other'];

// is this hex colour dark? used to pick readable text on the landing page
export const isDark = (hex) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (r * 299 + g * 587 + b * 114) / 1000 < 128;
};

// only allow http(s) links, so a "javascript:" link typed by an organizer cannot run code
export const safeLink = (url) => (/^https?:\/\//i.test(url || '') ? url : undefined);