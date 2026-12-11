process.env.JWT_SECRET = 'test-secret'; // must be set before the app is loaded
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app'); // this also loads .env

exports.startDb = async () => {
  const uri = process.env.TEST_MONGO_URI;
  if (!uri) throw new Error('Set TEST_MONGO_URI in backend/.env (a database whose name ends with _test)');

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });

  // clearDb deletes EVERYTHING, so refuse to run on anything that is not clearly a test database
  if (!mongoose.connection.name.endsWith('_test')) {
    const name = mongoose.connection.name;
    await mongoose.disconnect();
    throw new Error(`Refusing to run tests on "${name}". The database name must end with _test`);
  }
};

exports.stopDb = async () => {
  await mongoose.disconnect();
};

// empties every collection, so each test starts from a clean database
exports.clearDb = async () => {
  const collections = mongoose.connection.collections;
  for (const name in collections) await collections[name].deleteMany({});
};

// creates an organization and returns its login token
exports.signup = async (email = 'org@test.com') => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Test Org', email, phone: '9876543210', password: 'secret123', description: 'We host events' });
  return res.body.token;
};

// creates an event for the given org token and returns the event JSON
exports.createEvent = async (token, extra = {}) => {
  const res = await request(app)
    .post('/api/events')
    .set('Authorization', `Bearer ${token}`)
    .send({
      name: 'Tech Fest 2027',
      description: 'The biggest tech fest',
      category: 'Technology',
      date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      startTime: '10:00',
      endTime: '17:00',
      mode: 'offline',
      venue: 'Bengaluru',
      ...extra,
    });
  return res.body;
};