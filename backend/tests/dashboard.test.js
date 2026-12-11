const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const Registration = require('../src/models/Registration');
const h = require('./helpers');

beforeAll(h.startDb);
afterAll(h.stopDb);
beforeEach(h.clearDb);

const bearer = (t) => ({ Authorization: `Bearer ${t}` });

describe('Dashboard', () => {
  test('requires login', async () => {
    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(401);
  });

  test('is empty for a new organization', async () => {
    const token = await h.signup();
    const res = await request(app).get('/api/dashboard').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.totalEvents).toBe(0);
    expect(res.body.activeEvents).toBe(0);
    expect(res.body.totalRegistrations).toBe(0);
    expect(res.body.upcomingEvents).toEqual([]);
    expect(res.body.pastEvents).toEqual([]);
    expect(res.body.recentRegistrations).toEqual([]);
  });

  test('counts upcoming, past and active events', async () => {
    const token = await h.signup();
    await h.createEvent(token); // upcoming (2027), draft
    await h.createEvent(token, { name: 'Old Event', date: '2020-01-01' }); // past

    const res = await request(app).get('/api/dashboard').set(bearer(token));
    expect(res.body.totalEvents).toBe(2);
    expect(res.body.upcomingEvents).toHaveLength(1);
    expect(res.body.pastEvents).toHaveLength(1);
    expect(res.body.activeEvents).toBe(0); // nothing is published yet
  });

  test('shows registrations only from this organization', async () => {
    const tokenA = await h.signup('a@test.com');
    const tokenB = await h.signup('b@test.com');
    const eventA = await h.createEvent(tokenA);
    const eventB = await h.createEvent(tokenB);

    const fakeReg = (event, id) => ({
      event: event._id,
      registrationId: id,
      ticketCategory: new mongoose.Types.ObjectId(),
      ticketCategoryName: 'General',
      name: 'Asha',
      email: 'asha@test.com',
    });
    await Registration.create(fakeReg(eventA, 'REG-AAAA0001'));
    await Registration.create(fakeReg(eventA, 'REG-AAAA0002'));
    await Registration.create(fakeReg(eventB, 'REG-BBBB0001'));

    const res = await request(app).get('/api/dashboard').set(bearer(tokenA));
    expect(res.body.totalRegistrations).toBe(2); // not 3
    expect(res.body.recentRegistrations).toHaveLength(2);
    expect(res.body.recentRegistrations[0].event.name).toBe('Tech Fest 2027');
  });
});