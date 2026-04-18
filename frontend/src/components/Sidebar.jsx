import React, { useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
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
        ⬇ Download Report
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
            📄 Download as Markdown (.md)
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
            📋 Download as PDF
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
  const navItems = useMemo(() => ([
    { id: 'overview', label: 'Overview', icon: '📊', requiredSection: 'overview' },
    { id: 'missing', label: 'Missing Values', icon: '❓', requiredSection: 'missing' },
    { id: 'validity', label: 'Data Validity', icon: '✅', requiredSection: 'validity' },
    { id: 'univariate', label: 'Univariate Analysis', icon: '📈', requiredSection: 'univariate' },
    { id: 'multivariate', label: 'Correlations', icon: '🔗', requiredSection: 'correlations' },
    { id: 'outliers', label: 'Outliers', icon: '🎯', requiredSection: 'outliers' },
  ]), []);

  const getBadgeCount = (itemId) => {
    if (!edaData) return null;
    if (itemId === 'missing') return Object.keys(edaData.missing?.per_column || {}).length;
    if (itemId === 'validity') return edaData.validity?.summary?.total || 0;
    if (itemId === 'outliers') return edaData.outliers?.outlier_count || 0;
    return null;
  };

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
                {Number(edaData.overview.shape[0] || 0).toLocaleString()} × {edaData.overview.shape[1]} rows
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
          {navItems.map((item) => {
            const isLoaded = loadedSections.includes(item.requiredSection);
            const isActive = activeTab === item.id;
            const badgeCount = getBadgeCount(item.id);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => isLoaded && setActiveTab(item.id)}
                  disabled={!isLoaded}
                  style={{
                    width: '100%',
                    border: isActive ? '1px solid #3b82f6' : '1px solid transparent',
                    borderLeft: isActive ? '4px solid #3b82f6' : '4px solid transparent',
                    borderRadius: 8,
                    padding: '10px 10px',
                    cursor: isLoaded ? 'pointer' : 'not-allowed',
                    background: isActive ? '#0f172a' : 'transparent',
                    color: isLoaded ? '#e2e8f0' : '#64748b',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {isLoaded ? <span>{item.icon}</span> : <Loader2 size={14} className="animate-spin" />}
                    <span style={{ fontSize: 14 }}>{item.label}</span>
                  </span>
                  {badgeCount && badgeCount > 0 && isLoaded ? (
                    <span style={{ fontSize: 11, background: '#334155', borderRadius: 999, padding: '2px 8px' }}>{badgeCount}</span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
};

export default Sidebar;
