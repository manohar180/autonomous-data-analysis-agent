import React, { useState } from "react";
import { Download, Maximize2, AlertTriangle, HelpCircle, X, Sparkles } from "lucide-react";

interface AnalysisResultProps {
  narrative: string;
  limitations?: string;
  chart?: string | null;
  chartCaption?: string;
  followUpQuestions?: string[];
  onFollowUpClick: (question: string) => void;
}

export default function AnalysisResult({
  narrative,
  limitations,
  chart,
  chartCaption,
  followUpQuestions,
  onFollowUpClick,
}: AnalysisResultProps) {
  const [isZoomed, setIsZoomed] = useState(false);

  const formatBoldCode = (text: string): string =>
    text
      .replace(/\*\*(.*?)\*\*/g, "<strong class='text-indigo-600 dark:text-indigo-400 font-semibold'>$1</strong>")
      .replace(/\*(.*?)\*/g, "<em class='text-slate-700 dark:text-slate-200 not-italic font-medium'>$1</em>")
      .replace(
        /`(.*?)`/g,
        "<code class='px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-white/[0.07] border border-slate-200/80 dark:border-white/[0.08] text-indigo-600 dark:text-indigo-400 font-mono text-[11px]'>$1</code>"
      );

  const renderMarkdown = (text: string) => {
    if (!text) return null;
    return text.split("\n\n").map((para, i) => {
      const trimmed = para.trim();
      if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
        const items = trimmed.split("\n").map((l) => l.trim().replace(/^[-*]\s+/, ""));
        return (
          <ul key={i} className="list-none pl-0 my-3 space-y-1.5">
            {items.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2 text-slate-600 dark:text-slate-300 text-[13px]">
                <span className="shrink-0 mt-1.5 w-1.5 h-1.5 rounded-full bg-indigo-400/60" />
                <span dangerouslySetInnerHTML={{ __html: formatBoldCode(item) }} />
              </li>
            ))}
          </ul>
        );
      }
      if (/^\d+\.\s+/.test(trimmed)) {
        const items = trimmed.split("\n").map((l) => l.trim().replace(/^\d+\.\s+/, ""));
        return (
          <ol key={i} className="list-decimal pl-5 my-3 space-y-1.5 text-slate-600 dark:text-slate-300 text-[13px]">
            {items.map((item, idx) => (
              <li key={idx} dangerouslySetInnerHTML={{ __html: formatBoldCode(item) }} />
            ))}
          </ol>
        );
      }
      return (
        <p
          key={i}
          className="text-slate-600 dark:text-slate-300 text-[13px] leading-relaxed mb-3"
          dangerouslySetInnerHTML={{ __html: formatBoldCode(trimmed) }}
        />
      );
    });
  };

  return (
    <div className="space-y-3 w-full min-w-0">

      {/* ── AI indicator row ── */}
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-[0_0_10px_rgba(99,102,241,0.3)] shrink-0">
          <Sparkles className="w-3 h-3 text-white" />
        </div>
        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">AI Analysis</span>
      </div>

      {/* ── Narrative card ── */}
      <div className="card p-5 animate-fade-up">
        <div className="prose max-w-none">
          {renderMarkdown(narrative)}
        </div>
      </div>

      {/* ── Chart card ── */}
      {chart && (
        <div className="card p-4 animate-scale-in" style={{ animationDelay: "0.06s" }}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Visualization</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setIsZoomed(true)}
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-white/[0.05] border border-slate-200/60 dark:border-white/[0.07] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <a
                href={`data:image/png;base64,${chart}`}
                download="chart.png"
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-white/[0.05] border border-slate-200/60 dark:border-white/[0.07] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
          <div className="w-full aspect-[16/9] rounded-xl bg-white dark:bg-[#07070f] border border-slate-200/60 dark:border-white/[0.06] flex items-center justify-center overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`data:image/png;base64,${chart}`}
              alt="Analysis chart"
              className="max-h-full max-w-full object-contain cursor-zoom-in"
              onClick={() => setIsZoomed(true)}
            />
          </div>
          {chartCaption && (
            <p className="text-[11px] text-slate-400 dark:text-slate-500 leading-relaxed mt-2.5 pt-2.5 border-t border-slate-100 dark:border-white/[0.05] italic">
              <span className="not-italic font-semibold text-slate-500 dark:text-slate-400">Fig — </span>
              {chartCaption}
            </p>
          )}
        </div>
      )}

      {/* ── Limitations ── */}
      {limitations && (
        <div className="p-4 rounded-xl border border-amber-200/60 dark:border-amber-500/15 bg-amber-50/60 dark:bg-amber-400/[0.04] animate-fade-up" style={{ animationDelay: "0.1s" }}>
          <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 text-[11px] font-semibold mb-2">
            <AlertTriangle className="w-3.5 h-3.5" /> Assumptions & Limitations
          </div>
          <div className="text-[12px] text-amber-800/80 dark:text-amber-200/60 leading-relaxed">
            {renderMarkdown(limitations)}
          </div>
        </div>
      )}

      {/* ── Follow-ups ── */}
      {followUpQuestions && followUpQuestions.length > 0 && (
        <div className="animate-fade-up" style={{ animationDelay: "0.14s" }}>
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-600 mb-2 px-0.5">
            <HelpCircle className="w-3.5 h-3.5 text-indigo-400/70" /> Explore Further
          </div>
          <div className="flex flex-wrap gap-2 stagger">
            {followUpQuestions.map((q, idx) => (
              <button
                key={idx}
                onClick={() => onFollowUpClick(q)}
                className="group px-3 py-2 rounded-xl text-left text-[12px] font-medium text-slate-500 dark:text-slate-400 bg-white/60 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06] hover:border-indigo-300/50 dark:hover:border-indigo-500/20 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50/50 dark:hover:bg-indigo-500/[0.05] hover-lift transition-all"
              >
                <span className="text-indigo-300 dark:text-indigo-700 group-hover:text-indigo-500 mr-1 transition-colors">→</span>
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Lightbox ── */}
      {isZoomed && chart && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xl animate-fade-in">
          <div className="relative max-w-5xl w-full bg-white dark:bg-[#0d0d18] rounded-3xl border border-slate-200/80 dark:border-white/[0.08] shadow-[0_24px_80px_rgba(0,0,0,0.4)] flex flex-col overflow-hidden animate-scale-in">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200/60 dark:border-white/[0.06]">
              <h3 className="font-display font-semibold text-slate-800 dark:text-slate-100 text-base">Full Size Chart</h3>
              <button
                onClick={() => setIsZoomed(false)}
                className="p-1.5 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 flex items-center justify-center bg-slate-50 dark:bg-[#07070f]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`data:image/png;base64,${chart}`}
                alt="Full size chart"
                className="max-h-[72vh] max-w-full object-contain"
              />
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200/60 dark:border-white/[0.06] flex justify-end">
              <a
                href={`data:image/png;base64,${chart}`}
                download="chart.png"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-semibold hover:shadow-[0_0_16px_rgba(99,102,241,0.4)] transition-all"
              >
                <Download className="w-3.5 h-3.5" /> Download PNG
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
