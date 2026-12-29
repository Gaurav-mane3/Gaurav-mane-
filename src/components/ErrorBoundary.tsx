import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#091426] text-[#F1F5F9] flex items-center justify-center px-5">
          <div className="max-w-md w-full p-8 rounded-2xl bg-[#132238] border border-[#233854] text-center">
            <h1 className="font-display text-xl font-bold text-white">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-[#9AACC7]">
              SkyCast hit an unexpected error. Refresh the page to continue.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 px-5 py-2.5 text-sm font-semibold text-white bg-[#3479E8] hover:bg-[#2563EB] rounded-xl transition-colors cursor-pointer"
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
