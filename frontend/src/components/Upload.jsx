import React, { useState, useCallback } from 'react';
import axios from 'axios';
import { useDropzone } from 'react-dropzone';
import { motion } from 'framer-motion';
import { Upload, FileText, AlertCircle, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

const UploadComponent = ({ onUploadStart }) => {
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  function handleFileSelect(selectedFile) {
    if (!selectedFile) return;
    const ext = selectedFile.name.split('.').pop()?.toLowerCase();
    if (!['csv', 'xlsx', 'xls'].includes(ext)) {
      toast.error('Only CSV and Excel files are supported');
      return;
    }
    if (selectedFile.size > 52428800) {
      toast.error('File too large. Maximum 50MB.');
      return;
    }
    setFile(selectedFile);
  }

  async function handleUpload() {
    if (!file) return;
    setIsLoading(true);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const response = await axios.post('/api/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (response.data.job_id) {
        onUploadStart?.(response.data.job_id, file.name);
        return;
      }
      toast.error('Upload failed: missing job id');
      setIsLoading(false);
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || 'Upload failed';
      toast.error(msg);
      setIsLoading(false);
    }
  }

  const onDrop = useCallback((acceptedFiles) => {
    if (acceptedFiles.length > 0) {
      handleFileSelect(acceptedFiles[0]);
    }
    setIsDragging(false);
  }, []);

  const { getRootProps, getInputProps, open } = useDropzone({
    onDrop,
    noClick: true,
    noKeyboard: true,
    multiple: false,
    accept: {
      'text/csv': ['.csv'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'application/vnd.ms-excel': ['.xls'],
    },
    onDragEnter: () => setIsDragging(true),
    onDragLeave: () => setIsDragging(false),
  });

  const formatFileSize = (bytes) => {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div style={{ width: '100%', minHeight: '100vh', background: '#0f172a', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        style={{ width: '100%', maxWidth: 760 }}
      >
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <h1 style={{ fontSize: 40, fontWeight: 700, color: '#fff', margin: 0 }}>AutoEDA</h1>
          <p style={{ color: '#94a3b8', marginTop: 8 }}>Automated Exploratory Data Analysis</p>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35, delay: 0.05 }}
        >
          <div
            {...getRootProps()}
            style={{
              border: isDragging ? '2px dashed #60a5fa' : '2px dashed #475569',
              background: isDragging ? 'rgba(37,99,235,0.15)' : 'rgba(30,41,59,0.65)',
              borderRadius: 12,
              padding: 36,
              textAlign: 'center',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
            }}
          >
            <input {...getInputProps()} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center' }}>
              <Upload size={52} color="#60a5fa" />
              <p style={{ color: '#e2e8f0', fontSize: 20, margin: 0 }}>{isDragging ? 'Drop your file here' : 'Drop your data file here'}</p>
              <button
                type="button"
                onClick={open}
                style={{
                  border: '1px solid #334155',
                  background: '#1e293b',
                  color: '#cbd5e1',
                  borderRadius: 8,
                  padding: '8px 14px',
                  cursor: 'pointer',
                }}
              >
                Click to browse
              </button>
              <p style={{ color: '#64748b', fontSize: 12, margin: 0 }}>Accepted formats: CSV, XLSX, XLS</p>
            </div>
          </div>
        </motion.div>

        {file && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            style={{ marginTop: 16, background: 'rgba(30,41,59,0.7)', border: '1px solid #334155', borderRadius: 10, padding: 12 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <FileText size={28} color="#60a5fa" />
                <div>
                  <div style={{ color: '#fff', fontWeight: 600 }}>{file.name}</div>
                  <div style={{ color: '#94a3b8', fontSize: 13 }}>{formatFileSize(file.size)}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFile(null)}
                style={{ border: 'none', background: 'transparent', color: '#94a3b8', cursor: 'pointer' }}
                aria-label="Clear selected file"
              >
                <AlertCircle size={18} />
              </button>
            </div>
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.08 }}
          style={{ marginTop: 16 }}
        >
          <button
            type="button"
            onClick={handleUpload}
            disabled={!file || isLoading}
            style={{
              width: '100%',
              border: 'none',
              borderRadius: 10,
              padding: '12px 16px',
              fontSize: 15,
              fontWeight: 600,
              cursor: !file || isLoading ? 'not-allowed' : 'pointer',
              opacity: !file || isLoading ? 0.6 : 1,
              background: 'linear-gradient(90deg, #2563eb, #4f46e5)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            {isLoading && <Loader2 size={16} className="animate-spin" />}
            {isLoading ? 'Uploading...' : 'Start Analysis'}
          </button>
        </motion.div>
      </motion.div>
    </div>
  );
};

export default UploadComponent;
