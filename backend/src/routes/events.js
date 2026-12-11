const express = require('express');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const auth = require('../middleware/auth');
const upload = require('../middleware/upload');
const { makeSlug, slugify } = require('../utils/slug');
const { defaultSections, defaultFormFields } = require('../utils/defaults');
const { getAvailability } = require('../utils/availability');

const router = express.Router();
router.use(auth);

const EVENT_FIELDS = [
  'name', 'description', 'category', 'date', 'startTime', 'endTime', 'venue', 'mode',
  'organizerName', 'organizerEmail', 'contactEmail', 'contactPhone',
];
const SECTION_KINDS = ['about', 'schedule', 'speakers', 'sponsors', 'venue', 'faqs', 'contact'];
const FIELD_TYPES = ['text', 'textarea', 'email', 'phone', 'number', 'dropdown', 'radio', 'checkbox', 'date'];
const OPTION_TYPES = ['dropdown', 'radio', 'checkbox'];

const uploadMedia = upload.fields([{ name: 'banner', maxCount: 1 }, { name: 'logo', maxCount: 1 }]);
const fileUrl = (files) => (files && files[0] ? `/uploads/${files[0].filename}` : undefined);

function pick(obj, keys) {
  const out = {};
  keys.forEach((k) => {
    if (obj[k] !== undefined) out[k] = obj[k];
  });
  return out;
}

// ---- OWNERSHIP CHECK ----
// Runs automatically for every route that has :id in its path.
// The event is searched with BOTH the id and the logged-in org's id, so an event that
// belongs to someone else simply looks like it does not exist (404).
router.param('id', async (req, res, next, id) => {
  try {
    if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: 'Event not found' });
    const event = await Event.findOne({ _id: id, organization: req.org._id });
    if (!event) return res.status(404).json({ message: 'Event not found' });
    req.event = event;
    next();
  } catch (err) {
    next(err);
  }
});

// POST /api/events
router.post('/', uploadMedia, async (req, res, next) => {
  try {
    const { name, description, category, date, mode } = req.body;
    if (!name || !description || !category || !date || !mode) {
      return res.status(400).json({ message: 'Name, description, category, date and mode are required' });
    }
    if (!['online', 'offline'].includes(mode)) {
      return res.status(400).json({ message: 'Mode must be online or offline' });
    }
    if (Number.isNaN(new Date(date).getTime())) return res.status(400).json({ message: 'Invalid date' });

    const event = await Event.create({
      ...pick(req.body, EVENT_FIELDS),
      organization: req.org._id, // always the logged-in org, never taken from the request body
      slug: await makeSlug(name),
      banner: fileUrl(req.files && req.files.banner),
      logo: fileUrl(req.files && req.files.logo),
      landingPage: { heading: name, sections: defaultSections() },
      formFields: defaultFormFields(),
      ticketCategories: [{ name: 'General', quantity: 100 }],
      maxRegistrations: 100,
    });

    res.status(201).json(event);
  } catch (err) {
    next(err);
  }
});

// GET /api/events  (only this organization's events)
router.get('/', async (req, res, next) => {
  try {
    const events = await Event.find({ organization: req.org._id }).sort({ date: -1 });
    res.json(events);
  } catch (err) {
    next(err);
  }
});

// GET /api/events/:id  (also used for the landing page preview, drafts included)
router.get('/:id', async (req, res, next) => {
  try {
    const availability = await getAvailability(req.event);
    res.json({ ...req.event.toObject(), availability });
  } catch (err) {
    next(err);
  }
});

// PUT /api/events/:id
router.put('/:id', uploadMedia, async (req, res, next) => {
  try {
    const updates = pick(req.body, EVENT_FIELDS);
    if (updates.mode && !['online', 'offline'].includes(updates.mode)) {
      return res.status(400).json({ message: 'Mode must be online or offline' });
    }
    if (updates.date && Number.isNaN(new Date(updates.date).getTime())) {
      return res.status(400).json({ message: 'Invalid date' });
    }

    Object.assign(req.event, updates);
    if (req.files && req.files.banner) req.event.banner = fileUrl(req.files.banner);
    if (req.files && req.files.logo) req.event.logo = fileUrl(req.files.logo);

    await req.event.save();
    res.json(req.event);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/events/:id
router.delete('/:id', async (req, res, next) => {
  try {
    await Registration.deleteMany({ event: req.event._id });
    await req.event.deleteOne();
    res.json({ message: 'Event deleted' });
  } catch (err) {
    next(err);
  }
});

// ================= B1. LANDING PAGE BUILDER =================

// PUT /api/events/:id/landing-page
// body: { template, heading, subheading, highlights[], theme{}, sections[] }
// The ORDER of the sections array is the display order, so "move up/down" = send the array reordered.
router.put('/:id/landing-page', async (req, res, next) => {
  try {
    const { template, heading, subheading, highlights, theme, sections } = req.body;
    const page = req.event.landingPage;

    if (template !== undefined) page.template = template;
    if (heading !== undefined) page.heading = heading;
    if (subheading !== undefined) page.subheading = subheading;
    if (highlights !== undefined) {
      if (!Array.isArray(highlights)) return res.status(400).json({ message: 'highlights must be an array' });
      page.highlights = highlights;
    }
    if (theme !== undefined) {
      ['primaryColor', 'backgroundColor', 'fontFamily'].forEach((k) => {
        if (theme[k]) page.theme[k] = theme[k];
      });
    }
    if (sections !== undefined) {
      if (!Array.isArray(sections) || sections.some((s) => !SECTION_KINDS.includes(s.kind))) {
        return res.status(400).json({ message: 'Invalid sections. Allowed: ' + SECTION_KINDS.join(', ') });
      }
      page.sections = sections;
    }

    await req.event.save();
    res.json(req.event.landingPage);
  } catch (err) {
    next(err);
  }
});

// POST /api/events/:id/upload -> { url }
// for images inside sections (speaker photos, sponsor logos, custom banners)
router.post('/:id/upload', upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Image is required' });
  res.status(201).json({ url: `/uploads/${req.file.filename}` });
});

// ================= B2. REGISTRATION FORM BUILDER =================

// PUT /api/events/:id/form    body: { formFields: [{label, key?, fieldType, required, options, min, max}] }
router.put('/:id/form', async (req, res, next) => {
  try {
    const { formFields } = req.body;
    if (!Array.isArray(formFields) || formFields.length === 0) {
      return res.status(400).json({ message: 'formFields must be a non-empty array' });
    }

    const usedKeys = new Set();
    const cleaned = [];
    for (const f of formFields) {
      if (!f.label || !f.label.trim()) return res.status(400).json({ message: 'Every field needs a label' });
      if (!FIELD_TYPES.includes(f.fieldType)) {
        return res.status(400).json({ message: `Invalid field type for "${f.label}"` });
      }
      if (OPTION_TYPES.includes(f.fieldType) && (!Array.isArray(f.options) || f.options.length === 0)) {
        return res.status(400).json({ message: `"${f.label}" needs at least one option` });
      }

      const key = f.key || slugify(f.label).replace(/-/g, '_'); // "Year of Study" -> "year_of_study"
      if (!key || usedKeys.has(key)) return res.status(400).json({ message: `Duplicate field "${f.label}"` });
      usedKeys.add(key);

      cleaned.push({
        label: f.label.trim(),
        key,
        fieldType: f.fieldType,
        required: !!f.required,
        options: OPTION_TYPES.includes(f.fieldType) ? f.options : [],
        min: f.min,
        max: f.max,
      });
    }

    req.event.formFields = cleaned;
    await req.event.save();
    res.json(req.event.formFields);
  } catch (err) {
    next(err);
  }
});

// ================= B3. TICKET CATEGORIES & CAPACITY =================

// PUT /api/events/:id/tickets
// body: { ticketCategories:[{_id?,name,quantity}], maxRegistrations, registrationStart, registrationEnd }
router.put('/:id/tickets', async (req, res, next) => {
  try {
    const { ticketCategories, maxRegistrations, registrationStart, registrationEnd } = req.body;

    if (ticketCategories !== undefined) {
      if (!Array.isArray(ticketCategories) || ticketCategories.length === 0) {
        return res.status(400).json({ message: 'At least one ticket category is required' });
      }
      const current = (await getAvailability(req.event)).categories;

      for (const c of ticketCategories) {
        if (!c.name || !c.name.trim()) return res.status(400).json({ message: 'Every category needs a name' });
        if (!Number.isInteger(Number(c.quantity)) || Number(c.quantity) < 1) {
          return res.status(400).json({ message: `Quantity for "${c.name}" must be 1 or more` });
        }
        if (c._id) {
          const existing = current.find((x) => x._id === String(c._id));
          if (!existing) return res.status(400).json({ message: 'Unknown ticket category id' });
          if (Number(c.quantity) < existing.registered) {
            return res.status(400).json({ message: `"${c.name}" already has ${existing.registered} registrations` });
          }
        }
      }
      // a category that already has registrations cannot be removed
      const keptIds = ticketCategories.filter((c) => c._id).map((c) => String(c._id));
      const removed = current.find((c) => !keptIds.includes(c._id) && c.registered > 0);
      if (removed) return res.status(400).json({ message: `Cannot remove "${removed.name}", it has registrations` });

      req.event.ticketCategories = ticketCategories.map((c) => {
        const item = { name: c.name.trim(), quantity: Number(c.quantity) };
        if (c._id) item._id = c._id; // keep the id so old registrations still match
        return item;
      });
    }

    if (maxRegistrations !== undefined) {
      if (!Number.isInteger(Number(maxRegistrations)) || Number(maxRegistrations) < 1) {
        return res.status(400).json({ message: 'maxRegistrations must be 1 or more' });
      }
      req.event.maxRegistrations = Number(maxRegistrations);
    }
    if (registrationStart !== undefined) req.event.registrationStart = registrationStart || undefined;
    if (registrationEnd !== undefined) req.event.registrationEnd = registrationEnd || undefined;

    const s = req.event.registrationStart;
    const e = req.event.registrationEnd;
    if ((s && Number.isNaN(new Date(s).getTime())) || (e && Number.isNaN(new Date(e).getTime()))) {
      return res.status(400).json({ message: 'Invalid registration date' });
    }
    if (s && e && new Date(s) >= new Date(e)) {
      return res.status(400).json({ message: 'Registration start must be before the end' });
    }

    await req.event.save();
    res.json({
      ticketCategories: req.event.ticketCategories,
      maxRegistrations: req.event.maxRegistrations,
      registrationStart: req.event.registrationStart,
      registrationEnd: req.event.registrationEnd,
    });
  } catch (err) {
    next(err);
  }
});

// ================= C. PUBLISH / UNPUBLISH / CLOSE / CANCEL =================

// PATCH /api/events/:id/status   body: { action: publish | unpublish | close | open | cancel }
router.patch('/:id/status', async (req, res, next) => {
  try {
    const { action } = req.body;
    const event = req.event;

    if (event.status === 'cancelled') return res.status(400).json({ message: 'Event is cancelled' });

    if (action === 'publish') {
      if (event.ticketCategories.length === 0) return res.status(400).json({ message: 'Add a ticket category first' });
      event.status = 'published';
    } else if (action === 'unpublish') event.status = 'unpublished';
    else if (action === 'close') event.registrationsClosed = true;
    else if (action === 'open') event.registrationsClosed = false;
    else if (action === 'cancel') event.status = 'cancelled';
    else return res.status(400).json({ message: 'action must be publish, unpublish, close, open or cancel' });

    await event.save();
    res.json({ status: event.status, registrationsClosed: event.registrationsClosed });
  } catch (err) {
    next(err);
  }
});

// ================= D. STATS & PARTICIPANTS =================

// GET /api/events/:id/stats
router.get('/:id/stats', async (req, res, next) => {
  try {
    const a = await getAvailability(req.event);
    const overTime = await Registration.aggregate([
      { $match: { event: req.event._id } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);

    res.json({
      totalRegistrations: a.total,
      maxRegistrations: req.event.maxRegistrations,
      seatsRemaining: a.seatsRemaining,
      registrationState: a.state,
      perCategory: a.categories,
      overTime: overTime.map((d) => ({ date: d._id, count: d.count })), // for the bonus chart
    });
  } catch (err) {
    next(err);
  }
});

// builds the MongoDB filter from ?search=&ticket=&from=&to=
function buildFilter(req) {
  const { search, ticket, from, to } = req.query;
  const filter = { event: req.event._id };

  if (search) {
    const safe = String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // escape regex characters
    const re = new RegExp(safe, 'i');
    filter.$or = [{ name: re }, { email: re }, { phone: re }];
  }
  if (ticket && mongoose.isValidObjectId(ticket)) filter.ticketCategory = ticket;
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) {
      const end = new Date(to);
      end.setUTCHours(23, 59, 59, 999); // include the whole "to" day
      filter.createdAt.$lte = end;
    }
  }
  return filter;
}

// GET /api/events/:id/registrations?search=&ticket=&from=&to=&page=&limit=
router.get('/:id/registrations', async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const filter = buildFilter(req);

    const [items, total] = await Promise.all([
      Registration.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Registration.countDocuments(filter),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (err) {
    next(err);
  }
});

// GET /api/events/:id/registrations/export -> CSV
// NOTE: must stay ABOVE the /:regId route, otherwise "export" would be treated as an id
router.get('/:id/registrations/export', async (req, res, next) => {
  try {
    const regs = await Registration.find(buildFilter(req)).sort({ createdAt: 1 });

    const cell = (v) => {
      if (v === undefined || v === null) return '';
      let s = Array.isArray(v) ? v.join('; ') : String(v);
      if (/^[=+\-@]/.test(s)) s = "'" + s; // blocks spreadsheet formula injection
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const fields = req.event.formFields;
    const header = ['Registration ID', 'Ticket', 'Registered At', ...fields.map((f) => f.label)];
    const lines = [header.map(cell).join(',')];
    regs.forEach((r) => {
      const row = [
        r.registrationId,
        r.ticketCategoryName,
        r.createdAt.toISOString(),
        ...fields.map((f) => (r.data || {})[f.key]),
      ];
      lines.push(row.map(cell).join(','));
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${req.event.slug}-participants.csv"`);
    res.send(lines.join('\n'));
  } catch (err) {
    next(err);
  }
});

// GET /api/events/:id/registrations/:regId  (full details of one participant)
router.get('/:id/registrations/:regId', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.regId)) return res.status(404).json({ message: 'Registration not found' });
    const reg = await Registration.findOne({ _id: req.params.regId, event: req.event._id });
    if (!reg) return res.status(404).json({ message: 'Registration not found' });
    res.json(reg);
  } catch (err) {
    next(err);
  }
});

module.exports = router;