import React from 'react';
import { CATEGORY_ORDER, PII_CATEGORIES } from '../engine/constants.js';

function getValidationBadgeClass(status) {
  if (status === 'CHECKSUM_VALID' || status === 'VALID') return 'badge-lime';
  if (status === 'FORMAT_VALID') return 'badge-cyan';
  return 'badge-orange';
}

function getSafeListPreview(entity) {
  if (entity.type === 'CREDIT_CARD') {
    const digits = entity.original.replace(/\D/g, '');
    return `••••-${digits.slice(-4)}`;
  }
  return entity.original;
}

export function DetectionPanel({ detection, enabledCategories }) {
  const { entities = [], counts = {}, totalCount = 0, rejectedCandidates = [] } = detection || {};

  const aadhaarChecksumCount = entities.filter(
    (e) => e.type === 'AADHAAR' && e.checksumValid === true
  ).length;
  const aadhaarFormatOnlyCount = entities.filter(
    (e) => e.type === 'AADHAAR' && e.checksumValid === false
  ).length;

  return (
    <section className="panel" aria-label="PII Detection Summary">
      <div className="panel-header">
        <div className="panel-title-group">
          <span className="panel-kicker">03 // DETECTION</span>
          <h2 className="panel-title">Entity Classification &amp; Validation</h2>
        </div>

        <div className="meta-badges">
          <span className="badge badge-lime">VALIDATED: {totalCount}</span>
          {rejectedCandidates.length > 0 && (
            <span className="badge" title="Candidates that failed Luhn, IPv4 range, or format checks">
              REJECTED: {rejectedCandidates.length}
            </span>
          )}
        </div>
      </div>

      <div className="panel-body">
        <div className="kpi-strip">
          <div className="kpi-card">
            <span className="kpi-label">Total Detections</span>
            <span className="kpi-value lime">{totalCount}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Active Rules</span>
            <span className="kpi-value">
              {CATEGORY_ORDER.filter((k) => enabledCategories[k]).length}/6
            </span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Aadhaar Verhoeff</span>
            <span className="kpi-value">
              {aadhaarChecksumCount}
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                /{aadhaarChecksumCount + aadhaarFormatOnlyCount}
              </span>
            </span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Rejected Noise</span>
            <span className="kpi-value orange">{rejectedCandidates.length}</span>
          </div>
        </div>

        <div className="category-counts-grid">
          {CATEGORY_ORDER.map((catKey) => {
            const cat = PII_CATEGORIES[catKey];
            const isEnabled = Boolean(enabledCategories[catKey]);
            return (
              <div key={catKey} className="cat-count-chip">
                <span style={{ color: isEnabled ? 'var(--text-secondary)' : 'var(--text-muted)' }}>
                  {cat.label}
                  {!isEnabled ? ' (off)' : ''}
                </span>
                <span className="cat-count-num">{counts[catKey] ?? 0}</span>
              </div>
            );
          })}
        </div>

        {entities.length === 0 ? (
          <div className="empty-state">
            No validated PII entities detected in the current document.
          </div>
        ) : (
          <div className="entity-list" role="list" aria-label="Detected entities">
            {entities.map((ent) => (
              <div key={ent.id} className="entity-row" role="listitem">
                <span className="badge badge-cyan">{PII_CATEGORIES[ent.type].shortLabel}</span>
                <div style={{ minWidth: 0 }}>
                  <div className="entity-value" title={ent.validationMessage}>
                    {getSafeListPreview(ent)}
                  </div>
                  <div className="entity-sub">
                    {ent.row
                      ? `Row ${ent.row} · ${ent.column} · pos ${ent.start}–${ent.end}`
                      : `pos ${ent.start}–${ent.end}`}{' '}
                    · {ent.validationMessage}
                  </div>
                </div>
                <span className={`badge ${getValidationBadgeClass(ent.validationStatus)}`}>
                  {ent.validationStatus}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
