const request = require('supertest');
const app = require('../src/app');
const Registration = require('../src/models/Registration');
const h = require('./helpers');

beforeAll(h.startDb);
afterAll(h.stopDb);

let token, event, catId;
const auth = () => ({ Authorization: `Bearer ${token}` });

const publish = () => request(app).patch(`/api/events/${event._id}/status`).set(auth()).send({ action: 'publish' });
const setTickets = (body) => request(app).put(`/api/events/${event._id}/tickets`).set(auth()).send(body);
const register = (body = {}) =>
  request(app)
    .post(`/api/public/events/${event.slug}/register`)
    .send({
      ticketCategoryId: catId,
      data: { fullName: 'Asha Rao', email: 'asha@test.com', phone: '9876543210' },
      ...body,
    });

beforeEach(async () => {
  await h.clearDb();
  token = await h.signup();
  event = await h.createEvent(token);
  catId = event.ticketCategories[0]._id;
});

describe('Public event page', () => {
  test('draft event is hidden, published event is visible', async () => {
    const before = await request(app).get(`/api/public/events/${event.slug}`);
    expect(before.status).toBe(404);

    await publish();
    const after = await request(app).get(`/api/public/events/${event.slug}`);
    expect(after.status).toBe(200);
    expect(after.body.name).toBe('Tech Fest 2027');
    expect(after.body.registration.state).toBe('open');
    expect(after.body.registration.categories[0].remaining).toBe(100);
    expect(after.body.formFields).toHaveLength(3);
  });

  test('unpublished event disappears again', async () => {
    await publish();
    await request(app).patch(`/api/events/${event._id}/status`).set(auth()).send({ action: 'unpublish' });
    const res = await request(app).get(`/api/public/events/${event.slug}`);
    expect(res.status).toBe(404);
  });

  test('dashboard counts a published upcoming event as active', async () => {
    await publish();
    const res = await request(app).get('/api/dashboard').set(auth());
    expect(res.body.activeEvents).toBe(1);
  });
});

describe('Participant registration', () => {
  test('cannot register for an unpublished event', async () => {
    const res = await register();
    expect(res.status).toBe(404);
  });

  test('registers successfully and gets a registration ID', async () => {
    await publish();
    const res = await register();
    expect(res.status).toBe(201);
    expect(res.body.registrationId).toMatch(/^REG-[A-F0-9]{8}$/);
    expect(res.body.ticket).toBe('General');

    const confirm = await request(app).get(`/api/public/registrations/${res.body.registrationId}`);
    expect(confirm.status).toBe(200);
    expect(confirm.body.name).toBe('Asha Rao');
  });

  test('seats remaining goes down after a registration', async () => {
    await publish();
    await register();
    const res = await request(app).get(`/api/public/events/${event.slug}`);
    expect(res.body.registration.categories[0].remaining).toBe(99);
    expect(res.body.registration.seatsRemaining).toBe(99);
  });

  test('required field missing -> 400 with field error', async () => {
    await publish();
    const res = await register({ data: { email: 'asha@test.com' } });
    expect(res.status).toBe(400);
    expect(res.body.errors.fullName).toBeDefined();
  });

  test('invalid email and phone -> 400', async () => {
    await publish();
    const res = await register({ data: { fullName: 'Asha', email: 'bad-email', phone: 'abc' } });
    expect(res.status).toBe(400);
    expect(res.body.errors.email).toBeDefined();
    expect(res.body.errors.phone).toBeDefined();
  });

  test('invalid ticket category -> 400', async () => {
    await publish();
    const res = await register({ ticketCategoryId: '64b000000000000000000000' });
    expect(res.status).toBe(400);
  });

  test('same email cannot register twice', async () => {
    await publish();
    await register();
    const res = await register();
    expect(res.status).toBe(409);
  });

  test('validates dropdown choices and number ranges from a custom form', async () => {
    await request(app)
      .put(`/api/events/${event._id}/form`)
      .set(auth())
      .send({
        formFields: [
          { label: 'Full Name', key: 'fullName', fieldType: 'text', required: true },
          { label: 'Email', key: 'email', fieldType: 'email', required: true },
          { label: 'Year', key: 'year', fieldType: 'dropdown', options: ['1st', '2nd'], required: true },
          { label: 'Age', key: 'age', fieldType: 'number', min: 16, max: 60 },
        ],
      });
    await publish();

    const bad = await register({ data: { fullName: 'A', email: 'a@test.com', year: '5th', age: 10 } });
    expect(bad.status).toBe(400);
    expect(bad.body.errors.year).toBeDefined();
    expect(bad.body.errors.age).toBeDefined();

    const good = await register({ data: { fullName: 'A', email: 'a@test.com', year: '1st', age: 20 } });
    expect(good.status).toBe(201);
  });
});

describe('Capacity and registration window', () => {
  test('stops when a category is sold out', async () => {
    await setTickets({ ticketCategories: [{ _id: catId, name: 'General', quantity: 1 }] });
    await publish();

    expect((await register()).status).toBe(201);
    const second = await register({ data: { fullName: 'B', email: 'b@test.com' } });
    expect(second.status).toBe(400);
    expect(second.body.message).toMatch(/sold out/i);
  });

  test('stops when the event max limit is reached', async () => {
    await setTickets({ maxRegistrations: 1 });
    await publish();
    await register();
    const res = await register({ data: { fullName: 'B', email: 'b@test.com' } });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/sold out/i);
  });

  test('stops after the registration end date', async () => {
    await setTickets({ registrationStart: '2020-01-01', registrationEnd: '2020-02-01' });
    await publish();
    const res = await register();
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/ended/i);
  });

  test('stops before the registration start date', async () => {
    await setTickets({ registrationStart: '2099-01-01', registrationEnd: '2099-02-01' });
    await publish();
    const res = await register();
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/not started/i);
  });

  test('organizer can close and re-open registrations', async () => {
    await publish();
    await request(app).patch(`/api/events/${event._id}/status`).set(auth()).send({ action: 'close' });
    expect((await register()).status).toBe(400);

    await request(app).patch(`/api/events/${event._id}/status`).set(auth()).send({ action: 'open' });
    expect((await register()).status).toBe(201);
  });

  test('cannot lower a category below its registrations', async () => {
    await setTickets({ ticketCategories: [{ _id: catId, name: 'General', quantity: 5 }] });
    await publish();
    await register();
    await register({ data: { fullName: 'B', email: 'b@test.com' } });
    const res = await setTickets({ ticketCategories: [{ _id: catId, name: 'General', quantity: 1 }] });
    expect(res.status).toBe(400);
  });
});

describe('Participant management', () => {
  beforeEach(async () => {
    await setTickets({
      ticketCategories: [{ _id: catId, name: 'General', quantity: 10 }, { name: 'VIP', quantity: 5 }],
    });
    await publish();
    const full = await request(app).get(`/api/events/${event._id}`).set(auth());
    event.vipId = full.body.ticketCategories[1]._id;

    await register({ data: { fullName: 'Asha Rao', email: 'asha@test.com', phone: '9876543210' } });
    await register({
      data: { fullName: 'Bala Kumar', email: 'bala@test.com', phone: '9123456780' },
      ticketCategoryId: event.vipId,
    });
  });

  test('lists all participants', async () => {
    const res = await request(app).get(`/api/events/${event._id}/registrations`).set(auth());
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
  });

  test('searches by name, email and phone', async () => {
    const get = (q) => request(app).get(`/api/events/${event._id}/registrations?search=${q}`).set(auth());
    expect((await get('asha')).body.total).toBe(1);
    expect((await get('bala@test')).body.total).toBe(1);
    expect((await get('9123')).body.total).toBe(1);
    expect((await get('nobody')).body.total).toBe(0);
  });

  test('regex characters in search do not crash the server', async () => {
    const res = await request(app).get(`/api/events/${event._id}/registrations?search=(`).set(auth());
    expect(res.status).toBe(200);
  });

  test('filters by ticket category and date', async () => {
    const byTicket = await request(app).get(`/api/events/${event._id}/registrations?ticket=${event.vipId}`).set(auth());
    expect(byTicket.body.total).toBe(1);
    expect(byTicket.body.items[0].name).toBe('Bala Kumar');

    const future = await request(app).get(`/api/events/${event._id}/registrations?from=2099-01-01`).set(auth());
    expect(future.body.total).toBe(0);

    const today = new Date().toISOString().slice(0, 10);
    const inRange = await request(app)
      .get(`/api/events/${event._id}/registrations?from=${today}&to=${today}`)
      .set(auth());
    expect(inRange.body.total).toBe(2);
  });

  test('shows full details of one participant', async () => {
    const list = await request(app).get(`/api/events/${event._id}/registrations`).set(auth());
    const one = await request(app).get(`/api/events/${event._id}/registrations/${list.body.items[0]._id}`).set(auth());
    expect(one.status).toBe(200);
    expect(one.body.data.email).toBeDefined();
  });

  test('exports CSV with a header and one row per participant', async () => {
    const res = await request(app).get(`/api/events/${event._id}/registrations/export`).set(auth());
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    const lines = res.text.split('\n');
    expect(lines[0]).toBe('Registration ID,Ticket,Registered At,Full Name,Email,Phone');
    expect(lines).toHaveLength(3);
    expect(res.text).toContain('asha@test.com');
  });

  test('stats show totals per category and seats remaining', async () => {
    const res = await request(app).get(`/api/events/${event._id}/stats`).set(auth());
    expect(res.body.totalRegistrations).toBe(2);
    expect(res.body.seatsRemaining).toBe(98);
    expect(res.body.perCategory.find((c) => c.name === 'VIP').registered).toBe(1);
    expect(res.body.overTime[0].count).toBe(2);
  });

  test('deleting the event deletes its registrations', async () => {
    await request(app).delete(`/api/events/${event._id}`).set(auth());
    expect(await Registration.countDocuments()).toBe(0);
  });
});