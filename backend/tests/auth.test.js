const request = require('supertest');
const app = require('../src/app');
const h = require('./helpers');

beforeAll(h.startDb);
afterAll(h.stopDb);
beforeEach(h.clearDb);

const validOrg = { name: 'Acme', email: 'acme@test.com', phone: '9876543210', password: 'secret123' };

describe('Organization auth', () => {
  test('registers an organization and does not leak the password', async () => {
    const res = await request(app).post('/api/auth/register').send(validOrg);
    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.organization.email).toBe('acme@test.com');
    expect(res.body.organization.password).toBeUndefined();
  });

  test('rejects missing fields', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'Acme' });
    expect(res.status).toBe(400);
  });

  test('rejects short password and bad email', async () => {
    const r1 = await request(app).post('/api/auth/register').send({ ...validOrg, password: '123' });
    const r2 = await request(app).post('/api/auth/register').send({ ...validOrg, email: 'not-an-email' });
    expect(r1.status).toBe(400);
    expect(r2.status).toBe(400);
  });

  test('rejects duplicate email', async () => {
    await request(app).post('/api/auth/register').send(validOrg);
    const res = await request(app).post('/api/auth/register').send(validOrg);
    expect(res.status).toBe(409);
  });

  test('logs in with correct credentials', async () => {
    await request(app).post('/api/auth/register').send(validOrg);
    const res = await request(app).post('/api/auth/login').send({ email: 'acme@test.com', password: 'secret123' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  test('rejects wrong password', async () => {
    await request(app).post('/api/auth/register').send(validOrg);
    const res = await request(app).post('/api/auth/login').send({ email: 'acme@test.com', password: 'wrong-pass' });
    expect(res.status).toBe(401);
  });

  test('/me needs a valid token', async () => {
    const noToken = await request(app).get('/api/auth/me');
    expect(noToken.status).toBe(401);

    const token = await h.signup();
    const ok = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(ok.status).toBe(200);
    expect(ok.body.organization.name).toBe('Test Org');
  });
});