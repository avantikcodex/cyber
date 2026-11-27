import test from 'node:test';
import assert from 'node:assert/strict';
import Papa from 'papaparse';
import {
  ASSURANCE_STATUS,
  PRIVACY_PROFILES,
  SAMPLE_CSV_DOCUMENT,
  buildAuditReport,
  processCsvDocument
} from '../src/engine/index.js';

const ALL_ENABLED = {
  EMAIL: true,
  PHONE: true,
  IPV4: true,
  PAN: true,
  AADHAAR: true,
  CREDIT_CARD: true
};

test('CSV processor preserves headers, quoted commas, multiline fields, and cross-row pseudonyms', () => {
  const result = processCsvDocument(SAMPLE_CSV_DOCUMENT, {
    mode: 'PSEUDONYMIZE',
    enabledCategories: ALL_ENABLED
  });

  assert.equal(result.ok, true);
  assert.equal(result.rowCount, 3);
  assert.equal(result.columnCount, 8);
  assert.equal(result.structurePreserved, true);
  assert.equal(result.verification.status, ASSURANCE_STATUS.VERIFIED);
  assert.equal(result.verification.residualCount, 0);

  const reparsed = Papa.parse(result.sanitizedCsv, { header: false });
  assert.equal(reparsed.data.length, 4); // 1 header + 3 data rows
  assert.deepEqual(reparsed.data[0], [
    'ticket_id',
    'customer_email',
    'phone',
    'pan_id',
    'aadhaar_ref',
    'card_number',
    'client_ip',
    'notes'
  ]);

  // Row 1 and Row 3 share Aarav's email (case variant) and phone (+91 vs 10-digit)
  assert.equal(reparsed.data[1][1], 'USER_01_EMAIL');
  assert.equal(reparsed.data[3][1], 'USER_01_EMAIL');
  assert.equal(reparsed.data[1][2], 'PHONE_01');
  assert.equal(reparsed.data[3][2], 'PHONE_01');

  // Row 2 multiline quoted field keeps its newline and invalid Luhn control
  assert.match(reparsed.data[2][7], /\n/);
  assert.match(reparsed.data[2][7], /4532-0151-1283-0367/);

  // Row 3 invalid IP control stays intact
  assert.equal(reparsed.data[3][6], '256.100.50.25');
});

test('CSV processor rejects empty or malformed CSV cleanly', () => {
  const emptyRes = processCsvDocument('   ', { mode: 'FULL_MASK', enabledCategories: ALL_ENABLED });
  assert.equal(emptyRes.ok, false);
  assert.match(emptyRes.error, /empty/i);

  const malformed = 'col1,col2\n"unterminated quote,test@example.com';
  const badRes = processCsvDocument(malformed, { mode: 'FULL_MASK', enabledCategories: ALL_ENABLED });
  assert.equal(badRes.ok, false);
  assert.match(badRes.error, /malformed csv/i);
});

test('Audit report JSON contains counts and metadata with zero original PII or mappings', () => {
  const csvRes = processCsvDocument(SAMPLE_CSV_DOCUMENT, {
    mode: 'PSEUDONYMIZE',
    enabledCategories: ALL_ENABLED
  });

  const report = buildAuditReport({
    profile: PRIVACY_PROFILES.GENERAL_PRIVACY,
    redactionMode: 'PSEUDONYMIZE',
    enabledCategories: ALL_ENABLED,
    fileFormat: 'CSV',
    originalDetection: csvRes.originalDetection,
    verification: csvRes.verification,
    exportStatus: 'EXPORTED_CSV',
    activityLog: [
      {
        id: '1',
        timestamp: '2026-11-27T07:00:00.000Z',
        action: 'FILE_IMPORTED',
        detail: 'Imported sample-tickets.csv'
      }
    ]
  });

  const serialized = JSON.stringify(report);
  assert.equal(report.application, 'PRIVACY//ZERO');
  assert.equal(report.processingMode, 'LOCAL_BROWSER_ONLY');
  assert.equal(report.verificationStatus, ASSURANCE_STATUS.VERIFIED);
  assert.equal(serialized.includes('aarav.mehta@example.in'), false);
  assert.equal(serialized.includes('4532-0151-1283-0366'), false);
  assert.equal(serialized.includes('ABCDE1234F'), false);
  assert.equal(serialized.includes('9876543210'), false);
  assert.equal(serialized.includes('USER_01_EMAIL'), false);
});
