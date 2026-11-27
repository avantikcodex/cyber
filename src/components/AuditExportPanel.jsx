import React from 'react';

function formatLogTime(isoString) {
  try {
    return new Date(isoString).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  } catch {
    return '--:--:--';
  }
}

export function AuditExportPanel({
  activityLog,
  canExportTxt,
  canExportCsv,
  canExportAudit,
  onDownloadTxt,
  onDownloadCsv,
  onDownloadAuditJson,
  onClearSession
}) {
  return (
    <section className="panel" aria-label="Privacy Session Log and Exports">
      <div className="panel-header">
        <div className="panel-title-group">
          <span className="panel-kicker">06 // AUDIT &amp; EXPORT</span>
          <h2 className="panel-title">Privacy Session Log &amp; Safe Exports</h2>
        </div>

        <div className="btn-row">
          <button
            type="button"
            className="btn btn-sm"
            onClick={onDownloadTxt}
            disabled={!canExportTxt}
          >
            Download Sanitized TXT
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={onDownloadCsv}
            disabled={!canExportCsv}
          >
            Download Sanitized CSV
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onDownloadAuditJson}
            disabled={!canExportAudit}
          >
            Download Audit JSON
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClearSession}>
            Clear Session
          </button>
        </div>
      </div>

      <div className="panel-body">
        <div className="meta-strip">
          <span>
            Zero raw document text, zero complete PII values, and zero pseudonym mappings are written to logs or audit JSON.
          </span>
          <span className="badge">{activityLog.length} event(s)</span>
        </div>

        {activityLog.length === 0 ? (
          <div className="empty-state">No session events recorded yet.</div>
        ) : (
          <div className="log-list" role="log" aria-label="Privacy Session Log">
            {activityLog.map((entry) => (
              <div key={entry.id} className="log-item">
                <span className="log-time">{formatLogTime(entry.timestamp)}</span>
                <span className="log-action">{entry.action}</span>
                <span className="log-detail">{entry.detail}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
