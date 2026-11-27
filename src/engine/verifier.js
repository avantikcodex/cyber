import { ASSURANCE_STATUS, CATEGORY_ORDER, PII_CATEGORIES } from './constants.js';
import { createEmptyCounts, detectPII } from './detector.js';

/**
 * Independent Sanitization Assurance Engine.
 * Re-scans sanitized output from scratch without reusing original detection offsets.
 */
export function verifySanitizedOutput(originalText, sanitizedText, options = {}) {
  try {
    if (typeof originalText !== 'string' || typeof sanitizedText !== 'string') {
      return {
        status: ASSURANCE_STATUS.NOT_VERIFIED,
        originalCount: 0,
        residualCount: 0,
        residualEnabledCount: 0,
        residualExcludedCount: 0,
        successfullySanitizedCount: 0,
        unresolvedCount: 0,
        originalCounts: createEmptyCounts(),
        residualCounts: createEmptyCounts(),
        residualEntities: [],
        explanations: ['Verification could not run because input or sanitized text is missing.']
      };
    }

    if (originalText.trim().length === 0 && sanitizedText.trim().length === 0) {
      return {
        status: ASSURANCE_STATUS.NOT_VERIFIED,
        originalCount: 0,
        residualCount: 0,
        residualEnabledCount: 0,
        residualExcludedCount: 0,
        successfullySanitizedCount: 0,
        unresolvedCount: 0,
        originalCounts: createEmptyCounts(),
        residualCounts: createEmptyCounts(),
        residualEntities: [],
        explanations: ['Provide text or load a document to run independent verification.']
      };
    }

    const enabledCategories = options.enabledCategories || {};
    const originalResult = options.originalDetection || detectPII(originalText);
    // Independently scan sanitized output across ALL supported categories
    const residualResult = detectPII(sanitizedText);

    const residualEnabled = [];
    const residualExcluded = [];

    for (const ent of residualResult.entities) {
      if (enabledCategories[ent.type] !== false) {
        residualEnabled.push({ ...ent, reason: 'Enabled category pattern survived sanitization' });
      } else {
        residualExcluded.push({ ...ent, reason: 'Category disabled by current privacy policy/override' });
      }
    }

    const residualEntities = [...residualEnabled, ...residualExcluded];
    const originalTotal = originalResult.totalCount;
    const residualTotal = residualResult.totalCount;

    // Count how many originally detected entities were removed/replaced
    const originalEnabledCount = originalResult.entities.filter(
      (e) => enabledCategories[e.type] !== false
    ).length;

    const successfullySanitizedCount = Math.max(0, originalTotal - residualTotal);
    const unresolvedCount = residualTotal;

    const explanations = [];
    let status = ASSURANCE_STATUS.VERIFIED;

    if (residualEnabled.length > 0) {
      status = ASSURANCE_STATUS.NEEDS_ATTENTION;
      const cats = [...new Set(residualEnabled.map((e) => PII_CATEGORIES[e.type].label))].join(', ');
      explanations.push(
        `Independent scan found ${residualEnabled.length} residual pattern(s) in enabled categories (${cats}).`
      );
    } else if (residualExcluded.length > 0) {
      status = ASSURANCE_STATUS.NEEDS_ATTENTION;
      const cats = [...new Set(residualExcluded.map((e) => PII_CATEGORIES[e.type].label))].join(', ');
      explanations.push(
        `Enabled category checks passed, but ${residualExcluded.length} supported PII pattern(s) remain unredacted in policy-disabled categories (${cats}).`
      );
    } else {
      status = ASSURANCE_STATUS.VERIFIED;
      if (originalTotal === 0) {
        explanations.push(
          'Independent post-sanitization scan detected 0 supported PII patterns across all 6 detectors.'
        );
      } else {
        explanations.push(
          `Independent scan verified 0 residual matches across all 6 supported detectors (${originalEnabledCount} targeted item(s) sanitized).`
        );
      }
      explanations.push(
        'Scope note: Verification confirms no matches for configured supported patterns; it is not an absolute guarantee against unsupported PII types (e.g., freeform names or addresses).'
      );
    }

    return {
      status,
      originalCount: originalTotal,
      residualCount: residualTotal,
      residualEnabledCount: residualEnabled.length,
      residualExcludedCount: residualExcluded.length,
      successfullySanitizedCount,
      unresolvedCount,
      originalCounts: originalResult.counts,
      residualCounts: residualResult.counts,
      residualEntities,
      explanations
    };
  } catch (err) {
    return {
      status: ASSURANCE_STATUS.NOT_VERIFIED,
      originalCount: 0,
      residualCount: 0,
      residualEnabledCount: 0,
      residualExcludedCount: 0,
      successfullySanitizedCount: 0,
      unresolvedCount: 0,
      originalCounts: createEmptyCounts(),
      residualCounts: createEmptyCounts(),
      residualEntities: [],
      explanations: [`Verification failed unexpectedly: ${err instanceof Error ? err.message : String(err)}`]
    };
  }
}

export function buildSafeResidualSummary(residualEntities) {
  const counts = createEmptyCounts();
  for (const ent of residualEntities || []) {
    counts[ent.type] = (counts[ent.type] || 0) + 1;
  }
  return CATEGORY_ORDER.filter((k) => counts[k] > 0).map((k) => ({
    type: k,
    label: PII_CATEGORIES[k].label,
    count: counts[k]
  }));
}
