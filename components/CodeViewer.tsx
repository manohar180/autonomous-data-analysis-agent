import React, { useState } from "react";
import { Terminal, Copy, Check, ChevronDown, ChevronUp, AlertCircle, Sparkles } from "lucide-react";

interface CodeViewerProps {
  code: string;
  stdout?: string;
  stderr?: string;
  traceback?: string | null;
  healingAttempts?: number;
  executionTime?: number;
}

export default function CodeViewer({
  code,
  stdout,
  stderr,
  traceback,
  healingAttempts = 0,
  executionTime,
}: CodeViewerProps) {
  const [copied, setCopied] = useState(false);
  const [showConsole, setShowConsole] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const hasConsoleLogs = !!(stdout?.trim() || stderr?.trim());

  return (
    <div className="w-full rounded-2xl glass overflow-hidden animate-fade-up" style={{ animationDelay: "0.1s" }}>
      {/* Header Bar */}
      <div className="flex items-center justify-between px-4 py-3 bg-slate-950/50 border-b border-white/[0.06]">
        <div className="flex items-center gap-2">
          <span className="flex gap-1.5 mr-1">
            <span className="w-2.5 h-2.5 rounded-full bg-red-400/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/70" />
          </span>
          <Terminal className="w-4 h-4 text-teal-400" />
          <span className="text-xs font-semibold text-slate-300 font-mono">Sandbox Console</span>
        </div>

        <div className="flex items-center gap-3">
          {healingAttempts > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-400 text-[10px] font-mono border border-amber-500/25 flex items-center gap-1 shadow-glow-amber">
              <Sparkles className="w-2.5 h-2.5 animate-pulse" /> Healed ({healingAttempts} {healingAttempts === 1 ? "retry" : "retries"})
            </span>
          )}
          {executionTime !== undefined && (
            <span className="px-2 py-0.5 rounded-md bg-slate-800/60 text-[10px] text-slate-400 font-mono border border-white/5">{executionTime.toFixed(0)}ms</span>
          )}
          <button
            onClick={handleCopy}
            className="p-1 text-slate-400 hover:text-slate-200 transition-colors rounded hover:bg-slate-900"
            title="Copy Code"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-teal-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Code Area */}
      <div className="p-4 bg-slate-950/40 border-b border-slate-900">
        <pre className="text-xs text-slate-200 font-mono overflow-x-auto leading-relaxed select-all">
          <code>{code}</code>
        </pre>
      </div>

      {/* Traceback Terminal */}
      {traceback && (
        <div className="p-4 border-b border-slate-800 bg-red-950/10">
          <div className="flex items-center gap-2 text-red-400 font-medium text-xs mb-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>Python Traceback Error (Captured from Pyodide Worker)</span>
          </div>
          <pre className="text-[11px] text-red-300/95 font-mono overflow-x-auto p-3.5 rounded-xl bg-red-950/30 border border-red-500/10 max-h-56 leading-relaxed select-text">
            <code>{traceback}</code>
          </pre>
        </div>
      )}

      {/* Output Console Toggle */}
      {hasConsoleLogs && (
        <div>
          <button
            onClick={() => setShowConsole(!showConsole)}
            className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-mono font-medium text-slate-400 hover:text-slate-200 transition-colors bg-slate-950/20 border-t border-slate-850"
          >
            <span>Standard Out/Error Logs</span>
            {showConsole ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showConsole && (
            <div className="p-4 bg-slate-950/90 font-mono text-[11px] leading-relaxed space-y-3.5 border-t border-slate-900">
              {stdout?.trim() && (
                <div>
                  <div className="text-slate-500 text-[10px] uppercase font-bold tracking-wider mb-1">STDOUT</div>
                  <pre className="text-slate-300 overflow-x-auto p-2 bg-slate-950 rounded border border-slate-900">{stdout}</pre>
                </div>
              )}
              {stderr?.trim() && (
                <div>
                  <div className="text-red-500/70 text-[10px] uppercase font-bold tracking-wider mb-1">STDERR</div>
                  <pre className="text-red-300/80 overflow-x-auto p-2 bg-slate-950 rounded border border-slate-900">{stderr}</pre>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
