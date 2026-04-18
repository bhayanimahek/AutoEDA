import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import axios from 'axios';
import toast from 'react-hot-toast';
import { Send, Bot, User, Loader2 } from 'lucide-react';

const AIChat = ({ edaData }) => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  // Check for error or empty data
  if (!edaData) {
    return (
      <div className="p-6 min-h-full">
        <div className="flex items-center justify-center min-h-full">
          <div className="text-center bg-yellow-50 border border-yellow-200 rounded-lg p-8 max-w-md">
            <Bot className="w-16 h-16 text-yellow-500 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-yellow-800 mb-2">
              Chat Unavailable
            </h3>
            <p className="text-yellow-700">
              Please upload a dataset first to access the AI chat assistant.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Auto-scroll to bottom when new messages arrive
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
    }
  }, [input]);

  // Prepare trimmed EDA context for API
  const prepareEdaContext = useCallback(() => {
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
        top_pairs: edaData.correlations?.top_pairs?.slice(0, 10),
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

  // Send message
  const sendMessage = useCallback(async (messageText) => {
    if (!messageText.trim() || isLoading) return;

    const userMessage = { role: 'user', content: messageText.trim() };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await axios.post('/api/chat', {
        question: messageText.trim(),
        eda_context: prepareEdaContext(),
        history: messages.slice(-10), // Last 10 messages
      });

      const assistantMessage = { role: 'assistant', content: response.data.response };
      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error('Chat error:', error);
      const errorMessage = error.response?.data?.detail || 'Failed to get response from AI';
      toast.error(errorMessage);
      
      const errorResponse = { 
        role: 'assistant', 
        content: 'Sorry, I encountered an error processing your request. Please try again.' 
      };
      setMessages(prev => [...prev, errorResponse]);
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, messages, prepareEdaContext]);

  // Handle form submission
  const handleSubmit = useCallback((e) => {
    e.preventDefault();
    sendMessage(input);
  }, [input, sendMessage]);

  // Handle Enter key (send) vs Shift+Enter (new line)
  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  }, [handleSubmit]);

  // Handle suggested question click
  const handleSuggestedQuestion = useCallback((question) => {
    sendMessage(question);
  }, [sendMessage]);

  // Suggested starter questions
  const suggestedQuestions = [
    "Is this dataset balanced enough for classification?",
    "Which features are most important for predicting the target?",
    "What data cleaning steps should I do first?",
    "Are there any data leakage risks in this dataset?",
    "What's the best ML algorithm to start with for this data?",
  ];

  // Custom markdown components
  const markdownComponents = {
    h1: ({ children, ...props }) => (
      <h1 className="text-lg font-bold text-white mb-2" {...props}>
        {children}
      </h1>
    ),
    h2: ({ children, ...props }) => (
      <h2 className="text-base font-semibold text-white mb-2" {...props}>
        {children}
      </h2>
    ),
    h3: ({ children, ...props }) => (
      <h3 className="text-sm font-semibold text-gray-200 mb-1" {...props}>
        {children}
      </h3>
    ),
    p: ({ children, ...props }) => (
      <p className="text-gray-300 mb-2 leading-relaxed text-sm" {...props}>
        {children}
      </p>
    ),
    ul: ({ children, ...props }) => (
      <ul className="list-disc list-inside text-gray-300 mb-2 space-y-1 text-sm" {...props}>
        {children}
      </ul>
    ),
    ol: ({ children, ...props }) => (
      <ol className="list-decimal list-inside text-gray-300 mb-2 space-y-1 text-sm" {...props}>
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
        <code className="bg-slate-700 text-blue-400 px-1 py-0.5 rounded text-xs font-mono" {...props}>
          {children}
        </code>
      ) : (
        <code className="block bg-slate-700 text-gray-300 p-2 rounded font-mono text-xs overflow-x-auto" {...props}>
          {children}
        </code>
      )
    ),
    blockquote: ({ children, ...props }) => (
      <blockquote className="border-l-4 border-blue-500 pl-2 text-gray-300 italic my-2 text-sm" {...props}>
        {children}
      </blockquote>
    ),
  };

  return (
    <div className="p-6 min-h-full">
      <div className="flex flex-col h-[calc(100vh-10rem)] bg-slate-900 rounded-lg border border-slate-700">
      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <Bot className="w-16 h-16 text-blue-500 mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">AI Data Science Assistant</h3>
            <p className="text-gray-400 mb-6 max-w-md">
              Ask me anything about your dataset! I can help with data analysis, feature engineering, modeling recommendations, and more.
            </p>
            
            {/* Suggested Questions */}
            <div className="w-full max-w-2xl">
              <p className="text-sm text-gray-500 mb-3">Try asking:</p>
              <div className="flex flex-wrap gap-2 justify-center">
                {suggestedQuestions.map((question, index) => (
                  <motion.button
                    key={index}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.1 }}
                    onClick={() => handleSuggestedQuestion(question)}
                    className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-gray-300 rounded-full text-sm border border-slate-600 transition-colors duration-200"
                  >
                    {question}
                  </motion.button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            {messages.map((message, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`flex items-start space-x-2 max-w-3xl ${
                  message.role === 'user' ? 'flex-row-reverse space-x-reverse' : ''
                }`}>
                  <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                    message.role === 'user' ? 'bg-blue-600' : 'bg-slate-700'
                  }`}>
                    {message.role === 'user' ? (
                      <User className="w-4 h-4 text-white" />
                    ) : (
                      <Bot className="w-4 h-4 text-blue-400" />
                    )}
                  </div>
                  
                  <div className={`rounded-lg px-4 py-2 ${
                    message.role === 'user' 
                      ? 'bg-blue-600 text-white' 
                      : 'bg-slate-800 text-gray-300 border border-slate-700'
                  }`}>
                    {message.role === 'assistant' ? (
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={markdownComponents}
                        className="prose prose-invert max-w-none"
                      >
                        {message.content}
                      </ReactMarkdown>
                    ) : (
                      <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
            
            {/* Typing Indicator */}
            {isLoading && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex justify-start"
              >
                <div className="flex items-start space-x-2 max-w-3xl">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center bg-slate-700">
                    <Bot className="w-4 h-4 text-blue-400" />
                  </div>
                  
                  <div className="bg-slate-800 text-gray-300 rounded-lg px-4 py-2 border border-slate-700">
                    <div className="flex space-x-1">
                      <motion.div
                        animate={{ height: ['4px', '12px', '4px'] }}
                        transition={{ duration: 1, repeat: Infinity }}
                        className="w-2 bg-blue-400 rounded-full"
                      />
                      <motion.div
                        animate={{ height: ['4px', '12px', '4px'] }}
                        transition={{ duration: 1, repeat: Infinity, delay: 0.2 }}
                        className="w-2 bg-blue-400 rounded-full"
                      />
                      <motion.div
                        animate={{ height: ['4px', '12px', '4px'] }}
                        transition={{ duration: 1, repeat: Infinity, delay: 0.4 }}
                        className="w-2 bg-blue-400 rounded-full"
                      />
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
            
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Input Area */}
      <div className="border-t border-slate-700 p-4">
        <form onSubmit={handleSubmit} className="flex items-end space-x-2">
          <div className="flex-1">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about your dataset..."
              disabled={isLoading}
              className="w-full px-4 py-2 bg-slate-800 text-white rounded-lg border border-slate-600 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
              style={{ minHeight: '40px', maxHeight: '120px' }}
              rows={1}
            />
          </div>
          
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="flex-shrink-0 p-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-700 text-white rounded-lg transition-colors duration-200 disabled:opacity-50"
          >
            {isLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Send className="w-5 h-5" />
            )}
          </button>
        </form>
        
        <div className="text-xs text-gray-500 mt-2 text-center">
          Press Enter to send, Shift+Enter for new line
        </div>
      </div>
      </div>
    </div>
  );
};

export default AIChat;
