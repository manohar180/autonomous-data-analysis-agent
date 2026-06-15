import { useEffect, useRef, useState } from "react";

export interface PyodideResult {
  success: boolean;
  stdout: string;
  stderr: string;
  error: string | null;
  traceback: string | null;
  chart: string | null; // Base64 representation of generated chart
}

export function usePyodide() {
  const [isReady, setIsReady] = useState(false);
  const [statusText, setStatusText] = useState("Initializing sandbox...");
  const [error, setError] = useState<string | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const resolversRef = useRef<{ [key: string]: (value: any) => void }>({});

  // Readiness gate: lets callers await the sandbox instead of failing early
  const readyRef = useRef(false);
  const readyWaitersRef = useRef<Array<() => void>>([]);

  const waitUntilReady = (): Promise<void> => {
    if (readyRef.current) return Promise.resolve();
    return new Promise((resolve) => {
      readyWaitersRef.current.push(resolve);
    });
  };

  useEffect(() => {
    // Initialize Web Worker using standard Webpack 5 import.meta.url
    const worker = new Worker(
      new URL("../workers/pyodide.worker.ts", import.meta.url)
    );
    workerRef.current = worker;

    worker.onmessage = (event) => {
      const { type, payload, error: err } = event.data;

      if (type === "status") {
        setStatusText(payload);
      } else if (type === "ready") {
        setIsReady(true);
        setStatusText("Ready");
        readyRef.current = true;
        readyWaitersRef.current.forEach((fn) => fn());
        readyWaitersRef.current = [];
      } else if (type === "error") {
        setError(err || "An unknown sandbox error occurred");
        setStatusText("Initialization failed");
      } else if (type === "data_loaded") {
        setStatusText("Ready");
        const resolve = resolversRef.current["load_data"];
        if (resolve) {
          resolve(true);
          delete resolversRef.current["load_data"];
        }
      } else if (type === "run_result") {
        const resolve = resolversRef.current["run_code"];
        if (resolve) {
          resolve(payload);
          delete resolversRef.current["run_code"];
        }
      } else if (type === "sqlite_parsed") {
        setStatusText("Ready");
        const resolve = resolversRef.current["parse_sqlite"];
        if (resolve) {
          resolve(payload);
          delete resolversRef.current["parse_sqlite"];
        }
      }
    };

    // Boot sandbox
    worker.postMessage({ type: "init" });

    return () => {
      worker.terminate();
    };
  }, []);

  const loadDataset = (data: any[]): Promise<boolean> => {
    return new Promise((resolve, reject) => {
      if (!workerRef.current) {
        reject(new Error("Worker sandbox is not initialized."));
        return;
      }
      resolversRef.current["load_data"] = resolve;
      workerRef.current.postMessage({ type: "load_data", payload: data });
    });
  };

  const parseSQLite = async (
    bytes: Uint8Array
  ): Promise<{ records?: any[]; tableName?: string; tables?: string[]; error?: string }> => {
    // Wait for the WASM runtime to finish booting rather than failing early
    await waitUntilReady();
    return new Promise((resolve, reject) => {
      if (!workerRef.current) {
        reject(new Error("Worker sandbox is not initialized."));
        return;
      }
      resolversRef.current["parse_sqlite"] = resolve;
      workerRef.current.postMessage({ type: "parse_sqlite", payload: bytes });
    });
  };

  const runPythonCode = (code: string): Promise<PyodideResult> => {
    return new Promise((resolve, reject) => {
      if (!workerRef.current) {
        reject(new Error("Worker sandbox is not initialized."));
        return;
      }
      resolversRef.current["run_code"] = resolve;
      workerRef.current.postMessage({ type: "run_code", payload: code });
    });
  };

  return {
    isReady,
    statusText,
    error,
    loadDataset,
    runPythonCode,
    parseSQLite,
  };
}
