import React, { useState } from "react";
import { Download, Maximize2, AlertTriangle, HelpCircle, X } from "lucide-react";

interface AnalysisResultProps {
  narrative: string;
  limitations?: string;
  chart?: string | null;
  followUpQuestions?: string[];
  onFollowUpClick: (question: string) => void;
}

export default function AnalysisResult({
  narrative,
  limitations,
  chart,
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full mt-6">
      {/* Narrative & Text Analysis */}
      <div className={`${chart ? "lg:col-span-7" : "lg:col-span-12"} flex flex-col space-y-6`}>
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-6 backdrop-blur-md">
          <h3 className="text-teal-400 font-semibold text-base mb-4 flex items-center gap-2">
            Analysis Insights
          </h3>
          <div className="prose prose-invert max-w-none">
            {renderMarkdown(narrative)}
          </div>
        </div>

        {limitations && (
          <div className="rounded-2xl border border-amber-500/15 bg-amber-950/10 p-5 backdrop-blur-md">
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
        <div className="lg:col-span-5 flex flex-col space-y-4">
          <div className="group relative rounded-2xl border border-slate-800/80 bg-slate-900/40 p-4 backdrop-blur-md overflow-hidden flex flex-col items-center">
            <div className="w-full flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-slate-400">Generated Visualization</span>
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
          </div>
        </div>
      )}

      {/* Suggested Follow-up Prompts */}
      {followUpQuestions && followUpQuestions.length > 0 && (
        <div className="col-span-1-12 lg:col-span-12 rounded-2xl border border-slate-800/80 bg-slate-900/20 p-5 mt-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-teal-500/80" /> Explore Further
          </h4>
          <div className="flex flex-wrap gap-2.5">
            {followUpQuestions.map((q, idx) => (
              <button
                key={idx}
                onClick={() => onFollowUpClick(q)}
                className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-teal-400/90 text-xs font-medium hover:bg-slate-800 hover:border-teal-500/30 transition-all text-left max-w-full"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Lightbox / Zoom Dialog */}
      {isZoomed && chart && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-sm p-4 animate-fade-in">
          <div className="relative max-w-5xl w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl flex flex-col items-center">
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
