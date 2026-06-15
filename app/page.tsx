"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  FileSpreadsheet,
  AlertTriangle,
  Play,
  RotateCcw,
  Sparkles,
  ArrowRight,
  Database,
  Grid,
  TrendingUp,
  Cpu,
  RefreshCw,
  Clock,
  HelpCircle,
  Layers,
} from "lucide-react";

import FileUploader from "@/components/FileUploader";
import AnalysisResult from "@/components/AnalysisResult";
import CodeViewer from "@/components/CodeViewer";

import { usePyodide, PyodideResult } from "@/hooks/usePyodide";
import { DataProfile } from "@/utils/profiler";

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
  
  // Conversation History
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [query, setQuery] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  // Real-time detailed loading stages tracker
  const [activeStage, setActiveStage] = useState<string | null>(null);
  
  // Sidebar UI state
  const [expandedColumn, setExpandedColumn] = useState<string | null>(null);
  const [apiKeyError, setApiKeyError] = useState<string | null>(null);

  const { isReady: sandboxReady, statusText: sandboxStatus, error: sandboxError, loadDataset, runPythonCode, parseSQLite } = usePyodide();
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll chats
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, activeStage]);

  // Load dataset into Sandbox as soon as the sandbox is ready and raw data is present
  useEffect(() => {
    if (sandboxReady && rawData.length > 0) {
      loadDataset(rawData).catch((err) => {
        console.error("Error loading data into sandbox on init:", err);
      });
    }
  }, [sandboxReady, rawData]);

  const handleProfileLoaded = async (newProfile: DataProfile, data: any[]) => {
    setProfile(newProfile);
    setRawData(data);
    setStep("dashboard");
    setApiKeyError(null);

    // Warm-up and load data inside Pyodide WebWorker
    try {
      if (sandboxReady) {
        await loadDataset(data);
      }
    } catch (err) {
      console.error("Failed to load dataset inside worker:", err);
    }
  };

  // Step A-D Self-Healing Execution Loop
  const runAnalysisWithHealing = async (
    userQuery: string,
    retryCount: number = 0,
    historyContext: { role: string; content: string }[] = [],
    errorContext?: { code: string; traceback: string }
  ): Promise<ChatMessage | null> => {
    try {
      // Step A: Fetch Payload from api route
      if (retryCount === 0) {
        setActiveStage("Generating AI Python Script...");
      } else {
        setActiveStage(`Correcting Python Exception (Healing Round ${retryCount}/3)...`);
      }

      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile,
          query: userQuery,
          history: historyContext,
          errorContext,
        }),
      });

      if (!response.ok) {
        const errJson = await response.json();
        if (errJson.error === "API_KEY_MISSING") {
          setApiKeyError(errJson.message);
          throw new Error("API_KEY_MISSING");
        }
        throw new Error(errJson.message || "Failed to contact analysis server");
      }

      const payload = await response.json();
      const { python_code, narrative, limitations, chart_caption, follow_up_questions } = payload;

      // Step B: Pass code to Pyodide worker
      setActiveStage(`Running in Browser Sandbox...`);
      const startTime = performance.now();
      const sandboxResult: PyodideResult = await runPythonCode(python_code);
      const endTime = performance.now();
      const executionTime = endTime - startTime;

      // Step C & D: If execution fails, catch exception & recurse to heal
      if (!sandboxResult.success) {
        console.warn(`Execution failed (Attempt ${retryCount + 1}):`, sandboxResult.error);

        if (retryCount < 3) {
          // Trigger self-healing recursion
          return await runAnalysisWithHealing(
            userQuery,
            retryCount + 1,
            historyContext,
            { code: python_code, traceback: sandboxResult.traceback || sandboxResult.error || "Unknown traceback" }
          );
        } else {
          // Max healing rounds reached, return failed block details
          return {
            id: Math.random().toString(36).substring(7),
            role: "assistant",
            content: "I generated code to analyze the dataset, but execution encountered errors that could not be automatically healed in 3 attempts.",
            code: python_code,
            stdout: sandboxResult.stdout,
            stderr: sandboxResult.stderr,
            traceback: sandboxResult.traceback,
            healingAttempts: retryCount,
            executionTime,
            status: "failed",
          };
        }
      }

      // Step E: Phase-2 narrate — rewrite the findings from the REAL stdout so the
      // narrative/caption can never contradict the actual chart & numbers. The
      // provisional phase-1 narrative is used only if this call fails.
      let finalNarrative = narrative;
      let finalLimitations = limitations;
      let finalCaption = chart_caption;
      let finalFollowUps = follow_up_questions;

      try {
        setActiveStage("Writing findings from real results...");
        const narrateRes = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "narrate",
            query: userQuery,
            code: python_code,
            stdout: sandboxResult.stdout,
          }),
        });
        if (narrateRes.ok) {
          const n = await narrateRes.json();
          if (n.narrative) finalNarrative = n.narrative;
          if (n.limitations) finalLimitations = n.limitations;
          if (typeof n.chart_caption === "string") finalCaption = n.chart_caption;
          if (Array.isArray(n.follow_up_questions)) finalFollowUps = n.follow_up_questions;
        }
      } catch (e) {
        console.warn("Narrate phase failed, using provisional narrative:", e);
      }

      // Success!
      return {
        id: Math.random().toString(36).substring(7),
        role: "assistant",
        content: finalNarrative,
        code: python_code,
        stdout: sandboxResult.stdout,
        stderr: sandboxResult.stderr,
        traceback: null,
        chart: sandboxResult.chart,
        chartCaption: finalCaption,
        limitations: finalLimitations,
        followUpQuestions: finalFollowUps,
        healingAttempts: retryCount,
        executionTime,
        status: "success",
      };
    } catch (error: any) {
      if (error.message === "API_KEY_MISSING") {
        return null;
      }
      throw error;
    }
  };

  const handleSend = async (customQuery?: string) => {
    const textToSend = (customQuery || query).trim();
    if (!textToSend || isAnalyzing) return;

    if (!sandboxReady) {
      alert("Python sandbox is not fully loaded. Please wait for the WebAssembly runtime.");
      return;
    }

    setQuery("");
    setIsAnalyzing(true);
    setApiKeyError(null);

    // Add user message to log stream
    const userMsg: ChatMessage = {
      id: Math.random().toString(36).substring(7),
      role: "user",
      content: textToSend,
    };
    setMessages((prev) => [...prev, userMsg]);

    // Build history context for LLM window
    const historyContext = messages.map((m) => ({
      role: m.role,
      content: m.role === "assistant" ? `${m.content}\n\nCode used:\n${m.code}` : m.content,
    }));

    try {
      const assistantMsg = await runAnalysisWithHealing(textToSend, 0, historyContext);
      if (assistantMsg) {
        setMessages((prev) => [...prev, assistantMsg]);
      }
    } catch (err: any) {
      console.error(err);
      setMessages((prev) => [
        ...prev,
        {
          id: Math.random().toString(36).substring(7),
          role: "assistant",
          content: `Analysis pipeline failed: ${err.message || "An unknown error occurred during code generation."}`,
          status: "failed",
        },
      ]);
    } finally {
      setIsAnalyzing(false);
      setActiveStage(null);
    }
  };

  const resetProject = () => {
    setStep("upload");
    setRawData([]);
    setProfile(null);
    setMessages([]);
    setQuery("");
  };

  return (
    <main className="flex flex-col min-h-screen">
      {/* Navbar */}
      <header className="glass border-b border-white/[0.06] sticky top-0 z-40 px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3 animate-fade-in">
          <div className="relative">
            <div className="absolute inset-0 rounded-xl bg-teal-400/40 blur-md animate-glow-pulse" />
            <div className="relative p-2 rounded-xl bg-gradient-to-tr from-teal-500 via-emerald-400 to-cyan-400 text-slate-950 shadow-glow">
              <Cpu className="w-5 h-5" />
            </div>
          </div>
          <div>
            <h1 className="text-sm font-display font-bold tracking-wide flex items-center gap-1.5">
              <span className="text-gradient">ANTIGRAVITY</span>
              <span className="text-slate-400 font-normal">Data Agent</span>
            </h1>
            <p className="text-[10px] text-slate-500 font-mono tracking-[0.2em] uppercase">
              Isolated WebWorker Sandbox
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Sandbox Status Badge */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full glass text-xs hover-lift">
            <span className="relative flex h-2 w-2">
              {sandboxReady && (
                <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
              )}
              <span
                className={`relative inline-flex rounded-full h-2 w-2 ${
                  sandboxReady ? "bg-emerald-400" : "bg-amber-400 animate-blink"
                }`}
              />
            </span>
            <span className="font-mono text-slate-300 text-[10px]">
              {sandboxReady ? "Pyodide WASM Warm" : sandboxStatus}
            </span>
          </div>

          {step === "dashboard" && (
            <button
              onClick={resetProject}
              className="px-3 py-1.5 rounded-lg glass hover:border-teal-500/30 text-slate-300 hover:text-teal-300 text-xs font-semibold flex items-center gap-1.5 hover-lift"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          )}
        </div>
      </header>

      {/* Main Container */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 max-w-[1400px] w-full mx-auto">
        {step === "upload" ? (
          <div className="w-full flex flex-col items-center justify-center space-y-9 py-10">
            <div className="text-center space-y-4 max-w-2xl animate-fade-up">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full glass text-[11px] font-mono text-teal-300/90 mb-1 animate-float-slow">
                <Sparkles className="w-3.5 h-3.5" />
                Drop a CSV. Ask a question. Get the full analysis.
              </div>
              <div className="relative">
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-48 w-[34rem] max-w-full rounded-full bg-teal-400/20 blur-[80px] -z-10" />
                <h2 className="relative text-5xl md:text-6xl font-display font-bold tracking-tight leading-[1.05]">
                  <span className="text-gradient drop-shadow-[0_0_30px_rgba(45,212,191,0.25)]">Autonomous</span>
                  <br />
                  <span className="text-slate-100">Data Analysis Agent</span>
                </h2>
              </div>
              <p className="text-slate-400 text-sm md:text-base max-w-xl mx-auto leading-relaxed">
                Drop your dataset below. The agent profiles it locally, spins up a client-side
                WebAssembly Python runtime, writes and self-heals its own code, and returns
                insights with visualizations — no SQL or Python required.
              </p>

              {/* Feature pills */}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2 stagger">
                {[
                  { icon: Database, label: "CSV · Excel · JSON · SQLite" },
                  { icon: Cpu, label: "In-browser Python sandbox" },
                  { icon: RefreshCw, label: "Self-healing code loop" },
                  { icon: TrendingUp, label: "Auto visualizations" },
                ].map((f) => (
                  <span
                    key={f.label}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full glass text-[11px] text-slate-300 hover-lift hover:text-teal-300 hover:border-teal-500/30"
                  >
                    <f.icon className="w-3.5 h-3.5 text-teal-400" />
                    {f.label}
                  </span>
                ))}
              </div>
            </div>
            <div className="w-full animate-scale-in" style={{ animationDelay: "0.15s" }}>
              <FileUploader
                onProfileLoaded={handleProfileLoaded}
                sandboxReady={sandboxReady}
                sqliteParser={parseSQLite}
              />
            </div>
          </div>
        ) : (
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch flex-1">
            {/* Sidebar Data Profile Panel */}
            <aside className="lg:col-span-3 glass rounded-2xl p-5 flex flex-col space-y-5 h-[calc(100vh-140px)] overflow-y-auto animate-fade-up">
              <div className="flex items-center gap-2 border-b border-white/[0.06] pb-3">
                <Database className="w-4 h-4 text-teal-400" />
                <h3 className="text-xs font-display font-semibold uppercase tracking-wider text-slate-300">
                  Dataset Schema
                </h3>
              </div>

              {profile && (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-2 stagger">
                    {[
                      { label: "Records", value: profile.rowCount.toLocaleString() },
                      { label: "Columns", value: String(profile.columnCount) },
                      { label: "Size", value: `${(profile.fileSize / 1024).toFixed(0)}KB` },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="p-2.5 rounded-xl glass text-center hover-lift hover:border-teal-500/30"
                      >
                        <div className="font-mono font-bold text-sm text-teal-300">{stat.value}</div>
                        <div className="text-[9px] uppercase tracking-wider text-slate-500 mt-0.5">
                          {stat.label}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block px-1">
                      Columns Profiler
                    </span>
                    <div className="space-y-1.5">
                      {profile.columns.map((col) => {
                        const isExpanded = expandedColumn === col.name;
                        return (
                          <div
                            key={col.name}
                            className={`rounded-xl glass overflow-hidden transition-all duration-300 ${
                              isExpanded ? "border-teal-500/30 shadow-glow" : "hover:border-teal-500/20"
                            }`}
                          >
                            <button
                              onClick={() => setExpandedColumn(isExpanded ? null : col.name)}
                              className="w-full text-left px-3.5 py-2.5 flex items-center justify-between text-xs transition-colors"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono font-semibold text-slate-200 truncate">
                                  {col.name}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {col.anomalyCount !== undefined && col.anomalyCount > 0 && (
                                  <span
                                    className="flex items-center gap-1 text-[9px] font-mono px-1.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 font-semibold"
                                    title={`${col.anomalyCount} outlier value(s) detected (IQR method)`}
                                  >
                                    <AlertTriangle className="w-2.5 h-2.5" />
                                    {col.anomalyCount}
                                  </span>
                                )}
                                <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-slate-900 border border-slate-800 text-teal-400 uppercase font-semibold">
                                  {col.type}
                                </span>
                              </div>
                            </button>

                            {isExpanded && (
                              <div className="px-3.5 pb-3.5 pt-1.5 border-t border-white/[0.06] space-y-3.5 text-xs text-slate-400 bg-slate-950/30 animate-fade-in">
                                <div className="grid grid-cols-2 gap-2 text-[10px]">
                                  <div>
                                    <span className="block text-slate-500">Null Rate</span>
                                    <span className="font-mono text-slate-300">
                                      {(col.nullRate * 100).toFixed(1)}%
                                    </span>
                                  </div>
                                  <div>
                                    <span className="block text-slate-500">Uniques</span>
                                    <span className="font-mono text-slate-300">
                                      {col.uniqueCount}
                                    </span>
                                  </div>
                                  {col.type === "numeric" && (
                                    <>
                                      <div>
                                        <span className="block text-slate-500">Mean</span>
                                        <span className="font-mono text-slate-300">
                                          {col.mean?.toFixed(2)}
                                        </span>
                                      </div>
                                      <div>
                                        <span className="block text-slate-500">Range</span>
                                        <span className="font-mono text-slate-300">
                                          {col.min} - {col.max}
                                        </span>
                                      </div>
                                      {col.anomalyCount !== undefined && (
                                        <div className="col-span-2">
                                          <span className="block text-slate-500">Anomalies (IQR)</span>
                                          <span
                                            className={`font-mono ${
                                              col.anomalyCount > 0 ? "text-amber-400" : "text-slate-300"
                                            }`}
                                          >
                                            {col.anomalyCount} outliers
                                            {col.anomalyCount > 0 && col.anomalyRate !== undefined
                                              ? ` (${(col.anomalyRate * 100).toFixed(1)}%)`
                                              : ""}
                                          </span>
                                        </div>
                                      )}
                                    </>
                                  )}
                                </div>

                                {col.uniqueValues.length > 0 && (
                                  <div className="space-y-1">
                                    <span className="block text-[9px] text-slate-500 font-bold uppercase tracking-wider">
                                      Distribution Sample
                                    </span>
                                    <div className="space-y-1">
                                      {col.uniqueValues.slice(0, 5).map((u, i) => {
                                        const percentage = (u.count / profile.rowCount) * 100;
                                        return (
                                          <div key={i} className="space-y-0.5">
                                            <div className="flex justify-between text-[10px] text-slate-300">
                                              <span className="truncate max-w-[70%] font-mono">
                                                {String(u.value)}
                                              </span>
                                              <span className="font-mono text-[9px] text-slate-500">
                                                {percentage.toFixed(0)}%
                                              </span>
                                            </div>
                                            <div className="w-full h-1 bg-slate-900 rounded-full overflow-hidden">
                                              <div
                                                className="h-full bg-teal-500/80 rounded-full"
                                                style={{ width: `${percentage}%` }}
                                              ></div>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </aside>

            {/* Chat Workspace Area */}
            <section className="lg:col-span-9 min-w-0 flex flex-col h-[calc(100vh-140px)] glass rounded-2xl overflow-hidden animate-fade-up" style={{ animationDelay: "0.08s" }}>
              {/* Chat Stream */}
              <div className="flex-1 overflow-y-auto overflow-x-hidden p-6 space-y-6">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center space-y-6 py-20 px-4">
                    <div className="relative animate-float">
                      <div className="absolute inset-0 rounded-3xl bg-teal-400/30 blur-xl animate-glow-pulse" />
                      <div className="relative p-5 rounded-3xl glass-strong text-teal-300">
                        <Layers className="w-9 h-9" />
                      </div>
                    </div>
                    <div className="space-y-2 max-w-md animate-fade-up">
                      <h4 className="text-slate-100 font-display font-semibold text-xl">
                        Ready for analysis
                      </h4>
                      <p className="text-slate-400 text-sm leading-relaxed">
                        Type an instruction below. The agent formulates queries, executes computations inside the sandbox, and renders insights with visualizations.
                      </p>
                    </div>

                    {/* Pre-canned Suggestions */}
                    {profile && (
                      <div className="flex flex-col gap-2.5 max-w-lg w-full">
                        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em] block">
                          Suggested Analytical Queries
                        </span>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 stagger">
                          <button
                            onClick={() => handleSend("Provide a descriptive statistical summary of the main features in the dataset")}
                            className="group p-3.5 text-left rounded-xl glass hover:border-teal-500/40 text-slate-200 hover:text-teal-300 text-xs hover-lift hover:shadow-glow"
                          >
                            <span className="text-base mr-1.5 inline-block group-hover:scale-110 transition-transform">📈</span> Basic statistics summary
                          </button>
                          <button
                            onClick={() => handleSend(`Show the correlation matrix of numerical values if any, otherwise list count frequencies`)}
                            className="group p-3.5 text-left rounded-xl glass hover:border-teal-500/40 text-slate-200 hover:text-teal-300 text-xs hover-lift hover:shadow-glow"
                          >
                            <span className="text-base mr-1.5 inline-block group-hover:scale-110 transition-transform">🔗</span> Matrix correlation map
                          </button>
                          {profile.columns.some((c) => c.type === "numeric") && (
                            <button
                              onClick={() => {
                                const numCol = profile.columns.find((c) => c.type === "numeric")?.name;
                                handleSend(`Plot a distribution histogram of the column '${numCol}'`);
                              }}
                              className="group p-3.5 text-left rounded-xl glass hover:border-teal-500/40 text-slate-200 hover:text-teal-300 text-xs hover-lift hover:shadow-glow"
                            >
                              <span className="text-base mr-1.5 inline-block group-hover:scale-110 transition-transform">📊</span> Distribution Histogram plot
                            </button>
                          )}
                          {profile.columns.some((c) => c.type === "categorical") && (
                            <button
                              onClick={() => {
                                const catCol = profile.columns.find((c) => c.type === "categorical")?.name;
                                handleSend(`Draw a clean horizontal bar chart showing frequency counts for '${catCol}'`);
                              }}
                              className="group p-3.5 text-left rounded-xl glass hover:border-teal-500/40 text-slate-200 hover:text-teal-300 text-xs hover-lift hover:shadow-glow"
                            >
                              <span className="text-base mr-1.5 inline-block group-hover:scale-110 transition-transform">📉</span> Categorical value charts
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-6">
                    {messages.map((msg) => {
                      if (msg.role === "user") {
                        return (
                          <div key={msg.id} className="flex justify-end animate-fade-up">
                            <div className="max-w-[70%] bg-gradient-to-br from-teal-500/20 to-cyan-500/10 border border-teal-500/30 px-4.5 py-3 rounded-2xl rounded-tr-md text-slate-100 text-sm shadow-glow">
                              {msg.content}
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div key={msg.id} className="space-y-4 animate-fade-up">
                          {/* Narrative output */}
                          <AnalysisResult
                            narrative={msg.content}
                            limitations={msg.limitations}
                            chart={msg.chart}
                            chartCaption={msg.chartCaption}
                            followUpQuestions={msg.followUpQuestions}
                            onFollowUpClick={handleSend}
                          />

                          {/* Code Execution Panel */}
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

                    {/* Granular process state indicators */}
                    {activeStage && (
                      <div className="relative flex items-center gap-3 glass rounded-xl p-4 overflow-hidden animate-scale-in">
                        <div className="absolute inset-0 shimmer-bg animate-shimmer opacity-50" />
                        <span className="relative flex h-4 w-4 items-center justify-center">
                          <RefreshCw className="w-4 h-4 text-teal-400 animate-spin" />
                        </span>
                        <span className="relative text-xs text-slate-200 font-medium font-mono">{activeStage}</span>
                        <span className="relative ml-auto flex gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-blink" style={{ animationDelay: "0s" }} />
                          <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-blink" style={{ animationDelay: "0.2s" }} />
                          <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-blink" style={{ animationDelay: "0.4s" }} />
                        </span>
                      </div>
                    )}
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* API Error Messages */}
              {apiKeyError && (
                <div className="px-6 py-3 border-t border-red-500/20 bg-red-950/10 text-red-300 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
                  <span>{apiKeyError}</span>
                </div>
              )}

              {/* Chat Input Console */}
              <div className="p-4 border-t border-white/[0.06] bg-slate-950/40">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                  className="relative flex items-center glass-strong rounded-2xl focus-within:border-teal-500/50 focus-within:shadow-glow transition-all p-1.5"
                >
                  <Sparkles className="w-4 h-4 text-teal-400/70 ml-3 shrink-0" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={
                      sandboxReady
                        ? "Ask about trends, plot charts, make calculations..."
                        : "Waiting for WASM sandbox initialization..."
                    }
                    disabled={isAnalyzing || !sandboxReady}
                    className="flex-1 bg-transparent px-3 py-2.5 text-sm outline-none text-slate-200 placeholder:text-slate-500 disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={isAnalyzing || !query.trim() || !sandboxReady}
                    className="group relative p-3.5 rounded-xl bg-gradient-to-tr from-teal-500 to-cyan-400 text-slate-950 hover:shadow-glow-lg disabled:opacity-40 disabled:shadow-none transition-all shrink-0 active:scale-95"
                  >
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                </form>
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
