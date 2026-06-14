import React, { useState, useRef } from "react";
import { Upload, AlertCircle, RefreshCw } from "lucide-react";
import { parseFile, ParsedData } from "@/utils/file_parser";
import { profileData, DataProfile } from "@/utils/profiler";

interface FileUploaderProps {
  onProfileLoaded: (profile: DataProfile, rawData: any[]) => void;
}

export default function FileUploader({ onProfileLoaded }: FileUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [loadingStep, setLoadingStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    setError(null);
    setLoadingStep("Parsing file content client-side...");
    try {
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
        className={`border-2 border-dashed rounded-2xl p-10 flex flex-col items-center justify-center cursor-pointer transition-all duration-300 ${
          isDragging
            ? "border-teal-500 bg-teal-500/10 shadow-lg shadow-teal-500/10 scale-[1.01]"
            : "border-slate-800 bg-slate-900/40 hover:border-slate-700 hover:bg-slate-900/60"
        }`}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          accept=".csv,.xlsx,.xls,.json"
          className="hidden"
        />

        {loadingStep ? (
          <div className="flex flex-col items-center space-y-4">
            <RefreshCw className="w-12 h-12 text-teal-400 animate-spin" />
            <p className="text-slate-300 text-sm font-medium animate-pulse">{loadingStep}</p>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center space-y-4">
            <div className="p-4 rounded-full bg-slate-950/60 text-slate-400 border border-slate-800 hover:text-teal-400 hover:border-teal-500/50 transition-colors">
              <Upload className="w-8 h-8" />
            </div>
            <div>
              <p className="text-slate-200 font-semibold text-lg">
                Drag and drop your dataset here
              </p>
              <p className="text-slate-400 text-sm mt-1">
                Supports CSV, Excel (.xlsx, .xls), and JSON files
              </p>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-slate-950 text-slate-400 border border-slate-800 text-xs font-mono">
              All computations happen 100% locally in your browser
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="mt-4 p-4 rounded-xl border border-red-500/20 bg-red-950/20 flex items-start gap-3 text-red-300 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Error processing file:</span> {error}
          </div>
        </div>
      )}
    </div>
  );
}
