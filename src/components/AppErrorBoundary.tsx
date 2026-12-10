import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected application error',
    };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isHindi =
      typeof document !== 'undefined' && document.documentElement.lang === 'hi';

    return (
      <div className="min-h-screen bg-[#161D12] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-white/10 border border-white/20 backdrop-blur-xl p-6 text-center space-y-4 shadow-2xl">
          <h1 className="text-xl font-bold">
            {isHindi ? 'कुछ तकनीकी समस्या आ गई है' : 'Something went wrong'}
          </h1>
          <p className="text-xs text-white/75 leading-relaxed">
            {isHindi
              ? 'पेज लोड करते समय एक अस्थायी त्रुटि हुई। कृपया दोबारा प्रयास करें।'
              : 'An unexpected error interrupted this view. Please reload to continue.'}
          </p>
          <div className="text-[11px] font-mono text-white/55 bg-black/30 rounded-lg px-3 py-2 break-words">
            {this.state.message}
          </div>
          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                window.location.hash = '#hero';
                window.location.reload();
              }}
              className="px-4 py-2 rounded-full bg-[#356B2B] hover:bg-[#2A5622] text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              {isHindi ? 'पेज रीलोड करें' : 'Reload App'}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
