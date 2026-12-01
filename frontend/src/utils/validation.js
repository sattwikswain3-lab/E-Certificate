const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

export function validateFullName(rawName) {
  const trimmed = String(rawName || '').trim();
  if (!trimmed) {
    return { valid: false, value: '', error: 'Please enter your full name.' };
  }
  if (trimmed.length < 2) {
    return {
      valid: false,
      value: trimmed,
      error: 'Full name must be at least 2 characters.',
    };
  }
  if (trimmed.length > 120) {
    return {
      valid: false,
      value: trimmed,
      error: 'Full name cannot exceed 120 characters.',
    };
  }
  if (!/\p{L}/u.test(trimmed)) {
    return {
      valid: false,
      value: trimmed,
      error: 'Full name must include alphabetic characters.',
    };
  }
  return { valid: true, value: trimmed, error: null };
}

export function validateEmail(rawEmail) {
  const trimmed = String(rawEmail || '').trim();
  if (!trimmed) {
    return { valid: false, value: '', error: 'Please enter your email address.' };
  }
  if (trimmed.length > 254 || !EMAIL_REGEX.test(trimmed)) {
    return {
      valid: false,
      value: trimmed,
      error: 'Please enter a valid email address (e.g. name@example.com).',
    };
  }
  return { valid: true, value: trimmed.toLowerCase(), error: null };
}
