const { Types } = require('mongoose');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TIME_RE  = /^([01]\d|2[0-3]):([0-5]\d)$/;
const PHONE_RE = /^\d{7,15}$/;

const COMPLAINT_CATEGORIES = [
  'Plumbing', 'Electrical', 'Security', 'Cleaning',
  'Parking', 'Noise', 'Pest Control', 'Others',
];
const COMPLAINT_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'];
const COMPLAINT_STATUSES   = ['OPEN', 'IN_PROGRESS', 'RESOLVED'];
const OCCUPANCY_TYPES      = ['OWNER', 'RENTER'];

function isValidEmail(email) {
  return typeof email === 'string' && EMAIL_RE.test(email.trim());
}

// min 8 chars, at least one uppercase, one lowercase, one digit
function isStrongPassword(password) {
  if (typeof password !== 'string' || password.length < 8) return false;
  if (!/[A-Z]/.test(password)) return false;
  if (!/[a-z]/.test(password)) return false;
  if (!/\d/.test(password))    return false;
  return true;
}

function isValidPhone(phone) {
  return typeof phone === 'string' && PHONE_RE.test(phone);
}

function isValidObjectId(id) {
  return Types.ObjectId.isValid(id);
}

// Accepts HH:MM strings only (00:00 – 23:59)
function isValidTime(t) {
  return typeof t === 'string' && TIME_RE.test(t);
}

// Escape user input before embedding it in a RegExp (prevents regex injection / ReDoS)
function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Case-insensitive exact-match filter for a society name
function societyNameFilter(name) {
  return { $regex: new RegExp(`^${escapeRegex(String(name).trim())}$`, 'i') };
}

module.exports = {
  escapeRegex,
  societyNameFilter,
  isValidEmail,
  isStrongPassword,
  isValidPhone,
  isValidObjectId,
  isValidTime,
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  OCCUPANCY_TYPES,
};
