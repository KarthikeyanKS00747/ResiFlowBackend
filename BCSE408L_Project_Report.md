# BCSE408L Project Report
# SOCIETY MANAGEMENT SYSTEM

**Reg Number:** 23BCE2159

**Under the Supervision of**  
SATISH C. J  
Associate Professor Grade 2  
School of Computer Science and Engineering (SCOPE)

**B.Tech. in Computer Science and Engineering**

**School of Computer Science and Engineering (SCOPE)**

**February 2026**

---

## ABSTRACT

The Society Management System is a web-based platform designed to digitize and automate the day-to-day operations of residential communities. Traditional society management involves manual record keeping, delayed communication, and inefficient financial tracking, which often leads to human errors and lack of transparency. The proposed system provides a centralized solution that enables administrators and residents to manage financial transactions, complaints, facility bookings, and notifications through a single digital interface.

The system offers role-based dashboards to ensure secure and customized access for different users. It automates maintenance bill generation, tracks payments, and generates analytical reports to support administrative decision-making. By reducing paperwork and improving communication efficiency, the system enhances operational transparency and provides a scalable and user-friendly solution for modern residential societies.

---

## CHAPTER 1

### 1. SCOPE OF THE PROJECT

**Reg Number:** 23BCE2159

#### Key Features Implemented:
- User registration and secure authentication with JWT
- Role-based access for Admin and Residents
- Maintenance bill generation and payment tracking
- Complaint registration and status monitoring
- Facility and hall booking management
- Notification and announcement module
- Report generation for financial and complaint data
- Integrated dashboard for administrators and residents
- Society-level data isolation and management

---

### 2. Market Analysis

Existing society management systems primarily focus on basic automation such as maintenance billing, complaint handling, and communication through notices. While these systems reduce manual work, they often lack integrated analytics, scalability, and structured role-based access.

The proposed system addresses these limitations by:

- **Providing a unified platform** for all society operations
- **Offering role-based dashboards** for different users (Admin and Residents)
- **Generating analytical reports** for administrative decision support
- **Ensuring better transparency** in financial transactions
- **Supporting scalability** through modern web technologies (Node.js, Express, MongoDB)

Unlike traditional solutions, this system combines operational automation with data-driven reporting, enabling administrators to monitor activities efficiently and make informed decisions.

---

### 3. Architectural Diagram

The system follows a **three-tier web architecture**:

#### **Presentation Layer**
- Built using React / Next.js (Frontend - to be integrated)
- Provides user interface for Admin and Residents
- Communicates with backend through REST APIs

#### **Application Layer**
Developed using **Node.js with Express Framework**

**Dependencies:**
```json
{
  "express": "^5.2.1",
  "mongoose": "^8.21.0",
  "bcryptjs": "^3.0.3",
  "jsonwebtoken": "^9.0.3",
  "cors": "^2.8.6",
  "dotenv": "^17.2.3"
}
```

**Handles:**
- Authentication & authorization (JWT-based)
- Billing logic and bill generation
- Complaint management
- Booking services
- Notification services
- Dashboard analytics

**Application Structure:**
```
ResiFlowBackend/
├── app.js                    # Express app configuration
├── server.js                 # Server initialization
├── db.js                     # MongoDB connection
├── middleware/
│   ├── authMiddleware.js     # JWT authentication
│   └── roleMiddleware.js     # Role-based access control
├── models/                   # Mongoose schemas
│   ├── User.js
│   ├── Society.js
│   ├── Flat.js
│   ├── MaintenanceBill.js
│   ├── Payment.js
│   ├── Complaint.js
│   ├── Booking.js
│   ├── Facility.js
│   ├── Announcement.js
│   └── Notification.js
└── routes/                   # API endpoints
    ├── auth.routes.js
    ├── profile.routes.js
    ├── dashboard.routes.js
    ├── flat.routes.js
    ├── billing.routes.js
    ├── payment.routes.js
    ├── complaint.routes.js
    ├── facility.routes.js
    ├── booking.routes.js
    ├── announcement.routes.js
    └── report.routes.js
```

#### **Data Layer**
- **MongoDB database** (NoSQL)
- Stores all application data with indexing for performance

**Stores:**
- User details and authentication data
- Payment records and transaction history
- Complaints with status tracking
- Booking data for facilities
- Announcements and notifications
- Society and flat information

#### **External Services**
- Payment gateway integration (Razorpay / Stripe) - In Progress
- Deployment on Vercel / AWS / Render
- Version control using GitHub

**API Base URL:** `http://localhost:3000/resiflow`

---

### 4. DESIGN

**Reg Number:** 23BCE2159

#### UI Design

The user interface includes:
- Login and registration pages
- Admin dashboard with analytics
- Resident dashboard
- Maintenance payment page
- Complaint submission and tracking page
- Facility booking page
- Announcement and notification panel
- Report generation interface

#### Data Design

The MongoDB database consists of the following main collections:

##### **1. User Schema**
```javascript
const userSchema = new Schema({
  societyId: { type: Schema.Types.ObjectId, ref: "Society" },
  name: String,
  email: String,
  phone: String,
  passwordHash: String,
  role: { type: String, enum: ["ADMIN", "RESIDENT"] },
  flatId: { type: Schema.Types.ObjectId, ref: "Flat" },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

userSchema.index({ societyId: 1, email: 1 }, { unique: true });
```

##### **2. Society Schema**
```javascript
const societySchema = new mongoose.Schema({
  name: String,
  address: String,
  maintenanceRatePerSqFt: Number,
  createdAt: { type: Date, default: Date.now }
});
```

##### **3. Flat Schema**
```javascript
const flatSchema = new Schema({
  societyId: { type: Schema.Types.ObjectId, ref: "Society" },
  block: String,
  flatNumber: String,
  areaSqFt: Number,
  occupancyType: String
});
```

##### **4. MaintenanceBill Schema**
```javascript
const billSchema = new Schema({
  societyId: { type: Schema.Types.ObjectId, ref: "Society" },
  flatId: { type: Schema.Types.ObjectId, ref: "Flat" },
  month: Number,
  year: Number,
  amount: Number,
  dueDate: Date,
  status: { type: String, default: "UNPAID" }
});

billSchema.index({ flatId: 1, month: 1, year: 1 }, { unique: true });
```

##### **5. Payment Schema**
```javascript
const paymentSchema = new Schema({
  societyId: Schema.Types.ObjectId,
  userId: Schema.Types.ObjectId,
  billId: Schema.Types.ObjectId,
  amount: Number,
  gateway: String,
  transactionId: String,
  status: String,
  paidAt: Date
});
```

##### **6. Complaint Schema**
```javascript
const complaintSchema = new Schema({
  societyId: Schema.Types.ObjectId,
  userId: Schema.Types.ObjectId,
  flatId: Schema.Types.ObjectId,
  category: String,
  description: String,
  priority: String,
  status: { type: String, default: "OPEN" },
  resolvedAt: Date
}, { timestamps: true });
```

##### **7. Booking Schema**
```javascript
const bookingSchema = new Schema({
  societyId: Schema.Types.ObjectId,
  facilityId: Schema.Types.ObjectId,
  userId: Schema.Types.ObjectId,
  date: Date,
  startTime: String,
  endTime: String,
  status: { type: String, default: "PENDING" }
}, { timestamps: true });
```

##### **8. Facility Schema**
```javascript
const facilitySchema = new Schema({
  societyId: Schema.Types.ObjectId,
  name: String,
  capacity: Number,
  isActive: Boolean
});
```

#### High Level Design

The high-level design includes independent modules:

1. **Authentication Module** - User registration, login, JWT token generation
2. **Billing Management Module** - Automated bill generation, payment tracking
3. **Complaint Management Module** - Complaint submission, status updates
4. **Booking Management Module** - Facility booking and approval
5. **Notification Module** - Announcements and alerts
6. **Report Generation Module** - Analytics and data export
7. **Dashboard Module** - Real-time statistics and insights

---

### 5. IMPLEMENTATION

**Reg Number:** 23BCE2159

#### 5.1 Server Configuration

**File:** `server.js`
```javascript
const app = require('./app');
const connectDB = require('./db');
const port = 3000;

connectDB()
  .then(() => {
    app.listen(port, () => {
      console.log(`Server running at http://localhost:${port}/resiflow`);
    });
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB:', err);
    process.exit(1);
  });
```

**File:** `app.js`
```javascript
const express = require("express");
const cors = require("cors");
const app = express();

// Enable CORS
app.use(cors());

// Parse JSON bodies
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/resiflow/', (req, res) => {
    res.send("Resiflow - Society Management System");
});

// Route Configurations
app.use("/resiflow/auth", require("./routes/auth.routes"));
app.use("/resiflow/profile", require("./routes/profile.routes"));
app.use("/resiflow/dashboard", require("./routes/dashboard.routes"));
app.use("/resiflow/flats", require("./routes/flat.routes"));
app.use("/resiflow/billing", require("./routes/billing.routes"));
app.use("/resiflow/payments", require("./routes/payment.routes"));
app.use("/resiflow/complaints", require("./routes/complaint.routes"));
app.use("/resiflow/facilities", require("./routes/facility.routes"));
app.use("/resiflow/bookings", require("./routes/booking.routes"));
app.use("/resiflow/announcements", require("./routes/announcement.routes"));
app.use("/resiflow/reports", require("./routes/report.routes"));

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err.message);
    res.status(500).json({ error: err.message });
});

module.exports = app;
```

---

#### 5.2 Authentication Implementation

**File:** `routes/auth.routes.js`

##### Society Registration with Admin
```javascript
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Society = require("../models/Society");

const router = express.Router();

// Register society + admin
router.post("/register-society", async (req, res) => {
  try {
    const { societyName, email, password, name, phone } = req.body;

    const society = await Society.create({ 
      name: societyName,
      maintenanceRatePerSqFt: 10
    });

    const hash = await bcrypt.hash(password, 10);

    const admin = await User.create({
      societyId: society._id,
      name,
      email,
      phone,
      passwordHash: hash,
      role: "ADMIN"
    });

    res.json({ society, admin });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: error.message });
  }
});
```

##### User Login with JWT
```javascript
// Login
router.post("/login", async (req, res) => {
  try {
    const user = await User.findOne({ email: req.body.email });
    if (!user) return res.status(400).json({ msg: "Invalid credentials" });

    const ok = await bcrypt.compare(req.body.password, user.passwordHash);
    if (!ok) return res.status(400).json({ msg: "Invalid credentials" });

    const token = jwt.sign(
      { id: user._id, role: user.role, societyId: user.societyId },
      process.env.JWT_SECRET
    );

    res.json({ token });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
```

---

#### 5.3 Maintenance Bill Generation

**File:** `routes/billing.routes.js`

```javascript
const express = require("express");
const MaintenanceBill = require("../models/MaintenanceBill");
const Flat = require("../models/Flat");
const Society = require("../models/Society");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");

const router = express.Router();

// Generate bills manually (admin trigger)
router.post("/generate", auth, role("ADMIN"), async (req, res) => {
  try {
    const { month, year } = req.body;

    const flats = await Flat.find({ societyId: req.user.societyId });
    const society = await Society.findById(req.user.societyId);

    if (!society) {
      return res.status(404).json({ error: 'Society not found' });
    }

    const bills = [];

    for (let flat of flats) {
      const amount = flat.areaSqFt * (society.maintenanceRatePerSqFt || 10);

      const bill = await MaintenanceBill.create({
        societyId: req.user.societyId,
        flatId: flat._id,
        month,
        year,
        amount,
        dueDate: new Date(year, month, 10)
      });

      bills.push(bill);
    }

    res.json(bills);
  } catch (error) {
    console.error('Bill generation error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get my bills
router.get("/my", auth, async (req, res) => {
  try {
    const bills = await MaintenanceBill.find({
      societyId: req.user.societyId
    });
    res.json(bills);
  } catch (error) {
    console.error('Get bills error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
```

---

#### 5.4 Complaint Management

**File:** `routes/complaint.routes.js`

```javascript
const express = require("express");
const Complaint = require("../models/Complaint");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");

const router = express.Router();

// Create complaint
router.post("/", auth, async (req, res) => {
  const complaint = await Complaint.create({
    ...req.body,
    societyId: req.user.societyId,
    userId: req.user.id
  });

  res.json(complaint);
});

// List all complaints
router.get("/", auth, async (req, res) => {
  const complaints = await Complaint.find({
    societyId: req.user.societyId
  });

  res.json(complaints);
});

// Update complaint status (admin only)
router.patch("/:id/status", auth, role("ADMIN"), async (req, res) => {
  const c = await Complaint.findById(req.params.id);
  c.status = req.body.status;
  if (req.body.status === "RESOLVED") c.resolvedAt = new Date();
  await c.save();
  res.json(c);
});

module.exports = router;
```

---

#### 5.5 Facility Booking System

**File:** `routes/booking.routes.js`

```javascript
const express = require("express");
const Booking = require("../models/Booking");
const auth = require("../middleware/authMiddleware");

const router = express.Router();

// Create booking with slot validation
router.post("/", auth, async (req, res) => {
  const exists = await Booking.findOne({
    facilityId: req.body.facilityId,
    date: req.body.date,
    startTime: req.body.startTime,
    status: "APPROVED"
  });

  if (exists) return res.status(400).json({ msg: "Slot taken" });

  const booking = await Booking.create({
    ...req.body,
    societyId: req.user.societyId,
    userId: req.user.id
  });

  res.json(booking);
});

// Approve booking
router.patch("/:id/approve", auth, async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  booking.status = "APPROVED";
  await booking.save();
  res.json(booking);
});

module.exports = router;
```

---

#### 5.6 Payment Processing

**File:** `routes/payment.routes.js`

```javascript
const express = require("express");
const Payment = require("../models/Payment");
const MaintenanceBill = require("../models/MaintenanceBill");
const auth = require("../middleware/authMiddleware");

const router = express.Router();

// Payment initiation (currently dummy implementation)
router.post("/pay/:billId", auth, async (req, res) => {
  const bill = await MaintenanceBill.findById(req.params.billId);

  if (!bill) return res.status(404).json({ msg: "Bill not found" });

  // Dummy payment gateway simulation
  const fakeTxnId = "TXN-" + Date.now();

  const payment = await Payment.create({
    societyId: req.user.societyId,
    userId: req.user.id,
    billId: bill._id,
    amount: bill.amount,
    gateway: "DUMMY",
    transactionId: fakeTxnId,
    status: "SUCCESS",
    paidAt: new Date()
  });

  bill.status = "PAID";
  await bill.save();

  res.json({ msg: "Payment successful (dummy)", payment });
});

module.exports = router;
```

---

#### 5.7 Dashboard Analytics

**File:** `routes/dashboard.routes.js`

```javascript
const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/User");
const MaintenanceBill = require("../models/MaintenanceBill");
const Complaint = require("../models/Complaint");
const Booking = require("../models/Booking");
const Announcement = require("../models/Announcement");
const authenticate = require("../middleware/authMiddleware");

const router = express.Router();

// Get dashboard data with analytics
router.get("/", authenticate, async (req, res) => {
  try {
    const societyId = new mongoose.Types.ObjectId(req.user.societyId);

    // Total Residents
    const totalResidents = await User.countDocuments({ 
      societyId, 
      isActive: true 
    });

    // Maintenance Due (sum of unpaid bills)
    const maintenanceDue = await MaintenanceBill.aggregate([
      { 
        $match: { 
          societyId, 
          status: "UNPAID" 
        } 
      },
      { 
        $group: { 
          _id: null, 
          total: { $sum: "$amount" } 
        } 
      }
    ]);

    // Open Complaints
    const openComplaints = await Complaint.countDocuments({ 
      societyId, 
      status: "OPEN" 
    });

    // Today's Facility Bookings
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const facilityBookings = await Booking.countDocuments({
      societyId,
      date: { $gte: today, $lt: tomorrow },
      status: { $in: ["PENDING", "APPROVED"] }
    });

    // Recent Announcements
    const recentAnnouncements = await Announcement.find({ societyId })
      .sort({ createdAt: -1 })
      .limit(3)
      .select("title message createdAt");

    // Recent Complaints
    const recentComplaints = await Complaint.find({ societyId })
      .sort({ createdAt: -1 })
      .limit(3)
      .populate("flatId", "block flatNumber")
      .select("description category status createdAt flatId");

    res.json({
      stats: {
        totalResidents,
        maintenanceDue: maintenanceDue.length > 0 ? maintenanceDue[0].total : 0,
        openComplaints,
        facilityBookings
      },
      recentAnnouncements,
      recentComplaints
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
```

---

#### 5.8 Middleware Implementation

**File:** `middleware/authMiddleware.js`
```javascript
const jwt = require("jsonwebtoken");

module.exports = function authenticate(req, res, next) {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ msg: "No token" });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ msg: "Invalid token" });
  }
};
```

**File:** `middleware/roleMiddleware.js`
```javascript
module.exports = function role(requiredRole) {
  return (req, res, next) => {
    if (req.user.role !== requiredRole) {
      return res.status(403).json({ msg: "Access denied" });
    }
    next();
  };
};
```

---

### 6. PENDING WORK (Backend)

**Reg Number:** 23BCE2159

#### 6.1 Payment Gateway Integration
- **Current Status:** Dummy payment implementation
- **Required Work:**
  - Integrate Razorpay/Stripe payment SDK
  - Implement webhook handlers for payment confirmation
  - Add payment failure and retry logic
  - Implement refund functionality
  - Add payment receipt generation

#### 6.2 Advanced Notification System
- **Current Status:** Basic announcement model exists
- **Required Work:**
  - Email notification integration (NodeMailer/SendGrid)
  - SMS notification service (Twilio)
  - Real-time push notifications (Socket.IO or Firebase)
  - Notification preferences management
  - Template-based notifications

#### 6.3 Enhanced Analytics & Reporting
- **Current Status:** Basic dashboard statistics
- **Required Work:**
  - Monthly financial reports generation (PDF)
  - Complaint trend analysis
  - Payment collection reports
  - Occupancy rate tracking
  - Export functionality (CSV/Excel)
  - Graphical data visualization support

#### 6.4 Document Management
- **Required Work:**
  - File upload system for complaints (images/documents)
  - Society document storage (bylaws, notices)
  - Announcement attachments
  - Cloud storage integration (AWS S3/Cloudinary)
  - Document versioning

#### 6.5 Advanced Security Features
- **Required Work:**
  - Rate limiting for API endpoints
  - Input validation and sanitization
  - XSS and SQL injection protection
  - Password reset functionality via email
  - Two-factor authentication (2FA)
  - Session management and token refresh

#### 6.6 Testing & Quality Assurance
- **Current Status:** Basic test structure exists
- **Required Work:**
  - Comprehensive unit tests for all routes
  - Integration tests for workflows
  - API documentation (Swagger/OpenAPI)
  - Load testing and performance optimization
  - Error logging system (Winston/Morgan)

#### 6.7 Additional Features
- **Visitor Management System**
  - Visitor registration and approval
  - QR code-based entry passes
  - Visitor history tracking

- **Emergency Alert System**
  - Broadcast emergency messages
  - SOS functionality
  - Emergency contact management

- **Vendor Management**
  - Register service vendors
  - Track vendor performance
  - Vendor appointment scheduling

- **Vehicle Management**
  - Register resident vehicles
  - Parking slot allocation
  - Visitor vehicle tracking

#### 6.8 Deployment & DevOps
- **Required Work:**
  - Production database setup (MongoDB Atlas)
  - Environment configuration management
  - CI/CD pipeline setup (GitHub Actions)
  - Docker containerization
  - Cloud deployment (AWS/Heroku/Render)
  - SSL certificate setup
  - Domain configuration
  - Monitoring and logging (PM2, Datadog)
  - Backup and disaster recovery setup

#### 6.9 Performance Optimization
- **Required Work:**
  - Database indexing optimization
  - Query optimization for large datasets
  - Implement caching (Redis)
  - API response compression
  - Pagination for large result sets
  - Database connection pooling

#### 6.10 Mobile API Enhancements
- **Required Work:**
  - Mobile-optimized endpoints
  - Image compression and optimization
  - Offline mode support APIs
  - Push notification infrastructure

---

### 7. TESTING

**Test File:** `tests/api.test.js`

The project includes basic API testing infrastructure using Jest and Supertest. Tests cover:
- Authentication endpoints
- Bill generation
- Complaint management
- Booking system
- Dashboard analytics

**Test Execution:**
```bash
npm test                    # Run tests
npm run test-display        # Verbose output
npm run test-remote         # Test against remote server
```

---

### 8. CONCLUSION

The Society Management System successfully provides a comprehensive digital solution for residential community management. The backend implementation demonstrates:

- **Scalable architecture** using Node.js and MongoDB
- **Secure authentication** with JWT and bcrypt
- **Role-based access control** for different user types
- **Automated billing** based on flat area
- **Real-time analytics** for administrative insights
- **RESTful API design** for easy frontend integration

The modular structure allows for easy feature additions and maintenance. The pending work identified above will enhance the system's capabilities and make it production-ready with enterprise-grade features.

---

### REFERENCES

[1] S. Gavhane, R. Vatharkar, S. Sonar, and P. Patil, "Study of Implementation of Society Management System," *International Journal of Computer Applications*, vol. 132, no. 1, pp. 34–36, Dec. 2015.

[2] K. Patadia, K. Manjrekar, T. Zope, and P. Patil, "Web Portal: Housing Society Management System," *International Journal of Engineering Research and Applications (IJERA)*, vol. 4, no. 2, pp. 547–551, Feb. 2014.

[3] H. Bolake, A. Dange, H. Bade, V. Patil, and U. Gaikwad, "Digitalizing Residential Society Management System," *International Journal of Creative Research Thoughts (IJCRT)*, vol. 13, no. 4, Apr. 2025.

[4] R. Singh and D. S. Som, "Smart Society Management System," *International Journal of Innovative Research in Technology (IJIRT)*, vol. 11, no. 12, 2018.

[5] A. Chaudhari et al., "Society Management System using Web Technologies," *International Journal for Research in Applied Science & Engineering Technology (IJRASET)*, vol. 9, no. 2, pp. 548–553, Feb. 2021.

[6] "Express.js Documentation," Express, [Online]. Available: https://expressjs.com/

[7] "MongoDB Documentation," MongoDB Inc., [Online]. Available: https://docs.mongodb.com/

[8] "JSON Web Tokens Introduction," JWT.io, [Online]. Available: https://jwt.io/introduction

---

**END OF REPORT**
