import React from 'react';
import { CATEGORY_ORDER, PII_CATEGORIES } from '../engine/constants.js';

function getSafePreview(entity) {
  if (entity.type === 'CREDIT_CARD') {
    const digits = entity.original.replace(/\D/g, '');
    return `••••-${digits.slice(-4)}`;
  }
  return entity.original;
}

export function DetectionPanel({ detection, enabledCategories }) {
  const { entities = [], counts = {}, totalCount = 0, rejectedCandidates = [] } = detection || {};

  return (
    <details className="panel-details">
      <summary>
        <span>
          What we found ({totalCount} {totalCount === 1 ? 'item' : 'items'}
          {rejectedCandidates.length > 0 ? `, ${rejectedCandidates.length} rejected` : ''})
        </span>
        <span className="summary-hint">Click to inspect category counts &amp; validation checks</span>
      </summary>

      <div className="count-strip">
        {CATEGORY_ORDER.map((catKey) => {
          const cat = PII_CATEGORIES[catKey];
          const enabled = Boolean(enabledCategories[catKey]);
          return (
            <span key={catKey} className={`pill-badge ${counts[catKey] > 0 ? 'teal' : ''}`}>
              {cat.label}: {counts[catKey] ?? 0}
              {!enabled ? ' (off)' : ''}
            </span>
          );
        })}
      </div>

      {entities.length === 0 && rejectedCandidates.length === 0 ? (
        <p className="fine" style={{ marginTop: 12 }}>
          No validated PII items or rejected numeric candidates in the current input.
        </p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Type</th>
              <th>Preview</th>
              <th>Check</th>
              <th>Where</th>
            </tr>
          </thead>
          <tbody>
            {entities.map((ent) => (
              <tr key={ent.id}>
                <td>{PII_CATEGORIES[ent.type].label}</td>
                <td className="mono-cell">{getSafePreview(ent)}</td>
                <td>{ent.validationMessage}</td>
                <td>
                  {ent.row
                    ? `Row ${ent.row} (${ent.column}), chars ${ent.start}–${ent.end}`
                    : `characters ${ent.start} to ${ent.end}`}
                </td>
              </tr>
            ))}
            {rejectedCandidates.map((rej, idx) => (
              <tr key={`rej-${idx}-${rej.start}`}>
                <td>{PII_CATEGORIES[rej.type]?.label || rej.type} candidate</td>
                <td className="mono-cell">({rej.length} chars)</td>
                <td>{rej.validationMessage} — left as it is</td>
                <td>characters {rej.start} to {rej.end}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </details>
  );
}
