import { CATEGORY_ORDER } from './constants.js';

export const PRIVACY_PROFILES = {
  GENERAL_PRIVACY: {
    id: 'GENERAL_PRIVACY',
    name: 'General Privacy',
    defaultMode: 'PSEUDONYMIZE',
    summary: 'Sanitizes all 6 supported PII categories across general business or engineering text.',
    disclaimer:
      'Profile configures local detection and redaction defaults only; it does not constitute legal or regulatory compliance.',
    enabledCategories: {
      EMAIL: true,
      PHONE: true,
      IPV4: true,
      PAN: true,
      AADHAAR: true,
      CREDIT_CARD: true
    }
  },
  RESUME_SHARING: {
    id: 'RESUME_SHARING',
    name: 'Resume Sharing',
    defaultMode: 'PARTIAL_MASK',
    summary: 'Masks government IDs, cards, and direct contact info while keeping minimal partial context.',
    disclaimer:
      'Profile configures local detection and redaction defaults only; it does not constitute legal or regulatory compliance.',
    enabledCategories: {
      EMAIL: true,
      PHONE: true,
      IPV4: false,
      PAN: true,
      AADHAAR: true,
      CREDIT_CARD: true
    }
  },
  CUSTOMER_SUPPORT: {
    id: 'CUSTOMER_SUPPORT',
    name: 'Customer Support',
    defaultMode: 'PARTIAL_MASK',
    summary: 'Preserves last digits on cards and phone numbers for ticket triage while hiding sensitive tokens.',
    disclaimer:
      'Profile configures local detection and redaction defaults only; it does not constitute legal or regulatory compliance.',
    enabledCategories: {
      EMAIL: true,
      PHONE: true,
      IPV4: true,
      PAN: true,
      AADHAAR: true,
      CREDIT_CARD: true
    }
  },
  CLINICAL_NOTES: {
    id: 'CLINICAL_NOTES',
    name: 'Clinical Notes',
    defaultMode: 'PSEUDONYMIZE',
    summary: 'Applies deterministic session pseudonyms to patient identifiers and contact details.',
    disclaimer:
      'Profile configures local detection and redaction defaults only; it does not constitute HIPAA or regulatory compliance.',
    enabledCategories: {
      EMAIL: true,
      PHONE: true,
      IPV4: false,
      PAN: true,
      AADHAAR: true,
      CREDIT_CARD: true
    }
  }
};

export const PROFILE_LIST = Object.values(PRIVACY_PROFILES);

export function getProfileCategorySummary(enabledCategories) {
  const active = CATEGORY_ORDER.filter((cat) => Boolean(enabledCategories[cat]));
  const inactive = CATEGORY_ORDER.filter((cat) => !enabledCategories[cat]);
  return { active, inactive };
}
