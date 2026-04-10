const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';

function getKey() {
  const hex = process.env.ENCRYPTION_KEY;
  if (!hex || hex.length !== 64) {
    throw new Error('ENCRYPTION_KEY must be a 64-character hex string (32 bytes) in .env');
  }
  return Buffer.from(hex, 'hex');
}

/**
 * Encrypt a plain-text string.
 * Returns: "<ivHex>:<authTagHex>:<cipherHex>"
 */
function encrypt(plainText) {
  const key = getKey();
  const iv = crypto.randomBytes(12); // 96-bit IV — standard for GCM
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag(); // 128-bit authentication tag

  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypt a value produced by encrypt().
 * Handles legacy plain-text values gracefully (backward compatibility).
 */
function decrypt(value) {
  if (!isEncryptedFormat(value)) {
    // Legacy plain-text stored before encryption was added — return as-is
    return value;
  }
  const key = getKey();
  const [ivHex, authTagHex, encryptedHex] = value.split(':');

  const iv        = Buffer.from(ivHex,        'hex');
  const authTag   = Buffer.from(authTagHex,   'hex');
  const encrypted = Buffer.from(encryptedHex, 'hex');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}

/**
 * Returns true if the value matches the <iv>:<tag>:<cipher> hex format.
 * Used to distinguish encrypted values from legacy plain text.
 */
function isEncryptedFormat(value) {
  if (typeof value !== 'string') return false;
  const parts = value.split(':');
  return (
    parts.length === 3 &&
    parts[0].length === 24 &&  // 12-byte IV  → 24 hex chars
    parts[1].length === 32 &&  // 16-byte tag → 32 hex chars
    parts.every((p) => /^[0-9a-f]+$/i.test(p))
  );
}

module.exports = { encrypt, decrypt };
