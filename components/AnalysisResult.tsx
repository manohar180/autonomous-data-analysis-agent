import React, { useState } from "react";
import { Download, Maximize2, AlertTriangle, HelpCircle, X } from "lucide-react";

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

  // Simple clean markdown parser for beautiful rendering without external dependencies
  const formatBoldCode = (text: string): string => {
    return text
      .replace(/\*\*(.*?)\*\*/g, "<strong class='text-teal-300 font-semibold'>$1</strong>")
      .replace(/\*(.*?)\*/g, "<em class='text-slate-200'>$1</em>")
      .replace(
        /`(.*?)`/g,
        "<code class='px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-teal-400 font-mono text-xs'>$1</code>"
      );
  };

  const renderMarkdown = (text: string) => {
    if (!text) return null;
    return text.split("\n\n").map((para, i) => {
      const trimmed = para.trim();
      if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
        const items = trimmed.split("\n").map((line) => line.trim().replace(/^[-*]\s+/, ""));
        return (
          <ul key={i} className="list-disc pl-5 my-3 space-y-1.5 text-slate-300 text-sm">
            {items.map((item, idx) => (
              <li key={idx} dangerouslySetInnerHTML={{ __html: formatBoldCode(item) }} />
            ))}
          </ul>
        );
      }

      if (/^\d+\.\s+/.test(trimmed)) {
        const items = trimmed.split("\n").map((line) => line.trim().replace(/^\d+\.\s+/, ""));
        return (
          <ol key={i} className="list-decimal pl-5 my-3 space-y-1.5 text-slate-300 text-sm">
            {items.map((item, idx) => (
              <li key={idx} dangerouslySetInnerHTML={{ __html: formatBoldCode(item) }} />
            ))}
          </ol>
        );
      }

      return (
        <p
          key={i}
          className="text-slate-300 text-sm leading-relaxed mb-3.5"
          dangerouslySetInnerHTML={{ __html: formatBoldCode(trimmed) }}
        />
      );
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full mt-6 min-w-0">
      {/* Narrative & Text Analysis */}
      <div className={`${chart ? "lg:col-span-7" : "lg:col-span-12"} min-w-0 flex flex-col space-y-6`}>
        <div className="glass rounded-2xl p-6 animate-fade-up">
          <h3 className="text-base mb-4 flex items-center gap-2 font-display font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-teal-400 shadow-glow" />
            <span className="text-gradient">Analysis Insights</span>
          </h3>
          <div className="prose prose-invert max-w-none break-words">
            {renderMarkdown(narrative)}
          </div>
        </div>

        {limitations && (
          <div className="rounded-2xl border border-amber-500/20 bg-amber-950/10 p-5 backdrop-blur-md animate-fade-up" style={{ animationDelay: "0.08s" }}>
            <h4 className="text-amber-400 font-semibold text-sm mb-2.5 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" /> Data Assumptions & Limitations
            </h4>
            <div className="prose prose-invert max-w-none text-slate-400 text-xs leading-relaxed">
              {renderMarkdown(limitations)}
            </div>
          </div>
        )}
      </div>

      {/* Visualization Panel */}
      {chart && (
        <div className="lg:col-span-5 min-w-0 flex flex-col space-y-4">
          <div className="group relative glass rounded-2xl p-4 overflow-hidden flex flex-col items-center animate-scale-in" style={{ animationDelay: "0.12s" }}>
            {/* Shine sweep on hover */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
              <div className="absolute top-0 left-0 h-full w-1/3 bg-gradient-to-r from-transparent via-white/[0.07] to-transparent opacity-0 group-hover:opacity-100 group-hover:animate-shine" />
            </div>
            <div className="relative w-full flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-glow" />
                Generated Visualization
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsZoomed(true)}
                  className="p-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
                  title="Expand Chart"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
                <a
                  href={`data:image/png;base64,${chart}`}
                  download="analysis_plot.png"
                  className="p-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
                  title="Download Chart"
                >
                  <Download className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {/* Chart Frame */}
            <div className="relative w-full aspect-[4/3] rounded-xl bg-slate-950 border border-slate-900 flex items-center justify-center p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`data:image/png;base64,${chart}`}
                alt="Matplotlib visualization"
                className="max-h-full max-w-full object-contain cursor-zoom-in"
                onClick={() => setIsZoomed(true)}
              />
            </div>

            {/* Plain-English chart caption */}
            {chartCaption && (
              <p className="w-full text-xs text-slate-400 leading-relaxed mt-3 px-1 italic border-t border-slate-800/60 pt-3">
                <span className="text-slate-500 font-semibold not-italic">Figure — </span>
                {chartCaption}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Suggested Follow-up Prompts */}
      {followUpQuestions && followUpQuestions.length > 0 && (
        <div className="lg:col-span-12 glass rounded-2xl p-5 mt-2 animate-fade-up" style={{ animationDelay: "0.16s" }}>
          <h4 className="text-xs font-display font-semibold uppercase tracking-[0.2em] text-slate-300 mb-3 flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-teal-400" /> Explore Further
          </h4>
          <div className="flex flex-wrap gap-2.5 stagger">
            {followUpQuestions.map((q, idx) => (
              <button
                key={idx}
                onClick={() => onFollowUpClick(q)}
                className="group px-3.5 py-2 rounded-xl glass text-teal-300/90 text-xs font-medium hover:text-teal-200 hover:border-teal-500/40 hover-lift hover:shadow-glow text-left max-w-full"
              >
                <span className="text-teal-500/60 group-hover:text-teal-400 mr-1.5">→</span>
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Lightbox / Zoom Dialog */}
      {isZoomed && chart && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-fade-in">
          <div className="relative max-w-5xl w-full glass-strong rounded-3xl p-6 shadow-glow-lg flex flex-col items-center animate-scale-in">
            <button
              onClick={() => setIsZoomed(false)}
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-slate-200 font-semibold text-lg mb-4 self-start">
              Full Size Chart
            </h3>
            <div className="w-full max-h-[75vh] flex items-center justify-center rounded-2xl bg-slate-950/50 p-4 border border-slate-950">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`data:image/png;base64,${chart}`}
                alt="Matplotlib visualization fullsize"
                className="max-h-[70vh] max-w-full object-contain"
              />
            </div>
            <div className="w-full flex justify-end gap-3 mt-4">
              <a
                href={`data:image/png;base64,${chart}`}
                download="analysis_plot.png"
                className="px-4 py-2 rounded-xl bg-teal-500 text-slate-950 hover:bg-teal-400 font-semibold text-sm flex items-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" /> Download Image
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
