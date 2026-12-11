const defaultSections = () => [
  { kind: 'about', title: 'About the Event', content: '', visible: true },
  { kind: 'schedule', title: 'Event Schedule', content: [], visible: true },
  { kind: 'speakers', title: 'Speakers / Guests', content: [], visible: true },
  { kind: 'sponsors', title: 'Sponsors', content: [], visible: true },
  { kind: 'venue', title: 'Venue Details', content: '', visible: true },
  { kind: 'faqs', title: 'FAQs', content: [], visible: true },
  { kind: 'contact', title: 'Contact Information', content: {}, visible: true },
];

const defaultFormFields = () => [
  { label: 'Full Name', key: 'fullName', fieldType: 'text', required: true },
  { label: 'Email', key: 'email', fieldType: 'email', required: true },
  { label: 'Phone', key: 'phone', fieldType: 'phone', required: false },
];

module.exports = { defaultSections, defaultFormFields };