import React, { useMemo, useState } from 'react';
import toast from 'react-hot-toast';

function DownloadMenu({ jobId }) {
  const [open, setOpen] = useState(false);

  async function downloadMarkdown() {
    if (!jobId) return;
    try {
      const res = await fetch(`/api/report/markdown/${jobId}`);
      if (!res.ok) throw new Error('Markdown report download failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'eda_report.md';
      a.click();
      URL.revokeObjectURL(url);
      setOpen(false);
    } catch (err) {
      toast.error(err.message || 'Markdown download failed');
    }
  }

  async function downloadPDF() {
    if (!jobId) return;
    try {
      const res = await fetch(`/api/report/pdf/${jobId}`);
      if (!res.ok) throw new Error('PDF report download failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'eda_report.pdf';
      a.click();
      URL.revokeObjectURL(url);
      setOpen(false);
    } catch (err) {
      toast.error(err.message || 'PDF download failed');
    }
  }

  return (
    <div style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        style={{
          width: '100%',
          background: '#16a34a',
          color: 'white',
          border: 'none',
          borderRadius: 8,
          padding: '10px 16px',
          cursor: 'pointer',
          fontSize: 14,
          fontWeight: 600,
        }}
      >
        Download Report
      </button>
      {open && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            background: '#1e293b',
            border: '1px solid #334155',
            borderRadius: 8,
            marginTop: 4,
            zIndex: 100,
          }}
        >
          <button
            type="button"
            onClick={downloadMarkdown}
            style={{
              width: '100%',
              background: 'none',
              border: 'none',
              color: '#e2e8f0',
              padding: '10px 16px',
              cursor: 'pointer',
              textAlign: 'left',
              borderBottom: '1px solid #334155',
            }}
          >
            Download as Markdown (.md)
          </button>
          <button
            type="button"
            onClick={downloadPDF}
            style={{
              width: '100%',
              background: 'none',
              border: 'none',
              color: '#e2e8f0',
              padding: '10px 16px',
              cursor: 'pointer',
              textAlign: 'left',
            }}
          >
            Download as PDF
          </button>
        </div>
      )}
    </div>
  );
}

const Sidebar = ({
  activeTab,
  setActiveTab,
  edaData,
  loadedSections = [],
  onReset,
  jobId,
  style = {},
}) => {
  const missingColCount = Object.keys(edaData?.missing?.per_column || {}).length;
  const validityIssues = Number(edaData?.validity?.summary?.total || 0);
  const outlierCount = Number(edaData?.outliers?.outlier_count || 0);

  const navItems = useMemo(() => ([
    { id: 'overview', sectionKey: 'overview', label: 'Overview', icon: '\u{1F4CA}', always: true },
    { id: 'missing', sectionKey: 'missing', label: 'Missing Values', icon: '\u2753', badge: missingColCount },
    { id: 'validity', sectionKey: 'validity', label: 'Data Validity', icon: '\u2705', badge: validityIssues },
    { id: 'univariate', sectionKey: 'univariate', label: 'Univariate Analysis', icon: '\u{1F4C8}', always: true },
    { id: 'multivariate', sectionKey: 'correlations', label: 'Correlations', icon: '\u{1F517}', always: true },
    { id: 'outliers', sectionKey: 'outliers', label: 'Outliers', icon: '\u{1F3AF}', badge: outlierCount },
  ]), [missingColCount, validityIssues, outlierCount]);

  function SidebarItem({ item }) {
    const sectionLoaded = !!edaData?.[item.sectionKey] || loadedSections.includes(item.sectionKey);

    return (
      <button
        type="button"
        onClick={() => setActiveTab(item.id)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '10px 16px',
          border: 'none',
          borderRadius: 8,
          cursor: 'pointer',
          background: activeTab === item.id ? '#1e3a5f' : 'transparent',
          borderLeft: activeTab === item.id ? '3px solid #3b82f6' : '3px solid transparent',
          color: activeTab === item.id ? '#e2e8f0' : '#94a3b8',
          transition: 'all 0.15s',
        }}
      >
        <span style={{ fontSize: 16 }}>{item.icon}</span>
        <span style={{ flex: 1, textAlign: 'left', fontSize: 14 }}>{item.label}</span>
        {!sectionLoaded && edaData && (
          <span style={{ fontSize: 10, color: '#64748b' }}>{'\u23F3'}</span>
        )}
        {item.badge > 0 && sectionLoaded && (
          <span
            style={{
              background: item.id === 'outliers' ? '#7c3aed' : '#dc2626',
              color: 'white',
              borderRadius: 12,
              padding: '1px 7px',
              fontSize: 11,
              fontWeight: 600,
            }}
          >
            {item.badge}
          </span>
        )}
      </button>
    );
  }

  return (
    <div
      style={{
        width: 260,
        minWidth: 260,
        background: '#1e293b',
        color: '#e2e8f0',
        height: '100vh',
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        borderRight: '1px solid #334155',
        ...style,
      }}
    >
      <div style={{ padding: 16, borderBottom: '1px solid #334155' }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>AutoEDA</h2>
      </div>

      <div style={{ padding: 16, borderBottom: '1px solid #334155' }}>
        {edaData?.filename && (
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {edaData.filename}
            </div>
            {edaData.overview?.shape && (
              <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>
                {Number(edaData.overview.shape[0] || 0).toLocaleString()} x {edaData.overview.shape[1]} rows
              </div>
            )}
          </div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button
            type="button"
            onClick={onReset}
            style={{
              width: '100%',
              border: 'none',
              borderRadius: 8,
              padding: '10px 12px',
              background: '#2563eb',
              color: '#fff',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Upload New File
          </button>
          <DownloadMenu jobId={jobId} />
        </div>
      </div>

      <nav style={{ flex: 1, padding: 12 }}>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {navItems.map((item) => (
            <li key={item.id}>
              <SidebarItem item={item} />
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
};

export default Sidebar;

