import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuditExportPanel } from './components/AuditExportPanel.jsx';
import { AssurancePanel } from './components/AssurancePanel.jsx';
import { ComparisonWorkspace } from './components/ComparisonWorkspace.jsx';
import { DetectionPanel } from './components/DetectionPanel.jsx';
import { InputPanel } from './components/InputPanel.jsx';
import { SanitizationControls } from './components/SanitizationControls.jsx';
import { TopNav } from './components/TopNav.jsx';
import { ASSURANCE_STATUS, CATEGORY_ORDER } from './engine/constants.js';
import { buildAuditReport } from './engine/audit.js';
import { processCsvDocument } from './engine/csvProcessor.js';
import { createEmptyCounts, detectPII } from './engine/detector.js';
import { PRIVACY_PROFILES } from './engine/policies.js';
import { createPseudonymStore, sanitizeText } from './engine/redactor.js';
import { SAMPLE_CSV_DOCUMENT, SAMPLE_TEXT_DOCUMENT } from './engine/sampleData.js';
import { verifySanitizedOutput } from './engine/verifier.js';

const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB local safety limit
const WARN_FILE_BYTES = 1.5 * 1024 * 1024;

function triggerBlobDownload(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }
}

export default function App() {
  const defaultProfile = PRIVACY_PROFILES.GENERAL_PRIVACY;

  const [inputText, setInputText] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileFormat, setFileFormat] = useState('TEXT'); // TEXT | TXT | CSV
  const [selectedProfileId, setSelectedProfileId] = useState(defaultProfile.id);
  const [redactionMode, setRedactionMode] = useState(defaultProfile.defaultMode);
  const [enabledCategories, setEnabledCategories] = useState(() => ({
    ...defaultProfile.enabledCategories
  }));
  const [processNonce, setProcessNonce] = useState(0);
  const [manualVerification, setManualVerification] = useState(null);
  const [banner, setBanner] = useState(null); // { type: 'error' | 'warn' | 'info', message: string }
  const [exportStatus, setExportStatus] = useState('NOT_EXPORTED');
  const [activityLog, setActivityLog] = useState(() => [
    {
      id: 'init-1',
      timestamp: new Date().toISOString(),
      action: 'SESSION_INITIALIZED',
      detail: 'Local in-browser workspace ready. Zero external network transmission.'
    }
  ]);

  const logCounterRef = useRef(1);
  const typingLogTimerRef = useRef(null);
  const skipNextTypingLogRef = useRef(false);

  const appendLog = useCallback((action, detail) => {
    logCounterRef.current += 1;
    const entry = {
      id: `log-${Date.now()}-${logCounterRef.current}`,
      timestamp: new Date().toISOString(),
      action,
      detail
    };
    setActivityLog((prev) => [entry, ...prev].slice(0, 120));
  }, []);

  const selectedProfile = PRIVACY_PROFILES[selectedProfileId] || defaultProfile;

  const hasManualOverride = useMemo(() => {
    return CATEGORY_ORDER.some(
      (cat) => Boolean(enabledCategories[cat]) !== Boolean(selectedProfile.enabledCategories[cat])
    );
  }, [enabledCategories, selectedProfile]);

  // Core local pipeline: Detection -> Sanitization -> Independent Assurance Verification
  const pipelineResult = useMemo(() => {
    // processNonce allows explicit deterministic reprocessing on demand
    void processNonce;

    if (!inputText || inputText.trim().length === 0) {
      return {
        isEmpty: true,
        error: null,
        detection: {
          entities: [],
          rejectedCandidates: [],
          counts: createEmptyCounts(),
          totalCount: 0
        },
        sanitizedText: '',
        originalSegments: [],
        sanitizedSegments: [],
        appliedCount: 0,
        csvResult: null,
        verification: {
          status: ASSURANCE_STATUS.NOT_VERIFIED,
          originalCount: 0,
          residualCount: 0,
          successfullySanitizedCount: 0,
          unresolvedCount: 0,
          originalCounts: createEmptyCounts(),
          residualCounts: createEmptyCounts(),
          residualEntities: [],
          explanations: ['Enter text, load a sample, or upload a TXT/CSV file to begin verification.']
        }
      };
    }

    const pseudonymStore = createPseudonymStore();

    if (fileFormat === 'CSV') {
      const csvRes = processCsvDocument(inputText, {
        mode: redactionMode,
        enabledCategories,
        pseudonymStore
      });

      // Clear temporary in-memory map reference once pass completes
      pseudonymStore.clear();

      if (!csvRes.ok) {
        return {
          isEmpty: false,
          error: csvRes.error,
          detection: {
            entities: [],
            rejectedCandidates: [],
            counts: createEmptyCounts(),
            totalCount: 0
          },
          sanitizedText: '',
          originalSegments: [{ text: inputText, isRedacted: false }],
          sanitizedSegments: [],
          appliedCount: 0,
          csvResult: csvRes,
          verification: {
            status: ASSURANCE_STATUS.NOT_VERIFIED,
            originalCount: 0,
            residualCount: 0,
            successfullySanitizedCount: 0,
            unresolvedCount: 0,
            originalCounts: createEmptyCounts(),
            residualCounts: createEmptyCounts(),
            residualEntities: [],
            explanations: [csvRes.error]
          }
        };
      }

      return {
        isEmpty: false,
        error: null,
        detection: {
          ...csvRes.originalDetection,
          rejectedCandidates: []
        },
        sanitizedText: csvRes.sanitizedCsv,
        originalSegments: [{ text: csvRes.originalCsv, isRedacted: false }],
        sanitizedSegments: [{ text: csvRes.sanitizedCsv, isRedacted: false }],
        appliedCount: csvRes.verification.successfullySanitizedCount,
        csvResult: csvRes,
        verification: csvRes.verification
      };
    }

    const detection = detectPII(inputText);
    const redaction = sanitizeText(inputText, detection.entities, {
      mode: redactionMode,
      enabledCategories,
      pseudonymStore
    });

    // Clear in-memory pseudonym map after pass finishes
    pseudonymStore.clear();

    const verification = verifySanitizedOutput(inputText, redaction.sanitizedText, {
      enabledCategories,
      originalDetection: detection
    });

    return {
      isEmpty: false,
      error: null,
      detection,
      sanitizedText: redaction.sanitizedText,
      originalSegments: redaction.originalSegments,
      sanitizedSegments: redaction.sanitizedSegments,
      appliedCount: redaction.appliedEntities.length,
      csvResult: null,
      verification
    };
  }, [inputText, fileFormat, redactionMode, enabledCategories, processNonce]);

  const activeVerification = manualVerification || pipelineResult.verification;

  useEffect(() => {
    setManualVerification(null);
  }, [inputText, fileFormat, redactionMode, enabledCategories, processNonce]);

  useEffect(() => {
    if (pipelineResult.error) {
      setBanner({ type: 'error', message: pipelineResult.error });
    }
  }, [pipelineResult.error]);

  // Debounced activity log for direct typing/pasting
  useEffect(() => {
    if (skipNextTypingLogRef.current) {
      skipNextTypingLogRef.current = false;
      return;
    }
    if (!inputText.trim() || pipelineResult.error) {
      return;
    }

    if (typingLogTimerRef.current) {
      clearTimeout(typingLogTimerRef.current);
    }

    typingLogTimerRef.current = setTimeout(() => {
      appendLog(
        'PIPELINE_COMPLETED',
        `Detected ${pipelineResult.detection.totalCount} entity(s); sanitized ${pipelineResult.appliedCount}; assurance: ${pipelineResult.verification.status}.`
      );
    }, 800);

    return () => {
      if (typingLogTimerRef.current) {
        clearTimeout(typingLogTimerRef.current);
      }
    };
  }, [
    inputText,
    pipelineResult.error,
    pipelineResult.detection.totalCount,
    pipelineResult.appliedCount,
    pipelineResult.verification.status,
    appendLog
  ]);

  const handleTextChange = (nextText) => {
    setBanner(null);
    if (fileFormat !== 'TEXT' && fileName) {
      setFileName('');
      setFileFormat('TEXT');
    }
    setInputText(nextText);
  };

  const handleLoadSampleText = () => {
    skipNextTypingLogRef.current = true;
    setBanner({
      type: 'info',
      message: 'Loaded synthetic sample memo covering all 6 PII categories and negative controls.'
    });
    setFileName('sample-escalation-memo.txt');
    setFileFormat('TXT');
    setInputText(SAMPLE_TEXT_DOCUMENT);
    appendLog(
      'SAMPLE_LOADED',
      `Loaded synthetic TXT sample (${SAMPLE_TEXT_DOCUMENT.length} chars) using ${selectedProfile.name} / ${redactionMode}.`
    );
  };

  const handleLoadSampleCsv = () => {
    skipNextTypingLogRef.current = true;
    setBanner({
      type: 'info',
      message: 'Loaded synthetic CSV dataset with quoted cells, multiline fields, and repeated entities.'
    });
    setFileName('sample-tickets.csv');
    setFileFormat('CSV');
    setInputText(SAMPLE_CSV_DOCUMENT);
    appendLog(
      'SAMPLE_LOADED',
      `Loaded synthetic CSV sample (${SAMPLE_CSV_DOCUMENT.length} chars) using ${selectedProfile.name} / ${redactionMode}.`
    );
  };

  const handleFileUpload = async (file) => {
    setBanner(null);
    const lowerName = file.name.toLowerCase();
    const isTxt = lowerName.endsWith('.txt');
    const isCsv = lowerName.endsWith('.csv');

    if (!isTxt && !isCsv) {
      setBanner({
        type: 'error',
        message: `Unsupported file format "${file.name}". Please upload a .txt or .csv file.`
      });
      appendLog('IMPORT_REJECTED', `Rejected unsupported file extension (${file.name}).`);
      return;
    }

    if (file.size === 0) {
      setBanner({
        type: 'error',
        message: `File "${file.name}" is empty (0 bytes).`
      });
      appendLog('IMPORT_REJECTED', `Rejected empty file (${file.name}).`);
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setBanner({
        type: 'error',
        message: `File "${file.name}" exceeds the 8 MB browser safety limit.`
      });
      appendLog('IMPORT_REJECTED', `Rejected oversized file (${file.size} bytes).`);
      return;
    }

    try {
      const text = await file.text();
      if (!text || text.trim().length === 0) {
        setBanner({
          type: 'error',
          message: `File "${file.name}" contains only whitespace.`
        });
        return;
      }

      if (file.size > WARN_FILE_BYTES) {
        setBanner({
          type: 'warn',
          message: `Large file loaded (${(file.size / 1024).toFixed(0)} KB). All processing remains local.`
        });
      }

      skipNextTypingLogRef.current = true;
      const detectedFormat = isCsv ? 'CSV' : 'TXT';
      setFileName(file.name);
      setFileFormat(detectedFormat);
      setInputText(text);
      appendLog(
        'FILE_IMPORTED',
        `Imported ${detectedFormat} file (${file.name}, ${text.length.toLocaleString()} chars).`
      );
    } catch (err) {
      setBanner({
        type: 'error',
        message: `Failed to read "${file.name}": ${err instanceof Error ? err.message : 'Unknown read error'}`
      });
      appendLog('IMPORT_FAILED', 'Local file read failed.');
    }
  };

  const handleClearInput = () => {
    skipNextTypingLogRef.current = true;
    setInputText('');
    setFileName('');
    setFileFormat('TEXT');
    setBanner(null);
    setManualVerification(null);
    appendLog('INPUT_CLEARED', 'Cleared active document buffer from memory.');
  };

  const handleModeChange = (nextMode) => {
    setRedactionMode(nextMode);
    appendLog('MODE_SELECTED', `Switched redaction mode to ${nextMode}.`);
  };

  const handleProfileChange = (nextProfileId) => {
    const profile = PRIVACY_PROFILES[nextProfileId];
    if (!profile) return;
    setSelectedProfileId(profile.id);
    setEnabledCategories({ ...profile.enabledCategories });
    setRedactionMode(profile.defaultMode);
    appendLog(
      'POLICY_SELECTED',
      `Applied policy "${profile.name}" (default mode: ${profile.defaultMode}).`
    );
  };

  const handleToggleCategory = (categoryKey) => {
    setEnabledCategories((prev) => {
      const nextValue = !prev[categoryKey];
      appendLog(
        'CATEGORY_TOGGLED',
        `${categoryKey} detector ${nextValue ? 'enabled' : 'disabled'}.`
      );
      return {
        ...prev,
        [categoryKey]: nextValue
      };
    });
  };

  const handleReprocess = () => {
    if (pipelineResult.isEmpty) return;
    setProcessNonce((n) => n + 1);
    appendLog(
      'REPROCESSED',
      `Reprocessed ${fileFormat} input with ${selectedProfile.name} / ${redactionMode}.`
    );
  };

  const handleRescan = () => {
    if (pipelineResult.isEmpty || pipelineResult.error) return;
    try {
      if (fileFormat === 'CSV') {
        const csvCheck = processCsvDocument(inputText, {
          mode: redactionMode,
          enabledCategories
        });
        if (!csvCheck.ok) {
          setBanner({ type: 'error', message: csvCheck.error });
          return;
        }
        setManualVerification(csvCheck.verification);
        appendLog(
          'VERIFICATION_RESCANNED',
          `Independent CSV re-scan finished: ${csvCheck.verification.status} (${csvCheck.verification.residualCount} residual).`
        );
      } else {
        const freshVerification = verifySanitizedOutput(inputText, pipelineResult.sanitizedText, {
          enabledCategories,
          originalDetection: pipelineResult.detection
        });
        setManualVerification(freshVerification);
        appendLog(
          'VERIFICATION_RESCANNED',
          `Independent re-scan finished: ${freshVerification.status} (${freshVerification.residualCount} residual).`
        );
      }
    } catch (err) {
      setBanner({
        type: 'error',
        message: `Verification scan failed: ${err instanceof Error ? err.message : String(err)}`
      });
    }
  };

  const handleDownloadTxt = () => {
    try {
      if (!pipelineResult.sanitizedText) return;
      const baseName = fileName ? fileName.replace(/\.(txt|csv)$/i, '') : 'sanitized-document';
      const outName = `${baseName}-sanitized.txt`;
      triggerBlobDownload(pipelineResult.sanitizedText, outName, 'text/plain;charset=utf-8');
      setExportStatus('EXPORTED_TXT');
      appendLog('EXPORT_GENERATED', `Exported sanitized TXT (${outName}).`);
    } catch (err) {
      setBanner({
        type: 'error',
        message: `Failed to export TXT: ${err instanceof Error ? err.message : String(err)}`
      });
    }
  };

  const handleDownloadCsv = () => {
    try {
      if (fileFormat !== 'CSV' || !pipelineResult.csvResult?.ok) return;
      const baseName = fileName ? fileName.replace(/\.csv$/i, '') : 'sanitized-data';
      const outName = `${baseName}-sanitized.csv`;
      triggerBlobDownload(pipelineResult.csvResult.sanitizedCsv, outName, 'text/csv;charset=utf-8');
      setExportStatus('EXPORTED_CSV');
      appendLog(
        'EXPORT_GENERATED',
        `Exported sanitized CSV (${outName}; ${pipelineResult.csvResult.rowCount} rows preserved).`
      );
    } catch (err) {
      setBanner({
        type: 'error',
        message: `Failed to export CSV: ${err instanceof Error ? err.message : String(err)}`
      });
    }
  };

  const handleDownloadAuditJson = () => {
    try {
      const nextStatus = exportStatus === 'NOT_EXPORTED' ? 'AUDIT_EXPORTED' : `${exportStatus}+AUDIT`;
      const report = buildAuditReport({
        profile: selectedProfile,
        redactionMode,
        enabledCategories,
        fileFormat,
        originalDetection: pipelineResult.detection,
        verification: activeVerification,
        exportStatus: nextStatus,
        activityLog
      });
      const timestampSlug = new Date().toISOString().replace(/[:.]/g, '-');
      const outName = `privacy-zero-audit-${timestampSlug}.json`;
      triggerBlobDownload(
        JSON.stringify(report, null, 2),
        outName,
        'application/json;charset=utf-8'
      );
      setExportStatus(nextStatus);
      appendLog('EXPORT_GENERATED', `Exported PII-free audit report JSON (${outName}).`);
    } catch (err) {
      setBanner({
        type: 'error',
        message: `Failed to export audit JSON: ${err instanceof Error ? err.message : String(err)}`
      });
    }
  };

  const handleResetWorkspace = () => {
    skipNextTypingLogRef.current = true;
    setInputText('');
    setFileName('');
    setFileFormat('TEXT');
    setSelectedProfileId(defaultProfile.id);
    setRedactionMode(defaultProfile.defaultMode);
    setEnabledCategories({ ...defaultProfile.enabledCategories });
    setManualVerification(null);
    setExportStatus('NOT_EXPORTED');
    setBanner({
      type: 'info',
      message: 'Workspace reset. In-memory document buffers and pseudonym mappings cleared.'
    });
    setActivityLog([
      {
        id: `reset-${Date.now()}`,
        timestamp: new Date().toISOString(),
        action: 'WORKSPACE_RESET',
        detail: 'Cleared document text, detections, verification state, and session mappings.'
      }
    ]);
  };

  const handleClearSession = () => {
    handleResetWorkspace();
  };

  return (
    <div className="app-shell">
      <TopNav onResetWorkspace={handleResetWorkspace} isProcessing={false} />

      <main className="workspace">
        {banner && (
          <div className={`alert-banner ${banner.type}`} role="status">
            <span>{banner.message}</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setBanner(null)}
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="top-grid">
          <InputPanel
            inputText={inputText}
            fileName={fileName}
            fileFormat={fileFormat}
            onTextChange={handleTextChange}
            onFileUpload={handleFileUpload}
            onLoadSampleText={handleLoadSampleText}
            onLoadSampleCsv={handleLoadSampleCsv}
            onClearInput={handleClearInput}
          />

          <SanitizationControls
            redactionMode={redactionMode}
            selectedProfileId={selectedProfileId}
            selectedProfile={selectedProfile}
            hasManualOverride={hasManualOverride}
            enabledCategories={enabledCategories}
            onModeChange={handleModeChange}
            onProfileChange={handleProfileChange}
            onToggleCategory={handleToggleCategory}
            onReprocess={handleReprocess}
            canReprocess={!pipelineResult.isEmpty}
          />
        </div>

        <div className="middle-grid">
          <DetectionPanel
            detection={pipelineResult.detection}
            enabledCategories={enabledCategories}
          />

          <AssurancePanel
            verification={activeVerification}
            onRescan={handleRescan}
            onReprocess={handleReprocess}
            canScan={!pipelineResult.isEmpty && !pipelineResult.error}
          />
        </div>

        <ComparisonWorkspace
          hasInput={!pipelineResult.isEmpty}
          isProcessing={false}
          fileFormat={fileFormat}
          originalSegments={pipelineResult.originalSegments}
          sanitizedSegments={pipelineResult.sanitizedSegments}
          csvResult={pipelineResult.csvResult}
          originalCount={pipelineResult.detection.totalCount}
          sanitizedCount={pipelineResult.appliedCount}
        />

        <AuditExportPanel
          activityLog={activityLog}
          canExportTxt={!pipelineResult.isEmpty && !pipelineResult.error && Boolean(pipelineResult.sanitizedText)}
          canExportCsv={fileFormat === 'CSV' && Boolean(pipelineResult.csvResult?.ok)}
          canExportAudit={!pipelineResult.isEmpty && !pipelineResult.error}
          onDownloadTxt={handleDownloadTxt}
          onDownloadCsv={handleDownloadCsv}
          onDownloadAuditJson={handleDownloadAuditJson}
          onClearSession={handleClearSession}
        />
      </main>
    </div>
  );
}
