import React, { useRef, useState } from 'react';
import { PII_CATEGORIES } from '../engine/constants.js';

function renderHighlightedSegments(segments, side) {
  return segments.map((seg, idx) => {
    if (seg.isRedacted && seg.entity) {
      const catLabel = PII_CATEGORIES[seg.entity.type]?.label || seg.entity.type;
      const className =
        side === 'original' ? `hl-token hl-orig-${seg.entity.type}` : 'hl-token hl-sanitized';
      const title =
        side === 'original'
          ? `${catLabel} (${seg.entity.validationStatus})`
          : `${catLabel} → ${seg.replacement}`;
      return (
        <span key={idx} className={className} title={title}>
          {seg.text}
        </span>
      );
    }

    if (seg.isSkipped && seg.entity) {
      const catLabel = PII_CATEGORIES[seg.entity.type]?.label || seg.entity.type;
      const className = side === 'original' ? 'hl-token hl-orig-skipped' : 'hl-token hl-residual';
      return (
        <span
          key={idx}
          className={className}
          title={`${catLabel} excluded by policy/category toggle`}
        >
          {seg.text}
        </span>
      );
    }

    return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
  });
}

export function ComparisonWorkspace({
  hasInput,
  isProcessing,
  fileFormat,
  originalSegments,
  sanitizedSegments,
  csvResult,
  originalCount,
  sanitizedCount
}) {
  const [syncScroll, setSyncScroll] = useState(true);
  const [csvViewMode, setCsvViewMode] = useState('TABLE');
  const leftRef = useRef(null);
  const rightRef = useRef(null);
  const syncingFromRef = useRef(null);

  const handleScroll = (source) => {
    if (!syncScroll) return;
    const fromEl = source === 'left' ? leftRef.current : rightRef.current;
    const toEl = source === 'left' ? rightRef.current : leftRef.current;
    if (!fromEl || !toEl) return;

    if (syncingFromRef.current && syncingFromRef.current !== source) {
      return;
    }

    syncingFromRef.current = source;
    toEl.scrollTop = fromEl.scrollTop;
    toEl.scrollLeft = fromEl.scrollLeft;

    requestAnimationFrame(() => {
      syncingFromRef.current = null;
    });
  };

  const isCsvStructured = fileFormat === 'CSV' && csvResult?.ok;

  return (
    <section className="panel" aria-label="Side-by-Side Comparison Workspace">
      <div className="panel-header">
        <div className="panel-title-group">
          <span className="panel-kicker">05 // COMPARISON WORKSPACE</span>
          <h2 className="panel-title">Live Side-by-Side Diff</h2>
        </div>

        <div className="btn-row">
          <span className="badge badge-orange">Original Detections: {originalCount}</span>
          <span className="badge badge-lime">Sanitized Replacements: {sanitizedCount}</span>

          {isCsvStructured && (
            <>
              <button
                type="button"
                className={`btn btn-sm ${csvViewMode === 'TABLE' ? 'btn-primary' : ''}`}
                onClick={() => setCsvViewMode('TABLE')}
              >
                Table View
              </button>
              <button
                type="button"
                className={`btn btn-sm ${csvViewMode === 'RAW' ? 'btn-primary' : ''}`}
                onClick={() => setCsvViewMode('RAW')}
              >
                Raw CSV View
              </button>
            </>
          )}

          {(!isCsvStructured || csvViewMode === 'RAW') && (
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12,
                color: 'var(--text-secondary)',
                cursor: 'pointer'
              }}
            >
              <input
                type="checkbox"
                checked={syncScroll}
                onChange={(e) => setSyncScroll(e.target.checked)}
                style={{ accentColor: 'var(--accent-lime)' }}
              />
              Sync scroll
            </label>
          )}
        </div>
      </div>

      <div className="panel-body">
        {isProcessing ? (
          <div className="empty-state">Running local detection, sanitization, and verification…</div>
        ) : !hasInput ? (
          <div className="empty-state">
            Enter text, load the synthetic sample, or upload a TXT / CSV file to inspect the side-by-side comparison.
          </div>
        ) : isCsvStructured && csvViewMode === 'TABLE' ? (
          <div className="diff-grid">
            <div className="diff-pane-wrap">
              <div className="diff-pane-header">
                <span>Original CSV ({csvResult.rowCount} rows × {csvResult.columnCount} cols)</span>
                <span className="badge badge-orange">Source</span>
              </div>
              <div className="csv-table-wrap">
                <table className="csv-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      {csvResult.headers.map((header, idx) => (
                        <th key={idx}>{header}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: csvResult.rowCount }).map((_, rowIdx) => {
                      const rowNum = rowIdx + 2;
                      const rowCells = csvResult.cellDiffs.filter((c) => c.row === rowNum);
                      return (
                        <tr key={rowNum}>
                          <td style={{ color: 'var(--text-muted)' }}>{rowIdx + 1}</td>
                          {rowCells.map((cell) => (
                            <td key={`${rowNum}-${cell.colIndex}`}>
                              {renderHighlightedSegments(cell.originalSegments, 'original')}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="diff-pane-wrap">
              <div className="diff-pane-header">
                <span>Sanitized CSV (Structure Preserved)</span>
                <span className="badge badge-lime">Sanitized</span>
              </div>
              <div className="csv-table-wrap">
                <table className="csv-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      {csvResult.headers.map((header, idx) => (
                        <th key={idx}>{header}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: csvResult.rowCount }).map((_, rowIdx) => {
                      const rowNum = rowIdx + 2;
                      const rowCells = csvResult.cellDiffs.filter((c) => c.row === rowNum);
                      return (
                        <tr key={rowNum}>
                          <td style={{ color: 'var(--text-muted)' }}>{rowIdx + 1}</td>
                          {rowCells.map((cell) => (
                            <td key={`${rowNum}-san-${cell.colIndex}`}>
                              {renderHighlightedSegments(cell.sanitizedSegments, 'sanitized')}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <div className="diff-grid">
            <div className="diff-pane-wrap">
              <div className="diff-pane-header">
                <span>Original Document</span>
                <span className="badge badge-orange">Source</span>
              </div>
              <div
                ref={leftRef}
                className="diff-pane-content"
                onScroll={() => handleScroll('left')}
              >
                {renderHighlightedSegments(originalSegments, 'original')}
              </div>
            </div>

            <div className="diff-pane-wrap">
              <div className="diff-pane-header">
                <span>Sanitized Document</span>
                <span className="badge badge-lime">Sanitized Output</span>
              </div>
              <div
                ref={rightRef}
                className="diff-pane-content"
                onScroll={() => handleScroll('right')}
              >
                {renderHighlightedSegments(sanitizedSegments, 'sanitized')}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
