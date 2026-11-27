import React from 'react';
import { APP_TAGLINE } from '../engine/constants.js';

export function TopNav({ onResetWorkspace, isProcessing }) {
  return (
    <header className="site-header">
      <div className="brand-wrap">
        <div className="brand">
          PRIVACY<span className="brand-slash">//</span>ZERO
        </div>
        <div className="brand-tagline">
          {APP_TAGLINE} · Client-side PII detection, sanitization &amp; assurance
        </div>
      </div>

      <div className="header-right">
        <div
          className="local-status"
          title="All parsing, detection, redaction, and verification run locally in your browser."
        >
          <span className="local-dot" aria-hidden="true" />
          <span>
            {isProcessing ? 'Checking locally…' : 'Runs in your browser. Nothing is uploaded.'}
          </span>
        </div>
        <button type="button" className="btn-sm" onClick={onResetWorkspace}>
          Reset workspace
        </button>
      </div>
    </header>
  );
}
