import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('UI ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen w-full flex-col items-center justify-center bg-[#060608] px-6 text-center text-zinc-100">
          <span className="font-signature text-3xl text-[#FF2A1F]">
            Apex Redline Garage
          </span>
          <h1 className="font-display mt-2 text-4xl tracking-wider text-white">
            Something Went Wrong
          </h1>
          <p className="font-brush mt-3 max-w-md text-sm text-zinc-400">
            The garage hit a snag while loading. Reload to jump back in.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="font-brush mt-6 flex items-center gap-2 rounded-md border border-[#FF2A1F] bg-[#FF2A1F] px-5 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Reload Garage</span>
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
