const mongoose = require('mongoose');

const registrationSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    registrationId: { type: String, required: true, unique: true }, // e.g. REG-A1B2C3D4
    ticketCategory: { type: mongoose.Schema.Types.ObjectId, required: true },
    ticketCategoryName: String,
    // copied out of `data` so searching by name/email/phone is simple
    name: String,
    email: String,
    phone: String,
    // every submitted answer, keyed by the form field's key
    data: mongoose.Schema.Types.Mixed,
  },
  { timestamps: true } // createdAt = registration date
);

module.exports = mongoose.model('Registration', registrationSchema);