import React from 'react';
import { ASSURANCE_STATUS, PII_CATEGORIES } from '../engine/constants.js';

const STATUS_HEADINGS = {
  [ASSURANCE_STATUS.VERIFIED]: 'VERIFIED — Checked again: nothing left to find',
  [ASSURANCE_STATUS.NEEDS_ATTENTION]: 'NEEDS ATTENTION — Some supported patterns remain',
  [ASSURANCE_STATUS.NOT_VERIFIED]: 'NOT VERIFIED — Waiting for input to scan'
};

export function AssurancePanel({ verification, onRescan, onReprocess, canScan }) {
  const v = verification || {
    status: ASSURANCE_STATUS.NOT_VERIFIED,
    originalCount: 0,
    residualCount: 0,
    successfullySanitizedCount: 0,
    unresolvedCount: 0,
    residualEntities: [],
    explanations: ['Provide text or upload a file to run independent verification.']
  };

  const strokeColor =
    v.status === ASSURANCE_STATUS.VERIFIED
      ? '#0a6c62'
      : v.status === ASSURANCE_STATUS.NEEDS_ATTENTION
        ? '#8a4b14'
        : '#5b6573';

  return (
    <section aria-label="Sanitization Assurance Engine">
      <div className={`verdict ${v.status}`} role="status">
        <div className="verdict-main">
          {v.status === ASSURANCE_STATUS.VERIFIED ? (
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M7.5 12.5l3 3 6-6.5" />
            </svg>
          ) : (
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v5" />
              <path d="M12 16.5h.01" />
            </svg>
          )}

          <div>
            <strong className="verdict-title">{STATUS_HEADINGS[v.status] || v.status}</strong>
            <p className="verdict-stats">{v.explanations[0]}</p>

            <div className="verdict-metrics">
              <span>
                Original: <strong>{v.originalCount}</strong>
              </span>
              <span>·</span>
              <span>
                Sanitized: <strong>{v.successfullySanitizedCount}</strong>
              </span>
              <span>·</span>
              <span>
                Residual: <strong>{v.residualCount}</strong>
              </span>
              <span>·</span>
              <span>
                Unresolved: <strong>{v.unresolvedCount}</strong>
              </span>
            </div>

            {v.explanations.slice(1).map((note, idx) => (
              <div key={idx} className="fine">
                {note}
              </div>
            ))}
          </div>
        </div>

        <div className="row">
          <button type="button" className="btn-sm" onClick={onRescan} disabled={!canScan}>
            Re-scan
          </button>
          {v.status === ASSURANCE_STATUS.NEEDS_ATTENTION && (
            <button type="button" className="btn-sm primary" onClick={onReprocess}>
              Reprocess
            </button>
          )}
        </div>
      </div>

      {v.residualEntities && v.residualEntities.length > 0 && (
        <details className="panel-details" open>
          <summary>
            <span>Remaining items found during second scan ({v.residualEntities.length})</span>
            <span className="summary-hint">Highlighted in red in output</span>
          </summary>
          <table className="data-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Value</th>
                <th>Where</th>
                <th>Reason</th>
              </tr>
            </thead>
            <tbody>
              {v.residualEntities.map((ent) => (
                <tr key={`res-${ent.id}`}>
                  <td>{PII_CATEGORIES[ent.type].label}</td>
                  <td className="mono-cell">
                    {ent.type === 'CREDIT_CARD'
                      ? `••••-${ent.original.replace(/\D/g, '').slice(-4)}`
                      : ent.original}
                  </td>
                  <td>
                    {ent.row
                      ? `Row ${ent.row} (${ent.column}), chars ${ent.start}–${ent.end}`
                      : `chars ${ent.start} to ${ent.end}`}
                  </td>
                  <td>{ent.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </section>
  );
}
