import { CATEGORY_ORDER, PII_CATEGORIES } from './constants.js';
import {
  validateAadhaar,
  validateCreditCard,
  validateEmail,
  validateIPv4,
  validatePAN,
  validatePhone
} from './validators.js';

const REGEX_EMAIL =
  /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,24}(?![A-Za-z0-9-]|\.[A-Za-z0-9])/g;

const REGEX_CREDIT_CARD =
  /(?<![\dA-Za-z_.-])(?:\d[ -]?){12,18}\d(?!\d|[A-Za-z_]|-\d|\.\d)/g;

const REGEX_AADHAAR =
  /(?<![\dA-Za-z_.-])(?:\d{12}|\d{4}[ -]\d{4}[ -]\d{4})(?!\d|[A-Za-z_]|-\d|\.\d)/g;

const REGEX_PAN = /(?<![A-Za-z0-9])[A-Z]{5}[0-9]{4}[A-Z](?![A-Za-z0-9])/g;

const REGEX_IPV4 =
  /(?<![\d.])\d{1,3}(?:\.\d{1,3}){3}(?!\.\d|\d|[A-Za-z_])/g;

const REGEX_PHONE =
  /(?<![\dA-Za-z_.-])(?:\+91[\s.-]?[6-9]\d{4}[\s.-]?\d{5}|\+91[\s.-]?[6-9]\d{9}|91[\s.-]?[6-9]\d{4}[\s.-]?\d{5}|91[\s.-]?[6-9]\d{9}|[6-9]\d{4}[\s-]?\d{5}|[6-9]\d{3}[\s-]\d{3}[\s-]\d{3}|\+[1-9]\d{0,2}(?:[\s.-]?\(?\d{1,4}\)?){2,4}|\(\d{3,4}\)[\s.-]?\d{3,4}[\s.-]?\d{4})(?!\d|[A-Za-z_]|-\d|\.\d)/g;

function overlapsSpan(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

function collectMatches(text, regex, type, validator) {
  const accepted = [];
  const rejected = [];
  regex.lastIndex = 0;

  let match;
  while ((match = regex.exec(text)) !== null) {
    const raw = match[0];
    const start = match.index;
    const end = start + raw.length;
    const validation = validator(raw);

    if (validation.valid) {
      accepted.push({
        type,
        priority: PII_CATEGORIES[type].priority,
        start,
        end,
        original: raw,
        validated: true,
        checksumValid: validation.checksumValid ?? null,
        validationStatus: validation.status,
        validationMessage: validation.message
      });
    } else {
      rejected.push({
        type,
        start,
        end,
        length: raw.length,
        validationStatus: validation.status,
        validationMessage: validation.message
      });
    }
  }

  return { accepted, rejected };
}

/**
 * Normalizes an entity value for consistent pseudonymization lookups.
 */
export function normalizeEntityKey(type, original) {
  if (type === 'EMAIL') {
    return original.trim().toLowerCase();
  }
  if (type === 'PHONE') {
    const digits = original.replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
      return `IN:${digits.slice(2)}`;
    }
    if (digits.length === 10 && /^[6-9]/.test(digits)) {
      return `IN:${digits}`;
    }
    return `DIGITS:${digits}`;
  }
  if (type === 'CREDIT_CARD' || type === 'AADHAAR') {
    return original.replace(/\D/g, '');
  }
  if (type === 'PAN') {
    return original.trim().toUpperCase();
  }
  return original.trim();
}

/**
 * Runs deterministic PII detection, validation, and overlap resolution across text.
 * Priority hierarchy (highest to lowest):
 *   EMAIL (6) > CREDIT_CARD (5) > AADHAAR (4) > PAN (3) > IPV4 (2) > PHONE (1)
 *
 * Also suppresses partial Aadhaar/Phone matches inside rejected 13-19 digit card-like
 * sequences or rejected 4-octet IPv4-like sequences to avoid partial-number false positives.
 */
export function detectPII(text, options = {}) {
  if (typeof text !== 'string' || text.length === 0) {
    return {
      entities: [],
      rejectedCandidates: [],
      counts: createEmptyCounts(),
      totalCount: 0
    };
  }

  const enabledSet = options.enabledCategories
    ? normalizeEnabledSet(options.enabledCategories)
    : null;

  const emailRes = collectMatches(text, REGEX_EMAIL, 'EMAIL', validateEmail);
  const cardRes = collectMatches(text, REGEX_CREDIT_CARD, 'CREDIT_CARD', validateCreditCard);
  const aadhaarRes = collectMatches(text, REGEX_AADHAAR, 'AADHAAR', validateAadhaar);
  const panRes = collectMatches(text, REGEX_PAN, 'PAN', validatePAN);
  const ipv4Res = collectMatches(text, REGEX_IPV4, 'IPV4', validateIPv4);
  const phoneRes = collectMatches(text, REGEX_PHONE, 'PHONE', validatePhone);

  // Numeric spans of rejected 13-19 digit card candidates or invalid 4-octet IPv4 candidates
  // must not be partially matched as shorter identifiers (Aadhaar or Phone).
  const suppressionSpans = [
    ...cardRes.rejected.map((r) => ({ start: r.start, end: r.end })),
    ...ipv4Res.rejected.map((r) => ({ start: r.start, end: r.end }))
  ];

  const allCandidates = [
    ...emailRes.accepted,
    ...cardRes.accepted,
    ...aadhaarRes.accepted.filter(
      (cand) => !suppressionSpans.some((s) => overlapsSpan(cand.start, cand.end, s.start, s.end))
    ),
    ...panRes.accepted,
    ...ipv4Res.accepted,
    ...phoneRes.accepted.filter(
      (cand) => !suppressionSpans.some((s) => overlapsSpan(cand.start, cand.end, s.start, s.end))
    )
  ];

  // Deterministic priority resolution:
  // 1) Higher priority category wins
  // 2) Longer span wins on tie
  // 3) Earlier start index wins on tie
  allCandidates.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    const lenDiff = b.end - b.start - (a.end - a.start);
    if (lenDiff !== 0) return lenDiff;
    return a.start - b.start;
  });

  const selected = [];
  for (const candidate of allCandidates) {
    const conflicts = selected.some((chosen) =>
      overlapsSpan(candidate.start, candidate.end, chosen.start, chosen.end)
    );
    if (!conflicts) {
      selected.push(candidate);
    }
  }

  // Sort final non-overlapping entities by original document offset
  selected.sort((a, b) => a.start - b.start);

  const filtered = enabledSet
    ? selected.filter((ent) => enabledSet.has(ent.type))
    : selected;

  const entities = filtered.map((ent, index) => ({
    id: `ent-${index + 1}-${ent.type}-${ent.start}`,
    type: ent.type,
    start: ent.start,
    end: ent.end,
    original: ent.original,
    validated: ent.validated,
    checksumValid: ent.checksumValid,
    validationStatus: ent.validationStatus,
    validationMessage: ent.validationMessage
  }));

  const counts = createEmptyCounts();
  for (const ent of entities) {
    counts[ent.type] += 1;
  }

  const rejectedCandidates = [
    ...cardRes.rejected,
    ...ipv4Res.rejected,
    ...aadhaarRes.rejected,
    ...emailRes.rejected,
    ...panRes.rejected
  ].sort((a, b) => a.start - b.start);

  return {
    entities,
    rejectedCandidates,
    counts,
    totalCount: entities.length
  };
}

export function detectEntities(text, options = {}) {
  return detectPII(text, options).entities;
}

export function createEmptyCounts() {
  const counts = {};
  for (const key of CATEGORY_ORDER) {
    counts[key] = 0;
  }
  return counts;
}

function normalizeEnabledSet(enabledCategories) {
  if (enabledCategories instanceof Set) {
    return enabledCategories;
  }
  if (Array.isArray(enabledCategories)) {
    return new Set(enabledCategories);
  }
  if (enabledCategories && typeof enabledCategories === 'object') {
    return new Set(
      Object.entries(enabledCategories)
        .filter(([, enabled]) => Boolean(enabled))
        .map(([key]) => key)
    );
  }
  return new Set(CATEGORY_ORDER);
}
