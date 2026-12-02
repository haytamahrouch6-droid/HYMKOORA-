import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Ha ocurrido un error inesperado.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary capturó un error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      let friendlyDetail = 'Se ha producido un fallo inesperado al sincronizar tu cuenta.';
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string; operationType?: string };
        if (parsed?.error) {
          friendlyDetail = `Error de sincronización (${parsed.operationType || 'datos'}): ${parsed.error}`;
        }
      } catch {
        if (this.state.message) {
          friendlyDetail = this.state.message;
        }
      }

      return (
        <div className="min-h-screen bg-[#05080f] text-slate-100 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-[#0a1222] border border-[#1d2c4a] p-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-xl bg-[#f5c451]/15 border border-[#f5c451]/35 text-[#f5c451] mx-auto flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-lg font-display font-bold text-white">
              Algo no salió como esperábamos
            </h1>
            <p className="text-xs text-slate-300 leading-relaxed break-words">
              {friendlyDetail}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.assign('/');
              }}
              className="w-full min-h-[42px] px-4 py-2 rounded-lg bg-[#0066ff] hover:bg-[#00a3ff] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Volver a todos los partidos</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
