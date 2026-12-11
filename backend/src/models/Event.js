const mongoose = require('mongoose');

// One block on the landing page. `content` depends on `kind`:
//  about/venue -> text, schedule -> [{time,title,description}], speakers -> [{name,role,bio,photo}]
//  sponsors -> [{name,logo,link}], faqs -> [{question,answer}], contact -> {email,phone}
const sectionSchema = new mongoose.Schema({
  kind: {
    type: String,
    required: true,
    enum: ['about', 'schedule', 'speakers', 'sponsors', 'venue', 'faqs', 'contact'],
  },
  title: String,
  content: mongoose.Schema.Types.Mixed,
  visible: { type: Boolean, default: true },
});

const formFieldSchema = new mongoose.Schema({
  label: { type: String, required: true },
  key: { type: String, required: true }, // the key used in the registration data
  fieldType: {
    type: String,
    required: true,
    enum: ['text', 'textarea', 'email', 'phone', 'number', 'dropdown', 'radio', 'checkbox', 'date'],
  },
  required: { type: Boolean, default: false },
  options: [String], // for dropdown / radio / checkbox
  min: Number, // text: min length, number: min value
  max: Number, // text: max length, number: max value
});

const ticketCategorySchema = new mongoose.Schema({
  name: { type: String, required: true },
  quantity: { type: Number, required: true, min: 0 },
});

const eventSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, required: true },
    category: { type: String, required: true },
    date: { type: Date, required: true },
    startTime: String,
    endTime: String,
    venue: String,
    mode: { type: String, enum: ['online', 'offline'], required: true },
    organizerName: String,
    organizerEmail: String,
    contactEmail: String,
    contactPhone: String,
    banner: String,
    logo: String,

    // draft -> published <-> unpublished, or cancelled
    status: { type: String, enum: ['draft', 'published', 'unpublished', 'cancelled'], default: 'draft' },
    registrationsClosed: { type: Boolean, default: false },

    landingPage: {
      template: { type: String, default: 'classic' },
      heading: String,
      subheading: String,
      highlights: [String],
      theme: {
        primaryColor: { type: String, default: '#4f46e5' },
        backgroundColor: { type: String, default: '#ffffff' },
        fontFamily: { type: String, default: 'Arial, sans-serif' },
      },
      sections: [sectionSchema], // array order = display order on the page
    },

    formFields: [formFieldSchema],

    ticketCategories: [ticketCategorySchema],
    maxRegistrations: { type: Number, default: 100 },
    registrationStart: Date,
    registrationEnd: Date,
  },
  { timestamps: true }
);

module.exports = mongoose.model('Event', eventSchema);