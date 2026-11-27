// Verhoeff dihedral group multiplication table
const VERHOEFF_D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0]
];

// Verhoeff permutation table
const VERHOEFF_P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8]
];

// Verhoeff inverse table
const VERHOEFF_INV = [0, 4, 3, 2, 1, 5, 6, 7, 8, 9];

/**
 * Validates a numeric string with the Verhoeff checksum algorithm.
 * Returns true only if the string contains digits and checksum === 0.
 */
export function verhoeffValidate(digits) {
  if (typeof digits !== 'string' || !/^\d+$/.test(digits)) {
    return false;
  }
  let c = 0;
  for (let i = 0; i < digits.length; i += 1) {
    const digit = Number(digits[digits.length - 1 - i]);
    c = VERHOEFF_D[c][VERHOEFF_P[i % 8][digit]];
  }
  return c === 0;
}

/**
 * Computes the Verhoeff check digit for a numeric prefix.
 */
export function verhoeffGenerateCheckDigit(prefixDigits) {
  if (typeof prefixDigits !== 'string' || !/^\d+$/.test(prefixDigits)) {
    throw new Error('Prefix must contain only ASCII digits');
  }
  let c = 0;
  for (let i = 0; i < prefixDigits.length; i += 1) {
    const digit = Number(prefixDigits[prefixDigits.length - 1 - i]);
    c = VERHOEFF_D[c][VERHOEFF_P[(i + 1) % 8][digit]];
  }
  return String(VERHOEFF_INV[c]);
}

/**
 * Validates a digit string using the Luhn checksum algorithm.
 */
export function luhnCheck(digits) {
  if (typeof digits !== 'string' || !/^\d{13,19}$/.test(digits)) {
    return false;
  }
  if (/^0+$/.test(digits)) {
    return false;
  }
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

export function validateEmail(candidate) {
  if (typeof candidate !== 'string' || candidate.length < 5 || candidate.length > 320) {
    return { valid: false, status: 'INVALID', message: 'Invalid email length' };
  }
  const parts = candidate.split('@');
  if (parts.length !== 2) {
    return { valid: false, status: 'INVALID', message: 'Missing or duplicate @ symbol' };
  }
  const [local, domain] = parts;
  if (!local || local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
    return { valid: false, status: 'INVALID', message: 'Invalid email local part' };
  }
  if (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) {
    return { valid: false, status: 'INVALID', message: 'Unsupported characters in local part' };
  }
  if (!domain || domain.length > 253 || !domain.includes('.') || domain.includes('..')) {
    return { valid: false, status: 'INVALID', message: 'Invalid email domain' };
  }
  const labels = domain.split('.');
  const tld = labels[labels.length - 1];
  if (!/^[A-Za-z]{2,24}$/.test(tld)) {
    return { valid: false, status: 'INVALID', message: 'Invalid email top-level domain' };
  }
  for (const label of labels) {
    if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label)) {
      return { valid: false, status: 'INVALID', message: 'Invalid domain label format' };
    }
  }
  return { valid: true, status: 'VALID', message: 'Valid email format' };
}

export function validateIPv4(candidate) {
  if (typeof candidate !== 'string') {
    return { valid: false, status: 'INVALID', message: 'Invalid IPv4 input' };
  }
  const parts = candidate.split('.');
  if (parts.length !== 4) {
    return { valid: false, status: 'INVALID', message: 'IPv4 must contain exactly 4 octets' };
  }
  for (const part of parts) {
    if (!/^(0|[1-9]\d{0,2})$/.test(part)) {
      return { valid: false, status: 'INVALID', message: 'Octet contains invalid characters or leading zeros' };
    }
    const num = Number(part);
    if (num < 0 || num > 255) {
      return { valid: false, status: 'INVALID', message: 'IPv4 octet out of 0–255 range' };
    }
  }
  return { valid: true, status: 'VALID', message: 'Valid IPv4 address (4 octets, 0–255)' };
}

export function validatePAN(candidate) {
  if (typeof candidate !== 'string') {
    return { valid: false, status: 'INVALID', message: 'Invalid PAN input' };
  }
  if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(candidate)) {
    return { valid: false, status: 'INVALID', message: 'Does not match 5-letter, 4-digit, 1-letter PAN structure' };
  }
  return {
    valid: true,
    status: 'FORMAT_VALID',
    message: 'Format-valid Indian PAN structure (not official registry verification)'
  };
}

export function validateAadhaar(candidate) {
  if (typeof candidate !== 'string') {
    return { valid: false, status: 'INVALID', message: 'Invalid Aadhaar input' };
  }
  const validFormat =
    /^\d{12}$/.test(candidate) ||
    /^\d{4} \d{4} \d{4}$/.test(candidate) ||
    /^\d{4}-\d{4}-\d{4}$/.test(candidate);

  if (!validFormat) {
    return {
      valid: false,
      checksumValid: false,
      status: 'INVALID',
      message: 'Invalid Aadhaar length or grouping (expected 12 digits or 4-4-4)'
    };
  }

  const digits = candidate.replace(/[\s-]/g, '');
  if (/^(\d)\1{11}$/.test(digits)) {
    return {
      valid: false,
      checksumValid: false,
      status: 'INVALID',
      message: 'Rejected trivial repeated-digit Aadhaar candidate'
    };
  }

  const checksumValid = verhoeffValidate(digits);
  if (checksumValid) {
    return {
      valid: true,
      checksumValid: true,
      status: 'CHECKSUM_VALID',
      message: 'Format-valid & Verhoeff checksum-valid Aadhaar candidate (not official verification)'
    };
  }

  return {
    valid: true,
    checksumValid: false,
    status: 'FORMAT_VALID',
    message: 'Format-valid 12-digit Aadhaar candidate (Verhoeff checksum did not pass; not official verification)'
  };
}

export function validateCreditCard(candidate) {
  if (typeof candidate !== 'string') {
    return { valid: false, status: 'INVALID', message: 'Invalid card input' };
  }
  if (!/^[\d\s-]+$/.test(candidate)) {
    return { valid: false, status: 'INVALID', message: 'Card contains non-numeric characters' };
  }
  if (/^\s|\s$|^[-]|[-]$|[\s-]{2,}/.test(candidate)) {
    return { valid: false, status: 'INVALID', message: 'Malformed card separator structure' };
  }
  const digits = candidate.replace(/[\s-]/g, '');
  if (digits.length < 13 || digits.length > 19) {
    return { valid: false, status: 'INVALID', message: 'Card digit count must be 13–19' };
  }
  if (!luhnCheck(digits)) {
    return { valid: false, status: 'INVALID', message: 'Luhn checksum failed' };
  }
  return {
    valid: true,
    status: 'VALID',
    message: `Luhn-valid ${digits.length}-digit payment card`
  };
}

export function validatePhone(candidate) {
  if (typeof candidate !== 'string') {
    return { valid: false, status: 'INVALID', message: 'Invalid phone input' };
  }
  const trimmed = candidate.trim();
  const digits = trimmed.replace(/\D/g, '');

  // Reject non-Indian 12-digit sequences unless formatted with +country or 91 + Indian mobile
  if (
    digits.length === 12 &&
    !trimmed.startsWith('+') &&
    !/^91[\s.-]?[6-9]\d{9}$/.test(trimmed.replace(/[\s.-]/g, ''))
  ) {
    return { valid: false, status: 'INVALID', message: '12-digit sequence without + or 91 mobile prefix rejected as phone' };
  }
  if (digits.length < 10 || digits.length > 15) {
    return { valid: false, status: 'INVALID', message: 'Phone digit count out of 10–15 range' };
  }
  if (/^(\d)\1+$/.test(digits)) {
    return { valid: false, status: 'INVALID', message: 'Repeated identical digits rejected as phone' };
  }

  // Indian +91 / 91 prefix
  if (/^\+?91[\s.-]?[6-9]\d{4}[\s.-]?\d{5}$/.test(trimmed) || /^\+91[\s.-]?[6-9]\d{9}$/.test(trimmed)) {
    return { valid: true, status: 'VALID', message: 'Valid Indian (+91) mobile phone format' };
  }
  if (/^91[6-9]\d{9}$/.test(digits) && digits.length === 12) {
    return { valid: true, status: 'VALID', message: 'Valid Indian (91) mobile phone format' };
  }
  // 10-digit Indian mobile (starts with 6-9)
  if (/^[6-9]\d{4}[\s-]?\d{5}$/.test(trimmed) || /^[6-9]\d{3}[\s-]\d{3}[\s-]\d{3}$/.test(trimmed)) {
    return { valid: true, status: 'VALID', message: 'Valid 10-digit Indian mobile phone format' };
  }
  // International E.164-style with explicit '+' prefix (must have separator or 10-15 digits)
  if (/^\+[1-9]\d{0,2}[\s.-](?:\(\d{1,4}\)[\s.-]?|\d{1,4}[\s.-]?)\d{2,5}[\s.-]?\d{2,5}(?:[\s.-]?\d{1,4})?$/.test(trimmed)) {
    return { valid: true, status: 'VALID', message: 'Valid international phone format' };
  }
  if (/^\+[1-9]\d{9,14}$/.test(trimmed)) {
    return { valid: true, status: 'VALID', message: 'Valid compact international (+E.164) phone format' };
  }
  // Parenthesized area code (e.g., (555) 234-5678 or (022) 2345-6789)
  if (/^\(\d{3,4}\)[\s.-]?\d{3,4}[\s.-]?\d{4}$/.test(trimmed)) {
    return { valid: true, status: 'VALID', message: 'Valid area-code formatted phone number' };
  }

  return { valid: false, status: 'INVALID', message: 'Unsupported phone number format' };
}
