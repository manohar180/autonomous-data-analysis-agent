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

  const { isReady: sandboxReady, statusText: sandboxStatus, error: sandboxError, loadDataset, runPythonCode } = usePyodide();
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
      const { python_code, narrative, limitations, follow_up_questions } = payload;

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

      // Success!
      return {
        id: Math.random().toString(36).substring(7),
        role: "assistant",
        content: narrative,
        code: python_code,
        stdout: sandboxResult.stdout,
        stderr: sandboxResult.stderr,
        traceback: null,
        chart: sandboxResult.chart,
        limitations,
        followUpQuestions: follow_up_questions,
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
      <header className="border-b border-slate-900 bg-slate-950/80 backdrop-blur-md sticky top-0 z-40 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-gradient-to-tr from-teal-500 to-emerald-400 text-slate-950 font-bold">
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-wide text-slate-100 flex items-center gap-1.5">
              ANTIGRAVITY <span className="text-teal-400 font-normal">Data Agent</span>
            </h1>
            <p className="text-[10px] text-slate-400 font-mono tracking-wider uppercase">
              Isolated WebWorker Sandbox
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {/* Sandbox Status Badge */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900 border border-slate-800 text-xs">
            <span className={`w-2 h-2 rounded-full ${sandboxReady ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`}></span>
            <span className="font-mono text-slate-300 text-[10px]">
              {sandboxReady ? "Pyodide WASM Warm" : sandboxStatus}
            </span>
          </div>

          {step === "dashboard" && (
            <button
              onClick={resetProject}
              className="px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-slate-100 text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          )}
        </div>
      </header>

      {/* Main Container */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 max-w-[1400px] w-full mx-auto">
        {step === "upload" ? (
          <div className="w-full flex flex-col items-center justify-center space-y-8 py-10">
            <div className="text-center space-y-3 max-w-xl">
              <h2 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-teal-200 via-slate-100 to-teal-100">
                Autonomous Data Analysis Agent
              </h2>
              <p className="text-slate-400 text-sm">
                Drop your datasets below. The agent profiles structure locally, spins up a client-side WebAssembly Python compiler, and outputs insights with visualizations.
              </p>
            </div>
            <FileUploader onProfileLoaded={handleProfileLoaded} />
          </div>
        ) : (
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch flex-1">
            {/* Sidebar Data Profile Panel */}
            <aside className="lg:col-span-3 border border-slate-900 bg-slate-950/40 rounded-2xl p-5 backdrop-blur-md flex flex-col space-y-5 h-[calc(100vh-140px)] overflow-y-auto">
              <div className="flex items-center gap-2 border-b border-slate-900 pb-3">
                <Database className="w-4 h-4 text-teal-400" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Dataset Schema
                </h3>
              </div>

              {profile && (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-slate-900/50 border border-slate-850 space-y-2 text-xs">
                    <div className="flex justify-between text-slate-400">
                      <span>Records</span>
                      <span className="font-mono font-semibold text-slate-200">
                        {profile.rowCount.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>Dimensions</span>
                      <span className="font-mono font-semibold text-slate-200">
                        {profile.columnCount} columns
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>Filesize</span>
                      <span className="font-mono font-semibold text-slate-200">
                        {(profile.fileSize / 1024).toFixed(1)} KB
                      </span>
                    </div>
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
                            className="rounded-xl border border-slate-900 bg-slate-950/20 hover:border-slate-800 transition-colors overflow-hidden"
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
                              <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-slate-900 border border-slate-800 text-teal-400 uppercase font-semibold">
                                {col.type}
                              </span>
                            </button>

                            {isExpanded && (
                              <div className="px-3.5 pb-3.5 pt-1.5 border-t border-slate-900 space-y-3.5 text-xs text-slate-400 bg-slate-950/40">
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
            <section className="lg:col-span-9 flex flex-col h-[calc(100vh-140px)] border border-slate-900 bg-slate-950/20 rounded-2xl overflow-hidden backdrop-blur-md">
              {/* Chat Stream */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center space-y-6 py-20 px-4">
                    <div className="p-4 rounded-3xl bg-slate-900/50 border border-slate-850 text-teal-400">
                      <Layers className="w-8 h-8 animate-pulse" />
                    </div>
                    <div className="space-y-2 max-w-md">
                      <h4 className="text-slate-200 font-semibold text-lg">
                        Ready for analysis
                      </h4>
                      <p className="text-slate-400 text-sm">
                        Type an instruction in the chat below. The agent will formulate queries, execute computations inside the Sandbox, and render outputs.
                      </p>
                    </div>

                    {/* Pre-canned Suggestions */}
                    {profile && (
                      <div className="flex flex-col gap-2 max-w-lg w-full">
                        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                          Suggested Analytical Queries
                        </span>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          <button
                            onClick={() => handleSend("Provide a descriptive statistical summary of the main features in the dataset")}
                            className="p-3 text-left rounded-xl bg-slate-900 border border-slate-850 hover:border-teal-500/30 text-teal-400/90 hover:bg-slate-850 text-xs transition-colors"
                          >
                            📈 Basic statistics summary
                          </button>
                          <button
                            onClick={() => handleSend(`Show the correlation matrix of numerical values if any, otherwise list count frequencies`)}
                            className="p-3 text-left rounded-xl bg-slate-900 border border-slate-850 hover:border-teal-500/30 text-teal-400/90 hover:bg-slate-850 text-xs transition-colors"
                          >
                            🔗 Matrix correlation map
                          </button>
                          {profile.columns.some((c) => c.type === "numeric") && (
                            <button
                              onClick={() => {
                                const numCol = profile.columns.find((c) => c.type === "numeric")?.name;
                                handleSend(`Plot a distribution histogram of the column '${numCol}'`);
                              }}
                              className="p-3 text-left rounded-xl bg-slate-900 border border-slate-850 hover:border-teal-500/30 text-teal-400/90 hover:bg-slate-850 text-xs transition-colors"
                            >
                              📊 Distribution Histogram plot
                            </button>
                          )}
                          {profile.columns.some((c) => c.type === "categorical") && (
                            <button
                              onClick={() => {
                                const catCol = profile.columns.find((c) => c.type === "categorical")?.name;
                                handleSend(`Draw a clean horizontal bar chart showing frequency counts for '${catCol}'`);
                              }}
                              className="p-3 text-left rounded-xl bg-slate-900 border border-slate-850 hover:border-teal-500/30 text-teal-400/90 hover:bg-slate-850 text-xs transition-colors"
                            >
                              📉 Categorical value charts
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
                          <div key={msg.id} className="flex justify-end">
                            <div className="max-w-[70%] bg-teal-500/10 border border-teal-500/25 px-4.5 py-3 rounded-2xl rounded-tr-none text-slate-100 text-sm">
                              {msg.content}
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div key={msg.id} className="space-y-4">
                          {/* Narrative output */}
                          <AnalysisResult
                            narrative={msg.content}
                            limitations={msg.limitations}
                            chart={msg.chart}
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
                      <div className="flex items-center gap-3 bg-slate-900/30 border border-slate-900 rounded-xl p-4 animate-pulse">
                        <RefreshCw className="w-4 h-4 text-teal-400 animate-spin" />
                        <span className="text-xs text-slate-300 font-medium font-mono">{activeStage}</span>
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
              <div className="p-4 border-t border-slate-900 bg-slate-950/50">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                  className="relative flex items-center bg-slate-900 border border-slate-800 rounded-2xl focus-within:border-teal-500/50 focus-within:ring-2 focus-within:ring-teal-500/5 transition-all p-1.5"
                >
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
                    className="flex-1 bg-transparent px-4 py-2.5 text-sm outline-none text-slate-200 disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={isAnalyzing || !query.trim() || !sandboxReady}
                    className="p-3.5 rounded-xl bg-teal-500 text-slate-950 hover:bg-teal-400 disabled:opacity-40 disabled:hover:bg-teal-500 transition-colors shrink-0"
                  >
                    <ArrowRight className="w-4 h-4" />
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
