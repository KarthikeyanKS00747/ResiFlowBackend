
const express = require("express");
const app = express();
const port = 3000;

// Parse JSON bodies
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/', (req, res) => {
    res.send("Resiflow - Society Management System");
});

app.use("/api/auth", require("./routes/auth.routes"));
app.use("/api/flats", require("./routes/flat.routes"));
app.use("/api/billing", require("./routes/billing.routes"));
app.use("/api/payments", require("./routes/payment.routes"));
app.use("/api/complaints", require("./routes/complaint.routes"));
app.use("/api/facilities", require("./routes/facility.routes"));
app.use("/api/bookings", require("./routes/booking.routes"));
app.use("/api/announcements", require("./routes/announcement.routes"));
app.use("/api/reports", require("./routes/report.routes"));

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err.message);
    res.status(500).json({ error: err.message });
});

module.exports = app;