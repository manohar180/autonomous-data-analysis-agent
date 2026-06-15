import React from "react";

/**
 * Fixed, full-viewport ambient background:
 * bold multi-hue aurora blobs + visible grid + top spotlight + film grain.
 * Sits behind all content (-z-10) and is purely decorative.
 */
export default function AuroraBackground() {
  return (
    <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden bg-[#05070f]">
      {/* Top spotlight cone behind the hero */}
      <div
        className="absolute -top-1/3 left-1/2 -translate-x-1/2 h-[60rem] w-[70rem] rounded-full opacity-70"
        style={{
          background:
            "radial-gradient(closest-side, rgba(45,212,191,0.22), rgba(56,189,248,0.10) 45%, transparent 70%)",
        }}
      />

      {/* Drifting aurora blobs — multi-hue, vivid */}
      <div className="absolute -top-40 -left-32 h-[40rem] w-[40rem] rounded-full bg-teal-400/35 blur-[100px] animate-aurora-1" />
      <div className="absolute top-1/4 -right-32 h-[36rem] w-[36rem] rounded-full bg-cyan-400/30 blur-[110px] animate-aurora-2" />
      <div className="absolute top-1/2 left-1/3 h-[34rem] w-[34rem] rounded-full bg-indigo-500/30 blur-[120px] animate-aurora-1" />
      <div className="absolute -bottom-40 right-1/4 h-[36rem] w-[36rem] rounded-full bg-fuchsia-500/20 blur-[120px] animate-aurora-2" />
      <div className="absolute -bottom-52 -left-20 h-[38rem] w-[38rem] rounded-full bg-emerald-400/25 blur-[120px] animate-aurora-1" />

      {/* Visible perspective grid */}
      <div
        className="absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(148,163,184,0.10) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.10) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
          maskImage: "radial-gradient(ellipse 90% 70% at 50% 0%, #000 35%, transparent 95%)",
          WebkitMaskImage: "radial-gradient(ellipse 90% 70% at 50% 0%, #000 35%, transparent 95%)",
        }}
      />

      {/* Film grain / noise texture for a premium finish */}
      <div
        className="absolute inset-0 opacity-[0.05] mix-blend-overlay"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />

      {/* Vignette to deepen edges */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(2,6,23,0.9)_100%)]" />
    </div>
  );
}
