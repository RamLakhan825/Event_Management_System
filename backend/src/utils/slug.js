const Event = require('../models/Event');

const slugify = (text) =>
  text.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

async function makeSlug(name) {
  const base = slugify(name) || 'event';
  let slug = base;
  while (await Event.exists({ slug })) {
    slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
  }
  return slug;
}

module.exports = { slugify, makeSlug };