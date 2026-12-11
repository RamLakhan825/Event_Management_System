const request = require('supertest');
const app = require('../src/app');
const h = require('./helpers');

beforeAll(h.startDb);
afterAll(h.stopDb);
beforeEach(h.clearDb);

const bearer = (t) => ({ Authorization: `Bearer ${t}` });

describe('Landing page builder', () => {
  test('updates heading, theme and reorders sections', async () => {
    const token = await h.signup();
    const event = await h.createEvent(token);
    const reversed = [...event.landingPage.sections]
      .reverse()
      .map(({ kind, title, content, visible }) => ({ kind, title, content, visible }));

    const res = await request(app)
      .put(`/api/events/${event._id}/landing-page`)
      .set(bearer(token))
      .send({ heading: 'Welcome!', theme: { primaryColor: '#ff0000' }, sections: reversed });

    expect(res.status).toBe(200);
    expect(res.body.heading).toBe('Welcome!');
    expect(res.body.theme.primaryColor).toBe('#ff0000');
    expect(res.body.sections[0].kind).toBe('contact'); // was last, now first
  });

  test('rejects unknown section kinds', async () => {
    const token = await h.signup();
    const event = await h.createEvent(token);
    const res = await request(app)
      .put(`/api/events/${event._id}/landing-page`)
      .set(bearer(token))
      .send({ sections: [{ kind: 'hacking' }] });
    expect(res.status).toBe(400);
  });
});

describe('Form builder', () => {
  test('saves custom fields with options', async () => {
    const token = await h.signup();
    const event = await h.createEvent(token);
    const res = await request(app)
      .put(`/api/events/${event._id}/form`)
      .set(bearer(token))
      .send({
        formFields: [
          { label: 'Full Name', fieldType: 'text', required: true },
          { label: 'Year of Study', fieldType: 'dropdown', options: ['1st', '2nd'] },
        ],
      });
    expect(res.status).toBe(200);
    expect(res.body[0].key).toBe('full_name');
    expect(res.body[1].options).toEqual(['1st', '2nd']);
  });

  test('dropdown without options is rejected', async () => {
    const token = await h.signup();
    const event = await h.createEvent(token);
    const res = await request(app)
      .put(`/api/events/${event._id}/form`)
      .set(bearer(token))
      .send({ formFields: [{ label: 'Branch', fieldType: 'dropdown' }] });
    expect(res.status).toBe(400);
  });

  test('duplicate labels are rejected', async () => {
    const token = await h.signup();
    const event = await h.createEvent(token);
    const res = await request(app)
      .put(`/api/events/${event._id}/form`)
      .set(bearer(token))
      .send({ formFields: [{ label: 'Name', fieldType: 'text' }, { label: 'Name', fieldType: 'text' }] });
    expect(res.status).toBe(400);
  });
});

describe('Ticket categories', () => {
  test('saves multiple categories and limits', async () => {
    const token = await h.signup();
    const event = await h.createEvent(token);
    const res = await request(app)
      .put(`/api/events/${event._id}/tickets`)
      .set(bearer(token))
      .send({
        ticketCategories: [{ name: 'General', quantity: 50 }, { name: 'VIP', quantity: 10 }],
        maxRegistrations: 60,
        registrationStart: '2027-01-01',
        registrationEnd: '2027-03-10',
      });
    expect(res.status).toBe(200);
    expect(res.body.ticketCategories).toHaveLength(2);
    expect(res.body.maxRegistrations).toBe(60);
  });

  test('rejects zero quantity and end date before start date', async () => {
    const token = await h.signup();
    const event = await h.createEvent(token);
    const r1 = await request(app)
      .put(`/api/events/${event._id}/tickets`)
      .set(bearer(token))
      .send({ ticketCategories: [{ name: 'General', quantity: 0 }] });
    const r2 = await request(app)
      .put(`/api/events/${event._id}/tickets`)
      .set(bearer(token))
      .send({ registrationStart: '2027-03-10', registrationEnd: '2027-01-01' });
    expect(r1.status).toBe(400);
    expect(r2.status).toBe(400);
  });
});

describe('Cross-organization access to builders', () => {
  test('org B cannot change org A landing page, form, tickets or status', async () => {
    const tokenA = await h.signup('a@test.com');
    const tokenB = await h.signup('b@test.com');
    const event = await h.createEvent(tokenA);
    const id = event._id;

    const calls = [
      request(app).put(`/api/events/${id}/landing-page`).set(bearer(tokenB)).send({ heading: 'x' }),
      request(app).put(`/api/events/${id}/form`).set(bearer(tokenB)).send({ formFields: [] }),
      request(app).put(`/api/events/${id}/tickets`).set(bearer(tokenB)).send({ maxRegistrations: 5 }),
      request(app).patch(`/api/events/${id}/status`).set(bearer(tokenB)).send({ action: 'publish' }),
      request(app).get(`/api/events/${id}/registrations`).set(bearer(tokenB)),
      request(app).get(`/api/events/${id}/stats`).set(bearer(tokenB)),
    ];
    for (const res of await Promise.all(calls)) expect(res.status).toBe(404);
  });
});