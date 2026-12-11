const express = require('express');
const crypto = require('crypto');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { getAvailability } = require('../utils/availability');
const { validateRegistration } = require('../utils/validateRegistration');
const { sendConfirmationEmail } = require('../utils/mailer');

const router = express.Router();

// only PUBLISHED events are visible to the public
const findPublished = (slug) => Event.findOne({ slug, status: 'published' }).populate('organization', 'name logo');

// GET /api/public/events/:slug -> everything the landing page needs
router.get('/events/:slug', async (req, res, next) => {
  try {
    const event = await findPublished(req.params.slug);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    const a = await getAvailability(event);
    res.json({
      name: event.name,
      slug: event.slug,
      description: event.description,
      category: event.category,
      date: event.date,
      startTime: event.startTime,
      endTime: event.endTime,
      venue: event.venue,
      mode: event.mode,
      organizerName: event.organizerName,
      contactEmail: event.contactEmail,
      contactPhone: event.contactPhone,
      banner: event.banner,
      logo: event.logo,
      organization: event.organization,
      landingPage: event.landingPage,
      formFields: event.formFields,
      registration: {
        state: a.state,
        seatsRemaining: a.seatsRemaining,
        start: event.registrationStart,
        end: event.registrationEnd,
        // visitors only need the name and how many seats are left
        categories: a.categories.map((c) => ({ _id: c._id, name: c.name, remaining: c.remaining })),
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/public/events/:slug/register   body: { ticketCategoryId, data: { fieldKey: value } }
router.post('/events/:slug/register', async (req, res, next) => {
  try {
    const event = await findPublished(req.params.slug);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    // 1. is registration open?
    const a = await getAvailability(event);
    const messages = {
      closed: 'Registrations are closed',
      not_started: 'Registrations have not started yet',
      ended: 'Registration period has ended',
      sold_out: 'Sorry, this event is sold out',
    };
    if (a.state !== 'open') return res.status(400).json({ message: messages[a.state] });

    // 2. valid ticket category with seats left?
    const category = a.categories.find((c) => c._id === String(req.body.ticketCategoryId));
    if (!category) return res.status(400).json({ message: 'Please choose a valid ticket category' });
    if (category.remaining < 1) return res.status(400).json({ message: `"${category.name}" tickets are sold out` });

    // 3. validate the answers against the organizer's form
    const { errors, cleaned } = validateRegistration(event.formFields, req.body.data);
    if (Object.keys(errors).length) return res.status(400).json({ message: 'Please fix the errors', errors });

    // 4. copy name / email / phone out of the answers so we can search on them
    const emailField = event.formFields.find((f) => f.fieldType === 'email');
    const phoneField = event.formFields.find((f) => f.fieldType === 'phone');
    const nameField =
      event.formFields.find((f) => f.key === 'fullName') || event.formFields.find((f) => f.fieldType === 'text');
    const email = emailField ? cleaned[emailField.key] : undefined;
    const phone = phoneField ? cleaned[phoneField.key] : undefined;
    const name = nameField ? cleaned[nameField.key] : undefined;

    // 5. one registration per email per event
    if (email && (await Registration.exists({ event: event._id, email }))) {
      return res.status(409).json({ message: 'This email is already registered for this event' });
    }

    const registration = await Registration.create({
      event: event._id,
      registrationId: 'REG-' + crypto.randomBytes(4).toString('hex').toUpperCase(),
      ticketCategory: category._id,
      ticketCategoryName: category.name,
      name,
      email,
      phone,
      data: cleaned,
    });

    sendConfirmationEmail({ to: email, event, registration }); // not awaited: email must not slow or break this

    res.status(201).json({
      message: 'Registration successful',
      registrationId: registration.registrationId,
      ticket: registration.ticketCategoryName,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/public/registrations/:registrationId -> data for the confirmation page
router.get('/registrations/:registrationId', async (req, res, next) => {
  try {
    const reg = await Registration.findOne({ registrationId: req.params.registrationId }).populate(
      'event',
      'name slug date startTime endTime venue mode'
    );
    if (!reg) return res.status(404).json({ message: 'Registration not found' });

    res.json({
      registrationId: reg.registrationId,
      name: reg.name,
      ticket: reg.ticketCategoryName,
      registeredAt: reg.createdAt,
      event: reg.event,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;