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
import Insights from './components/Insights';
import AIChat from './components/AIChat';
import Sidebar from './components/Sidebar';
import ErrorBoundary from './components/ErrorBoundary';
import './App.css';

function App() {
  const [, setJobId] = useState(null);
  const [edaData, setEdaData] = useState({});
  const [jobStatus, setJobStatus] = useState('idle'); // "idle" | "uploading" | "running" | "complete" | "failed"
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

  // Clean polling logic
  const startPolling = (nextJobId) => {
    if (!nextJobId) return;

    stopPolling();

    const seenSections = new Set();
    let consecutiveFailures = 0;

    const stopPollingWithFailure = (message) => {
      stopPolling();
      setJobStatus('failed');
      toast.error(message);
    };

    const pollStatus = async () => {
      try {
        const response = await fetch(`/api/status/${nextJobId}`);
        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          if (response.status === 404) {
            stopPollingWithFailure(
              'Analysis job was not found (404). The backend may have restarted. Please upload again.'
            );
            return;
          }

          const detail = data?.detail || `Status check failed with HTTP ${response.status}`;
          stopPollingWithFailure(detail);
          return;
        }

        consecutiveFailures = 0;
        setProgress(data.progress || 0);

        // Merge new sections into edaData - only process each section once
        if (data.sections) {
          const newSections = {};
          for (const [key, value] of Object.entries(data.sections)) {
            if (!seenSections.has(key)) {
              seenSections.add(key);
              newSections[key] = value;

              // Show toast only once per section
              const sectionLabels = {
                overview: 'Overview ready',
                target: 'Target detected',
                missing: 'Missing values analyzed',
                validity: 'Data validity checked',
                univariate: 'Univariate analysis ready',
                datetime: 'Datetime analysis ready',
                correlations: 'Correlations computed',
                outliers: 'Outliers detected',
              };
              if (sectionLabels[key]) toast.success(sectionLabels[key]);
            }
          }

          if (Object.keys(newSections).length > 0) {
            setEdaData((prev) => ({ ...prev, ...newSections }));
            setLoadedSections((prev) => [...prev, ...Object.keys(newSections)]);
          }
        }

        // Stop polling on terminal states
        if (data.status === 'complete' || data.status === 'failed' || data.progress >= 100) {
          stopPolling();
          setJobStatus(data.status === 'failed' ? 'failed' : 'complete');
          if (data.status === 'failed') {
            toast.error(`Analysis failed: ${data.error || 'Unknown error'}`);
          }
        }
      } catch (err) {
        console.error('Polling error:', err);
        consecutiveFailures += 1;

        if (consecutiveFailures >= 5) {
          stopPollingWithFailure(
            'Unable to reach backend after multiple retries. Please check if backend is running and upload again.'
          );
        }
      }
    };

    // Poll immediately, then every 2 seconds
    pollStatus();
    pollingRef.current = setInterval(pollStatus, 2000);
  };

  // Handle file upload
  const handleFileUpload = async (file) => {
    setJobStatus('uploading');
    setJobId(null);
    setProgress(0);
    setLoadedSections([]);
    setEdaData({});

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.detail || 'Upload failed');
      }

      // Start polling
      setJobId(data.job_id);
      setJobStatus('running');
      startPolling(data.job_id);
    } catch (error) {
      console.error('Upload error:', error);
      toast.error(`Upload failed: ${error.message}`);
      setJobStatus('failed');
    }
  };

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      stopPolling();
    };
  }, []);

  // Render active tab component
  const renderActiveTab = () => {
    const components = {
      overview: <ErrorBoundary><Overview edaData={edaData} /></ErrorBoundary>,
      missing: <ErrorBoundary><MissingValues edaData={edaData} /></ErrorBoundary>,
      validity: <ErrorBoundary><DataValidity edaData={edaData} /></ErrorBoundary>,
      univariate: <ErrorBoundary><Univariate edaData={edaData} /></ErrorBoundary>,
      multivariate: <ErrorBoundary><Multivariate data={edaData?.correlations} targetCol={edaData?.target?.suggested_target} /></ErrorBoundary>,
      outliers: <ErrorBoundary><Outliers edaData={edaData} /></ErrorBoundary>,
      insights: <ErrorBoundary><Insights edaData={edaData} /></ErrorBoundary>,
      chat: <ErrorBoundary><AIChat edaData={edaData} /></ErrorBoundary>,
    };

    return components[activeTab] || null;
  };

  // Show upload screen when idle or failed, otherwise show main app
  const showUploadScreen = jobStatus === 'idle' || jobStatus === 'failed';
  const showProgressScreen = jobStatus === 'uploading' || jobStatus === 'running';

  return (
    <div className="flex h-screen overflow-hidden bg-slate-900">
      <Toaster position="top-right" />

      {showUploadScreen ? (
        <div className="flex items-center justify-center min-h-screen">
          <UploadComponent onFileUpload={handleFileUpload} />
        </div>
      ) : showProgressScreen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-75">
          <div className="text-center bg-white dark:bg-slate-800 rounded-lg p-8 max-w-md mx-4">
            <div className="w-16 h-16 mx-auto mb-4 animate-spin [animation-duration:2s]">
              <Brain className="w-full h-full text-blue-500" />
            </div>

            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
              Analyzing Your Data
            </h2>

            {/* Progress indicator */}
            <div className="mb-6">
              <div className="text-2xl font-bold text-blue-600 dark:text-blue-400 mb-2">
                {progress}%
              </div>
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            {/* Section completion log */}
            <div className="text-left space-y-2 mb-6 max-h-48 overflow-y-auto">
              <div className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Progress:
              </div>
              {loadedSections.includes('overview') && (
                <div className="flex items-center text-sm text-green-600 dark:text-green-400">
                  <span className="mr-2">OK</span> File loaded and profiled
                </div>
              )}
              {loadedSections.includes('target') && (
                <div className="flex items-center text-sm text-green-600 dark:text-green-400">
                  <span className="mr-2">OK</span> Target variable detected
                </div>
              )}
              {loadedSections.includes('missing') && (
                <div className="flex items-center text-sm text-green-600 dark:text-green-400">
                  <span className="mr-2">OK</span> Missing values analyzed
                </div>
              )}
              {loadedSections.includes('validity') && (
                <div className="flex items-center text-sm text-green-600 dark:text-green-400">
                  <span className="mr-2">OK</span> Data validity checked
                </div>
              )}
              {loadedSections.includes('univariate') && (
                <div className="flex items-center text-sm text-green-600 dark:text-green-400">
                  <span className="mr-2">OK</span> Univariate analysis complete
                </div>
              )}
              {loadedSections.includes('datetime') && (
                <div className="flex items-center text-sm text-green-600 dark:text-green-400">
                  <span className="mr-2">OK</span> Datetime analysis complete
                </div>
              )}
              {loadedSections.includes('correlations') && (
                <div className="flex items-center text-sm text-green-600 dark:text-green-400">
                  <span className="mr-2">OK</span> Correlations computed
                </div>
              )}
              {loadedSections.includes('outliers') && (
                <div className="flex items-center text-sm text-green-600 dark:text-green-400">
                  <span className="mr-2">OK</span> Outliers detected
                </div>
              )}
              {!loadedSections.includes('correlations') && jobStatus === 'running' && (
                <div className="flex items-center text-sm text-blue-600 dark:text-blue-400">
                  <span className="mr-2 animate-pulse">...</span> Computing correlations...
                </div>
              )}
            </div>

            {/* Show sidebar preview when overview is ready */}
            {loadedSections.includes('overview') && (
              <div className="text-sm text-gray-600 dark:text-gray-400">
                You can now start exploring your data while the analysis continues...
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex h-screen w-full">
          {/* Show sidebar as soon as overview is loaded */}
          {loadedSections.includes('overview') && (
            <div className="w-64 h-screen overflow-y-auto flex-shrink-0">
              <Sidebar
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                edaData={edaData}
                setEdaData={setEdaData}
                loadedSections={loadedSections}
              />
            </div>
          )}
          <div className="flex-1 overflow-y-auto h-screen">
            <div>
              {renderActiveTab()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;

