import React from 'react';
import { APP_TAGLINE } from '../engine/constants.js';

export function TopNav({ onResetWorkspace, isProcessing }) {
  return (
    <header className="topbar">
      <div className="brand-group">
        <div className="brand-logo">
          <div className="brand-mark" aria-hidden="true">
            P0
          </div>
          <div className="brand-title">
            PRIVACY<span className="brand-slash">//</span>ZERO
          </div>
        </div>
        <div className="brand-meta">
          <span className="brand-tagline">{APP_TAGLINE}</span>
          <span className="brand-descriptor">
            Client-Side PII Detection, Sanitization &amp; Assurance Engine
          </span>
        </div>
      </div>

      <div className="topbar-actions">
        <div className="local-pill" title="All parsing, detection, redaction, and verification execute locally in browser memory.">
          <span className="local-dot" aria-hidden="true" />
          <span>{isProcessing ? 'PROCESSING LOCALLY…' : 'LOCAL PROCESSING ONLY · ZERO NETWORK'}</span>
        </div>
        <button type="button" className="btn btn-accent-orange" onClick={onResetWorkspace}>
          Reset Workspace
        </button>
      </div>
    </header>
  );
}
