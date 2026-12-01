import crypto from 'crypto';

const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/g;

/**
 * Trims leading and trailing spaces and removes unsafe control characters
 * while preserving the participant's intended capitalization and internal spacing.
 */
export function sanitizeFullName(rawName) {
  if (typeof rawName !== 'string') {
    return { valid: false, value: '', error: 'Full name is required.' };
  }

  const cleaned = rawName.replace(CONTROL_CHARS_REGEX, '').trim();

  if (!cleaned) {
    return { valid: false, value: '', error: 'Full name cannot be empty.' };
  }

  if (cleaned.length < 2) {
    return {
      valid: false,
      value: cleaned,
      error: 'Full name must be at least 2 characters long.',
    };
  }

  if (cleaned.length > 120) {
    return {
      valid: false,
      value: cleaned,
      error: 'Full name must not exceed 120 characters.',
    };
  }

  if (!/\p{L}/u.test(cleaned)) {
    return {
      valid: false,
      value: cleaned,
      error: 'Full name must contain alphabetic characters.',
    };
  }

  return { valid: true, value: cleaned, error: null };
}

/**
 * Trims, lowercases, and validates an email address.
 */
export function normalizeAndValidateEmail(rawEmail) {
  if (typeof rawEmail !== 'string') {
    return { valid: false, value: '', error: 'Email address is required.' };
  }

  const normalized = rawEmail.replace(CONTROL_CHARS_REGEX, '').trim().toLowerCase();

  if (!normalized) {
    return { valid: false, value: '', error: 'Email address cannot be empty.' };
  }

  if (normalized.length > 254 || !EMAIL_REGEX.test(normalized)) {
    return {
      valid: false,
      value: normalized,
      error: 'Please enter a valid email address.',
    };
  }

  return { valid: true, value: normalized, error: null };
}

export function hashSecret(secret) {
  return crypto.createHash('sha256').update(String(secret)).digest('hex');
}

export function verifySecretHash(secret, expectedHash) {
  if (typeof secret !== 'string' || typeof expectedHash !== 'string') {
    return false;
  }
  const actualBuf = Buffer.from(hashSecret(secret), 'hex');
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function generateCertificateId() {
  const randomPart = crypto.randomBytes(5).toString('hex').toUpperCase();
  return `BLC-2026-${randomPart}`;
}

export function generateAccessToken() {
  return crypto.randomBytes(24).toString('hex');
}

export function generateRetrievalCode() {
  return String(crypto.randomInt(100000, 1000000));
}
