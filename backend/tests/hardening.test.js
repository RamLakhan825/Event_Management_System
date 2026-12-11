const request = require('supertest');
const app = require('../src/app');
const Organization = require('../src/models/Organization');
const h = require('./helpers');

beforeAll(h.startDb);
afterAll(h.stopDb);
beforeEach(h.clearDb);

const bearer = (t) => ({ Authorization: `Bearer ${t}` });

// creates an event for a fresh organization, publishes it, and returns the event
async function publishedEvent(token, extra = {}) {
  const event = await h.createEvent(token, extra);
  await request(app).patch(`/api/events/${event._id}/status`).set(bearer(token)).send({ action: 'publish' });
  return event;
}

describe('Hardening', () => {
  test('malformed JSON returns 400, not 500', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expect(res.status).toBe(400);
  });

  test('a non-image upload is rejected', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .field('name', 'Acme')
      .field('email', 'x@test.com')
      .field('phone', '9876543210')
      .field('password', 'secret123')
      .attach('logo', Buffer.from('<script>alert(1)</script>'), { filename: 'evil.html', contentType: 'text/html' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/image/i);
  });

  test('a deactivated organization is locked out immediately', async () => {
    const token = await h.signup();
    await Organization.updateMany({}, { isActive: false });

    const me = await request(app).get('/api/auth/me').set(bearer(token));
    expect(me.status).toBe(401); // the old token stops working

    const login = await request(app).post('/api/auth/login').send({ email: 'org@test.com', password: 'secret123' });
    expect(login.status).toBe(403);
  });

  test('registration with data: null returns 400, not 500', async () => {
    const token = await h.signup();
    const event = await publishedEvent(token);
    const res = await request(app)
      .post(`/api/public/events/${event.slug}/register`)
      .send({ ticketCategoryId: event.ticketCategories[0]._id, data: null });
    expect(res.status).toBe(400);
    expect(res.body.errors.fullName).toBeDefined();
  });

  test('registration is closed for a past event that has no end date', async () => {
    const token = await h.signup();
    const event = await publishedEvent(token, { date: '2020-01-01' });
    const res = await request(app)
      .post(`/api/public/events/${event.slug}/register`)
      .send({ ticketCategoryId: event.ticketCategories[0]._id, data: { fullName: 'Asha', email: 'a@test.com' } });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/ended/i);
  });

  test('the public event API does not leak private data', async () => {
    const token = await h.signup();
    const event = await publishedEvent(token);
    const res = await request(app).get(`/api/public/events/${event.slug}`);

    expect(res.status).toBe(200);
    expect(res.body.organization.name).toBe('Test Org');
    expect(res.body.organization.email).toBeUndefined();
    expect(res.body.organization.password).toBeUndefined();
    expect(res.body.registration.categories[0].registered).toBeUndefined();
    expect(res.body._id).toBeUndefined();
  });
});