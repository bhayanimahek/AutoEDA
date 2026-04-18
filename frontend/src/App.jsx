import React, { useState, useEffect, useRef } from 'react';
import { Toaster, toast } from 'react-hot-toast';
import { Brain } from 'lucide-react';
import UploadComponent from './components/Upload';
import Overview from './components/Overview';
import MissingValues from './components/MissingValues';
import DataValidity from './components/DataValidity';
import Univariate from './components/Univariate';
import Multivariate from './components/Multivariate';
import Outliers from './components/Outliers';
import Sidebar from './components/Sidebar';
import ErrorBoundary from './components/ErrorBoundary';
import './App.css';

function App() {
  const [jobId, setJobId] = useState(null);
  const [edaData, setEdaData] = useState(null);
  const [jobStatus, setJobStatus] = useState('idle');
  const [progress, setProgress] = useState(0);
  const [loadedSections, setLoadedSections] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');
  const pollingRef = useRef(null);

  const stopPolling = () => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  };

  const startPolling = (nextJobId) => {
    if (!nextJobId) return;
    stopPolling();

    const seenSections = new Set();

    const pollStatus = async () => {
      try {
        const response = await fetch(`/api/status/${nextJobId}`);
        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          const detail = data?.detail || `Status check failed with HTTP ${response.status}`;
          const err = new Error(detail);
          err.response = { status: response.status };
          throw err;
        }

        setProgress(Number(data.progress || 0));

        if (data.sections) {
          const newSections = {};
          for (const [key, value] of Object.entries(data.sections)) {
            if (!seenSections.has(key)) {
              seenSections.add(key);
              newSections[key] = value;
            }
          }

          if (Object.keys(newSections).length > 0) {
            setEdaData((prev) => ({ ...(prev || {}), ...newSections }));
            setLoadedSections((prev) => [...prev, ...Object.keys(newSections)]);
          }
        }

        if (data.status === 'complete' || data.status === 'failed' || Number(data.progress) >= 100) {
          stopPolling();
          setJobStatus(data.status === 'failed' ? 'failed' : 'complete');
          if (data.status === 'failed') toast.error(`Analysis failed: ${data.error || 'Unknown error'}`);
        }
      } catch (err) {
        if (err.response?.status === 404) {
          // Job lost — server restarted
          clearInterval(pollingRef.current);
          pollingRef.current = null;
          setJobStatus('idle');
          setEdaData({});
          setJobId(null);
          setProgress(0);
          setLoadedSections([]);
          toast.error(
            'Server restarted — job lost. Please upload your file again.',
            { duration: 5000 }
          );
        }
        // Network errors: just log, keep polling
        console.warn('Poll error:', err.message);
      }
    };

    pollStatus();
    pollingRef.current = setInterval(pollStatus, 2000);
  };

  const handleUploadStart = (newJobId, filename) => {
    setJobId(newJobId);
    setJobStatus('running');
    setProgress(0);
    setLoadedSections([]);
    setActiveTab('overview');
    setEdaData({ filename });
    startPolling(newJobId);
  };

  const handleReset = () => {
    stopPolling();
    setJobId(null);
    setEdaData(null);
    setJobStatus('idle');
    setProgress(0);
    setLoadedSections([]);
    setActiveTab('overview');
  };

  useEffect(() => {
    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
    };
  }, []);

  const renderActiveTab = () => {
    const tabs = {
      overview: <ErrorBoundary><Overview edaData={edaData} /></ErrorBoundary>,
      missing: <ErrorBoundary><MissingValues edaData={edaData} /></ErrorBoundary>,
      validity: <ErrorBoundary><DataValidity edaData={edaData} /></ErrorBoundary>,
      univariate: <ErrorBoundary><Univariate edaData={edaData} /></ErrorBoundary>,
      multivariate: <ErrorBoundary><Multivariate data={edaData?.correlations} targetCol={edaData?.target?.suggested_target} /></ErrorBoundary>,
      outliers: <ErrorBoundary><Outliers edaData={edaData} /></ErrorBoundary>,
    };
    return tabs[activeTab] || null;
  };

  const showUploadScreen = jobStatus === 'idle' || jobStatus === 'failed';
  const showProgressScreen = jobStatus === 'running';

  return (
    <div style={{ display: 'flex', height: '100vh', width: '100vw', overflow: 'hidden', background: '#0f172a' }}>
      <Toaster position="top-right" />

      {showUploadScreen ? (
        <div style={{ width: '100%', height: '100%', overflow: 'auto' }}>
          <UploadComponent onUploadStart={handleUploadStart} />
        </div>
      ) : showProgressScreen && !loadedSections.includes('overview') ? (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.75)' }}>
          <div style={{ textAlign: 'center', background: '#fff', borderRadius: 12, padding: 24, width: 'min(420px, 90vw)' }}>
            <div style={{ width: 56, height: 56, margin: '0 auto 12px', animation: 'spin 2s linear infinite' }}>
              <Brain style={{ width: '100%', height: '100%', color: '#3b82f6' }} />
            </div>
            <h2 style={{ margin: 0, marginBottom: 12, fontSize: 22, color: '#0f172a' }}>Analyzing Your Data</h2>
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 28, fontWeight: 700, color: '#2563eb', marginBottom: 8 }}>{progress}%</div>
              <div style={{ width: '100%', background: '#e2e8f0', borderRadius: 999, height: 8 }}>
                <div style={{ width: `${progress}%`, background: '#2563eb', borderRadius: 999, height: 8, transition: 'width 0.4s' }} />
              </div>
            </div>
            <div style={{ color: '#64748b', fontSize: 13 }}>Computing sections progressively...</div>
          </div>
        </div>
      ) : (
        <>
          <Sidebar
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            edaData={edaData}
            loadedSections={loadedSections}
            onReset={handleReset}
            jobId={jobId}
            style={{ width: 260, minWidth: 260, flexShrink: 0, height: '100vh', overflowY: 'auto' }}
          />
          <main style={{ flex: 1, height: '100vh', overflowY: 'auto', minWidth: 0 }}>
            {renderActiveTab()}
          </main>
        </>
      )}
    </div>
  );
}

export default App;
