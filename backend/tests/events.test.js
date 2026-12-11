const request = require('supertest');
const app = require('../src/app');
const h = require('./helpers');

beforeAll(h.startDb);
afterAll(h.stopDb);
beforeEach(h.clearDb);

const bearer = (t) => ({ Authorization: `Bearer ${t}` });

describe('Event creation', () => {
  test('requires login', async () => {
    const res = await request(app).post('/api/events').send({});
    expect(res.status).toBe(401);
  });

  test('creates an event with slug, default sections, form and ticket', async () => {
    const token = await h.signup();
    const event = await h.createEvent(token);

    expect(event.slug).toBe('tech-fest-2027');
    expect(event.status).toBe('draft');
    expect(event.landingPage.sections).toHaveLength(7);
    expect(event.formFields.map((f) => f.key)).toEqual(['fullName', 'email', 'phone']);
    expect(event.ticketCategories).toHaveLength(1);
  });

  test('gives a different slug to events with the same name', async () => {
    const token = await h.signup();
    const e1 = await h.createEvent(token);
    const e2 = await h.createEvent(token);
    expect(e1.slug).not.toBe(e2.slug);
  });

  test('rejects missing required fields', async () => {
    const token = await h.signup();
    const res = await request(app).post('/api/events').set(bearer(token)).send({ name: 'Only a name' });
    expect(res.status).toBe(400);
  });

  test('ignores attempts to set status or organization from the request body', async () => {
    const token = await h.signup();
    const event = await h.createEvent(token, { status: 'published', organization: '64b000000000000000000000' });
    expect(event.status).toBe('draft');
    expect(event.organization).not.toBe('64b000000000000000000000');
  });
});

describe('Event update and delete', () => {
  test('updates event details', async () => {
    const token = await h.signup();
    const event = await h.createEvent(token);
    const res = await request(app).put(`/api/events/${event._id}`).set(bearer(token)).send({ venue: 'Mysuru' });
    expect(res.status).toBe(200);
    expect(res.body.venue).toBe('Mysuru');
  });

  test('deletes an event', async () => {
    const token = await h.signup();
    const event = await h.createEvent(token);
    const del = await request(app).delete(`/api/events/${event._id}`).set(bearer(token));
    expect(del.status).toBe(200);
    const list = await request(app).get('/api/events').set(bearer(token));
    expect(list.body).toHaveLength(0);
  });
});

describe('Access control between organizations', () => {
  let tokenA, tokenB, event;
  beforeEach(async () => {
    tokenA = await h.signup('a@test.com');
    tokenB = await h.signup('b@test.com');
    event = await h.createEvent(tokenA);
  });

  test('org B cannot read, edit or delete org A event', async () => {
    const id = event._id;
    expect((await request(app).get(`/api/events/${id}`).set(bearer(tokenB))).status).toBe(404);
    expect((await request(app).put(`/api/events/${id}`).set(bearer(tokenB)).send({ name: 'Hacked' })).status).toBe(404);
    expect((await request(app).delete(`/api/events/${id}`).set(bearer(tokenB))).status).toBe(404);
  });

  test('org B does not see org A events in its list', async () => {
    const res = await request(app).get('/api/events').set(bearer(tokenB));
    expect(res.body).toHaveLength(0);
  });

  test('org A can still access its own event', async () => {
    const res = await request(app).get(`/api/events/${event._id}`).set(bearer(tokenA));
    expect(res.status).toBe(200);
  });
});