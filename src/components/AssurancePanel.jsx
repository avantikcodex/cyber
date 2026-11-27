import React from 'react';
import { ASSURANCE_STATUS, PII_CATEGORIES } from '../engine/constants.js';

const STATUS_LABELS = {
  [ASSURANCE_STATUS.VERIFIED]: 'VERIFIED',
  [ASSURANCE_STATUS.NEEDS_ATTENTION]: 'NEEDS ATTENTION',
  [ASSURANCE_STATUS.NOT_VERIFIED]: 'NOT VERIFIED'
};

export function AssurancePanel({ verification, onRescan, onReprocess, canScan }) {
  const v = verification || {
    status: ASSURANCE_STATUS.NOT_VERIFIED,
    originalCount: 0,
    residualCount: 0,
    successfullySanitizedCount: 0,
    unresolvedCount: 0,
    residualEntities: [],
    explanations: ['No sanitized output available yet.']
  };

  return (
    <section className="panel" aria-label="Sanitization Assurance Engine">
      <div className="panel-header">
        <div className="panel-title-group">
          <span className="panel-kicker">04 // SANITIZATION ASSURANCE ENGINE</span>
          <h2 className="panel-title">Independent Post-Sanitization Verification</h2>
        </div>

        <div className="btn-row">
          <button
            type="button"
            className="btn btn-sm"
            onClick={onRescan}
            disabled={!canScan}
          >
            Re-scan
          </button>
          {v.status === ASSURANCE_STATUS.NEEDS_ATTENTION && (
            <button type="button" className="btn btn-accent-orange btn-sm" onClick={onReprocess}>
              Reprocess
            </button>
          )}
        </div>
      </div>

      <div className="panel-body">
        <div className={`assurance-banner ${v.status}`}>
          <div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Assurance Status
            </div>
            <div className="assurance-status-pill">{STATUS_LABELS[v.status] || v.status}</div>
          </div>
          <span
            className={`badge ${
              v.status === ASSURANCE_STATUS.VERIFIED
                ? 'badge-lime'
                : v.status === ASSURANCE_STATUS.NEEDS_ATTENTION
                  ? 'badge-orange'
                  : ''
            }`}
          >
            {v.residualCount === 0
              ? '0 Residual Patterns'
              : `${v.residualCount} Residual Pattern(s)`}
          </span>
        </div>

        <div className="kpi-strip">
          <div className="kpi-card">
            <span className="kpi-label">Original Detected</span>
            <span className="kpi-value">{v.originalCount}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Sanitized</span>
            <span className="kpi-value lime">{v.successfullySanitizedCount}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Residual PII</span>
            <span className={`kpi-value ${v.residualCount > 0 ? 'orange' : 'lime'}`}>
              {v.residualCount}
            </span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Unresolved</span>
            <span className={`kpi-value ${v.unresolvedCount > 0 ? 'orange' : ''}`}>
              {v.unresolvedCount}
            </span>
          </div>
        </div>

        <ul className="explanation-list">
          {v.explanations.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>

        {v.residualEntities && v.residualEntities.length > 0 && (
          <div className="entity-list" aria-label="Residual PII patterns">
            {v.residualEntities.map((ent) => (
              <div key={`res-${ent.id}`} className="entity-row">
                <span className="badge badge-danger">{PII_CATEGORIES[ent.type].shortLabel}</span>
                <div style={{ minWidth: 0 }}>
                  <div className="entity-value">
                    {ent.type === 'CREDIT_CARD'
                      ? `••••-${ent.original.replace(/\D/g, '').slice(-4)}`
                      : ent.original}
                  </div>
                  <div className="entity-sub">
                    {ent.row
                      ? `Row ${ent.row} · ${ent.column} · pos ${ent.start}–${ent.end}`
                      : `pos ${ent.start}–${ent.end}`}{' '}
                    · {ent.reason}
                  </div>
                </div>
                <span className="badge badge-orange">RESIDUAL</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
