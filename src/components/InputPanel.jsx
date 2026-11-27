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
    <section className="section" aria-label="Document Input">
      <div className="section-head">
        <h2 className="section-title">Your text</h2>
        <div className="meta-line">
          <span className="pill-badge">{fileFormat}</span>
          <span>{fileName || 'Direct editor input'}</span>
          <span>·</span>
          <span>{inputText.length.toLocaleString()} chars</span>
          <span>·</span>
          <span>{lineCount.toLocaleString()} lines</span>
        </div>
      </div>

      <textarea
        className="src"
        value={inputText}
        onChange={(e) => onTextChange(e.target.value)}
        placeholder="Paste text containing emails, phone numbers, IPv4 addresses, PAN, Aadhaar, or credit card numbers — or try a sample / upload TXT or CSV."
        spellCheck={false}
        aria-label="Source document text"
      />

      <div className="row" style={{ marginTop: 10 }}>
        <button type="button" className="primary" onClick={onLoadSampleText}>
          Try a sample
        </button>
        <button type="button" onClick={onLoadSampleCsv}>
          Try sample CSV
        </button>
        <button type="button" onClick={() => fileInputRef.current?.click()}>
          Upload TXT or CSV
        </button>
        <button type="button" onClick={onClearInput} disabled={!inputText}>
          Clear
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
    </section>
  );
}
