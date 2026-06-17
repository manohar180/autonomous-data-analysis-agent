"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  AlertTriangle,
  Sparkles,
  ArrowUpRight,
  Database,
  TrendingUp,
  Cpu,
  RefreshCw,
  Clock,
  Layers,
  History,
  Trash2,
  CheckCircle2,
  XCircle,
  Undo2,
  Info,
  Sun,
  Moon,
  Zap,
  BarChart3,
  FileText,
  ChevronRight,
  Shield,
  Bot,
  RotateCcw,
  Send,
  Wand2,
  FlaskConical,
  GitBranch,
  Lock,
  Play,
} from "lucide-react";

import FileUploader from "@/components/FileUploader";
import AnalysisResult from "@/components/AnalysisResult";
import CodeViewer from "@/components/CodeViewer";
import AuroraBackground from "@/components/AuroraBackground";

import { usePyodide, PyodideResult } from "@/hooks/usePyodide";
import { profileData, DataProfile } from "@/utils/profiler";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  code?: string;
  stdout?: string;
  stderr?: string;
  traceback?: string | null;
  chart?: string | null;
  chartCaption?: string;
  limitations?: string;
  followUpQuestions?: string[];
  healingAttempts?: number;
  executionTime?: number;
  status?: "success" | "failed";
}

export default function Home() {
  const [step, setStep] = useState<"upload" | "dashboard">("upload");
  const [rawData, setRawData] = useState<any[]>([]);
  const [profile, setProfile] = useState<DataProfile | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [query, setQuery] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeStage, setActiveStage] = useState<string | null>(null);
  const [expandedColumn, setExpandedColumn] = useState<string | null>(null);
  const [apiKeyError, setApiKeyError] = useState<string | null>(null);
  const [activeMessageId, setActiveMessageId] = useState<string | null>(null);
  const [isRestoringState, setIsRestoringState] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  useEffect(() => {
    const saved = localStorage.getItem("theme") as "dark" | "light" | null;
    if (saved) setTheme(saved);
  }, []);

  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
      root.classList.remove("light");
    } else {
      root.classList.add("light");
      root.classList.remove("dark");
    }
    localStorage.setItem("theme", theme);
  }, [theme]);

  const {
    isReady: sandboxReady,
    statusText: sandboxStatus,
    loadDataset,
    runPythonCode,
    parseSQLite,
  } = usePyodide();

  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, activeStage]);

  useEffect(() => {
    if (sandboxReady && rawData.length > 0) {
      loadDataset(rawData).catch(console.error);
    }
  }, [sandboxReady, rawData]);

  const handleProfileLoaded = async (newProfile: DataProfile, data: any[]) => {
    setProfile(newProfile);
    setRawData(data);
    setStep("dashboard");
    setApiKeyError(null);
    setActiveMessageId(null);
    try {
      if (sandboxReady) await loadDataset(data);
    } catch (err) {
      console.error("Failed to load dataset:", err);
    }
  };

  const restoreSandboxState = async (targetMessageId: string | null) => {
    if (!sandboxReady || rawData.length === 0) return;
    setIsRestoringState(true);
    setActiveStage("Resetting python environment...");
    try {
      await loadDataset(rawData);
      const targetIndex = targetMessageId
        ? messages.findIndex((m) => m.id === targetMessageId)
        : messages.length - 1;
      const blocks = messages
        .slice(0, targetIndex + 1)
        .filter((m) => m.role === "assistant" && m.code && m.status === "success")
        .map((m) => m.code as string);
      for (let i = 0; i < blocks.length; i++) {
        setActiveStage(`Restoring step ${i + 1} of ${blocks.length}...`);
        await runPythonCode(blocks[i]);
      }
      setActiveMessageId(targetMessageId);
    } catch (err) {
      console.error("Failed to restore sandbox:", err);
      await loadDataset(rawData);
    } finally {
      setIsRestoringState(false);
      setActiveStage(null);
    }
  };

  const handleSelectHistoryStep = async (msgId: string | null) => {
    if (isAnalyzing || isRestoringState) return;
    await restoreSandboxState(msgId);
  };

  const handleDeleteHistoryStep = async (assistantMsgId: string) => {
    if (isAnalyzing || isRestoringState) return;
    const assistantIdx = messages.findIndex((m) => m.id === assistantMsgId);
    if (assistantIdx === -1) return;
    let updated = [...messages];
    if (assistantIdx > 0 && updated[assistantIdx - 1].role === "user") {
      updated.splice(assistantIdx - 1, 2);
    } else {
      updated.splice(assistantIdx, 1);
    }
    setMessages(updated);
    let newActiveId: string | null = null;
    if (activeMessageId === assistantMsgId) {
      const newIdx = Math.max(0, assistantIdx - 2);
      if (newIdx < updated.length) {
        const p = updated[newIdx];
        newActiveId = p.role === "assistant" ? p.id : (updated[newIdx + 1]?.id || null);
      }
    } else {
      newActiveId = activeMessageId;
    }
    setIsRestoringState(true);
    setActiveStage("Updating python environment...");
    try {
      await loadDataset(rawData);
      const targetIndex = newActiveId
        ? updated.findIndex((m) => m.id === newActiveId)
        : updated.length - 1;
      const blocks = updated
        .slice(0, targetIndex + 1)
        .filter((m) => m.role === "assistant" && m.code && m.status === "success")
        .map((m) => m.code as string);
      for (const block of blocks) await runPythonCode(block);
      setActiveMessageId(newActiveId);
    } catch (err) {
      console.error("Failed to update env:", err);
    } finally {
      setIsRestoringState(false);
      setActiveStage(null);
    }
  };

  const runAnalysisWithHealing = async (
    userQuery: string,
    retryCount = 0,
    historyContext: { role: string; content: string }[] = [],
    errorContext?: { code: string; traceback: string }
  ): Promise<ChatMessage | null> => {
    try {
      setActiveStage(
        retryCount === 0
          ? "Generating AI Python Script..."
          : `Self-healing (Attempt ${retryCount}/3)...`
      );

      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile, query: userQuery, history: historyContext, errorContext }),
      });

      if (!response.ok) {
        const errJson = await response.json();
        if (errJson.error === "API_KEY_MISSING") {
          setApiKeyError(errJson.message);
          throw new Error("API_KEY_MISSING");
        }
        throw new Error(errJson.message || "Failed to contact analysis server");
      }

      const { python_code, narrative, limitations, chart_caption, follow_up_questions } =
        await response.json();

      setActiveStage("Running in Browser Sandbox...");
      const t0 = performance.now();
      const result: PyodideResult = await runPythonCode(python_code);
      const executionTime = performance.now() - t0;

      if (!result.success) {
        if (retryCount < 3) {
          return runAnalysisWithHealing(userQuery, retryCount + 1, historyContext, {
            code: python_code,
            traceback: result.traceback || result.error || "Unknown traceback",
          });
        }
        return {
          id: Math.random().toString(36).substring(7),
          role: "assistant",
          content:
            "I generated code to analyze the dataset, but execution encountered errors that could not be automatically healed in 3 attempts.",
          code: python_code,
          stdout: result.stdout,
          stderr: result.stderr,
          traceback: result.traceback,
          healingAttempts: retryCount,
          executionTime,
          status: "failed",
        };
      }

      let finalNarrative = narrative,
        finalLimitations = limitations,
        finalCaption = chart_caption,
        finalFollowUps = follow_up_questions;

      try {
        setActiveStage("Writing findings from real results...");
        const nr = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "narrate",
            query: userQuery,
            code: python_code,
            stdout: result.stdout,
          }),
        });
        if (nr.ok) {
          const n = await nr.json();
          if (n.narrative) finalNarrative = n.narrative;
          if (n.limitations) finalLimitations = n.limitations;
          if (typeof n.chart_caption === "string") finalCaption = n.chart_caption;
          if (Array.isArray(n.follow_up_questions)) finalFollowUps = n.follow_up_questions;
        }
      } catch (e) {
        console.warn("Narrate phase failed:", e);
      }

      return {
        id: Math.random().toString(36).substring(7),
        role: "assistant",
        content: finalNarrative,
        code: python_code,
        stdout: result.stdout,
        stderr: result.stderr,
        traceback: null,
        chart: result.chart,
        chartCaption: finalCaption,
        limitations: finalLimitations,
        followUpQuestions: finalFollowUps,
        healingAttempts: retryCount,
        executionTime,
        status: "success",
      };
    } catch (error: any) {
      if (error.message === "API_KEY_MISSING") return null;
      throw error;
    }
  };

  const handleSend = async (customQuery?: string) => {
    const text = (customQuery || query).trim();
    if (!text || isAnalyzing || isRestoringState) return;
    if (!sandboxReady) {
      alert("Python sandbox is not ready yet.");
      return;
    }
    setQuery("");
    setIsAnalyzing(true);
    setApiKeyError(null);

    let currentMessages = [...messages];
    if (activeMessageId) {
      const idx = messages.findIndex((m) => m.id === activeMessageId);
      if (idx !== -1) currentMessages = messages.slice(0, idx + 1);
      setActiveMessageId(null);
    }

    const userMsg: ChatMessage = {
      id: Math.random().toString(36).substring(7),
      role: "user",
      content: text,
    };
    const withUser = [...currentMessages, userMsg];
    setMessages(withUser);

    const historyContext = currentMessages.map((m) => ({
      role: m.role,
      content: m.role === "assistant" ? `${m.content}\n\nCode used:\n${m.code}` : m.content,
    }));

    try {
      const msg = await runAnalysisWithHealing(text, 0, historyContext);
      if (msg) setMessages([...withUser, msg]);
    } catch (err: any) {
      setMessages([
        ...withUser,
        {
          id: Math.random().toString(36).substring(7),
          role: "assistant",
          content: `Analysis failed: ${err.message || "Unknown error"}`,
          status: "failed",
        },
      ]);
    } finally {
      setIsAnalyzing(false);
      setActiveStage(null);
    }
  };

  const getActiveIndex = () => {
    if (!activeMessageId) return messages.length - 1;
    const idx = messages.findIndex((m) => m.id === activeMessageId);
    return idx === -1 ? messages.length - 1 : idx;
  };

  const activeIndex = getActiveIndex();
  const visibleMessages = messages.slice(0, activeIndex + 1);

  const timelineSteps = messages.reduce<
    Array<{ id: string; query: string; status?: string; hasCode: boolean }>
  >((acc, m, idx) => {
    if (m.role === "assistant") {
      acc.push({
        id: m.id,
        query: messages[idx - 1]?.content || "Analytical Query",
        status: m.status,
        hasCode: !!m.code,
      });
    }
    return acc;
  }, []);

  const activeTimelineIdx = activeMessageId
    ? timelineSteps.findIndex((s) => s.id === activeMessageId)
    : timelineSteps.length - 1;

  const displayTimelineSteps = [...timelineSteps];
  if (
    isAnalyzing &&
    activeStage &&
    messages.length > 0 &&
    messages[messages.length - 1].role === "user"
  ) {
    displayTimelineSteps.push({
      id: "loading-step",
      query: messages[messages.length - 1].content,
      status: undefined,
      hasCode: false,
    });
  }

  const resetProject = () => {
    setStep("upload");
    setRawData([]);
    setProfile(null);
    setMessages([]);
    setQuery("");
    setActiveMessageId(null);
  };

  const SAMPLE_DATA = [
    { date: "2026-06-01", category: "Electronics", revenue: 15400, units_sold: 220, satisfaction: 4.8 },
    { date: "2026-06-02", category: "Apparel", revenue: 9800, units_sold: 140, satisfaction: 4.2 },
    { date: "2026-06-03", category: "Home & Kitchen", revenue: 21500, units_sold: 310, satisfaction: 4.7 },
    { date: "2026-06-04", category: "Electronics", revenue: 18900, units_sold: 270, satisfaction: 4.5 },
    { date: "2026-06-05", category: "Apparel", revenue: 12400, units_sold: 180, satisfaction: 4.0 },
    { date: "2026-06-06", category: "Home & Kitchen", revenue: 16700, units_sold: 240, satisfaction: 4.3 },
    { date: "2026-06-07", category: "Electronics", revenue: 23000, units_sold: 330, satisfaction: 4.9 },
    { date: "2026-06-08", category: "Apparel", revenue: 10500, units_sold: 150, satisfaction: 4.1 },
    { date: "2026-06-09", category: "Home & Kitchen", revenue: 19800, units_sold: 280, satisfaction: 4.6 },
    { date: "2026-06-10", category: "Electronics", revenue: 29400, units_sold: 420, satisfaction: 4.9 },
    { date: "2026-06-11", category: "Apparel", revenue: 7600, units_sold: 110, satisfaction: 3.8 },
    { date: "2026-06-12", category: "Home & Kitchen", revenue: 22400, units_sold: 320, satisfaction: 4.5 },
  ];

  /* ─────────────────────────────────────────────
     RENDER
  ───────────────────────────────────────────── */
  return (
    <main className="relative flex flex-col min-h-screen text-slate-800 dark:text-slate-100 transition-colors duration-300 overflow-x-hidden">

      {/* ══════════════ HEADER ══════════════ */}
      <header className="sticky top-0 z-40 w-full">
        {/* Glass bar */}
        <div className="border-b border-slate-200/50 dark:border-white/[0.06] bg-white/75 dark:bg-[#07070f]/80 backdrop-blur-xl">
          <div className="max-w-[1700px] mx-auto px-4 md:px-6 h-[56px] flex items-center justify-between gap-4">

            {/* Logo */}
            <div
              onClick={resetProject}
              className="flex items-center gap-2.5 cursor-pointer select-none group shrink-0"
            >
              <div className="relative w-8 h-8">
                <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 opacity-80 group-hover:opacity-100 transition-opacity shadow-[0_0_16px_rgba(99,102,241,0.4)]" />
                <div className="relative flex items-center justify-center h-full">
                  <Zap className="w-4 h-4 text-white" />
                </div>
              </div>
              <span className="font-display font-bold text-[15px] tracking-tight text-slate-900 dark:text-white">
                DataGrade<span className="bg-gradient-to-r from-indigo-500 to-violet-500 bg-clip-text text-transparent">.ai</span>
              </span>
            </div>

            {/* Right controls */}
            <div className="flex items-center gap-2.5">

              {/* Sandbox Status pill */}
              <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-slate-100/80 dark:bg-white/[0.05] border border-slate-200/70 dark:border-white/[0.07]">
                <span className="relative flex h-1.5 w-1.5">
                  {sandboxReady && (
                    <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
                  )}
                  <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${sandboxReady ? "bg-emerald-400" : "bg-amber-400 animate-blink"}`} />
                </span>
                <span className="text-[10px] font-mono font-medium text-slate-500 dark:text-slate-400">
                  {sandboxReady ? "Sandbox Ready" : sandboxStatus}
                </span>
              </div>

              {/* Active dataset badge */}
              {profile && step === "dashboard" && (
                <button
                  onClick={resetProject}
                  title="Change dataset"
                  className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200/60 dark:border-indigo-500/20 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-500/15 transition-all"
                >
                  <FileText className="w-3 h-3" />
                  <span className="max-w-[100px] truncate">{profile.fileName}</span>
                  <span className="text-slate-400 dark:text-slate-600">·</span>
                  <span>{profile.rowCount.toLocaleString()} rows</span>
                </button>
              )}

              {/* Theme toggle */}
              <button
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                className="p-2 rounded-xl bg-slate-100/80 dark:bg-white/[0.05] border border-slate-200/70 dark:border-white/[0.07] text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/[0.09] transition-all"
                title="Toggle theme"
              >
                {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* ══════════════ MAIN ══════════════ */}
      <div className="flex-1 flex flex-col min-h-0">
        {step === "upload" ? (

          /* ══════════════ LANDING PAGE ══════════════ */
          <div className="flex-1 flex flex-col items-center justify-center px-4 py-16 relative">
            <div className="w-full max-w-3xl mx-auto space-y-12">

              {/* ── Hero ── */}
              <div className="text-center space-y-7 animate-fade-up">

                {/* Eyebrow badge */}
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200/50 dark:border-indigo-500/20 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 tracking-wide uppercase">
                  <Sparkles className="w-3 h-3" />
                  AI-Powered · In-Browser · Private
                </div>

                <h1 className="text-[2.75rem] md:text-[3.5rem] lg:text-[4rem] font-display font-bold tracking-tight leading-[1.08] text-slate-900 dark:text-white">
                  Your data, analyzed{" "}
                  <span className="relative inline-block">
                    <span className="text-gradient">instantly</span>
                    {/* underline decoration */}
                    <svg className="absolute -bottom-2 left-0 w-full" viewBox="0 0 200 8" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M2 6 Q 50 1 100 5 Q 150 9 198 4" stroke="url(#ug)" strokeWidth="2.5" strokeLinecap="round" fill="none"/>
                      <defs>
                        <linearGradient id="ug" x1="0" y1="0" x2="200" y2="0" gradientUnits="userSpaceOnUse">
                          <stop stopColor="#6366f1"/>
                          <stop offset="0.5" stopColor="#a855f7"/>
                          <stop offset="1" stopColor="#ec4899"/>
                        </linearGradient>
                      </defs>
                    </svg>
                  </span>
                </h1>

                <p className="text-slate-500 dark:text-slate-400 text-[1.0625rem] max-w-[34rem] mx-auto leading-relaxed">
                  Drop a CSV, Excel, JSON, or SQLite file. Ask questions in plain English. 
                  AI writes & executes Python in a secure browser sandbox — nothing ever leaves your machine.
                </p>

                {/* CTA row */}
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                  <button
                    onClick={() => {
                      const p = profileData("sample_sales.csv", 2048, SAMPLE_DATA);
                      handleProfileLoaded(p, SAMPLE_DATA);
                    }}
                    className="group relative inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-semibold text-sm shadow-[0_4px_20px_rgba(99,102,241,0.35)] hover:shadow-[0_4px_28px_rgba(99,102,241,0.50)] hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 overflow-hidden"
                  >
                    <span className="absolute inset-0 bg-gradient-to-r from-indigo-500 to-violet-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                    <Play className="relative w-4 h-4" />
                    <span className="relative">Try Sample Dataset</span>
                    <ArrowUpRight className="relative w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </button>
                  <span className="text-slate-400 dark:text-slate-600 text-xs font-medium">or upload your own below</span>
                </div>
              </div>

              {/* ── Upload Box ── */}
              <div className="animate-fade-up" style={{ animationDelay: "0.1s" }}>
                <FileUploader
                  onProfileLoaded={handleProfileLoaded}
                  sandboxReady={sandboxReady}
                  sqliteParser={parseSQLite}
                />
              </div>

              {/* ── Feature grid ── */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 stagger" style={{ animationDelay: "0.2s" }}>
                {[
                  { icon: Wand2, label: "AI Code Gen", desc: "Gemini writes Python for you" },
                  { icon: FlaskConical, label: "WASM Sandbox", desc: "Runs 100% in your browser" },
                  { icon: GitBranch, label: "Self-Healing", desc: "Auto-fixes broken code" },
                  { icon: Lock, label: "Private", desc: "Data never leaves your device" },
                ].map((f) => (
                  <div
                    key={f.label}
                    className="group p-4 rounded-2xl bg-white/60 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06] hover:border-indigo-300/50 dark:hover:border-indigo-500/20 hover:bg-white/80 dark:hover:bg-white/[0.05] transition-all duration-300 text-center hover-lift"
                  >
                    <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/15 flex items-center justify-center mx-auto mb-2.5 group-hover:scale-110 transition-transform">
                      <f.icon className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
                    </div>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-0.5">{f.label}</p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-500 leading-relaxed">{f.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

        ) : (

          /* ══════════════ DASHBOARD ══════════════ */
          <div className="flex-1 flex min-h-0 overflow-hidden">

            {/* ── LEFT SIDEBAR: Analysis History ── */}
            <aside className="hidden lg:flex flex-col w-[270px] xl:w-[290px] shrink-0 border-r border-slate-200/50 dark:border-white/[0.05] bg-white/30 dark:bg-white/[0.015] backdrop-blur-sm animate-slide-in-left">

              <div className="px-4 pt-4 pb-3 border-b border-slate-200/50 dark:border-white/[0.05] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center">
                    <History className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" />
                  </div>
                  <span className="text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
                    History
                  </span>
                </div>
                {timelineSteps.length > 0 && (
                  <button
                    onClick={() => {
                      if (confirm("Clear all analysis history?")) {
                        setMessages([]);
                        setActiveMessageId(null);
                        loadDataset(rawData);
                      }
                    }}
                    className="flex items-center gap-1 text-[10px] font-medium text-slate-400 hover:text-red-400 dark:hover:text-red-400 transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" /> Clear
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-1">
                {displayTimelineSteps.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center px-4 py-12">
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-white/[0.04] flex items-center justify-center mb-3">
                      <Clock className="w-5 h-5 text-slate-400 dark:text-slate-600" />
                    </div>
                    <p className="text-xs text-slate-400 dark:text-slate-600 leading-relaxed">
                      Analysis steps appear here as you work.
                    </p>
                  </div>
                ) : (
                  displayTimelineSteps.map((stepItem, idx) => {
                    const isActive =
                      stepItem.id === "loading-step"
                        ? false
                        : activeMessageId
                        ? activeMessageId === stepItem.id
                        : idx === timelineSteps.length - 1;
                    const isFuture = idx > activeTimelineIdx;
                    const isLoading = stepItem.id === "loading-step";

                    return (
                      <div
                        key={stepItem.id}
                        onClick={() => !isLoading && handleSelectHistoryStep(stepItem.id)}
                        className={`group relative p-3 rounded-xl cursor-pointer transition-all duration-200 ${
                          isActive
                            ? "bg-indigo-50 dark:bg-indigo-500/[0.12] border border-indigo-200/70 dark:border-indigo-500/25"
                            : isFuture
                            ? "opacity-35 border border-transparent"
                            : "hover:bg-slate-100/80 dark:hover:bg-white/[0.04] border border-transparent hover:border-slate-200/60 dark:hover:border-white/[0.06]"
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          {/* step number bubble */}
                          <div className={`shrink-0 w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-bold font-mono mt-0.5 transition-all ${
                            isLoading
                              ? "bg-indigo-100 dark:bg-indigo-500/15 text-indigo-500 animate-pulse"
                              : isActive
                              ? "bg-indigo-500 text-white shadow-[0_0_10px_rgba(99,102,241,0.4)]"
                              : stepItem.status === "failed"
                              ? "bg-red-100 dark:bg-red-500/10 text-red-400"
                              : "bg-slate-100 dark:bg-white/[0.06] text-slate-500 group-hover:text-indigo-500"
                          }`}>
                            {isLoading ? "…" : idx + 1}
                          </div>

                          <div className="flex-1 min-w-0">
                            <p
                              className={`text-[12px] font-medium leading-snug truncate ${
                                isActive ? "text-indigo-700 dark:text-indigo-300" : "text-slate-700 dark:text-slate-300"
                              }`}
                              title={stepItem.query}
                            >
                              {stepItem.query}
                            </p>

                            <div className="flex items-center gap-1.5 mt-1.5">
                              {isLoading ? (
                                <span className="flex items-center gap-1 text-[9px] font-mono text-indigo-500 font-semibold animate-pulse">
                                  <RefreshCw className="w-2.5 h-2.5 animate-spin" /> Running...
                                </span>
                              ) : (
                                <>
                                  <span className={`inline-flex items-center gap-0.5 text-[9px] font-mono px-1.5 py-0.5 rounded-md font-semibold ${
                                    stepItem.status === "success"
                                      ? "bg-emerald-100/80 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                      : "bg-red-100/80 dark:bg-red-500/10 text-red-500 dark:text-red-400"
                                  }`}>
                                    {stepItem.status === "success" ? <CheckCircle2 className="w-2.5 h-2.5" /> : <XCircle className="w-2.5 h-2.5" />}
                                    {stepItem.status}
                                  </span>
                                  {stepItem.hasCode && (
                                    <span className="text-[9px] font-mono text-slate-400 dark:text-slate-600 bg-slate-100 dark:bg-white/[0.04] px-1.5 py-0.5 rounded">py</span>
                                  )}
                                </>
                              )}
                            </div>
                          </div>

                          {/* delete btn */}
                          {!isLoading && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                if (confirm("Delete this step?")) handleDeleteHistoryStep(stepItem.id);
                              }}
                              className="shrink-0 p-1 rounded-lg opacity-0 group-hover:opacity-100 text-slate-300 dark:text-slate-700 hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-all"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </aside>

            {/* ── MIDDLE: Chat Workspace ── */}
            <section className="flex-1 min-w-0 flex flex-col overflow-hidden">

              {/* Time-travel banner */}
              {activeMessageId && (
                <div className="px-5 py-2.5 flex items-center justify-between gap-3 bg-amber-50 dark:bg-amber-400/[0.06] border-b border-amber-200/60 dark:border-amber-400/15 animate-fade-in">
                  <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400 text-xs">
                    <Clock className="w-3.5 h-3.5 animate-pulse shrink-0" />
                    <span><strong>Time-Travel Mode</strong> — Sandbox is at Step #{activeTimelineIdx + 1}. New queries will branch from here.</span>
                  </div>
                  <button
                    onClick={() => handleSelectHistoryStep(null)}
                    className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 dark:bg-amber-400/10 border border-amber-200/70 dark:border-amber-400/20 text-amber-700 dark:text-amber-400 text-[10px] font-semibold hover:bg-amber-200 dark:hover:bg-amber-400/15 transition-all"
                  >
                    <Undo2 className="w-3 h-3" /> Return to Latest
                  </button>
                </div>
              )}

              {/* Message stream */}
              <div className="flex-1 overflow-y-auto overflow-x-hidden">
                <div className="max-w-[860px] mx-auto px-4 md:px-6 py-6 space-y-6">

                  {visibleMessages.length === 0 ? (
                    /* Empty state */
                    <div className="min-h-[50vh] flex flex-col items-center justify-center text-center space-y-8 py-10">
                      <div className="relative animate-float">
                        <div className="absolute inset-0 rounded-3xl bg-indigo-400/20 blur-2xl animate-glow-pulse" />
                        <div className="relative p-6 rounded-3xl bg-white dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.07] shadow-soft">
                          <Layers className="w-9 h-9 text-indigo-500 dark:text-indigo-400" />
                        </div>
                      </div>
                      <div className="space-y-2 max-w-[400px] animate-fade-up">
                        <h4 className="text-slate-800 dark:text-slate-100 font-display font-bold text-xl">
                          Ready to analyze
                        </h4>
                        <p className="text-slate-500 dark:text-slate-500 text-sm leading-relaxed">
                          Ask anything about your dataset. The AI will generate, run, and explain Python code — all inside your browser.
                        </p>
                      </div>

                      {profile && (
                        <div className="w-full max-w-lg space-y-2.5">
                          <p className="text-[10px] font-bold text-slate-400 dark:text-slate-600 uppercase tracking-[0.15em]">
                            Suggested queries
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 stagger">
                            {[
                              { emoji: "📊", label: "Statistical summary", query: "Provide a descriptive statistical summary of the main features in the dataset" },
                              { emoji: "🔗", label: "Correlation matrix", query: "Show the correlation matrix of numerical values if any, otherwise list count frequencies" },
                              ...(profile.columns.some((c) => c.type === "numeric")
                                ? [{ emoji: "📈", label: "Distribution plot", query: `Plot a distribution histogram of the column '${profile.columns.find((c) => c.type === "numeric")?.name}'` }]
                                : []),
                              ...(profile.columns.some((c) => c.type === "categorical")
                                ? [{ emoji: "📉", label: "Category chart", query: `Draw a horizontal bar chart showing frequency counts for '${profile.columns.find((c) => c.type === "categorical")?.name}'` }]
                                : []),
                            ].map((s) => (
                              <button
                                key={s.label}
                                onClick={() => handleSend(s.query)}
                                className="group flex items-center gap-2.5 p-3.5 rounded-xl text-left bg-white/60 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06] hover:border-indigo-300/50 dark:hover:border-indigo-500/25 hover:bg-indigo-50/50 dark:hover:bg-indigo-500/[0.06] text-slate-600 dark:text-slate-300 hover:text-indigo-700 dark:hover:text-indigo-300 text-xs font-medium transition-all hover-lift"
                              >
                                <span className="text-base group-hover:scale-110 transition-transform">{s.emoji}</span>
                                {s.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {visibleMessages.map((msg) => {
                        if (msg.role === "user") {
                          return (
                            <div key={msg.id} className="flex justify-end animate-fade-up">
                              <div className="max-w-[78%] px-4 py-3 rounded-2xl rounded-tr-md bg-gradient-to-br from-indigo-600 to-violet-600 text-white text-sm shadow-[0_4px_16px_rgba(99,102,241,0.25)] select-text">
                                {msg.content}
                              </div>
                            </div>
                          );
                        }
                        return (
                          <div key={msg.id} className="space-y-3 animate-fade-up">
                            <AnalysisResult
                              narrative={msg.content}
                              limitations={msg.limitations}
                              chart={msg.chart}
                              chartCaption={msg.chartCaption}
                              followUpQuestions={msg.followUpQuestions}
                              onFollowUpClick={handleSend}
                            />
                            {msg.code && (
                              <CodeViewer
                                code={msg.code}
                                stdout={msg.stdout}
                                stderr={msg.stderr}
                                traceback={msg.traceback}
                                healingAttempts={msg.healingAttempts}
                                executionTime={msg.executionTime}
                              />
                            )}
                          </div>
                        );
                      })}

                      {/* Active stage loader */}
                      {activeStage && (
                        <div className="relative flex items-center gap-3 p-4 rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-slate-200/60 dark:border-white/[0.07] overflow-hidden animate-scale-in">
                          <div className="absolute inset-0 shimmer-bg animate-shimmer opacity-40" />
                          <RefreshCw className="relative w-4 h-4 text-indigo-500 animate-spin shrink-0" />
                          <span className="relative text-xs text-slate-600 dark:text-slate-300 font-mono font-medium">{activeStage}</span>
                          <div className="relative ml-auto flex gap-1">
                            {[0, 0.2, 0.4].map((d) => (
                              <span key={d} className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-blink" style={{ animationDelay: `${d}s` }} />
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>
              </div>

              {/* API error bar */}
              {apiKeyError && (
                <div className="px-6 py-3 border-t border-red-200/60 dark:border-red-500/15 bg-red-50 dark:bg-red-500/[0.06] text-red-600 dark:text-red-400 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{apiKeyError}</span>
                </div>
              )}

              {/* ── Chat Input Bar ── */}
              <div className="border-t border-slate-200/50 dark:border-white/[0.05] bg-white/60 dark:bg-[#07070f]/60 backdrop-blur-xl px-4 md:px-6 py-3.5">
                <div className="max-w-[860px] mx-auto">
                  <form
                    onSubmit={(e) => { e.preventDefault(); handleSend(); }}
                    className="input-glass flex items-center gap-2 p-1.5"
                  >
                    <Sparkles className="w-4 h-4 text-indigo-400/60 ml-2 shrink-0" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={
                        isRestoringState
                          ? "Restoring sandbox state..."
                          : sandboxReady
                          ? "Ask about your data — trends, charts, statistics..."
                          : "Waiting for sandbox to initialize..."
                      }
                      disabled={isAnalyzing || !sandboxReady || isRestoringState}
                      className="flex-1 bg-transparent px-2 py-2 text-sm outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 disabled:opacity-50"
                    />
                    <button
                      type="submit"
                      disabled={isAnalyzing || !query.trim() || !sandboxReady || isRestoringState}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-semibold disabled:opacity-30 hover:shadow-[0_0_16px_rgba(99,102,241,0.4)] hover:scale-[1.02] active:scale-[0.98] transition-all shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Analyze</span>
                    </button>
                  </form>
                  <p className="text-center text-[10px] text-slate-400 dark:text-slate-600 mt-2">
                    AI-generated code runs in a WebAssembly sandbox · data stays in your browser
                  </p>
                </div>
              </div>
            </section>

            {/* ── RIGHT SIDEBAR: Dataset Schema ── */}
            <aside className="hidden xl:flex flex-col w-[270px] 2xl:w-[290px] shrink-0 border-l border-slate-200/50 dark:border-white/[0.05] bg-white/30 dark:bg-white/[0.015] backdrop-blur-sm animate-slide-in-right overflow-y-auto">

              <div className="px-4 pt-4 pb-3 border-b border-slate-200/50 dark:border-white/[0.05] flex items-center gap-2 sticky top-0 bg-white/60 dark:bg-[#07070f]/60 backdrop-blur-lg z-10">
                <div className="w-6 h-6 rounded-lg bg-violet-50 dark:bg-violet-500/10 flex items-center justify-center">
                  <Database className="w-3.5 h-3.5 text-violet-500 dark:text-violet-400" />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
                  Schema
                </span>
              </div>

              {profile && (
                <div className="p-3 space-y-4">
                  {/* Stats row */}
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: "Rows", value: profile.rowCount.toLocaleString(), color: "text-indigo-500 dark:text-indigo-400" },
                      { label: "Cols", value: String(profile.columnCount), color: "text-violet-500 dark:text-violet-400" },
                      { label: "Size", value: `${(profile.fileSize / 1024).toFixed(0)}KB`, color: "text-emerald-500 dark:text-emerald-400" },
                    ].map((s) => (
                      <div key={s.label} className="p-2.5 rounded-xl text-center bg-white/60 dark:bg-white/[0.03] border border-slate-200/50 dark:border-white/[0.05]">
                        <div className={`font-mono font-bold text-sm ${s.color}`}>{s.value}</div>
                        <div className="text-[9px] uppercase tracking-wider text-slate-400 dark:text-slate-600 mt-0.5 font-semibold">{s.label}</div>
                      </div>
                    ))}
                  </div>

                  {/* Column list */}
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-600 px-0.5 flex items-center gap-1.5">
                      <Info className="w-3 h-3 text-indigo-400/70" /> Columns
                    </p>
                    {profile.columns.map((col) => {
                      const isExpanded = expandedColumn === col.name;
                      const typeColor =
                        col.type === "numeric"
                          ? "bg-indigo-50 dark:bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 border-indigo-100 dark:border-indigo-500/15"
                          : col.type === "categorical"
                          ? "bg-violet-50 dark:bg-violet-500/10 text-violet-500 dark:text-violet-400 border-violet-100 dark:border-violet-500/15"
                          : "bg-slate-100 dark:bg-white/[0.04] text-slate-500 dark:text-slate-400 border-slate-200/60 dark:border-white/[0.06]";

                      return (
                        <div
                          key={col.name}
                          className={`rounded-xl overflow-hidden border transition-all duration-200 ${
                            isExpanded
                              ? "border-indigo-200/70 dark:border-indigo-500/20 bg-indigo-50/30 dark:bg-indigo-500/[0.04]"
                              : "border-slate-200/50 dark:border-white/[0.05] bg-white/40 dark:bg-white/[0.02] hover:border-indigo-200/50 dark:hover:border-indigo-500/15"
                          }`}
                        >
                          <button
                            onClick={() => setExpandedColumn(isExpanded ? null : col.name)}
                            className="w-full text-left px-3 py-2.5 flex items-center gap-2 text-xs"
                          >
                            <ChevronRight className={`w-3 h-3 text-slate-400 transition-transform duration-200 shrink-0 ${isExpanded ? "rotate-90 text-indigo-500" : ""}`} />
                            <span className="font-mono font-medium text-slate-700 dark:text-slate-200 truncate flex-1 text-[11px]">
                              {col.name}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              {col.anomalyCount !== undefined && col.anomalyCount > 0 && (
                                <span className="flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded-md bg-amber-50 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/15 text-amber-600 dark:text-amber-400 font-semibold">
                                  <AlertTriangle className="w-2 h-2" />{col.anomalyCount}
                                </span>
                              )}
                              <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded-md border font-semibold ${typeColor}`}>
                                {col.type}
                              </span>
                            </div>
                          </button>

                          {isExpanded && (
                            <div className="px-3 pb-3 pt-0 border-t border-slate-200/50 dark:border-white/[0.05] mt-0 space-y-2.5 animate-fade-in">
                              <div className="grid grid-cols-2 gap-2 pt-2.5">
                                {[
                                  ["Null %", `${(col.nullRate * 100).toFixed(1)}%`],
                                  ["Uniques", String(col.uniqueCount)],
                                  ...(col.type === "numeric"
                                    ? [
                                        ["Mean", col.mean?.toFixed(2) ?? "—"],
                                        ["Range", `${col.min}–${col.max}`],
                                      ]
                                    : []),
                                ].map(([k, v]) => (
                                  <div key={k}>
                                    <p className="text-[9px] text-slate-400 dark:text-slate-600 uppercase tracking-wide font-semibold mb-0.5">{k}</p>
                                    <p className="text-[11px] font-mono text-slate-700 dark:text-slate-300">{v}</p>
                                  </div>
                                ))}
                              </div>

                              {col.uniqueValues.length > 0 && (
                                <div className="space-y-1.5">
                                  <p className="text-[9px] text-slate-400 dark:text-slate-600 uppercase tracking-wide font-semibold">Top Values</p>
                                  {col.uniqueValues.slice(0, 5).map((u, i) => {
                                    const pct = (u.count / profile.rowCount) * 100;
                                    return (
                                      <div key={i}>
                                        <div className="flex justify-between text-[10px] mb-0.5">
                                          <span className="font-mono text-slate-600 dark:text-slate-300 truncate max-w-[65%]">{String(u.value)}</span>
                                          <span className="text-slate-400 dark:text-slate-600 font-mono">{pct.toFixed(0)}%</span>
                                        </div>
                                        <div className="w-full h-1 rounded-full bg-slate-200/80 dark:bg-white/[0.06] overflow-hidden">
                                          <div
                                            className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-violet-400 transition-all duration-500"
                                            style={{ width: `${pct}%` }}
                                          />
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
