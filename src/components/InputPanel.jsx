import React, { useRef } from 'react';

export function InputPanel({
  inputText,
  fileName,
  fileFormat,
  onTextChange,
  onFileUpload,
  onLoadSampleText,
  onLoadSampleCsv,
  onClearInput
}) {
  const fileInputRef = useRef(null);

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      onFileUpload(file);
    }
    event.target.value = '';
  };

  const lineCount = inputText ? inputText.split('\n').length : 0;

  return (
    <section className="panel" aria-label="Document Input">
      <div className="panel-header">
        <div className="panel-title-group">
          <span className="panel-kicker">01 // INPUT</span>
          <h2 className="panel-title">Document &amp; File Ingestion</h2>
        </div>

        <div className="btn-row">
          <button type="button" className="btn btn-primary btn-sm" onClick={onLoadSampleText}>
            Load Sample
          </button>
          <button type="button" className="btn btn-sm" onClick={onLoadSampleCsv}>
            Sample CSV
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => fileInputRef.current?.click()}
          >
            Upload TXT / CSV
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClearInput}
            disabled={!inputText}
          >
            Clear Input
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.csv,text/plain,text/csv"
            className="hidden-input"
            onChange={handleFileChange}
            aria-label="Upload TXT or CSV file"
          />
        </div>
      </div>

      <div className="panel-body">
        <textarea
          className="editor-textarea"
          value={inputText}
          onChange={(e) => onTextChange(e.target.value)}
          placeholder="Paste text containing emails, phone numbers, IPv4 addresses, PAN, Aadhaar, or credit card numbers — or click Load Sample / Upload TXT or CSV."
          spellCheck={false}
          aria-label="Source document text"
        />

        <div className="meta-strip">
          <div className="meta-badges">
            <span className="badge badge-cyan">FORMAT: {fileFormat}</span>
            <span className="badge">SOURCE: {fileName || 'Direct Editor Input'}</span>
          </div>
          <div className="meta-badges">
            <span>{inputText.length.toLocaleString()} chars</span>
            <span>·</span>
            <span>{lineCount.toLocaleString()} lines</span>
          </div>
        </div>
      </div>
    </section>
  );
}
