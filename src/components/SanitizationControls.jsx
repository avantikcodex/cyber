import React from 'react';
import { CATEGORY_ORDER, PII_CATEGORIES, REDACTION_MODES } from '../engine/constants.js';
import { PROFILE_LIST } from '../engine/policies.js';

export function SanitizationControls({
  redactionMode,
  selectedProfileId,
  selectedProfile,
  hasManualOverride,
  enabledCategories,
  onModeChange,
  onProfileChange,
  onToggleCategory,
  onReprocess,
  canReprocess
}) {
  return (
    <section className="panel" aria-label="Sanitization Controls">
      <div className="panel-header">
        <div className="panel-title-group">
          <span className="panel-kicker">02 // POLICY &amp; REDACTION</span>
          <h2 className="panel-title">Sanitization Controls</h2>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onReprocess}
          disabled={!canReprocess}
        >
          Reprocess
        </button>
      </div>

      <div className="panel-body">
        <div className="control-section">
          <span className="control-label">Redaction Mode</span>
          <div className="segmented-group" role="radiogroup" aria-label="Redaction mode">
            {Object.values(REDACTION_MODES).map((mode) => {
              const isActive = redactionMode === mode.key;
              return (
                <button
                  key={mode.key}
                  type="button"
                  role="radio"
                  aria-checked={isActive}
                  className={`mode-card ${isActive ? 'active' : ''}`}
                  onClick={() => onModeChange(mode.key)}
                >
                  <span className="mode-card-title">{mode.label}</span>
                  <span className="mode-card-desc">{mode.description}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="control-section">
          <span className="control-label">Privacy Policy Profile</span>
          <div className="policy-select-row">
            <select
              className="select-input"
              value={selectedProfileId}
              onChange={(e) => onProfileChange(e.target.value)}
              aria-label="Privacy policy profile"
            >
              {PROFILE_LIST.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.name}
                </option>
              ))}
            </select>
            {hasManualOverride ? (
              <span className="badge badge-orange">Custom Override Active</span>
            ) : (
              <span className="badge badge-lime">Profile Defaults</span>
            )}
          </div>
          <div className="policy-note">
            <div>{selectedProfile.summary}</div>
            <div className="policy-disclaimer">{selectedProfile.disclaimer}</div>
          </div>
        </div>

        <div className="control-section">
          <span className="control-label">Category Controls (Manual Overrides)</span>
          <div className="category-toggles">
            {CATEGORY_ORDER.map((catKey) => {
              const cat = PII_CATEGORIES[catKey];
              const enabled = Boolean(enabledCategories[catKey]);
              return (
                <label
                  key={catKey}
                  className={`cat-toggle ${enabled ? 'enabled' : ''}`}
                >
                  <span>{cat.label}</span>
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={() => onToggleCategory(catKey)}
                  />
                </label>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
