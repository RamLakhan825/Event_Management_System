import { render, screen } from '@testing-library/react';
import PageRenderer from './PageRenderer';

const event = {
  name: 'Fest',
  description: 'Event description',
  date: '2027-03-15T00:00:00.000Z',
  startTime: '10:00',
  endTime: '12:00',
  mode: 'offline',
  venue: 'Bengaluru',
  landingPage: {
    template: 'classic',
    heading: 'Welcome',
    highlights: ['Free food'],
    theme: { primaryColor: '#4f46e5', backgroundColor: '#ffffff', fontFamily: 'Arial' },
    sections: [
      { kind: 'about', title: 'About', content: 'About text', visible: true },
      { kind: 'faqs', title: 'FAQs', content: [{ question: 'Q1', answer: 'A1' }], visible: false },
      { kind: 'speakers', title: 'Speakers', content: [], visible: true },
      { kind: 'sponsors', title: 'Sponsors', content: [{ name: 'EvilCorp', link: 'javascript:alert(1)' }], visible: true },
    ],
  },
};

test('shows heading, highlights and visible sections', () => {
  render(<PageRenderer event={event} registrationSlot={<div>FORM</div>} />);
  expect(screen.getByText('Welcome')).toBeTruthy();
  expect(screen.getByText('Free food')).toBeTruthy();
  expect(screen.getByText('About text')).toBeTruthy();
  expect(screen.getByText('FORM')).toBeTruthy();
});

test('hides hidden and empty sections', () => {
  render(<PageRenderer event={event} registrationSlot={null} />);
  expect(screen.queryByText('FAQs')).toBeNull(); // visible: false
  expect(screen.queryByText('Speakers')).toBeNull(); // no content
});

test('does not turn a javascript: sponsor link into a clickable link', () => {
  render(<PageRenderer event={event} registrationSlot={null} />);
  expect(screen.getByText('EvilCorp').closest('a')).toBeNull();
});