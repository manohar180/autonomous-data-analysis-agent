import React from "react";

export default function AuroraBackground() {
  return (
    <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden bg-[#f8f8fc] dark:bg-[#07070f] transition-colors duration-500">

      {/* ── Large ambient orbs ── */}
      <div className="absolute -top-40 -left-40 h-[56rem] w-[56rem] rounded-full bg-indigo-400/[0.07] dark:bg-indigo-600/[0.14] blur-[130px] animate-mesh-1" />
      <div className="absolute -top-20 -right-32 h-[45rem] w-[45rem] rounded-full bg-violet-400/[0.05] dark:bg-violet-600/[0.12] blur-[120px] animate-mesh-2" />
      <div className="absolute top-1/2 -translate-y-1/2 left-1/3 h-[40rem] w-[40rem] rounded-full bg-sky-400/[0.04] dark:bg-sky-500/[0.08] blur-[110px] animate-mesh-1" style={{ animationDelay: "-10s" }} />
      <div className="absolute -bottom-40 right-0 h-[48rem] w-[48rem] rounded-full bg-fuchsia-400/[0.05] dark:bg-fuchsia-600/[0.10] blur-[130px] animate-mesh-2" style={{ animationDelay: "-15s" }} />
      <div className="absolute bottom-0 left-1/4 h-[36rem] w-[36rem] rounded-full bg-cyan-400/[0.04] dark:bg-cyan-500/[0.07] blur-[100px] animate-mesh-1" style={{ animationDelay: "-5s" }} />

      {/* ── Top center beam ── */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[280px] bg-gradient-to-b from-indigo-500/[0.09] dark:from-indigo-400/[0.12] via-violet-500/[0.04] dark:via-violet-400/[0.06] to-transparent blur-3xl pointer-events-none" />

      {/* ── Subtle dot-grid pattern ── */}
      <div
        className="absolute inset-0 opacity-[0.4] dark:opacity-[0.18]"
        style={{
          backgroundImage: "radial-gradient(circle, rgba(99,102,241,0.20) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
          maskImage: "radial-gradient(ellipse 85% 65% at 50% 25%, #000 20%, transparent 80%)",
          WebkitMaskImage: "radial-gradient(ellipse 85% 65% at 50% 25%, #000 20%, transparent 80%)",
        }}
      />

      {/* ── Horizontal gradient line near top ── */}
      <div className="absolute top-14 left-0 right-0 h-px bg-gradient-to-r from-transparent via-indigo-400/20 dark:via-indigo-400/15 to-transparent" />

      {/* ── Noise texture overlay ── */}
      <div
        className="absolute inset-0 opacity-[0.018] dark:opacity-[0.03] mix-blend-overlay pointer-events-none"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />

      {/* ── Soft vignette ── */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(248,248,252,0.35)_100%)] dark:bg-[radial-gradient(ellipse_at_center,transparent_50%,rgba(7,7,15,0.70)_100%)]" />
    </div>
  );
}
