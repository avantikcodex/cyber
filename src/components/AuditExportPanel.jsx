import React from 'react';

function formatLogTime(isoString) {
  try {
    return new Date(isoString).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit'
    });
  } catch {
    return '--:--';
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
    <>
      <section className="section" aria-label="Export cleaned files and audit report">
        <div className="row">
          <button
            type="button"
            className="primary"
            onClick={onDownloadTxt}
            disabled={!canExportTxt}
          >
            Download cleaned TXT
          </button>
          <button type="button" onClick={onDownloadCsv} disabled={!canExportCsv}>
            Download cleaned CSV
          </button>
          <button type="button" onClick={onDownloadAuditJson} disabled={!canExportAudit}>
            Download audit report (JSON)
          </button>
          <button type="button" className="btn-subtle" onClick={onClearSession}>
            Start over
          </button>
        </div>
        <div className="fine">
          Audit reports contain counts, policy settings, and verification status only — never original text, PII values, or pseudonym mappings.
        </div>
      </section>

      <details className="panel-details">
        <summary>
          <span>Activity log ({activityLog.length} events)</span>
          <span className="summary-hint">Local session record</span>
        </summary>
        {activityLog.length === 0 ? (
          <p className="fine">No events recorded yet.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Action</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {activityLog.map((entry) => (
                <tr key={entry.id}>
                  <td className="mono-cell">{formatLogTime(entry.timestamp)}</td>
                  <td className="mono-cell">{entry.action}</td>
                  <td>{entry.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </details>
    </>
  );
}
