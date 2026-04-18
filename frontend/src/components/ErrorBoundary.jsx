import { Component } from 'react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    console.error('Chart error:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-4 bg-red-950 border border-red-500/30 rounded-lg">
          <p className="text-red-400 text-sm font-medium">⚠️ Component failed to render</p>
          <p className="text-red-500/70 text-xs mt-1 font-mono">
            {this.state.error?.message?.slice(0, 120)}
          </p>
          <button 
            onClick={() => this.setState({ hasError: false, error: null })}
            className="mt-2 text-xs text-red-400 underline"
          >
            Try again
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
