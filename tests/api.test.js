const request = require('supertest');
const app = require('../app');
const mongoose = require('mongoose');
const connectDB = require('../db');

// Configuration: Choose test target
const TEST_MODE = process.env.TEST_MODE || 'local'; // 'local' or 'remote'
const REMOTE_URL = process.env.TEST_URL || 'https://resiflowbackend.onrender.com';

// Select the app to test
const testApp = TEST_MODE === 'remote' ? REMOTE_URL : app;

// Helper to print only if TEST_DISPLAY is set
function logIfDisplay(...args) {
  if (process.env.TEST_DISPLAY) {
    // eslint-disable-next-line no-console
    console.log(...args);
  }
}

logIfDisplay(`\n🎯 Testing mode: ${TEST_MODE.toUpperCase()}`);
logIfDisplay(`📍 Target: ${TEST_MODE === 'remote' ? REMOTE_URL : 'localhost'}\n`);

describe('ResiFlow API Endpoints', () => {
  // Test data
  const dummySociety = `Test Society ${Date.now()}`;
  const dummyEmail = `testadmin${Date.now()}@test.com`;
  const dummyPassword = 'TestPass123';
  let adminToken = '';
  let societyId = '';
  let flatId = '';
  let facilityId = '';
  let bookingId = '';
  let complaintId = '';
  let announcementId = '';
  let billId = '';
  let setupSuccess = false;

  // Setup: Connect to DB, register and login before all tests
  beforeAll(async () => {
    try {
      // Connect to database only for local testing
      if (TEST_MODE === 'local') {
        await connectDB();
        logIfDisplay('✓ Database connected');
      }

      // Register society and admin
      const registerRes = await request(testApp)
        .post('/api/auth/register-society')
        .send({
          societyName: dummySociety,
          email: dummyEmail,
          password: dummyPassword,
          name: 'Test Admin'
        });
      
      logIfDisplay('✓ Registration response:', registerRes.body, 'Status:', registerRes.statusCode);
      
      if (registerRes.statusCode !== 200 && registerRes.statusCode !== 201) {
        console.error('Registration failed:', registerRes.statusCode, registerRes.body);
        return;
      }
      
      societyId = registerRes.body.society?._id;

      // Login to get token
      const loginRes = await request(testApp)
        .post('/api/auth/login')
        .send({
          email: dummyEmail,
          password: dummyPassword
        });
      
      logIfDisplay('✓ Login response:', loginRes.body, 'Status:', loginRes.statusCode);
      
      if (loginRes.statusCode !== 200) {
        console.error('Login failed:', loginRes.statusCode, loginRes.body);
        return;
      }
      
      adminToken = loginRes.body.token;
      setupSuccess = true;
      logIfDisplay('✓ Setup completed successfully. Token:', adminToken ? 'Present' : 'Missing');
    } catch (error) {
      console.error('Setup failed with error:', error.message);
    }
  });

  // Cleanup after all tests
  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.close();
    }
  });

  // ==================== ROOT ENDPOINT ====================
  describe('GET /', () => {
    it('should return welcome message', async () => {
      const res = await request(testApp).get('/');
      logIfDisplay('✓ GET / response:', res.text);
      expect(res.statusCode).toBe(200);
      expect(res.text).toMatch(/Resiflow/i);
    });
  });

  // ==================== SETUP VERIFICATION ====================
  describe('Test Setup', () => {
    it('should have completed setup successfully', () => {
      expect(setupSuccess).toBe(true);
      expect(adminToken).toBeTruthy();
    });
  });

  // ==================== AUTH ENDPOINTS ====================
  describe('Auth Endpoints', () => {
    it('POST /api/auth/register-society should register new society', async () => {
      const uniqueEmail = `newadmin${Date.now()}@test.com`;
      const res = await request(testApp)
        .post('/api/auth/register-society')
        .send({
          societyName: 'Another Society',
          email: uniqueEmail,
          password: 'Pass123',
          name: 'Another Admin'
        });
      logIfDisplay('✓ Register society:', res.body);
      expect([200, 201]).toContain(res.statusCode);
      expect(res.body.society).toBeDefined();
      expect(res.body.admin).toBeDefined();
    });

    it('POST /api/auth/login should return token', async () => {
      const res = await request(testApp)
        .post('/api/auth/login')
        .send({
          email: dummyEmail,
          password: dummyPassword
        });
      logIfDisplay('✓ Login:', res.body);
      expect(res.statusCode).toBe(200);
      expect(res.body.token).toBeDefined();
    });

    it('POST /api/auth/login should fail with wrong credentials', async () => {
      const res = await request(testApp)
        .post('/api/auth/login')
        .send({
          email: dummyEmail,
          password: 'WrongPassword'
        });
      logIfDisplay('✓ Login failed:', res.body);
      expect(res.statusCode).toBe(400);
    });
  });

  // ==================== FLAT ENDPOINTS ====================
  describe('Flat Endpoints', () => {
    it('POST /api/flats should create a flat (admin)', async () => {
      const res = await request(testApp)
        .post('/api/flats')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          block: 'A',
          flatNumber: '101',
          areaSqFt: 1200,
          occupancyType: 'Owner'
        });
      logIfDisplay('✓ Create flat:', res.body);
      expect([200, 201]).toContain(res.statusCode);
      expect(res.body._id).toBeDefined();
      flatId = res.body._id;
    });

    it('GET /api/flats should return all flats', async () => {
      const res = await request(testApp)
        .get('/api/flats')
        .set('Authorization', `Bearer ${adminToken}`);
      logIfDisplay('✓ Get flats:', res.body);
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('POST /api/flats should require auth', async () => {
      const res = await request(testApp)
        .post('/api/flats')
        .send({ block: 'B', flatNumber: '202' });
      expect(res.statusCode).toBe(401);
    });
  });

  // ==================== FACILITY ENDPOINTS ====================
  describe('Facility Endpoints', () => {
    it('POST /api/facilities should create facility (admin)', async () => {
      const res = await request(testApp)
        .post('/api/facilities')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Swimming Pool',
          capacity: 30,
          isActive: true
        });
      logIfDisplay('✓ Create facility:', res.body);
      expect([200, 201]).toContain(res.statusCode);
      expect(res.body._id).toBeDefined();
      facilityId = res.body._id;
    });

    it('GET /api/facilities should return all facilities', async () => {
      const res = await request(testApp)
        .get('/api/facilities')
        .set('Authorization', `Bearer ${adminToken}`);
      logIfDisplay('✓ Get facilities:', res.body);
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  // ==================== BOOKING ENDPOINTS ====================
  describe('Booking Endpoints', () => {
    it('POST /api/bookings should create a booking', async () => {
      const res = await request(testApp)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          facilityId,
          date: new Date().toISOString().split('T')[0],
          startTime: '10:00',
          endTime: '11:00'
        });
      logIfDisplay('✓ Create booking:', res.body);
      expect([200, 201]).toContain(res.statusCode);
      expect(res.body._id).toBeDefined();
      bookingId = res.body._id;
    });

    it('PATCH /api/bookings/:id/approve should approve booking', async () => {
      if (!bookingId) {
        logIfDisplay('⚠ Skipping: No booking ID');
        return;
      }
      const res = await request(testApp)
        .patch(`/api/bookings/${bookingId}/approve`)
        .set('Authorization', `Bearer ${adminToken}`);
      logIfDisplay('✓ Approve booking:', res.body);
      expect([200, 201]).toContain(res.statusCode);
    });
  });

  // ==================== ANNOUNCEMENT ENDPOINTS ====================
  describe('Announcement Endpoints', () => {
    it('POST /api/announcements should create announcement (admin)', async () => {
      const res = await request(testApp)
        .post('/api/announcements')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Maintenance Notice',
          message: 'Water supply will be interrupted tomorrow',
          expiryDate: new Date(Date.now() + 86400000)
        });
      logIfDisplay('✓ Create announcement:', res.body);
      expect([200, 201]).toContain(res.statusCode);
      expect(res.body._id).toBeDefined();
      announcementId = res.body._id;
    });

    it('GET /api/announcements should return all announcements', async () => {
      const res = await request(testApp)
        .get('/api/announcements')
        .set('Authorization', `Bearer ${adminToken}`);
      logIfDisplay('✓ Get announcements:', res.body);
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  // ==================== COMPLAINT ENDPOINTS ====================
  describe('Complaint Endpoints', () => {
    it('POST /api/complaints should create a complaint', async () => {
      const res = await request(testApp)
        .post('/api/complaints')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          category: 'Maintenance',
          description: 'Elevator not working',
          priority: 'High',
          flatId
        });
      logIfDisplay('✓ Create complaint:', res.body);
      expect([200, 201]).toContain(res.statusCode);
      expect(res.body._id).toBeDefined();
      complaintId = res.body._id;
    });

    it('GET /api/complaints should return all complaints', async () => {
      const res = await request(testApp)
        .get('/api/complaints')
        .set('Authorization', `Bearer ${adminToken}`);
      logIfDisplay('✓ Get complaints:', res.body);
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('PATCH /api/complaints/:id/status should update status (admin)', async () => {
      if (!complaintId) {
        logIfDisplay('⚠ Skipping: No complaint ID');
        return;
      }
      const res = await request(testApp)
        .patch(`/api/complaints/${complaintId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'RESOLVED' });
      logIfDisplay('✓ Update complaint status:', res.body);
      expect([200, 201]).toContain(res.statusCode);
    });
  });

  // ==================== BILLING ENDPOINTS ====================
  describe('Billing Endpoints', () => {
    it('POST /api/billing/generate should generate bills (admin)', async () => {
      const res = await request(testApp)
        .post('/api/billing/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          month: new Date().getMonth() + 1,
          year: new Date().getFullYear()
        });
      logIfDisplay('✓ Generate bills:', res.body);
      expect([200, 201]).toContain(res.statusCode);
      if (res.body && res.body.length > 0) {
        billId = res.body[0]._id;
      }
    });

    it('GET /api/billing/my should return my bills', async () => {
      const res = await request(testApp)
        .get('/api/billing/my')
        .set('Authorization', `Bearer ${adminToken}`);
      logIfDisplay('✓ Get my bills:', res.body);
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  // ==================== PAYMENT ENDPOINTS ====================
  describe('Payment Endpoints', () => {
    it('POST /api/payments/pay/:billId should process payment', async () => {
      if (!billId) {
        logIfDisplay('⚠ Skipping payment: No bill ID available');
        return;
      }
      const res = await request(testApp)
        .post(`/api/payments/pay/${billId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      logIfDisplay('✓ Process payment:', res.body);
      expect([200, 201]).toContain(res.statusCode);
    });

    it('POST /api/payments/pay/:billId should fail with invalid bill', async () => {
      const res = await request(testApp)
        .post('/api/payments/pay/000000000000000000000000')
        .set('Authorization', `Bearer ${adminToken}`);
      logIfDisplay('✓ Payment failed (expected):', res.body);
      expect(res.statusCode).toBe(404);
    });
  });

  // ==================== REPORT ENDPOINTS ====================
  describe('Report Endpoints', () => {
    it('GET /api/reports/finance should return finance report (admin)', async () => {
      const res = await request(testApp)
        .get('/api/reports/finance')
        .set('Authorization', `Bearer ${adminToken}`);
      logIfDisplay('✓ Finance report:', res.body);
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('GET /api/reports/complaints should return complaint stats (admin)', async () => {
      const res = await request(testApp)
        .get('/api/reports/complaints')
        .set('Authorization', `Bearer ${adminToken}`);
      logIfDisplay('✓ Complaint stats:', res.body);
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });
});
