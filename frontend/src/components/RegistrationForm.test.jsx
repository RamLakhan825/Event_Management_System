import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import RegistrationForm from './RegistrationForm';
import api from '../api';

vi.mock('../api', () => ({
  default: { post: vi.fn() },
  errorMessage: () => 'Server error',
}));

const makeEvent = (state = 'open') => ({
  slug: 'fest',
  formFields: [{ label: 'Full Name', key: 'fullName', fieldType: 'text', required: true }],
  registration: {
    state,
    seatsRemaining: 5,
    categories: [{ _id: 'c1', name: 'General', remaining: 5 }],
  },
});

const setup = (event) =>
  render(
    <MemoryRouter>
      <RegistrationForm event={event} />
    </MemoryRouter>
  );

beforeEach(() => vi.clearAllMocks());

test('shows errors and does not call the server when the form is empty', async () => {
  setup(makeEvent());
  await userEvent.click(screen.getByRole('button', { name: 'Register' }));

  expect(screen.getByText('Please choose a ticket category')).toBeTruthy();
  expect(screen.getByText('Full Name is required')).toBeTruthy();
  expect(api.post).not.toHaveBeenCalled();
});

test('submits the chosen ticket and answers', async () => {
  api.post.mockResolvedValue({ data: { registrationId: 'REG-1' } });
  setup(makeEvent());

  await userEvent.click(screen.getByRole('radio', { name: /General/ }));
  await userEvent.type(screen.getByRole('textbox'), 'Asha');
  await userEvent.click(screen.getByRole('button', { name: 'Register' }));

  expect(api.post).toHaveBeenCalledWith('/public/events/fest/register', {
    ticketCategoryId: 'c1',
    data: { fullName: 'Asha' },
  });
});

test('shows a notice instead of the form when registrations are closed', () => {
  setup(makeEvent('closed'));
  expect(screen.getByText('Registrations are closed.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Register' })).toBeNull();
});