import React, { useRef, useState } from 'react';
import { PII_CATEGORIES } from '../engine/constants.js';

function getAfterClass(redactionMode) {
  if (redactionMode === 'FULL_MASK') return 'redacted-bar';
  if (redactionMode === 'PARTIAL_MASK') return 'mask-pill';
  return 'pseudo-tag';
}

function renderHighlightedSegments(segments, side, redactionMode) {
  return segments.map((seg, idx) => {
    if (seg.isRedacted && seg.entity) {
      const catLabel = PII_CATEGORIES[seg.entity.type]?.label || seg.entity.type;
      if (side === 'original') {
        return (
          <mark
            key={idx}
            className="orig-hit"
            title={`${catLabel} (${seg.entity.validationStatus})`}
          >
            {seg.text}
          </mark>
        );
      }
      return (
        <span
          key={idx}
          className={getAfterClass(redactionMode)}
          title={`${catLabel} → ${seg.replacement}`}
        >
          {seg.text}
        </span>
      );
    }

    if (seg.isSkipped && seg.entity) {
      const catLabel = PII_CATEGORIES[seg.entity.type]?.label || seg.entity.type;
      return (
        <span
          key={idx}
          className={side === 'original' ? 'orig-skipped' : 'residual-mark'}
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
  redactionMode,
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
    <section className="section" aria-label="Before and After Comparison">
      <div className="section-head">
        <h2 className="section-title">Before &amp; After</h2>
        <div className="meta-line">
          <span>
            Detected: <strong>{originalCount}</strong> · Sanitized: <strong>{sanitizedCount}</strong>
          </span>

          {isCsvStructured && (
            <>
              <button
                type="button"
                className={`btn-sm ${csvViewMode === 'TABLE' ? 'primary' : ''}`}
                onClick={() => setCsvViewMode('TABLE')}
              >
                Table view
              </button>
              <button
                type="button"
                className={`btn-sm ${csvViewMode === 'RAW' ? 'primary' : ''}`}
                onClick={() => setCsvViewMode('RAW')}
              >
                Raw CSV
              </button>
            </>
          )}

          {(!isCsvStructured || csvViewMode === 'RAW') && (
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={syncScroll}
                onChange={(e) => setSyncScroll(e.target.checked)}
                style={{ accentColor: 'var(--accent)' }}
              />
              <span>Sync scroll</span>
            </label>
          )}
        </div>
      </div>

      {isProcessing ? (
        <div className="panes">
          <div className="pane">
            <div className="doc doc-empty">Checking document locally…</div>
          </div>
          <div className="pane">
            <div className="doc doc-empty">Preparing cleaned output…</div>
          </div>
        </div>
      ) : !hasInput ? (
        <div className="panes">
          <div className="pane">
            <div className="pane-head">
              <h3>Before</h3>
            </div>
            <div className="doc doc-empty">
              Paste text above, click <strong>Try a sample</strong>, or upload a TXT / CSV file.
            </div>
          </div>
          <div className="pane">
            <div className="pane-head">
              <h3>After</h3>
            </div>
            <div className="doc doc-empty">
              Cleaned output and highlights will appear here.
            </div>
          </div>
        </div>
      ) : isCsvStructured && csvViewMode === 'TABLE' ? (
        <div className="panes">
          <div className="pane">
            <div className="pane-head">
              <h3>Before ({csvResult.rowCount} rows × {csvResult.columnCount} cols)</h3>
            </div>
            <div className="csv-wrap">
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
                        <td style={{ color: 'var(--muted)' }}>{rowIdx + 1}</td>
                        {rowCells.map((cell) => (
                          <td key={`${rowNum}-${cell.colIndex}`}>
                            {renderHighlightedSegments(cell.originalSegments, 'original', redactionMode)}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pane">
            <div className="pane-head">
              <h3>After (CSV structure preserved)</h3>
            </div>
            <div className="csv-wrap">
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
                        <td style={{ color: 'var(--muted)' }}>{rowIdx + 1}</td>
                        {rowCells.map((cell) => (
                          <td key={`${rowNum}-san-${cell.colIndex}`}>
                            {renderHighlightedSegments(cell.sanitizedSegments, 'sanitized', redactionMode)}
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
        <div className="panes">
          <div className="pane">
            <div className="pane-head">
              <h3>Before</h3>
            </div>
            <div ref={leftRef} className="doc" onScroll={() => handleScroll('left')}>
              {renderHighlightedSegments(originalSegments, 'original', redactionMode)}
            </div>
          </div>

          <div className="pane">
            <div className="pane-head">
              <h3>After</h3>
            </div>
            <div ref={rightRef} className="doc" onScroll={() => handleScroll('right')}>
              {renderHighlightedSegments(sanitizedSegments, 'sanitized', redactionMode)}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
