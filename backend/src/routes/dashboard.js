const express = require('express');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const auth = require('../middleware/auth');

const router = express.Router();
router.use(auth);

// GET /api/dashboard
router.get('/', async (req, res, next) => {
  try {
    // only THIS organization's events
    const events = await Event.find({ organization: req.org._id })
      .select('name slug date status banner')
      .sort({ date: 1 });
    const ids = events.map((e) => e._id);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const notCancelled = events.filter((e) => e.status !== 'cancelled');
    const upcomingEvents = notCancelled.filter((e) => e.date >= today);
    const pastEvents = notCancelled.filter((e) => e.date < today).reverse(); // newest first
    const activeEvents = upcomingEvents.filter((e) => e.status === 'published');

    const totalRegistrations = await Registration.countDocuments({ event: { $in: ids } });
    const recentRegistrations = await Registration.find({ event: { $in: ids } })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('event', 'name slug'); // replaces the event id with its name and slug

    res.json({
      totalEvents: events.length,
      activeEvents: activeEvents.length,
      totalRegistrations,
      upcomingEvents,
      pastEvents,
      recentRegistrations,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;