"use client";

import React, { Component, ErrorInfo, ReactNode } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";

interface Props {
  children?: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

/**
 * ErrorBoundary: A high-level safety net for the R3F Canvas and complex UI.
 * Provides a branded fallback when the 3D scene fails to reconstruct.
 */
export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("[Veltro ErrorBoundary]", error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      
      return (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950 z-[100] p-8 text-center font-sans">
          <div className="max-w-md space-y-6 flex flex-col items-center">
            <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center border border-red-500/20">
              <AlertCircle className="w-8 h-8 text-red-500" />
            </div>
            
            <div className="space-y-2">
              <h2 className="text-2xl font-black text-white italic uppercase tracking-tighter">Scene Reconstruction Fault</h2>
              <p className="text-sm text-slate-400 font-medium">
                The 3D engine encountered an unexpected error while rendering this goal replay.
              </p>
            </div>

            <button
              onClick={this.handleReset}
              className="flex items-center gap-2 bg-white text-black px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-200 transition-colors"
            >
              <RefreshCw className="w-3 h-3" />
              Reboot Engine
            </button>

            {this.state.error && (
              <pre className="mt-8 p-4 bg-black/40 border border-white/5 rounded-lg text-[8px] text-white/30 font-mono text-left w-full overflow-x-auto">
                {this.state.error.message}
              </pre>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
