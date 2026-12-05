
const express = require("express");
const cors = require("cors");
const app = express();
// const port = 3000;

// CORS: restrict to a comma-separated allow-list when CORS_ORIGINS is set;
// otherwise allow all origins (local development).
const corsOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);
app.use(cors(corsOrigins.length ? { origin: corsOrigins } : undefined));

// Parse JSON bodies
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/resiflow/', (req, res) => {
    res.send("Resiflow - Society Management System");
});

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