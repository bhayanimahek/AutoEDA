import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import axios from 'axios';
import toast from 'react-hot-toast';
import { Brain, RefreshCw, AlertCircle } from 'lucide-react';

const Insights = ({ edaData }) => {
  const [insights, setInsights] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  // Prepare trimmed EDA summary for API
  const prepareEdaSummary = useCallback(() => {
    if (!edaData) return null;

    return {
      overview: {
        shape: edaData.overview?.shape,
        duplicate_rows: edaData.overview?.duplicate_rows,
        total_missing_pct: edaData.overview?.total_missing_pct,
        memory_mb: edaData.overview?.memory_mb,
        processing_time_seconds: edaData.processing_time_seconds,
      },
      columns: edaData.overview?.columns?.map(col => ({
        name: col.name,
        dtype: col.dtype,
        classified_type: col.classified_type,
        missing_pct: col.missing_pct,
        unique_count: col.unique_count,
      })),
      target: edaData.target,
      missing: {
        total_missing_cells: edaData.missing?.total_missing_cells,
        total_missing_pct: edaData.missing?.total_missing_pct,
        rows_with_any_missing: edaData.missing?.rows_with_any_missing,
        per_column: edaData.missing?.per_column,
      },
      correlations: {
        top_pairs: edaData.correlations?.top_pairs?.slice(0, 10), // Top 10 pairs
      },
      outliers: {
        outlier_count: edaData.outliers?.outlier_count,
        outlier_pct: edaData.outliers?.outlier_count && edaData.overview?.shape?.[0] 
          ? (edaData.outliers.outlier_count / edaData.overview.shape[0]) * 100 
          : 0,
      },
      filename: edaData.filename,
    };
  }, [edaData]);

  // Generate insights
  const generateInsights = useCallback(async () => {
    const edaSummary = prepareEdaSummary();
    if (!edaSummary) {
      toast.error('No EDA data available for insights generation');
      return;
    }

    setIsLoading(true);
    try {
      const response = await axios.post('/api/insights', edaSummary);
      setInsights(response.data.insights);
      toast.success('AI insights generated successfully!');
    } catch (error) {
      console.error('Insights generation error:', error);
      const errorMessage = error.response?.data?.detail || 'Failed to generate insights';
      toast.error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [prepareEdaSummary]);

  // Auto-generate insights on mount
  useEffect(() => {
    if (edaData && !insights && !isLoading) {
      generateInsights();
    }
  }, [edaData, insights, isLoading, generateInsights]);

  // Loading skeleton
  if (isLoading) {
    return (
      <div className="p-6 min-h-full space-y-6 bg-slate-900">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <h2 className="text-2xl font-bold text-white mb-6">AI Insights</h2>
        </motion.div>

        <div className="flex flex-col items-center justify-center py-12">
          <motion.div
            animate={{ opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="text-center"
          >
            <Brain className="w-16 h-16 text-blue-500 mx-auto mb-4" />
            <p className="text-white text-lg font-medium">Claude is analyzing your dataset...</p>
            <p className="text-gray-400 text-sm mt-2">This may take a few moments</p>
          </motion.div>

          {/* Skeleton cards */}
          <div className="w-full max-w-4xl mt-8 space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <motion.div
                key={i}
                animate={{ opacity: [0.3, 0.7, 0.3] }}
                transition={{ duration: 2, repeat: Infinity, delay: i * 0.2 }}
                className="bg-slate-800 rounded-lg p-6 border border-slate-700"
              >
                <div className="h-4 bg-slate-700 rounded w-1/3 mb-4"></div>
                <div className="space-y-2">
                  <div className="h-3 bg-slate-700 rounded"></div>
                  <div className="h-3 bg-slate-700 rounded w-5/6"></div>
                  <div className="h-3 bg-slate-700 rounded w-4/6"></div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Custom markdown components with styling
  const markdownComponents = {
    h1: ({ children, ...props }) => (
      <h1 className="text-2xl font-bold text-white mb-4" {...props}>
        {children}
      </h1>
    ),
    h2: ({ children, ...props }) => {
      const text = typeof children === 'string' ? children : '';
      let headerColor = 'bg-blue-600';
      
      if (text.includes('Data Quality Issues')) headerColor = 'bg-red-600';
      else if (text.includes('Key Patterns')) headerColor = 'bg-green-600';
      else if (text.includes('Modeling Recommendations')) headerColor = 'bg-purple-600';
      else if (text.includes('Feature Engineering')) headerColor = 'bg-orange-600';

      return (
        <div className={`rounded-t-lg p-4 ${headerColor}`}>
          <h2 className="text-xl font-semibold text-white" {...props}>
            {children}
          </h2>
        </div>
      );
    },
    h3: ({ children, ...props }) => (
      <h3 className="text-lg font-semibold text-gray-200 mt-4 mb-2" {...props}>
        {children}
      </h3>
    ),
    p: ({ children, ...props }) => (
      <p className="text-gray-300 mb-4 leading-relaxed" {...props}>
        {children}
      </p>
    ),
    ul: ({ children, ...props }) => (
      <ul className="list-disc list-inside text-gray-300 mb-4 space-y-2" {...props}>
        {children}
      </ul>
    ),
    ol: ({ children, ...props }) => (
      <ol className="list-decimal list-inside text-gray-300 mb-4 space-y-2" {...props}>
        {children}
      </ol>
    ),
    li: ({ children, ...props }) => (
      <li className="text-gray-300" {...props}>
        {children}
      </li>
    ),
    strong: ({ children, ...props }) => (
      <strong className="text-white font-semibold" {...props}>
        {children}
      </strong>
    ),
    em: ({ children, ...props }) => (
      <em className="text-gray-200 italic" {...props}>
        {children}
      </em>
    ),
    code: ({ inline, children, ...props }) => (
      inline ? (
        <code className="bg-slate-700 text-blue-400 px-2 py-1 rounded text-sm font-mono" {...props}>
          {children}
        </code>
      ) : (
        <code className="block bg-slate-700 text-gray-300 p-4 rounded-lg font-mono text-sm overflow-x-auto" {...props}>
          {children}
        </code>
      )
    ),
    blockquote: ({ children, ...props }) => (
      <blockquote className="border-l-4 border-blue-500 pl-4 text-gray-300 italic my-4" {...props}>
        {children}
      </blockquote>
    ),
  };

  // Split insights into sections
  const renderInsights = () => {
    if (!insights) return null;

    const sections = insights.split(/(?=^##\s)/m).filter(section => section.trim());
    
    return sections.map((section, index) => {
      const sectionContent = section.trim();
      
      return (
        <motion.div
          key={index}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: index * 0.1 }}
          className="bg-slate-800 rounded-lg border border-slate-700 overflow-hidden"
        >
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={markdownComponents}
            className="prose prose-invert max-w-none"
          >
            {sectionContent}
          </ReactMarkdown>
        </motion.div>
      );
    });
  };

  return (
    <div className="p-6 min-h-full space-y-6 bg-slate-900">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex items-center justify-between"
      >
        <h2 className="text-2xl font-bold text-white">AI Insights</h2>
        
        {insights && (
          <button
            onClick={generateInsights}
            disabled={isLoading}
            className="flex items-center space-x-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800 text-white rounded-lg transition-colors duration-200"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Regenerate</span>
          </button>
        )}
      </motion.div>

      {/* Insights Content */}
      {insights && (
        <div className="space-y-6">
          {renderInsights()}
        </div>
      )}

      {/* Disclaimer */}
      {insights && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.8 }}
          className="bg-yellow-50 border border-yellow-200 rounded-lg p-4"
        >
          <div className="flex items-start">
            <AlertCircle className="w-5 h-5 text-yellow-600 mr-2 mt-0.5 flex-shrink-0" />
            <p className="text-yellow-800 text-sm">
              AI insights are generated by Claude and should be reviewed by a data scientist before acting on them.
            </p>
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default Insights;
