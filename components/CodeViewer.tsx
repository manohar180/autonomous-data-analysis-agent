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
    <div className="w-full rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-700/40 bg-white/60 dark:bg-[#0d0d1a]/80 backdrop-blur-xl animate-fade-up" style={{ animationDelay: "0.1s" }}>
      {/* Header Bar */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50/80 dark:bg-slate-900/60 border-b border-slate-200/80 dark:border-slate-700/30">
        <div className="flex items-center gap-2.5">
          <span className="flex gap-1.5 mr-0.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-400/80 dark:bg-red-400/60" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80 dark:bg-amber-400/60" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80 dark:bg-emerald-400/60" />
          </span>
          <Terminal className="w-3.5 h-3.5 text-accent" />
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 font-mono">sandbox.py</span>
        </div>

        <div className="flex items-center gap-2.5">
          {healingAttempts > 0 && (
            <span className="badge bg-amber-100 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-200/80 dark:border-amber-500/20">
              <Sparkles className="w-2.5 h-2.5 animate-pulse" /> Healed ({healingAttempts}×)
            </span>
          )}
          {executionTime !== undefined && (
            <span className="badge bg-slate-100 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border border-slate-200/80 dark:border-slate-700/40">{executionTime.toFixed(0)}ms</span>
          )}
          <button
            onClick={handleCopy}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Copy Code"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-mint" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Code Area */}
      <div className="p-4 bg-white/40 dark:bg-[#0a0a16]/60 border-b border-slate-200/50 dark:border-slate-800/40">
        <pre className="text-xs text-slate-700 dark:text-slate-200 font-mono overflow-x-auto leading-relaxed select-all">
          <code>{code}</code>
        </pre>
      </div>

      {/* Traceback Terminal */}
      {traceback && (
        <div className="p-4 border-b border-red-200/60 dark:border-red-500/15 bg-red-50/80 dark:bg-red-950/10">
          <div className="flex items-center gap-2 text-red-600 dark:text-red-400 font-medium text-xs mb-2">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Python Traceback Error</span>
          </div>
          <pre className="text-[11px] text-red-700 dark:text-red-300/90 font-mono overflow-x-auto p-3 rounded-xl bg-red-100/50 dark:bg-red-950/20 border border-red-200/60 dark:border-red-500/10 max-h-56 leading-relaxed select-text">
            <code>{traceback}</code>
          </pre>
        </div>
      )}

      {/* Output Console Toggle */}
      {hasConsoleLogs && (
        <div>
          <button
            onClick={() => setShowConsole(!showConsole)}
            className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-mono font-medium text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-colors bg-slate-50/60 dark:bg-slate-900/40"
          >
            <span>Console Output</span>
            {showConsole ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showConsole && (
            <div className="p-4 bg-slate-50/40 dark:bg-[#0a0a16]/80 font-mono text-[11px] leading-relaxed space-y-3 border-t border-slate-200/50 dark:border-slate-800/40">
              {stdout?.trim() && (
                <div>
                  <div className="text-slate-400 dark:text-slate-500 text-[10px] uppercase font-bold tracking-wider mb-1">STDOUT</div>
                  <pre className="text-slate-700 dark:text-slate-300 overflow-x-auto p-2.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200/80 dark:border-slate-700/40">{stdout}</pre>
                </div>
              )}
              {stderr?.trim() && (
                <div>
                  <div className="text-red-400 text-[10px] uppercase font-bold tracking-wider mb-1">STDERR</div>
                  <pre className="text-red-600 dark:text-red-300/80 overflow-x-auto p-2.5 bg-red-50/60 dark:bg-red-950/20 rounded-lg border border-red-200/60 dark:border-red-500/10">{stderr}</pre>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
