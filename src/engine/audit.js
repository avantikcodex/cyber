import { APP_NAME, CATEGORY_ORDER } from './constants.js';

/**
 * Generates a JSON-serializable audit report containing zero raw document text,
 * zero complete PII values, and zero pseudonymization mappings.
 */
export function buildAuditReport({
  profile,
  redactionMode,
  enabledCategories,
  fileFormat,
  originalDetection,
  verification,
  exportStatus,
  activityLog
}) {
  const safeEnabledCategories = CATEGORY_ORDER.filter((cat) => Boolean(enabledCategories[cat]));

  const originalCountsByCategory = {};
  const sanitizedCountsByCategory = {};

  for (const cat of CATEGORY_ORDER) {
    originalCountsByCategory[cat] = originalDetection?.counts?.[cat] ?? 0;
    sanitizedCountsByCategory[cat] = verification?.residualCounts?.[cat] ?? 0;
  }

  return {
    application: APP_NAME,
    reportVersion: '1.0',
    processingMode: 'LOCAL_BROWSER_ONLY',
    generatedAt: new Date().toISOString(),
    inputFormat: fileFormat || 'TEXT',
    selectedProfile: {
      id: profile?.id || 'CUSTOM',
      name: profile?.name || 'Custom'
    },
    selectedRedactionMode: redactionMode,
    enabledCategories: safeEnabledCategories,
    originalDetectionCounts: originalCountsByCategory,
    originalTotalDetections: originalDetection?.totalCount ?? 0,
    sanitizedResidualCounts: sanitizedCountsByCategory,
    sanitizedResidualTotal: verification?.residualCount ?? 0,
    successfullySanitizedCount: verification?.successfullySanitizedCount ?? 0,
    verificationStatus: verification?.status || 'NOT_VERIFIED',
    verificationNotes: verification?.explanations || [],
    exportStatus: exportStatus || 'READY',
    sanitizationActivitySummary: (activityLog || []).map((entry) => ({
      id: entry.id,
      timestamp: entry.timestamp,
      action: entry.action,
      detail: entry.detail
    }))
  };
}
