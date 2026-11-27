import Papa from 'papaparse';
import { ASSURANCE_STATUS, CATEGORY_ORDER, PII_CATEGORIES } from './constants.js';
import { createEmptyCounts, detectPII } from './detector.js';
import { createPseudonymStore, sanitizeText } from './redactor.js';
import { verifySanitizedOutput } from './verifier.js';

/**
 * Parses, detects, sanitizes, serializes, and independently verifies CSV documents
 * while preserving headers, quoted fields, commas, and multiline cells.
 */
export function processCsvDocument(csvText, options = {}) {
  if (typeof csvText !== 'string' || csvText.trim().length === 0) {
    return {
      ok: false,
      error: 'CSV input is empty. Provide valid CSV rows with a header row.'
    };
  }

  const normalizedInput = csvText.replace(/\r\n/g, '\n').trimEnd();
  const parsed = Papa.parse(normalizedInput, {
    header: false,
    skipEmptyLines: false
  });

  const fatalErrors = (parsed.errors || []).filter(
    (err) => err.type === 'Quotes' || err.code === 'MissingQuotes' || err.code === 'InvalidQuotes'
  );

  if (fatalErrors.length > 0) {
    const first = fatalErrors[0];
    return {
      ok: false,
      error: `Malformed CSV structure at row ${(first.row ?? 0) + 1}: ${first.message}`
    };
  }

  const rows = parsed.data || [];
  if (rows.length === 0 || (rows.length === 1 && rows[0].length === 1 && rows[0][0] === '')) {
    return {
      ok: false,
      error: 'CSV contains no parseable rows.'
    };
  }

  const headers = rows[0].map((cell) => String(cell ?? ''));
  const dataRows = rows.slice(1);
  if (dataRows.length === 0) {
    return {
      ok: false,
      error: 'CSV contains only a header row and no data rows to sanitize.'
    };
  }

  const mode = options.mode || 'PSEUDONYMIZE';
  const enabledCategories = options.enabledCategories || {};
  const pseudonymStore = options.pseudonymStore || createPseudonymStore();

  const originalCounts = createEmptyCounts();
  const allEntities = [];
  const sanitizedRows = [headers];
  const cellDiffs = [];

  for (let rowIndex = 0; rowIndex < dataRows.length; rowIndex += 1) {
    const row = dataRows[rowIndex];
    const outRow = [];

    for (let colIndex = 0; colIndex < row.length; colIndex += 1) {
      const cellText = String(row[colIndex] ?? '');
      const detection = detectPII(cellText);
      const redaction = sanitizeText(cellText, detection.entities, {
        mode,
        enabledCategories,
        pseudonymStore
      });

      for (const ent of detection.entities) {
        originalCounts[ent.type] += 1;
        allEntities.push({
          ...ent,
          id: `csv-r${rowIndex + 2}-c${colIndex + 1}-${ent.id}`,
          row: rowIndex + 2,
          column: headers[colIndex] || `Col ${colIndex + 1}`
        });
      }

      outRow.push(redaction.sanitizedText);
      cellDiffs.push({
        row: rowIndex + 2,
        colIndex,
        column: headers[colIndex] || `Col ${colIndex + 1}`,
        originalSegments: redaction.originalSegments,
        sanitizedSegments: redaction.sanitizedSegments
      });
    }

    sanitizedRows.push(outRow);
  }

  const sanitizedCsv = Papa.unparse(sanitizedRows, {
    newline: '\n'
  });

  // Independent post-sanitization verification: re-parse the serialized CSV and scan every data cell
  const reparsed = Papa.parse(sanitizedCsv, {
    header: false,
    skipEmptyLines: false
  });

  const reparsedRows = reparsed.data || [];
  const structurePreserved =
    reparsedRows.length === sanitizedRows.length &&
    reparsedRows.every((r, idx) => r.length === sanitizedRows[idx].length);

  const residualCounts = createEmptyCounts();
  const residualEntities = [];
  let residualEnabledCount = 0;
  let residualExcludedCount = 0;

  if (!structurePreserved) {
    return {
      ok: false,
      error: 'CSV serialization integrity check failed: row/column structure changed after unparse.'
    };
  }

  for (let r = 1; r < reparsedRows.length; r += 1) {
    const row = reparsedRows[r];
    for (let c = 0; c < row.length; c += 1) {
      const sanitizedCell = String(row[c] ?? '');
      const origCell = String(dataRows[r - 1]?.[c] ?? '');
      const cellVerify = verifySanitizedOutput(origCell, sanitizedCell, {
        enabledCategories
      });

      for (const resEnt of cellVerify.residualEntities) {
        residualCounts[resEnt.type] += 1;
        residualEntities.push({
          ...resEnt,
          id: `csv-res-r${r + 1}-c${c + 1}-${resEnt.id}`,
          row: r + 1,
          column: headers[c] || `Col ${c + 1}`
        });
        if (enabledCategories[resEnt.type] !== false) {
          residualEnabledCount += 1;
        } else {
          residualExcludedCount += 1;
        }
      }
    }
  }

  const originalCount = allEntities.length;
  const residualCount = residualEntities.length;
  const successfullySanitizedCount = Math.max(0, originalCount - residualCount);

  let status = ASSURANCE_STATUS.VERIFIED;
  const explanations = [];

  if (residualEnabledCount > 0) {
    status = ASSURANCE_STATUS.NEEDS_ATTENTION;
    const cats = [...new Set(residualEntities.filter((e) => enabledCategories[e.type] !== false).map((e) => PII_CATEGORIES[e.type].label))].join(', ');
    explanations.push(
      `Independent CSV re-parse & scan found ${residualEnabledCount} residual match(es) in enabled categories (${cats}).`
    );
  } else if (residualExcludedCount > 0) {
    status = ASSURANCE_STATUS.NEEDS_ATTENTION;
    const cats = [...new Set(residualEntities.filter((e) => enabledCategories[e.type] === false).map((e) => PII_CATEGORIES[e.type].label))].join(', ');
    explanations.push(
      `Enabled CSV checks passed, but ${residualExcludedCount} supported PII pattern(s) remain unredacted in disabled categories (${cats}).`
    );
  } else {
    status = ASSURANCE_STATUS.VERIFIED;
    explanations.push(
      `Re-parsed sanitized CSV (${dataRows.length} data row(s), ${headers.length} column(s)) and verified 0 residual supported PII patterns.`
    );
    explanations.push(
      'Scope note: Verification confirms no matches for configured supported patterns; it is not an absolute guarantee against unsupported PII types.'
    );
  }

  return {
    ok: true,
    headers,
    rowCount: dataRows.length,
    columnCount: headers.length,
    originalCsv: normalizedInput,
    sanitizedCsv,
    originalDetection: {
      entities: allEntities,
      counts: originalCounts,
      totalCount: originalCount
    },
    verification: {
      status,
      originalCount,
      residualCount,
      residualEnabledCount,
      residualExcludedCount,
      successfullySanitizedCount,
      unresolvedCount: residualCount,
      originalCounts,
      residualCounts,
      residualEntities,
      explanations
    },
    cellDiffs,
    structurePreserved,
    warnings: (parsed.errors || []).map((e) => `Row ${(e.row ?? 0) + 1}: ${e.message}`)
  };
}

export function getCsvDisplayPreview(csvResult) {
  if (!csvResult || !csvResult.ok) return null;
  return {
    headers: csvResult.headers,
    rowCount: csvResult.rowCount,
    columnCount: csvResult.columnCount
  };
}
