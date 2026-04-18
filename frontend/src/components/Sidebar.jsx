import React, { useState, useEffect } from 'react';
import { Download, Moon, Sun, Loader2 } from 'lucide-react';

const Sidebar = ({ activeTab, setActiveTab, edaData, setEdaData, loadedSections = [] }) => {
  const [isDarkMode, setIsDarkMode] = useState(false);

  // Check for saved theme preference or system preference
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    
    if (savedTheme === 'dark' || (!savedTheme && systemPrefersDark)) {
      setIsDarkMode(true);
      document.documentElement.classList.add('dark');
    } else {
      setIsDarkMode(false);
      document.documentElement.classList.remove('dark');
    }
  }, []);

  const toggleTheme = () => {
    const newTheme = !isDarkMode;
    setIsDarkMode(newTheme);
    
    if (newTheme) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  };
  const navItems = [
    { id: 'overview', label: 'Overview', icon: '  \ud83d\udcca ', requiredSection: 'overview' },
    { id: 'missing', label: 'Missing Values', icon: '  \u2753 ', requiredSection: 'missing' },
    { id: 'validity', label: 'Data Validity', icon: '  \u2705 ', requiredSection: 'validity' },
    { id: 'univariate', label: 'Univariate Analysis', icon: '  \ud83d\udcc8 ', requiredSection: 'univariate' },
    { id: 'multivariate', label: 'Correlations', icon: '  \ud83d\udd17 ', requiredSection: 'correlations' },
    { id: 'outliers', label: 'Outliers', icon: '  \ud83c\udfaf ', requiredSection: 'outliers' },
    { id: 'insights', label: 'AI Insights', icon: '  \ud83e\udd16 ', requiredSection: null }, // Available when overview is ready
    { id: 'chat', label: 'Chat', icon: '  \ud83d\udcac ', requiredSection: null }, // Available when overview is ready
  ];

  const getBadgeCount = (itemId) => {
    if (!edaData) return null;
    
    switch (itemId) {
      case 'missing':
        const missingColumns = edaData.missing?.per_column || {};
        return Object.keys(missingColumns).length;
      case 'validity':
        return edaData.validity?.summary?.total || 0;
      case 'outliers':
        return edaData.outliers?.outlier_count || 0;
      default:
        return null;
    }
  };

  const handleUploadNew = () => {
    setEdaData(null);
  };

  const handleDownloadReport = () => {
    if (!edaData) return;
    
    // Create JSON blob
    const jsonString = JSON.stringify(edaData, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    
    // Create download link
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    
    // Generate filename
    const originalFilename = edaData.filename || 'dataset';
    const baseFilename = originalFilename.replace(/\.[^/.]+$/, ""); // Remove extension
    const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format
    const filename = `eda_report_${baseFilename}_${date}.json`;
    
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-64 bg-slate-800 h-full flex flex-col">
      {/* Header with Theme Toggle */}
      <div className="p-4 border-b border-slate-700 flex items-center justify-between">
        <h2 className="text-white font-semibold">AutoEDA</h2>
        <button
          onClick={toggleTheme}
          className="p-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white transition-colors duration-200"
          title={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
        >
          {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
      
      {/* File Info Section */}
      <div className="p-4 border-b border-slate-700">
        {edaData?.filename && (
          <div className="mb-4">
            <div className="text-white font-medium text-sm truncate mb-1">
              {edaData.filename}
            </div>
            {edaData.overview?.shape && (
              <div className="text-slate-400 text-xs">
                {edaData.overview.shape[0].toLocaleString()} × {edaData.overview.shape[1]} rows
              </div>
            )}
          </div>
        )}
        <div className="space-y-2">
          <button
            onClick={handleUploadNew}
            className="w-full py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded transition-colors duration-200"
          >
            Upload New File
          </button>
          <button
            onClick={handleDownloadReport}
            className="w-full py-2 px-3 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded transition-colors duration-200 flex items-center justify-center"
          >
            <Download className="w-4 h-4 mr-2" />
            Download Report
          </button>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4">
        <ul className="space-y-1">
          {navItems.map((item) => {
            const badgeCount = getBadgeCount(item.id);
            const isActive = activeTab === item.id;
            
            // Check if section is loaded
            const isLoaded = item.requiredSection === null 
              ? loadedSections.includes('overview') // Insights and Chat available when overview is ready
              : loadedSections.includes(item.requiredSection);
            
            return (
              <li key={item.id}>
                <button
                  onClick={() => isLoaded && setActiveTab(item.id)}
                  disabled={!isLoaded}
                  className={`
                    w-full flex items-center justify-between px-3 py-2 text-sm rounded transition-all duration-200
                    ${isActive && isLoaded
                      ? 'bg-slate-700 text-white border-l-4 border-blue-500'
                      : isLoaded
                      ? 'text-slate-300 hover:bg-slate-700 hover:text-white'
                      : 'text-slate-500 cursor-not-allowed'
                    }
                  `}
                >
                  <div className="flex items-center">
                    {isLoaded ? (
                      <span className="mr-3">{item.icon}</span>
                    ) : (
                      <Loader2 className="w-4 h-4 mr-3 animate-spin text-slate-500" />
                    )}
                    <span>{item.label}</span>
                  </div>
                  
                  <div className="flex items-center">
                    {badgeCount !== null && badgeCount > 0 && isLoaded && (
                      <span className="bg-slate-600 text-white text-xs px-2 py-1 rounded-full mr-2">
                        {badgeCount}
                      </span>
                    )}
                    {!isLoaded && (
                      <span className="text-xs text-slate-500">Loading...</span>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-slate-700">
        <div className="text-slate-500 text-xs">
          {edaData?.processing_time_seconds && (
            <div className="mb-2">
              Processing time: {edaData.processing_time_seconds}s
            </div>
          )}
          <div>AutoEDA v1.0</div>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
