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
    <section className="section" aria-label="Sanitization Controls">
      <div className="section-head">
        <h2 className="section-title">How should we hide it?</h2>
        <div className="meta-line">
          {hasManualOverride ? (
            <span className="pill-badge warn">Custom category override</span>
          ) : (
            <span className="pill-badge teal">{selectedProfile.name} defaults</span>
          )}
        </div>
      </div>

      <div className="row">
        <div className="seg" role="group" aria-label="Redaction mode">
          {Object.values(REDACTION_MODES).map((mode) => {
            const isActive = redactionMode === mode.key;
            return (
              <button
                key={mode.key}
                type="button"
                aria-pressed={isActive}
                title={mode.description}
                onClick={() => onModeChange(mode.key)}
              >
                {mode.label}
              </button>
            );
          })}
        </div>

        <select
          className="select-control"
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

        <button type="button" onClick={onReprocess} disabled={!canReprocess}>
          Reprocess
        </button>
      </div>

      <div className="chips" role="group" aria-label="PII categories">
        {CATEGORY_ORDER.map((catKey) => {
          const cat = PII_CATEGORIES[catKey];
          const enabled = Boolean(enabledCategories[catKey]);
          return (
            <label key={catKey}>
              <input
                type="checkbox"
                checked={enabled}
                onChange={() => onToggleCategory(catKey)}
              />
              <span>{cat.label}</span>
            </label>
          );
        })}
      </div>

      <div className="policy-caption">
        {selectedProfile.summary} {selectedProfile.disclaimer}
      </div>
    </section>
  );
}
