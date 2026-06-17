import React, { useState, useRef } from "react";
import { Upload, AlertCircle, RefreshCw, ArrowRight } from "lucide-react";
import { parseFile, ParsedData } from "@/utils/file_parser";
import { profileData, DataProfile } from "@/utils/profiler";

interface FileUploaderProps {
  onProfileLoaded: (profile: DataProfile, rawData: any[]) => void;
  sandboxReady?: boolean;
  sqliteParser?: (
    bytes: Uint8Array
  ) => Promise<{ records?: any[]; tableName?: string; tables?: string[]; error?: string }>;
}

export default function FileUploader({ onProfileLoaded, sandboxReady, sqliteParser }: FileUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [loadingStep, setLoadingStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    setError(null);
    const extension = file.name.split(".").pop()?.toLowerCase();
    const isSQLite = extension === "db" || extension === "sqlite" || extension === "sqlite3";

    try {
      // SQLite databases are parsed inside the Pyodide sandbox (needs the sqlite3 module)
      if (isSQLite) {
        if (!sqliteParser) {
          throw new Error("SQLite support is unavailable.");
        }

        // parseSQLite waits for the runtime internally — surface that to the user
        setLoadingStep(
          sandboxReady
            ? "Reading SQLite database in the sandbox..."
            : "Warming up the Python sandbox, then reading your database..."
        );
        const buffer = await file.arrayBuffer();
        const result = await sqliteParser(new Uint8Array(buffer));

        if (result.error) {
          throw new Error(result.error);
        }
        const records = result.records || [];
        if (records.length === 0) {
          throw new Error("The selected SQLite table is empty.");
        }

        setLoadingStep("Generating data profile & statistics...");
        const profile = profileData(file.name, file.size, records);
        setLoadingStep(null);
        onProfileLoaded(profile, records);
        return;
      }

      setLoadingStep("Parsing file content client-side...");
      const parsed: ParsedData = await parseFile(file);
      if (parsed.data.length === 0) {
        throw new Error("Dataset is empty. Please upload a file with records.");
      }

      setLoadingStep("Generating data profile & statistics...");
      const profile = profileData(parsed.fileName, parsed.fileSize, parsed.data);

      setLoadingStep(null);
      onProfileLoaded(profile, parsed.data);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to process the file.");
      setLoadingStep(null);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`group relative rounded-2xl p-8 md:p-10 flex flex-col items-center justify-center cursor-pointer transition-all duration-300 overflow-hidden border-2 border-dashed ${
          isDragging
            ? "border-accent bg-accent/5 dark:bg-accent/10 shadow-glow scale-[1.01]"
            : "border-slate-200 dark:border-slate-700/50 bg-white/50 dark:bg-slate-900/30 hover:border-accent/40 dark:hover:border-accent/30 hover:bg-accent/[0.02] dark:hover:bg-accent/5"
        }`}
      >
        {/* Drag glow wash */}
        {isDragging && (
          <div className="absolute inset-0 bg-accent/5 animate-fade-in pointer-events-none" />
        )}

        <input
          type="file"
          ref={fileInputRef}
          onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          accept=".csv,.xlsx,.xls,.json,.db,.sqlite,.sqlite3"
          className="hidden"
        />

        {loadingStep ? (
          <div className="relative flex flex-col items-center space-y-4 py-2">
            <div className="relative">
              <div className="absolute inset-0 rounded-full bg-accent/20 blur-lg animate-glow-pulse" />
              <RefreshCw className="relative w-10 h-10 text-accent animate-spin" />
            </div>
            <p className="text-slate-700 dark:text-slate-200 text-sm font-medium">{loadingStep}</p>
          </div>
        ) : (
          <div className="relative flex flex-col items-center text-center space-y-4">
            <div className="relative animate-float">
              <div className="absolute inset-0 rounded-2xl bg-accent/15 blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <div className="relative p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/50 text-accent group-hover:scale-105 group-hover:shadow-glow transition-all duration-300">
                <Upload className="w-7 h-7" />
              </div>
            </div>
            <div>
              <p className="text-slate-800 dark:text-slate-100 font-display font-semibold text-lg">
                Drop your dataset here
              </p>
              <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
                or <span className="text-accent font-medium">browse</span> to upload
              </p>
            </div>

            {/* File type chips */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {["CSV", "XLSX", "JSON", "SQLite"].map((t) => (
                <span
                  key={t}
                  className="px-2.5 py-1 rounded-lg bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/40 text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400"
                >
                  {t}
                </span>
              ))}
            </div>

            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-500/15 text-xs font-medium">
              <span>🔒</span> 100% local — nothing leaves your browser
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="mt-4 p-4 rounded-xl border border-red-200 dark:border-red-500/25 bg-red-50 dark:bg-red-950/20 flex items-start gap-3 text-red-700 dark:text-red-300 text-sm animate-fade-up backdrop-blur-md">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Error processing file:</span> {error}
          </div>
        </div>
      )}
    </div>
  );
}
