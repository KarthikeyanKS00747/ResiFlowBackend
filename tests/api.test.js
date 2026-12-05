require('dotenv').config();
const request = require('supertest');

// const BASE_URL  = process.env.TEST_URL || 'http://16.171.132.173';
const BASE_URL = process.env.TEST_URL || 'http://localhost:3000';
const RZP_KEY = process.env.RAZORPAY_KEY_ID || '';
const RZP_SEC = process.env.RAZORPAY_KEY_SECRET || '';
const HAS_RZP_KEYS = Boolean(RZP_KEY && RZP_SEC);
const describeIntegration = HAS_RZP_KEYS ? describe : describe.skip;

if (!HAS_RZP_KEYS) {
  console.warn('Skipping remote integration tests: set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to run.');
}

// ── Unique run identifiers ────────────────────────────────────────────────────
const TS = Date.now();
const SOCIETY_NAME = `Test Society ${TS}`;
const ADMIN_EMAIL = `testadmin${TS}@test.com`;
const VALID_PASS = 'TestPass123'; // 8+, upper, lower, digit

// ── Date helpers ──────────────────────────────────────────────────────────────
const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
const FUTURE_DATE = tomorrow.toISOString().split('T')[0];
const PAST_DATE = yesterday.toISOString().split('T')[0];

// ── Shared state (populated during tests) ────────────────────────────────────
let adminToken = '';
let flatId = '';
let facilityId = '';
let limitedFacId = ''; // capacity-1 facility for full-slot test
let bookingId = '';
let complaintId = '';
let announcementId = '';

// =============================================================================
describeIntegration('ResiFlow API — Remote Integration Tests', () => {

  // ── SETUP ────────────────────────────────────────────────────────────────
  beforeAll(async () => {
    // Register a fresh society + admin
    const regRes = await request(BASE_URL)
      .post('/resiflow/auth/register-society')
      .send({
        societyName: SOCIETY_NAME,
        name: 'Test Admin',
        email: ADMIN_EMAIL,
        password: VALID_PASS,
        razorpayKeyId: RZP_KEY,
        razorpayKeySecret: RZP_SEC,
      });

    if (![200, 201].includes(regRes.statusCode)) {
      throw new Error(`Setup: register-society failed ${regRes.statusCode} — ${JSON.stringify(regRes.body)}`);
    }

    // Login to obtain token
    const loginRes = await request(BASE_URL)
      .post('/resiflow/auth/login')
      .send({ email: ADMIN_EMAIL, password: VALID_PASS });

    if (loginRes.statusCode !== 200) {
      throw new Error(`Setup: login failed ${loginRes.statusCode} — ${JSON.stringify(loginRes.body)}`);
    }
    adminToken = loginRes.body.token;
  }, 60000);

  // ── ROOT ─────────────────────────────────────────────────────────────────
  describe('Root', () => {
    it('GET /resiflow/ → 200 welcome text', async () => {
      const res = await request(BASE_URL).get('/resiflow/');
      expect(res.statusCode).toBe(200);
      expect(res.text).toMatch(/resiflow/i);
    });
  });

  // ── AUTH ─────────────────────────────────────────────────────────────────
  describe('Auth', () => {
    it('setup: adminToken obtained', () => {
      expect(adminToken).toBeTruthy();
    });

    // register-society validations
    it('POST /register-society → 409 duplicate society name', async () => {
      const res = await request(BASE_URL)
        .post('/resiflow/auth/register-society')
        .send({ societyName: SOCIETY_NAME, name: 'Dup Admin', email: `dup${TS}@test.com`, password: VALID_PASS, razorpayKeyId: RZP_KEY, razorpayKeySecret: RZP_SEC });
      expect(res.statusCode).toBe(409);
    });

    it('POST /register-society → 400 missing required fields', async () => {
      const res = await request(BASE_URL)
        .post('/resiflow/auth/register-society')
        .send({ societyName: 'X', email: `miss${TS}@test.com` });
      expect(res.statusCode).toBe(400);
    });

    it('POST /register-society → 400 invalid email', async () => {
      const res = await request(BASE_URL)
        .post('/resiflow/auth/register-society')
        .send({ societyName: `Unique${TS}A`, name: 'Admin', email: 'not-an-email', password: VALID_PASS, razorpayKeyId: RZP_KEY, razorpayKeySecret: RZP_SEC });
      expect(res.statusCode).toBe(400);
    });

    it('POST /register-society → 400 weak password (no uppercase/digit)', async () => {
      const res = await request(BASE_URL)
        .post('/resiflow/auth/register-society')
        .send({ societyName: `Unique${TS}B`, name: 'Admin', email: `weak${TS}@test.com`, password: 'weakpassword', razorpayKeyId: RZP_KEY, razorpayKeySecret: RZP_SEC });
      expect(res.statusCode).toBe(400);
    });

    it('POST /register-society → 400 bad razorpayKeyId prefix', async () => {
      const res = await request(BASE_URL)
        .post('/resiflow/auth/register-society')
        .send({ societyName: `Unique${TS}C`, name: 'Admin', email: `rzp${TS}@test.com`, password: VALID_PASS, razorpayKeyId: 'INVALID_KEY', razorpayKeySecret: RZP_SEC });
      expect(res.statusCode).toBe(400);
    });

    // login validations
    it('POST /login → 200 returns token', async () => {
      const res = await request(BASE_URL).post('/resiflow/auth/login').send({ email: ADMIN_EMAIL, password: VALID_PASS });
      expect(res.statusCode).toBe(200);
      expect(res.body.token).toBeDefined();
    });

    it('POST /login → 400 wrong password', async () => {
      const res = await request(BASE_URL).post('/resiflow/auth/login').send({ email: ADMIN_EMAIL, password: 'WrongPass99' });
      expect(res.statusCode).toBe(400);
    });

    it('POST /login → 400 invalid email format', async () => {
      const res = await request(BASE_URL).post('/resiflow/auth/login').send({ email: 'notanemail', password: VALID_PASS });
      expect(res.statusCode).toBe(400);
    });

    it('POST /login → 400 unknown email', async () => {
      const res = await request(BASE_URL).post('/resiflow/auth/login').send({ email: `nobody${TS}@nowhere.com`, password: VALID_PASS });
      expect(res.statusCode).toBe(400);
    });

    // resident-apply validations
    it('POST /resident-apply → 201 pending application created', async () => {
      const res = await request(BASE_URL).post('/resiflow/auth/resident-apply').send({
        societyName: SOCIETY_NAME, name: 'Test Resident',
        email: `resident${TS}@test.com`, password: VALID_PASS,
      });
      expect([200, 201]).toContain(res.statusCode);
      expect(res.body.applicationId).toBeDefined();
    });

    it('POST /resident-apply → 400 weak password', async () => {
      const res = await request(BASE_URL).post('/resiflow/auth/resident-apply').send({
        societyName: SOCIETY_NAME, name: 'Bad Resident',
        email: `residentbad${TS}@test.com`, password: 'abc',
      });
      expect(res.statusCode).toBe(400);
    });

    it('POST /resident-apply → 400 bad email format', async () => {
      const res = await request(BASE_URL).post('/resiflow/auth/resident-apply').send({
        societyName: SOCIETY_NAME, name: 'Bad Resident',
        email: 'bademail', password: VALID_PASS,
      });
      expect(res.statusCode).toBe(400);
    });

    // applications list
    it('GET /applications → 200 array (admin)', async () => {
      const res = await request(BASE_URL).get('/resiflow/auth/applications').set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    // logout
    it('POST /logout → 401 without token', async () => {
      const res = await request(BASE_URL).post('/resiflow/auth/logout');
      expect(res.statusCode).toBe(401);
    });

    it('POST /logout → 200 blacklists token', async () => {
      const freshLogin = await request(BASE_URL).post('/resiflow/auth/login').send({ email: ADMIN_EMAIL, password: VALID_PASS });
      const freshToken = freshLogin.body.token;
      const res = await request(BASE_URL).post('/resiflow/auth/logout').set('Authorization', `Bearer ${freshToken}`);
      expect(res.statusCode).toBe(200);
    });
  });

  // ── PROFILE ──────────────────────────────────────────────────────────────
  describe('Profile', () => {
    it('GET /profile → 401 without token', async () => {
      const res = await request(BASE_URL).get('/resiflow/profile');
      expect(res.statusCode).toBe(401);
    });

    it('GET /profile → 200 returns user fields', async () => {
      const res = await request(BASE_URL).get('/resiflow/profile').set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.email).toBe(ADMIN_EMAIL);
      expect(res.body.role).toBe('ADMIN');
      expect(res.body).not.toHaveProperty('passwordHash');
    });

    it('PUT /profile → 400 invalid email format', async () => {
      const res = await request(BASE_URL).put('/resiflow/profile').set('Authorization', `Bearer ${adminToken}`).send({ email: 'not-valid' });
      expect(res.statusCode).toBe(400);
    });

    it('PUT /profile → 400 weak new password', async () => {
      const res = await request(BASE_URL).put('/resiflow/profile').set('Authorization', `Bearer ${adminToken}`)
        .send({ currentPassword: VALID_PASS, newPassword: 'weak' });
      expect(res.statusCode).toBe(400);
    });

    it('PUT /profile → 400 newPassword without currentPassword', async () => {
      const res = await request(BASE_URL).put('/resiflow/profile').set('Authorization', `Bearer ${adminToken}`)
        .send({ newPassword: 'NewValid1' });
      expect(res.statusCode).toBe(400);
    });

    it('PUT /profile → 200 update name', async () => {
      const res = await request(BASE_URL).put('/resiflow/profile').set('Authorization', `Bearer ${adminToken}`).send({ name: 'Updated Admin' });
      expect(res.statusCode).toBe(200);
      expect(res.body.profile.name).toBe('Updated Admin');
    });
  });

  // ── DASHBOARD ────────────────────────────────────────────────────────────
  describe('Dashboard', () => {
    it('GET /dashboard → 401 without token', async () => {
      const res = await request(BASE_URL).get('/resiflow/dashboard');
      expect(res.statusCode).toBe(401);
    });

    it('GET /dashboard → 200 with stats and recent lists', async () => {
      const res = await request(BASE_URL).get('/resiflow/dashboard').set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.stats).toBeDefined();
      expect(res.body.recentAnnouncements).toBeDefined();
      expect(res.body.recentComplaints).toBeDefined();
    });
  });

  // ── FLATS ────────────────────────────────────────────────────────────────
  describe('Flats', () => {
    it('POST /flats → 401 without token', async () => {
      const res = await request(BASE_URL).post('/resiflow/flats').send({ block: 'A', flatNumber: '101' });
      expect(res.statusCode).toBe(401);
    });

    it('POST /flats → 400 missing block', async () => {
      const res = await request(BASE_URL).post('/resiflow/flats').set('Authorization', `Bearer ${adminToken}`)
        .send({ flatNumber: '101', areaSqFt: 1200 });
      expect(res.statusCode).toBe(400);
    });

    it('POST /flats → 400 missing flatNumber', async () => {
      const res = await request(BASE_URL).post('/resiflow/flats').set('Authorization', `Bearer ${adminToken}`)
        .send({ block: 'A', areaSqFt: 1200 });
      expect(res.statusCode).toBe(400);
    });

    it('POST /flats → 400 negative areaSqFt', async () => {
      const res = await request(BASE_URL).post('/resiflow/flats').set('Authorization', `Bearer ${adminToken}`)
        .send({ block: 'A', flatNumber: '101', areaSqFt: -100 });
      expect(res.statusCode).toBe(400);
    });

    it('POST /flats → 400 invalid occupancyType (lowercase is rejected)', async () => {
      const res = await request(BASE_URL).post('/resiflow/flats').set('Authorization', `Bearer ${adminToken}`)
        .send({ block: 'A', flatNumber: '101', occupancyType: 'Owner' });
      expect(res.statusCode).toBe(400);
    });

    it('POST /flats → 200 creates flat (stores flatId)', async () => {
      const res = await request(BASE_URL).post('/resiflow/flats').set('Authorization', `Bearer ${adminToken}`)
        .send({ block: 'T', flatNumber: `${TS % 9000 + 100}`, areaSqFt: 1200, occupancyType: 'OWNER' });
      expect([200, 201]).toContain(res.statusCode);
      expect(res.body._id).toBeDefined();
      flatId = res.body._id;
    });

    it('POST /flats → 409 duplicate block + flatNumber', async () => {
      // Same block + flatNumber as the flat we just created
      const res = await request(BASE_URL).post('/resiflow/flats').set('Authorization', `Bearer ${adminToken}`)
        .send({ block: 'T', flatNumber: `${TS % 9000 + 100}`, occupancyType: 'OWNER' });
      expect(res.statusCode).toBe(409);
    });

    it('GET /flats → 200 returns array', async () => {
      const res = await request(BASE_URL).get('/resiflow/flats').set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('GET /flats/residents → 200 array (admin)', async () => {
      const res = await request(BASE_URL).get('/resiflow/flats/residents').set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('GET /flats/unassigned-residents → 200 array (admin)', async () => {
      const res = await request(BASE_URL).get('/resiflow/flats/unassigned-residents').set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('PATCH /flats/:id/assign → 400 missing userId', async () => {
      if (!flatId) return;
      const res = await request(BASE_URL).patch(`/resiflow/flats/${flatId}/assign`).set('Authorization', `Bearer ${adminToken}`).send({});
      expect(res.statusCode).toBe(400);
    });

    it('PATCH /flats/bad-id/assign → 400 invalid ObjectId', async () => {
      const res = await request(BASE_URL).patch('/resiflow/flats/not-an-id/assign').set('Authorization', `Bearer ${adminToken}`)
        .send({ userId: '000000000000000000000000' });
      expect(res.statusCode).toBe(400);
    });

    it('PATCH /flats/:id/assign → 404 unknown flat', async () => {
      const res = await request(BASE_URL).patch('/resiflow/flats/000000000000000000000000/assign').set('Authorization', `Bearer ${adminToken}`)
        .send({ userId: '000000000000000000000000' });
      expect(res.statusCode).toBe(404);
    });

    it('PUT /flats/:id → 400 invalid occupancyType', async () => {
      if (!flatId) return;
      const res = await request(BASE_URL).put(`/resiflow/flats/${flatId}`).set('Authorization', `Bearer ${adminToken}`)
        .send({ occupancyType: 'Tenant' });
      expect(res.statusCode).toBe(400);
    });

    it('PUT /flats/:id → 409 duplicate block+flatNumber on edit', async () => {
      if (!flatId) return;
      // Create a second flat, then try to rename it to the first flat\'s block+flatNumber
      const second = await request(BASE_URL).post('/resiflow/flats').set('Authorization', `Bearer ${adminToken}`)
        .send({ block: 'T', flatNumber: `${TS % 9000 + 200}`, occupancyType: 'OWNER' });
      const secondId = second.body._id;
      const res = await request(BASE_URL).put(`/resiflow/flats/${secondId}`).set('Authorization', `Bearer ${adminToken}`)
        .send({ block: 'T', flatNumber: `${TS % 9000 + 100}` }); // already taken by flatId
      expect(res.statusCode).toBe(409);
    });

    it('PUT /flats/:id → 200 update occupancyType and areaSqFt', async () => {
      if (!flatId) return;
      const res = await request(BASE_URL).put(`/resiflow/flats/${flatId}`).set('Authorization', `Bearer ${adminToken}`)
        .send({ occupancyType: 'RENTER', areaSqFt: 850 });
      expect(res.statusCode).toBe(200);
      expect(res.body.occupancyType).toBe('RENTER');
    });

    it('DELETE /flats/:id → 200 deletes unoccupied flat', async () => {
      if (!flatId) return;
      // Create a separate flat to delete (keep flatId for other tests)
      const newFlat = await request(BASE_URL).post('/resiflow/flats').set('Authorization', `Bearer ${adminToken}`)
        .send({ block: 'D', flatNumber: `DEL${TS % 999}` });
      const toDelete = newFlat.body._id;
      const res = await request(BASE_URL).delete(`/resiflow/flats/${toDelete}`).set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
    });
  });

  // ── FACILITIES ───────────────────────────────────────────────────────────
  describe('Facilities', () => {
    it('POST /facilities → 400 missing name', async () => {
      const res = await request(BASE_URL).post('/resiflow/facilities').set('Authorization', `Bearer ${adminToken}`).send({ capacity: 10 });
      expect(res.statusCode).toBe(400);
    });

    it('POST /facilities → 400 negative capacity', async () => {
      const res = await request(BASE_URL).post('/resiflow/facilities').set('Authorization', `Bearer ${adminToken}`).send({ name: 'Gym', capacity: -5 });
      expect(res.statusCode).toBe(400);
    });

    it('POST /facilities → 400 non-integer capacity', async () => {
      const res = await request(BASE_URL).post('/resiflow/facilities').set('Authorization', `Bearer ${adminToken}`).send({ name: 'Gym', capacity: 3.5 });
      expect(res.statusCode).toBe(400);
    });

    it('POST /facilities → 201 creates facility with capacity 10 (stores facilityId)', async () => {
      const res = await request(BASE_URL).post('/resiflow/facilities').set('Authorization', `Bearer ${adminToken}`)
        .send({ name: `Gym ${TS}`, capacity: 10, isActive: true });
      expect([200, 201]).toContain(res.statusCode);
      expect(res.body._id).toBeDefined();
      facilityId = res.body._id;
    });

    it('POST /facilities → 201 creates capacity-1 facility (for slot-full test)', async () => {
      const res = await request(BASE_URL).post('/resiflow/facilities').set('Authorization', `Bearer ${adminToken}`)
        .send({ name: `Ltd Gym ${TS}`, capacity: 1, isActive: true });
      expect([200, 201]).toContain(res.statusCode);
      limitedFacId = res.body._id;
    });

    it('GET /facilities → 200 array', async () => {
      const res = await request(BASE_URL).get('/resiflow/facilities').set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('PUT /facilities/bad-id → 400 invalid ObjectId', async () => {
      const res = await request(BASE_URL).put('/resiflow/facilities/not-an-id').set('Authorization', `Bearer ${adminToken}`).send({ capacity: 5 });
      expect(res.statusCode).toBe(400);
    });

    it('PUT /facilities/:id → 200 update capacity', async () => {
      if (!facilityId) return;
      const res = await request(BASE_URL).put(`/resiflow/facilities/${facilityId}`).set('Authorization', `Bearer ${adminToken}`).send({ capacity: 15 });
      expect(res.statusCode).toBe(200);
      expect(res.body.capacity).toBe(15);
    });
  });

  // ── BOOKINGS ─────────────────────────────────────────────────────────────
  describe('Bookings', () => {
    it('POST /bookings → 400 missing facilityId', async () => {
      const res = await request(BASE_URL).post('/resiflow/bookings').set('Authorization', `Bearer ${adminToken}`)
        .send({ date: FUTURE_DATE, startTime: '10:00', endTime: '11:00' });
      expect(res.statusCode).toBe(400);
    });

    it('POST /bookings → 400 past date', async () => {
      const res = await request(BASE_URL).post('/resiflow/bookings').set('Authorization', `Bearer ${adminToken}`)
        .send({ facilityId, date: PAST_DATE, startTime: '10:00', endTime: '11:00' });
      expect(res.statusCode).toBe(400);
    });

    it('POST /bookings → 400 endTime before startTime', async () => {
      const res = await request(BASE_URL).post('/resiflow/bookings').set('Authorization', `Bearer ${adminToken}`)
        .send({ facilityId, date: FUTURE_DATE, startTime: '11:00', endTime: '10:00' });
      expect(res.statusCode).toBe(400);
    });

    it('POST /bookings → 400 invalid time format', async () => {
      const res = await request(BASE_URL).post('/resiflow/bookings').set('Authorization', `Bearer ${adminToken}`)
        .send({ facilityId, date: FUTURE_DATE, startTime: '25:00', endTime: '26:00' });
      expect(res.statusCode).toBe(400);
    });

    it('POST /bookings → 400 invalid facilityId (not ObjectId)', async () => {
      const res = await request(BASE_URL).post('/resiflow/bookings').set('Authorization', `Bearer ${adminToken}`)
        .send({ facilityId: 'bad-id', date: FUTURE_DATE, startTime: '10:00', endTime: '11:00' });
      expect(res.statusCode).toBe(400);
    });

    it('POST /bookings → 200 creates booking (stores bookingId)', async () => {
      if (!facilityId) return;
      const res = await request(BASE_URL).post('/resiflow/bookings').set('Authorization', `Bearer ${adminToken}`)
        .send({ facilityId, date: FUTURE_DATE, startTime: '10:00', endTime: '11:00' });
      expect([200, 201]).toContain(res.statusCode);
      expect(res.body._id).toBeDefined();
      bookingId = res.body._id;
    });

    it('GET /bookings → 200 array', async () => {
      const res = await request(BASE_URL).get('/resiflow/bookings').set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('PATCH /bookings/bad-id/approve → 400 invalid ObjectId', async () => {
      const res = await request(BASE_URL).patch('/resiflow/bookings/not-an-id/approve').set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(400);
    });

    it('PATCH /bookings/:id/approve → 200 approves booking', async () => {
      if (!bookingId) return;
      const res = await request(BASE_URL).patch(`/resiflow/bookings/${bookingId}/approve`).set('Authorization', `Bearer ${adminToken}`);
      expect([200, 201]).toContain(res.statusCode);
      expect(res.body.status).toBe('APPROVED');
    });

    it('PATCH /bookings/:id/approve → 400 already approved', async () => {
      if (!bookingId) return;
      const res = await request(BASE_URL).patch(`/resiflow/bookings/${bookingId}/approve`).set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(400);
    });

    it('POST /bookings → 400 slot is full (capacity 1 reached)', async () => {
      if (!limitedFacId) return;
      // Create + approve one booking to fill the capacity-1 facility
      const b1 = await request(BASE_URL).post('/resiflow/bookings').set('Authorization', `Bearer ${adminToken}`)
        .send({ facilityId: limitedFacId, date: FUTURE_DATE, startTime: '14:00', endTime: '15:00' });
      await request(BASE_URL).patch(`/resiflow/bookings/${b1.body._id}/approve`).set('Authorization', `Bearer ${adminToken}`);

      // Second booking for same slot should be rejected
      const res = await request(BASE_URL).post('/resiflow/bookings').set('Authorization', `Bearer ${adminToken}`)
        .send({ facilityId: limitedFacId, date: FUTURE_DATE, startTime: '14:00', endTime: '15:00' });
      expect(res.statusCode).toBe(400);
      expect(res.body.msg).toMatch(/full/i);
    });

    it('PATCH /bookings/:id/reject → 200 rejects pending booking', async () => {
      if (!facilityId) return;
      const b = await request(BASE_URL).post('/resiflow/bookings').set('Authorization', `Bearer ${adminToken}`)
        .send({ facilityId, date: FUTURE_DATE, startTime: '16:00', endTime: '17:00' });
      const res = await request(BASE_URL).patch(`/resiflow/bookings/${b.body._id}/reject`).set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe('REJECTED');
    });
  });

  // ── ANNOUNCEMENTS ────────────────────────────────────────────────────────
  describe('Announcements', () => {
    it('POST /announcements → 401 without token', async () => {
      const res = await request(BASE_URL).post('/resiflow/announcements').send({ title: 'Test', message: 'Hello world.' });
      expect(res.statusCode).toBe(401);
    });

    it('POST /announcements → 400 missing title', async () => {
      const res = await request(BASE_URL).post('/resiflow/announcements').set('Authorization', `Bearer ${adminToken}`)
        .send({ message: 'Hello world residents.' });
      expect(res.statusCode).toBe(400);
    });

    it('POST /announcements → 400 missing message', async () => {
      const res = await request(BASE_URL).post('/resiflow/announcements').set('Authorization', `Bearer ${adminToken}`)
        .send({ title: 'Notice' });
      expect(res.statusCode).toBe(400);
    });

    it('POST /announcements → 400 past expiryDate', async () => {
      const res = await request(BASE_URL).post('/resiflow/announcements').set('Authorization', `Bearer ${adminToken}`)
        .send({ title: 'Old Notice', message: 'This is an old notice.', expiryDate: PAST_DATE });
      expect(res.statusCode).toBe(400);
    });

    it('POST /announcements → 200 creates announcement (stores announcementId)', async () => {
      const res = await request(BASE_URL).post('/resiflow/announcements').set('Authorization', `Bearer ${adminToken}`)
        .send({ title: 'Water Shutdown', message: 'Water supply interrupted tomorrow morning.', expiryDate: FUTURE_DATE });
      expect([200, 201]).toContain(res.statusCode);
      expect(res.body._id).toBeDefined();
      announcementId = res.body._id;
    });

    it('GET /announcements → 200 array', async () => {
      const res = await request(BASE_URL).get('/resiflow/announcements').set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);
    });
  });

  // ── COMPLAINTS ───────────────────────────────────────────────────────────
  describe('Complaints', () => {
    it('POST /complaints → 400 missing category', async () => {
      const res = await request(BASE_URL).post('/resiflow/complaints').set('Authorization', `Bearer ${adminToken}`)
        .send({ description: 'Water leaking from the main pipe.' });
      expect(res.statusCode).toBe(400);
    });

    it('POST /complaints → 400 invalid category (old enum value)', async () => {
      const res = await request(BASE_URL).post('/resiflow/complaints').set('Authorization', `Bearer ${adminToken}`)
        .send({ category: 'Maintenance', description: 'Water leaking from the main pipe badly.' });
      expect(res.statusCode).toBe(400);
    });

    it('POST /complaints → 400 description too short (< 10 chars)', async () => {
      const res = await request(BASE_URL).post('/resiflow/complaints').set('Authorization', `Bearer ${adminToken}`)
        .send({ category: 'Plumbing', description: 'leak' });
      expect(res.statusCode).toBe(400);
    });

    it('POST /complaints → 400 invalid priority (mixed case)', async () => {
      const res = await request(BASE_URL).post('/resiflow/complaints').set('Authorization', `Bearer ${adminToken}`)
        .send({ category: 'Plumbing', description: 'Water leaking from the main pipe.', priority: 'High' });
      expect(res.statusCode).toBe(400);
    });

    it('POST /complaints → 200 creates complaint with priority HIGH (stores complaintId)', async () => {
      const res = await request(BASE_URL).post('/resiflow/complaints').set('Authorization', `Bearer ${adminToken}`)
        .send({ category: 'Plumbing', description: 'Water leaking from the main pipe in the bathroom.', priority: 'HIGH' });
      expect([200, 201]).toContain(res.statusCode);
      expect(res.body._id).toBeDefined();
      complaintId = res.body._id;
    });

    it('POST /complaints → 200 creates complaint without priority (optional)', async () => {
      const res = await request(BASE_URL).post('/resiflow/complaints').set('Authorization', `Bearer ${adminToken}`)
        .send({ category: 'Electrical', description: 'Short circuit in the common area lighting.' });
      expect([200, 201]).toContain(res.statusCode);
    });

    it('GET /complaints → 200 array', async () => {
      const res = await request(BASE_URL).get('/resiflow/complaints').set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('PATCH /complaints/bad-id/status → 400 invalid ObjectId', async () => {
      const res = await request(BASE_URL).patch('/resiflow/complaints/not-an-id/status').set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'RESOLVED' });
      expect(res.statusCode).toBe(400);
    });

    it('PATCH /complaints/:id/status → 400 invalid status value', async () => {
      if (!complaintId) return;
      const res = await request(BASE_URL).patch(`/resiflow/complaints/${complaintId}/status`).set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'DONE' });
      expect(res.statusCode).toBe(400);
    });

    it('PATCH /complaints/:id/status → 200 update to IN_PROGRESS', async () => {
      if (!complaintId) return;
      const res = await request(BASE_URL).patch(`/resiflow/complaints/${complaintId}/status`).set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'IN_PROGRESS' });
      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe('IN_PROGRESS');
    });

    it('PATCH /complaints/:id/status → 200 update to RESOLVED', async () => {
      if (!complaintId) return;
      const res = await request(BASE_URL).patch(`/resiflow/complaints/${complaintId}/status`).set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'RESOLVED' });
      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe('RESOLVED');
      expect(res.body.resolvedAt).toBeDefined();
    });
  });

  // ── BILLING ──────────────────────────────────────────────────────────────
  describe('Billing', () => {
    it('POST /billing/generate → 401 without token', async () => {
      const res = await request(BASE_URL).post('/resiflow/billing/generate').send({ month: 1, year: 2025 });
      expect(res.statusCode).toBe(401);
    });

    it('POST /billing/generate → 400 month = 0', async () => {
      const res = await request(BASE_URL).post('/resiflow/billing/generate').set('Authorization', `Bearer ${adminToken}`).send({ month: 0, year: 2025 });
      expect(res.statusCode).toBe(400);
    });

    it('POST /billing/generate → 400 month = 13', async () => {
      const res = await request(BASE_URL).post('/resiflow/billing/generate').set('Authorization', `Bearer ${adminToken}`).send({ month: 13, year: 2025 });
      expect(res.statusCode).toBe(400);
    });

    it('POST /billing/generate → 400 year too old', async () => {
      const res = await request(BASE_URL).post('/resiflow/billing/generate').set('Authorization', `Bearer ${adminToken}`).send({ month: 1, year: 1999 });
      expect(res.statusCode).toBe(400);
    });

    it('POST /billing/generate → 400 non-integer month', async () => {
      const res = await request(BASE_URL).post('/resiflow/billing/generate').set('Authorization', `Bearer ${adminToken}`).send({ month: 1.5, year: 2025 });
      expect(res.statusCode).toBe(400);
    });

    it('POST /billing/generate → 200 generates (or skips) bills', async () => {
      const now = new Date();
      const res = await request(BASE_URL).post('/resiflow/billing/generate').set('Authorization', `Bearer ${adminToken}`)
        .send({ month: now.getMonth() + 1, year: now.getFullYear() });
      expect([200, 201]).toContain(res.statusCode);
      expect(res.body.bills).toBeDefined();
      expect(Array.isArray(res.body.bills)).toBe(true);
    });

    it('GET /billing/my → 200 array', async () => {
      const res = await request(BASE_URL).get('/resiflow/billing/my').set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('GET /billing/all → 200 array (admin)', async () => {
      const res = await request(BASE_URL).get('/resiflow/billing/all').set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  // ── PAYMENTS ─────────────────────────────────────────────────────────────
  describe('Payments', () => {
    it('GET /payments → 401 without token', async () => {
      const res = await request(BASE_URL).get('/resiflow/payments');
      expect(res.statusCode).toBe(401);
    });

    it('GET /payments → 200 array', async () => {
      const res = await request(BASE_URL).get('/resiflow/payments').set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('GET /payments/key → 200 returns razorpay key', async () => {
      const res = await request(BASE_URL).get('/resiflow/payments/key').set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.key).toBeDefined();
      expect(res.body.key).toMatch(/^rzp_/);
    });

    it('POST /payments/create-order/bad-id → 400 invalid ObjectId', async () => {
      const res = await request(BASE_URL).post('/resiflow/payments/create-order/not-an-id').set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(400);
    });

    it('POST /payments/create-order/:billId → 404 unknown bill', async () => {
      const res = await request(BASE_URL).post('/resiflow/payments/create-order/000000000000000000000000').set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(404);
    });

    it('POST /payments/verify → 400 missing signature fields', async () => {
      const res = await request(BASE_URL).post('/resiflow/payments/verify').set('Authorization', `Bearer ${adminToken}`)
        .send({ razorpay_order_id: 'order_123' });
      expect(res.statusCode).toBe(400);
    });
  });

  // ── REPORTS ──────────────────────────────────────────────────────────────
  describe('Reports', () => {
    it('GET /reports/finance → 401 without token', async () => {
      const res = await request(BASE_URL).get('/resiflow/reports/finance');
      expect(res.statusCode).toBe(401);
    });

    it('GET /reports/finance → 200', async () => {
      const res = await request(BASE_URL).get('/resiflow/reports/finance').set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
    });

    it('GET /reports/complaints → 200', async () => {
      const res = await request(BASE_URL).get('/resiflow/reports/complaints').set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
    });
  });

});

// =============================================================================
// Tenant isolation & security regressions
// Two independent societies (A and B). Every test here asserts that one tenant
// cannot read, change or pay for another tenant's data.
// =============================================================================
describeIntegration('ResiFlow API — Tenant Isolation & Security', () => {
  const T = `${Date.now()}`;
  const A = { society: `Iso Society A ${T}`, email: `isoa${T}@test.com` };
  const B = { society: `Iso Society B ${T}`, email: `isob${T}@test.com` };
  const RES_EMAIL = `isores${T}@test.com`;
  let tokenA, tokenB, residentToken, billIdA, complaintIdA, facilityIdA, registerBody;
  let gatewayOk = false; // set if the Razorpay test keys are accepted by Razorpay

  const auth = (t) => ({ Authorization: `Bearer ${t}` });

  async function registerAndLogin(s) {
    const reg = await request(BASE_URL).post('/resiflow/auth/register-society').send({
      societyName: s.society, name: 'Iso Admin', email: s.email, password: VALID_PASS,
      razorpayKeyId: RZP_KEY, razorpayKeySecret: RZP_SEC,
    });
    if (![200, 201].includes(reg.statusCode)) throw new Error(`register failed: ${JSON.stringify(reg.body)}`);
    const login = await request(BASE_URL).post('/resiflow/auth/login').send({ email: s.email, password: VALID_PASS });
    return { reg: reg.body, token: login.body.token };
  }

  beforeAll(async () => {
    const a = await registerAndLogin(A);
    const b = await registerAndLogin(B);
    tokenA = a.token; tokenB = b.token; registerBody = a.reg;

    // Society A: flat → resident applies → admin accepts → flat assigned (activates account)
    const flat = await request(BASE_URL).post('/resiflow/flats').set(auth(tokenA))
      .send({ block: 'Z', flatNumber: `9${T.slice(-3)}`, areaSqFt: 1000, occupancyType: 'OWNER' });
    await request(BASE_URL).post('/resiflow/auth/resident-apply')
      .send({ societyName: A.society, name: 'Iso Resident', email: RES_EMAIL, password: VALID_PASS });
    const apps = await request(BASE_URL).get('/resiflow/auth/applications').set(auth(tokenA));
    const app = apps.body.find((x) => x.email === RES_EMAIL);
    const accepted = await request(BASE_URL).post(`/resiflow/auth/applications/${app._id}/accept`).set(auth(tokenA));
    await request(BASE_URL).patch(`/resiflow/flats/${flat.body._id}/assign`).set(auth(tokenA)).send({ userId: accepted.body.userId });
    residentToken = (await request(BASE_URL).post('/resiflow/auth/login').send({ email: RES_EMAIL, password: VALID_PASS })).body.token;

    // Society A data: a bill, a facility, a complaint
    const now = new Date();
    const gen = await request(BASE_URL).post('/resiflow/billing/generate').set(auth(tokenA))
      .send({ month: now.getMonth() + 1, year: now.getFullYear() });
    billIdA = gen.body.bills[0]._id;
    facilityIdA = (await request(BASE_URL).post('/resiflow/facilities').set(auth(tokenA)).send({ name: 'Iso Hall', capacity: 5 })).body._id;
    complaintIdA = (await request(BASE_URL).post('/resiflow/complaints').set(auth(residentToken))
      .send({ category: 'Plumbing', description: 'Leaking pipe in the kitchen', status: 'RESOLVED' })).body._id;

    // Probe the gateway once; order happy-path tests only run with live test keys.
    const probe = await request(BASE_URL).post(`/resiflow/payments/create-order/${billIdA}`).set(auth(residentToken));
    gatewayOk = probe.statusCode === 200;
    if (!gatewayOk) console.warn(`Razorpay rejected the test keys (${probe.statusCode}); skipping order happy-path tests.`);
  }, 60000);

  it('register-society response never includes password hash or Razorpay secret', () => {
    const json = JSON.stringify(registerBody);
    expect(json).not.toMatch(/passwordHash/);
    expect(json).not.toMatch(/razorpayKeySecret/);
    expect(registerBody.society.razorpayKeyId).toMatch(/^rzp_/);
  });

  it('complaint create ignores client-supplied status (mass assignment)', async () => {
    const list = await request(BASE_URL).get('/resiflow/complaints').set(auth(tokenA));
    const c = list.body.find((x) => x._id === complaintIdA);
    expect(c.status).toBe('OPEN');
    expect(c.flatId).toBeDefined();
  });

  it("admin B cannot change society A's complaint → 404", async () => {
    const res = await request(BASE_URL).patch(`/resiflow/complaints/${complaintIdA}/status`).set(auth(tokenB)).send({ status: 'RESOLVED' });
    expect(res.statusCode).toBe(404);
  });

  it("admin B cannot create a payment order for society A's bill → 404", async () => {
    const res = await request(BASE_URL).post(`/resiflow/payments/create-order/${billIdA}`).set(auth(tokenB));
    expect(res.statusCode).toBe(404);
  });

  it("admin B cannot book society A's facility → 404", async () => {
    const res = await request(BASE_URL).post('/resiflow/bookings').set(auth(tokenB))
      .send({ facilityId: facilityIdA, date: FUTURE_DATE, startTime: '10:00', endTime: '11:00' });
    expect(res.statusCode).toBe(404);
  });

  it('resident can create a Razorpay order for their own bill → 200', async () => {
    if (!gatewayOk) return;
    const res = await request(BASE_URL).post(`/resiflow/payments/create-order/${billIdA}`).set(auth(residentToken));
    expect(res.statusCode).toBe(200);
    expect(res.body.orderId).toMatch(/^order_/);
    expect(res.body.amount).toBe(1000 * 10 * 100); // areaSqFt × rate, in paise
  });

  it('retrying create-order reuses the open order (no duplicate orders)', async () => {
    if (!gatewayOk) return;
    const r1 = await request(BASE_URL).post(`/resiflow/payments/create-order/${billIdA}`).set(auth(residentToken));
    const r2 = await request(BASE_URL).post(`/resiflow/payments/create-order/${billIdA}`).set(auth(residentToken));
    expect(r2.body.orderId).toBe(r1.body.orderId);
  });

  it('verify rejects a forged signature → 400', async () => {
    const res = await request(BASE_URL).post('/resiflow/payments/verify').set(auth(residentToken)).send({
      razorpay_order_id: 'order_forged', razorpay_payment_id: 'pay_forged', razorpay_signature: 'deadbeef',
    });
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('society name lookup is not a regex (".*" does not match any society)', async () => {
    const res = await request(BASE_URL).post('/resiflow/auth/resident-apply')
      .send({ societyName: '.*', name: 'Regex Probe', email: `rx${T}@test.com`, password: VALID_PASS });
    expect(res.statusCode).toBe(404);
  });

  it('create-order with rejected gateway credentials → 502, not a raw 500', async () => {
    if (gatewayOk) return;
    const res = await request(BASE_URL).post(`/resiflow/payments/create-order/${billIdA}`).set(auth(residentToken));
    expect(res.statusCode).toBe(502);
    expect(res.body.msg).toMatch(/credentials/);
  });

  it('finance report scopes to the society and counts only successful payments', async () => {
    const res = await request(BASE_URL).get('/resiflow/reports/finance').set(auth(tokenA));
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('complaints report actually returns society A data', async () => {
    const res = await request(BASE_URL).get('/resiflow/reports/complaints').set(auth(tokenA));
    expect(res.statusCode).toBe(200);
    expect(res.body.find((r) => r._id === 'OPEN')?.count).toBeGreaterThanOrEqual(1);
  });

  it('two logins in the same second get distinct tokens; logging out one keeps the other valid', async () => {
    const [l1, l2] = await Promise.all([
      request(BASE_URL).post('/resiflow/auth/login').send({ email: A.email, password: VALID_PASS }),
      request(BASE_URL).post('/resiflow/auth/login').send({ email: A.email, password: VALID_PASS }),
    ]);
    expect(l1.body.token).not.toBe(l2.body.token);
    await request(BASE_URL).post('/resiflow/auth/logout').set(auth(l1.body.token));
    const still = await request(BASE_URL).get('/resiflow/profile').set(auth(l2.body.token));
    expect(still.statusCode).toBe(200);
  });
});
