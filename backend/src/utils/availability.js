const Registration = require('../models/Registration');

async function getAvailability(event) {
  const rows = await Registration.aggregate([
    { $match: { event: event._id } },
    { $group: { _id: '$ticketCategory', count: { $sum: 1 } } },
  ]);

  const counts = {};
  let total = 0;
  rows.forEach((r) => {
    counts[String(r._id)] = r.count;
    total += r.count;
  });

  const categories = event.ticketCategories.map((c) => {
    const registered = counts[String(c._id)] || 0;
    return {
      _id: String(c._id),
      name: c.name,
      quantity: c.quantity,
      registered,
      remaining: Math.max(c.quantity - registered, 0),
    };
  });

  const now = new Date();
  let state = 'open';
  if (event.registrationsClosed) state = 'closed';
  else if (event.registrationStart && now < event.registrationStart) state = 'not_started';
  else if (event.registrationEnd && now > event.registrationEnd) state = 'ended';
  else if (total >= event.maxRegistrations) state = 'sold_out';
  else if (!event.registrationEnd && now > new Date(event.date.getTime() + 24 * 60 * 60 * 1000)) state = 'ended';

  return {
    state, // open | closed | not_started | ended | sold_out
    total,
    seatsRemaining: Math.max(event.maxRegistrations - total, 0),
    categories,
  };
}

module.exports = { getAvailability };