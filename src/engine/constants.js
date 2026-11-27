export const APP_NAME = 'PRIVACY//ZERO';
export const APP_TAGLINE = "Don't just redact. Prove protection.";

export const PII_CATEGORIES = {
  EMAIL: {
    key: 'EMAIL',
    label: 'Email',
    shortLabel: 'Email',
    priority: 6,
    description: 'Conventional email addresses'
  },
  CREDIT_CARD: {
    key: 'CREDIT_CARD',
    label: 'Credit Card',
    shortLabel: 'Card',
    priority: 5,
    description: '13–19 digit Luhn-validated card numbers'
  },
  AADHAAR: {
    key: 'AADHAAR',
    label: 'Aadhaar',
    shortLabel: 'Aadhaar',
    priority: 4,
    description: '12-digit Aadhaar-format identifiers with Verhoeff check'
  },
  PAN: {
    key: 'PAN',
    label: 'PAN',
    shortLabel: 'PAN',
    priority: 3,
    description: 'Indian PAN format (AAAAA9999A)'
  },
  IPV4: {
    key: 'IPV4',
    label: 'IPv4 Address',
    shortLabel: 'IPv4',
    priority: 2,
    description: 'Valid 4-octet IPv4 addresses (0–255)'
  },
  PHONE: {
    key: 'PHONE',
    label: 'Phone',
    shortLabel: 'Phone',
    priority: 1,
    description: 'Indian (+91 / 10-digit) and international phone numbers'
  }
};

export const CATEGORY_ORDER = [
  'EMAIL',
  'PHONE',
  'IPV4',
  'PAN',
  'AADHAAR',
  'CREDIT_CARD'
];

export const REDACTION_MODES = {
  FULL_MASK: {
    key: 'FULL_MASK',
    label: 'Full Mask',
    description: 'Replace every enabled PII match with [REDACTED]'
  },
  PARTIAL_MASK: {
    key: 'PARTIAL_MASK',
    label: 'Partial Mask',
    description: 'Retain minimal non-identifying context while masking sensitive characters'
  },
  PSEUDONYMIZE: {
    key: 'PSEUDONYMIZE',
    label: 'Consistent Pseudonymization',
    description: 'Deterministic session-scoped tokens (e.g., USER_01_EMAIL) for recurring entities'
  }
};

export const ASSURANCE_STATUS = {
  VERIFIED: 'VERIFIED',
  NEEDS_ATTENTION: 'NEEDS_ATTENTION',
  NOT_VERIFIED: 'NOT_VERIFIED'
};
