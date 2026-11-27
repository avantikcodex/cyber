import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSURANCE_STATUS,
  SAMPLE_TEXT_DOCUMENT,
  createPseudonymStore,
  detectPII,
  luhnCheck,
  sanitizeText,
  validateAadhaar,
  validateCreditCard,
  validateEmail,
  validateIPv4,
  validatePAN,
  validatePhone,
  verhoeffGenerateCheckDigit,
  verhoeffValidate,
  verifySanitizedOutput
} from '../src/engine/index.js';

test('Email detection validates normal emails and rejects incomplete fragments', () => {
  assert.equal(validateEmail('person@example.com').valid, true);
  assert.equal(validateEmail('first.last+tag@sub.domain.co.in').valid, true);
  assert.equal(validateEmail('user@').valid, false);
  assert.equal(validateEmail('@example.com').valid, false);
  assert.equal(validateEmail('user@localhost').valid, false);
  assert.equal(validateEmail('user..name@example.com').valid, false);

  const text = 'Contact person@example.com or broken user@ and @domain.com today.';
  const res = detectPII(text);
  assert.equal(res.counts.EMAIL, 1);
  assert.equal(res.entities[0].original, 'person@example.com');
  assert.equal(text.slice(res.entities[0].start, res.entities[0].end), 'person@example.com');
});

test('Phone detection supports Indian +91, 91, 10-digit, and international formats without matching arbitrary long numbers', () => {
  assert.equal(validatePhone('+91 98765 43210').valid, true);
  assert.equal(validatePhone('919876543210').valid, true);
  assert.equal(validatePhone('9876543210').valid, true);
  assert.equal(validatePhone('+1 (555) 234-5678').valid, true);
  assert.equal(validatePhone('1234567890').valid, false); // Not Indian 6-9 start, no area parens or +
  assert.equal(validatePhone('9876543210123456').valid, false);

  const text = 'Reach +91 98765 43210 or 9876543210; ref ID 987654321012345678 should stay untouched.';
  const res = detectPII(text);
  assert.equal(res.counts.PHONE, 2);
  assert.equal(res.totalCount, 2);
});

test('IPv4 validation accepts 0-255 octets and rejects invalid octets or malformed shapes', () => {
  assert.equal(validateIPv4('192.168.10.24').valid, true);
  assert.equal(validateIPv4('0.0.0.0').valid, true);
  assert.equal(validateIPv4('255.255.255.0').valid, true);
  assert.equal(validateIPv4('256.100.50.25').valid, false);
  assert.equal(validateIPv4('192.168.1').valid, false);
  assert.equal(validateIPv4('192.168.01.1').valid, false);

  const text = 'Valid 10.0.42.108, invalid 256.100.50.25, short 192.168.1, long 1.2.3.4.5.';
  const res = detectPII(text);
  assert.equal(res.counts.IPV4, 1);
  assert.equal(res.entities[0].original, '10.0.42.108');
});

test('PAN detection validates AAAAA9999A structure and labels as format-valid only', () => {
  const valid = validatePAN('ABCDE1234F');
  assert.equal(valid.valid, true);
  assert.equal(valid.status, 'FORMAT_VALID');
  assert.match(valid.message, /not official registry/i);

  assert.equal(validatePAN('abcde1234f').valid, false);
  assert.equal(validatePAN('ABCD12345E').valid, false);

  const res = detectPII('PAN ABCDE1234F vs invalid abcde1234f.');
  assert.equal(res.counts.PAN, 1);
  assert.equal(res.entities[0].original, 'ABCDE1234F');
});

test('Aadhaar detection distinguishes Verhoeff checksum-valid, format-valid, and invalid candidates', () => {
  const checkDigit = verhoeffGenerateCheckDigit('23456789012');
  const validAadhaar = `23456789012${checkDigit}`;
  assert.equal(verhoeffValidate(validAadhaar), true);

  const checksumRes = validateAadhaar(`2345 6789 012${checkDigit}`);
  assert.equal(checksumRes.valid, true);
  assert.equal(checksumRes.checksumValid, true);
  assert.equal(checksumRes.status, 'CHECKSUM_VALID');

  // Alter last digit to break Verhoeff checksum while keeping 12-digit format
  const badDigit = checkDigit === '9' ? '0' : String(Number(checkDigit) + 1);
  const formatOnlyRes = validateAadhaar(`2345-6789-012${badDigit}`);
  assert.equal(formatOnlyRes.valid, true);
  assert.equal(formatOnlyRes.checksumValid, false);
  assert.equal(formatOnlyRes.status, 'FORMAT_VALID');

  assert.equal(validateAadhaar('1234 5678 901').valid, false);
  assert.equal(validateAadhaar('1234 5678 90123').valid, false);
  assert.equal(validateAadhaar('1234 ABCD 9012').valid, false);
  assert.equal(validateAadhaar('0000 0000 0000').valid, false);
});

test('Credit card detection enforces Luhn algorithm and rejects invalid Luhn candidates without partial leaks', () => {
  assert.equal(luhnCheck('4532015112830366'), true);
  assert.equal(luhnCheck('4532015112830367'), false);
  assert.equal(validateCreditCard('4532-0151-1283-0366').valid, true);
  assert.equal(validateCreditCard('4532-0151-1283-0367').valid, false);
  assert.equal(validateCreditCard('0000000000000000').valid, false);

  const text = 'Approved: 4532-0151-1283-0366. Declined invalid: 4532-0151-1283-0367 and 5425233430109904.';
  const res = detectPII(text);
  assert.equal(res.counts.CREDIT_CARD, 1);
  assert.equal(res.counts.AADHAAR, 0);
  assert.equal(res.counts.PHONE, 0);
  assert.equal(res.entities[0].original, '4532-0151-1283-0366');
});

test('Overlapping detection resolves deterministically without corrupting text', () => {
  // 16-digit card whose trailing digits look like a 10-digit Indian phone number
  // and whose first 12 digits look like an Aadhaar candidate
  const text = 'Card: 9876543210987650 | Aadhaar: 9876 5432 1012 | Phone: 9876543210';
  // Verify 9876543210987650 Luhn or generate valid Luhn starting with 9876543210
  let valid16 = '';
  for (let d = 0; d <= 9; d += 1) {
    const cand = `987654321098765${d}`;
    if (luhnCheck(cand)) {
      valid16 = cand;
      break;
    }
  }
  const testText = `Card: ${valid16} | Aadhaar: 9876 5432 1012 | Phone: 9876543210`;
  const res = detectPII(testText);
  assert.equal(res.counts.CREDIT_CARD, 1);
  assert.equal(res.counts.AADHAAR, 1);
  assert.equal(res.counts.PHONE, 1);
  assert.equal(res.totalCount, 3);

  const red = sanitizeText(testText, res.entities, { mode: 'FULL_MASK' });
  assert.equal(red.sanitizedText, 'Card: [REDACTED] | Aadhaar: [REDACTED] | Phone: [REDACTED]');
});

test('Three redaction modes behave accurately and preserve context/consistency safely', () => {
  const text =
    'Email: rahul.sharma@example.com, again: Rahul.Sharma@example.com, other: anita@example.org. ' +
    'Short: a@b.co. Phone: +91 98765 43210 and 9876543210. PAN: ABCDE1234F. ' +
    'Aadhaar: 2345 6789 0124. Card: 4532-0151-1283-0366. IP: 192.168.10.24.';

  const detection = detectPII(text);

  // Full mask
  const full = sanitizeText(text, detection.entities, { mode: 'FULL_MASK' });
  assert.equal(full.sanitizedText.includes('rahul.sharma@example.com'), false);
  assert.equal(full.sanitizedText.includes('4532-0151-1283-0366'), false);
  assert.equal(full.sanitizedText.match(/\[REDACTED\]/g).length, detection.totalCount);

  // Partial mask
  const partial = sanitizeText(text, detection.entities, { mode: 'PARTIAL_MASK' });
  assert.match(partial.sanitizedText, /ra\*\*\*@example\.com/);
  assert.match(partial.sanitizedText, /\*@b\.co/);
  assert.match(partial.sanitizedText, /AB\*\*\*1234F/);
  assert.match(partial.sanitizedText, /XXXX XXXX 0124/);
  assert.match(partial.sanitizedText, /XXXX-XXXX-XXXX-0366/);
  assert.match(partial.sanitizedText, /XXX\.XXX\.XXX\.24/);
  assert.equal(partial.sanitizedText.includes('98765 43210'), false);

  // Consistent pseudonymization
  const store = createPseudonymStore();
  const pseudo = sanitizeText(text, detection.entities, {
    mode: 'PSEUDONYMIZE',
    pseudonymStore: store
  });
  assert.match(
    pseudo.sanitizedText,
    /Email: USER_01_EMAIL, again: USER_01_EMAIL, other: USER_02_EMAIL\. Short: USER_03_EMAIL\./
  );
  assert.match(pseudo.sanitizedText, /Phone: PHONE_01 and PHONE_01\./);
  assert.match(pseudo.sanitizedText, /PAN: PAN_01\./);
  assert.match(pseudo.sanitizedText, /Aadhaar: AADHAAR_01\./);
  assert.match(pseudo.sanitizedText, /Card: CARD_01\./);
  assert.match(pseudo.sanitizedText, /IP: IP_01\./);
});

test('Empty input, no-PII text, Unicode, and malicious HTML strings are handled safely', () => {
  const emptyDet = detectPII('');
  assert.equal(emptyDet.totalCount, 0);
  const emptyVer = verifySanitizedOutput('', '');
  assert.equal(emptyVer.status, ASSURANCE_STATUS.NOT_VERIFIED);

  const cleanText = 'Hello 👋 नमस्ते <script>alert("xss")</script> Order #1042 settled on 2026-11-27.';
  const cleanDet = detectPII(cleanText);
  assert.equal(cleanDet.totalCount, 0);
  const cleanSan = sanitizeText(cleanText, cleanDet.entities, { mode: 'FULL_MASK' });
  assert.equal(cleanSan.sanitizedText, cleanText);
  const cleanVer = verifySanitizedOutput(cleanText, cleanSan.sanitizedText, {
    enabledCategories: { EMAIL: true, PHONE: true, IPV4: true, PAN: true, AADHAAR: true, CREDIT_CARD: true }
  });
  assert.equal(cleanVer.status, ASSURANCE_STATUS.VERIFIED);
});

test('Independent residual verification catches surviving PII and disabled-category leaks honestly', () => {
  const original = 'Email: test@example.com | IP: 10.20.30.40';
  const det = detectPII(original);

  // Intentionally disable IPV4
  const enabledCategories = {
    EMAIL: true,
    PHONE: true,
    IPV4: false,
    PAN: true,
    AADHAAR: true,
    CREDIT_CARD: true
  };
  const partialSan = sanitizeText(original, det.entities, {
    mode: 'FULL_MASK',
    enabledCategories
  });
  const ver = verifySanitizedOutput(original, partialSan.sanitizedText, {
    enabledCategories,
    originalDetection: det
  });

  assert.equal(ver.status, ASSURANCE_STATUS.NEEDS_ATTENTION);
  assert.equal(ver.residualCount, 1);
  assert.equal(ver.residualExcludedCount, 1);
  assert.equal(ver.residualEntities[0].type, 'IPV4');

  // Now simulate a failed redaction where enabled email still appears in sanitized output
  const leakedVer = verifySanitizedOutput(original, original, {
    enabledCategories: { EMAIL: true, PHONE: true, IPV4: true, PAN: true, AADHAAR: true, CREDIT_CARD: true },
    originalDetection: det
  });
  assert.equal(leakedVer.status, ASSURANCE_STATUS.NEEDS_ATTENTION);
  assert.equal(leakedVer.residualEnabledCount, 2);
});

test('Synthetic sample document detects all 6 categories, repeats consistently, and verifies clean', () => {
  const det = detectPII(SAMPLE_TEXT_DOCUMENT);
  assert.ok(det.counts.EMAIL >= 4);
  assert.ok(det.counts.PHONE >= 3);
  assert.ok(det.counts.PAN >= 3);
  assert.ok(det.counts.AADHAAR >= 2);
  const aadhaars = det.entities.filter((e) => e.type === 'AADHAAR');
  assert.equal(aadhaars.some((a) => a.checksumValid === true), true);
  assert.equal(aadhaars.some((a) => a.checksumValid === false), true);
  assert.ok(det.counts.CREDIT_CARD >= 3);
  assert.ok(det.counts.IPV4 >= 3);

  const allEnabled = {
    EMAIL: true,
    PHONE: true,
    IPV4: true,
    PAN: true,
    AADHAAR: true,
    CREDIT_CARD: true
  };

  const red = sanitizeText(SAMPLE_TEXT_DOCUMENT, det.entities, {
    mode: 'PSEUDONYMIZE',
    enabledCategories: allEnabled,
    pseudonymStore: createPseudonymStore()
  });

  // Ensure negative controls remain intact in sanitized text
  assert.equal(red.sanitizedText.includes('4532-0151-1283-0367'), true);
  assert.equal(red.sanitizedText.includes('256.100.50.25'), true);
  assert.equal(red.sanitizedText.includes('ORD-90812'), true);

  const ver = verifySanitizedOutput(SAMPLE_TEXT_DOCUMENT, red.sanitizedText, {
    enabledCategories: allEnabled,
    originalDetection: det
  });
  assert.equal(ver.status, ASSURANCE_STATUS.VERIFIED);
  assert.equal(ver.residualCount, 0);
});
