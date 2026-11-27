import { CATEGORY_ORDER } from './constants.js';
import { normalizeEntityKey } from './detector.js';

const PSEUDONYM_PREFIX = {
  EMAIL: { prefix: 'USER', suffix: '_EMAIL' },
  PHONE: { prefix: 'PHONE', suffix: '' },
  PAN: { prefix: 'PAN', suffix: '' },
  AADHAAR: { prefix: 'AADHAAR', suffix: '' },
  CREDIT_CARD: { prefix: 'CARD', suffix: '' },
  IPV4: { prefix: 'IP', suffix: '' }
};

/**
 * Creates an in-memory, session-scoped pseudonym store.
 * Mappings are never persisted or exported in audit reports.
 */
export function createPseudonymStore() {
  const maps = new Map();
  const counters = new Map();

  for (const type of CATEGORY_ORDER) {
    maps.set(type, new Map());
    counters.set(type, 0);
  }

  return {
    getPlaceholder(type, original) {
      const typeMap = maps.get(type);
      if (!typeMap) {
        return '[REDACTED]';
      }
      const key = normalizeEntityKey(type, original);
      if (typeMap.has(key)) {
        return typeMap.get(key);
      }
      const nextIndex = (counters.get(type) || 0) + 1;
      counters.set(type, nextIndex);
      const padded = String(nextIndex).padStart(2, '0');
      const fmt = PSEUDONYM_PREFIX[type] || { prefix: type, suffix: '' };
      const placeholder = `${fmt.prefix}_${padded}${fmt.suffix}`;
      typeMap.set(key, placeholder);
      return placeholder;
    },
    getCountsByCategory() {
      const summary = {};
      for (const type of CATEGORY_ORDER) {
        summary[type] = counters.get(type) || 0;
      }
      return summary;
    },
    clear() {
      for (const type of CATEGORY_ORDER) {
        maps.get(type).clear();
        counters.set(type, 0);
      }
    }
  };
}

function maskEmailPartial(original) {
  const atIndex = original.indexOf('@');
  if (atIndex <= 0) return '[REDACTED]';
  const local = original.slice(0, atIndex);
  const domain = original.slice(atIndex + 1);
  if (local.length <= 1) {
    return `*@${domain}`;
  }
  if (local.length === 2) {
    return `${local[0]}***@${domain}`;
  }
  return `${local.slice(0, 2)}***@${domain}`;
}

function maskPhonePartial(original) {
  const digits = original.replace(/\D/g, '');
  if (digits.length <= 4) {
    return original.replace(/\d/g, 'X');
  }
  // Keep only the last 3 digits visible; mask all preceding digits
  const totalDigits = digits.length;
  let seen = 0;
  return original.replace(/\d/g, (digit) => {
    seen += 1;
    return seen <= totalDigits - 3 ? 'X' : digit;
  });
}

function maskCreditCardPartial(original) {
  const digits = original.replace(/\D/g, '');
  if (digits.length < 8) {
    return 'XXXX-XXXX-XXXX-XXXX';
  }
  const last4 = digits.slice(-4);
  if (original.includes('-')) {
    let seen = 0;
    return original.replace(/\d/g, (digit) => {
      seen += 1;
      return seen <= digits.length - 4 ? 'X' : digit;
    });
  }
  if (original.includes(' ')) {
    let seen = 0;
    return original.replace(/\d/g, (digit) => {
      seen += 1;
      return seen <= digits.length - 4 ? 'X' : digit;
    });
  }
  return `XXXX-XXXX-XXXX-${last4}`;
}

function maskAadhaarPartial(original) {
  const digits = original.replace(/\D/g, '');
  if (digits.length !== 12) {
    return 'XXXX XXXX XXXX';
  }
  const last4 = digits.slice(-4);
  const sep = original.includes('-') ? '-' : ' ';
  return `XXXX${sep}XXXX${sep}${last4}`;
}

function maskPANPartial(original) {
  if (original.length !== 10) {
    return 'XX***XXXXX';
  }
  return `${original.slice(0, 2)}***${original.slice(5)}`;
}

function maskIPv4Partial(original) {
  const parts = original.split('.');
  if (parts.length !== 4) {
    return 'XXX.XXX.XXX.XXX';
  }
  return `XXX.XXX.XXX.${parts[3]}`;
}

export function getReplacementForEntity(entity, mode, pseudonymStore) {
  if (mode === 'FULL_MASK') {
    return '[REDACTED]';
  }
  if (mode === 'PARTIAL_MASK') {
    switch (entity.type) {
      case 'EMAIL':
        return maskEmailPartial(entity.original);
      case 'PHONE':
        return maskPhonePartial(entity.original);
      case 'CREDIT_CARD':
        return maskCreditCardPartial(entity.original);
      case 'AADHAAR':
        return maskAadhaarPartial(entity.original);
      case 'PAN':
        return maskPANPartial(entity.original);
      case 'IPV4':
        return maskIPv4Partial(entity.original);
      default:
        return '[REDACTED]';
    }
  }
  if (mode === 'PSEUDONYMIZE') {
    if (!pseudonymStore) {
      throw new Error('Pseudonym store is required for PSEUDONYMIZE mode');
    }
    return pseudonymStore.getPlaceholder(entity.type, entity.original);
  }
  throw new Error(`Unsupported redaction mode: ${mode}`);
}

/**
 * Applies redaction in a single forward pass over original string indices.
 * Never mutates offsets mid-stream and produces structured segments for safe UI rendering.
 */
export function sanitizeText(text, entities, options = {}) {
  if (typeof text !== 'string') {
    throw new Error('Input text must be a string');
  }

  const mode = options.mode || 'PSEUDONYMIZE';
  const enabledCategories = options.enabledCategories || null;
  const pseudonymStore = options.pseudonymStore || (mode === 'PSEUDONYMIZE' ? createPseudonymStore() : null);

  const isCategoryEnabled = (type) => {
    if (!enabledCategories) return true;
    if (enabledCategories instanceof Set) return enabledCategories.has(type);
    if (Array.isArray(enabledCategories)) return enabledCategories.includes(type);
    return Boolean(enabledCategories[type]);
  };

  const sortedEntities = [...(entities || [])].sort((a, b) => a.start - b.start);

  const originalSegments = [];
  const sanitizedSegments = [];
  const appliedEntities = [];
  const skippedEntities = [];

  let cursor = 0;
  let sanitizedOutput = '';

  for (const entity of sortedEntities) {
    if (entity.start < cursor || entity.end > text.length || entity.start > entity.end) {
      continue;
    }

    if (entity.start > cursor) {
      const plain = text.slice(cursor, entity.start);
      originalSegments.push({ text: plain, isRedacted: false, entity: null });
      sanitizedSegments.push({ text: plain, isRedacted: false, entity: null });
      sanitizedOutput += plain;
    }

    const originalSlice = text.slice(entity.start, entity.end);

    if (isCategoryEnabled(entity.type)) {
      const replacement = getReplacementForEntity(entity, mode, pseudonymStore);
      originalSegments.push({
        text: originalSlice,
        isRedacted: true,
        isSkipped: false,
        entity,
        replacement
      });
      sanitizedSegments.push({
        text: replacement,
        isRedacted: true,
        isSkipped: false,
        entity,
        replacement
      });
      sanitizedOutput += replacement;
      appliedEntities.push({
        ...entity,
        replacement
      });
    } else {
      originalSegments.push({
        text: originalSlice,
        isRedacted: false,
        isSkipped: true,
        entity
      });
      sanitizedSegments.push({
        text: originalSlice,
        isRedacted: false,
        isSkipped: true,
        entity
      });
      sanitizedOutput += originalSlice;
      skippedEntities.push(entity);
    }

    cursor = entity.end;
  }

  if (cursor < text.length) {
    const tail = text.slice(cursor);
    originalSegments.push({ text: tail, isRedacted: false, entity: null });
    sanitizedSegments.push({ text: tail, isRedacted: false, entity: null });
    sanitizedOutput += tail;
  }

  return {
    sanitizedText: sanitizedOutput,
    originalSegments,
    sanitizedSegments,
    appliedEntities,
    skippedEntities
  };
}
