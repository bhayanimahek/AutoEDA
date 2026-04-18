import React from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, CheckCircle, AlertCircle, Info } from 'lucide-react';

const DataValidity = ({ edaData }) => {
  const validityData = edaData?.validity;
  
  if (!validityData) {
    return (
      <div className="p-6 min-h-full" style={{ padding: 24, minWidth: 0, width: '100%' }}>
        <div className="flex items-center justify-center min-h-full">
          <div className="text-center bg-yellow-50 border border-yellow-200 rounded-lg p-8 max-w-md">
            <Info className="w-16 h-16 text-yellow-500 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-yellow-800 mb-2">
              Data Validity Analysis Unavailable
            </h3>
            <p className="text-yellow-700">
              No data validity analysis available. Please upload a dataset to see data quality checks.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const { checks, summary, overall_quality_score } = validityData;
  
  // Group checks by severity
  const highSeverityChecks = checks.filter(check => check.severity === 'high');
  const mediumSeverityChecks = checks.filter(check => check.severity === 'medium');
  const lowSeverityChecks = checks.filter(check => check.severity === 'low');

  // Get quality score color
  const getQualityScoreColor = (score) => {
    if (score < 50) return 'text-red-600';
    if (score < 75) return 'text-yellow-600';
    return 'text-green-600';
  };

  const getQualityScoreBgColor = (score) => {
    if (score < 50) return 'bg-red-100';
    if (score < 75) return 'bg-yellow-100';
    return 'bg-green-100';
  };

  const getSeverityIcon = (severity) => {
    switch (severity) {
      case 'high':
        return <AlertTriangle className="w-4 h-4 text-red-500" />;
      case 'medium':
        return <AlertCircle className="w-4 h-4 text-yellow-500" />;
      case 'low':
        return <Info className="w-4 h-4 text-blue-500" />;
      default:
        return null;
    }
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'high':
        return 'border-red-200 bg-red-50';
      case 'medium':
        return 'border-yellow-200 bg-yellow-50';
      case 'low':
        return 'border-blue-200 bg-blue-50';
      default:
        return 'border-gray-200 bg-gray-50';
    }
  };

  const renderCheckList = (checkList, severity) => {
    if (checkList.length === 0) return null;

    return (
      <div className="space-y-3">
        <h4 className="text-lg font-semibold text-gray-900 flex items-center">
          {getSeverityIcon(severity)}
          <span className="ml-2 capitalize">{severity} Severity</span>
          <span className="ml-2 text-sm font-normal text-gray-500">
            ({checkList.length} {checkList.length === 1 ? 'issue' : 'issues'})
          </span>
        </h4>
        <div className="space-y-2">
          {checkList.map((check, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: index * 0.1 }}
              className={`p-4 border rounded-lg ${getSeverityColor(check.severity)}`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center mb-2">
                    <span className="font-medium text-gray-900">
                      {check.column === 'ALL' ? 'Dataset Level' : check.column}
                    </span>
                    {getSeverityIcon(check.severity)}
                  </div>
                  <p className="text-gray-700 text-sm mb-2">{check.issue}</p>
                  <div className="flex items-center text-sm">
                    <span className="font-medium text-gray-600">Action: </span>
                    <span className="text-gray-600 ml-1">{check.action}</span>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="p-6 min-h-full space-y-6" style={{ padding: 24, minWidth: 0, width: '100%' }}>
      {/* Quality Score */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="text-center"
      >
        <h2 className="text-2xl font-bold text-gray-900 mb-6">Data Quality Assessment</h2>
        
        <div className={`inline-flex items-center justify-center w-32 h-32 rounded-full ${getQualityScoreBgColor(overall_quality_score)} border-4 border-white shadow-lg`}>
          <div className="text-center">
            <div className={`text-3xl font-bold ${getQualityScoreColor(overall_quality_score)}`}>
              {overall_quality_score}
            </div>
            <div className="text-sm text-gray-600">Quality Score</div>
          </div>
        </div>
        
        <div className="mt-4 text-lg text-gray-600">
          {summary.total === 0 ? (
            <span className="text-green-600 font-medium">No data quality issues detected!</span>
          ) : (
            <span>
              {summary.high} critical{summary.high === 1 ? '' : 's'}, {summary.medium} warning{summary.medium === 1 ? '' : 's'}, {summary.low} note{summary.low === 1 ? '' : 's'}
            </span>
          )}
        </div>
      </motion.div>

      {/* Checks by Severity */}
      <div className="space-y-6">
        {highSeverityChecks.length > 0 && renderCheckList(highSeverityChecks, 'high')}
        {mediumSeverityChecks.length > 0 && renderCheckList(mediumSeverityChecks, 'medium')}
        {lowSeverityChecks.length > 0 && renderCheckList(lowSeverityChecks, 'low')}
      </div>

      {/* No Issues Message */}
      {summary.total === 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="text-center bg-green-50 border border-green-200 rounded-lg p-8"
        >
          <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-green-800 mb-2">
            Excellent Data Quality!
          </h3>
          <p className="text-green-700">
            Your data passed all validity checks. No issues were detected that would impact analysis or modeling.
          </p>
        </motion.div>
      )}
    </div>
  );
};

export default DataValidity;
