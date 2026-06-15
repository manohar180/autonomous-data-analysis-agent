/// <reference lib="webworker" />

// Load Pyodide script from CDN
importScripts("https://cdn.jsdelivr.net/pyodide/v0.26.1/full/pyodide.js");

let pyodideInstance: any = null;

async function initPyodide() {
  try {
    postMessage({ type: "status", payload: "Initializing WebAssembly runtime..." });
    pyodideInstance = await (self as any).loadPyodide({
      indexURL: "https://cdn.jsdelivr.net/pyodide/v0.26.1/full/",
    });

    postMessage({ type: "status", payload: "Loading Python core packages (pandas, numpy, matplotlib, sqlite3)..." });
    await pyodideInstance.loadPackage(["pandas", "numpy", "matplotlib", "sqlite3"]);

    // Configure Matplotlib for headless rendering and initialize standard data libraries.
    // CRITICAL: a Web Worker has no DOM, so matplotlib's default Pyodide GUI backend
    // (which does `from js import ImageData, document`) fails. Force the Agg backend
    // via env var BEFORE import, then force=True, so plt.figure() never tries the GUI backend.
    pyodideInstance.runPython(`
import os
os.environ["MPLBACKEND"] = "AGG"
import matplotlib
matplotlib.use("AGG", force=True)
import matplotlib.pyplot as plt
import pandas as pd
import numpy as np
    `);

    postMessage({ type: "ready" });
  } catch (error: any) {
    postMessage({ type: "error", error: error.message });
  }
}

self.onmessage = async (event: MessageEvent) => {
  const { type, payload } = event.data;

  if (type === "init") {
    if (pyodideInstance) {
      postMessage({ type: "ready" });
      return;
    }
    await initPyodide();
  } 
  
  else if (type === "load_data") {
    if (!pyodideInstance) {
      postMessage({ type: "error", error: "Pyodide is not initialized." });
      return;
    }
    try {
      postMessage({ type: "status", payload: "Mounting dataset in Pandas..." });
      
      // Pass the data as JSON string to avoid heavy proxy cloning conversions
      pyodideInstance.globals.set("raw_data_json", JSON.stringify(payload));
      pyodideInstance.runPython(`
import json
df = pd.DataFrame(json.loads(raw_data_json))
# Defensive: normalize headers (strip and lowercase)
df.columns = df.columns.str.strip().str.lower()
      `);
      postMessage({ type: "data_loaded" });
    } catch (error: any) {
      postMessage({ type: "error", error: `Data loading error: ${error.message}` });
    }
  } 
  
  else if (type === "parse_sqlite") {
    if (!pyodideInstance) {
      postMessage({ type: "error", error: "Pyodide is not initialized." });
      return;
    }
    try {
      postMessage({ type: "status", payload: "Opening SQLite database & inspecting tables..." });

      // Write the uploaded .db file bytes into Pyodide's virtual filesystem
      pyodideInstance.FS.writeFile("/tmp/upload.db", new Uint8Array(payload));

      const resultJson = pyodideInstance.runPython(`
import sqlite3
import pandas as pd
import json

conn = sqlite3.connect('/tmp/upload.db')
cur = conn.cursor()
tables = [r[0] for r in cur.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()]

if not tables:
    result = json.dumps({"error": "No tables found in the SQLite database."})
else:
    # Pick the table with the most rows as the primary dataset
    best, best_count = tables[0], -1
    for t in tables:
        try:
            c = cur.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0]
        except Exception:
            c = 0
        if c > best_count:
            best, best_count = t, c

    df = pd.read_sql_query(f'SELECT * FROM "{best}"', conn)
    result = json.dumps({
        "records": json.loads(df.to_json(orient='records')),
        "tableName": best,
        "tables": tables,
    })

conn.close()
result
      `);

      const response = JSON.parse(resultJson);
      postMessage({ type: "sqlite_parsed", payload: response });
    } catch (error: any) {
      postMessage({ type: "sqlite_parsed", payload: { error: `SQLite parsing error: ${error.message}` } });
    }
  }

  else if (type === "run_code") {
    if (!pyodideInstance) {
      postMessage({ type: "error", error: "Pyodide is not initialized." });
      return;
    }
    try {
      postMessage({ type: "status", payload: "Running Python script in sandbox..." });
      
      // Inject code to run
      pyodideInstance.globals.set("code_to_run", payload);
      
      // Run the code with redirected output and Matplotlib graphics capture
      const resultJson = pyodideInstance.runPython(`
import sys
import io
import os
import traceback
import base64
import matplotlib

# Re-assert the headless backend before every run (defends against any reset
# from user code such as plt.style.use or a prior failed execution).
matplotlib.use("AGG", force=True)
import matplotlib.pyplot as plt

# Close previous plots to clean canvas
plt.close('all')

# Redirect output streams
stdout_buf = io.StringIO()
stderr_buf = io.StringIO()
sys.stdout = stdout_buf
sys.stderr = stderr_buf

exec_error = None
tb_str = ""

try:
    # Execute python code in the global environment where df resides
    exec(code_to_run, globals())
except Exception as e:
    exec_error = str(e)
    tb_str = traceback.format_exc()
finally:
    # Restore stdout and stderr
    sys.stdout = sys.__stdout__
    sys.stderr = sys.__stderr__

# Grab matplotlib plot if saved to current directory
chart_base64 = None
if os.path.exists('chart.png'):
    try:
        with open('chart.png', 'rb') as f:
            chart_base64 = base64.b64encode(f.read()).decode('utf-8')
        os.remove('chart.png')
    except Exception as chart_err:
        stderr_buf.write(f"\\nFailed to process chart.png: {str(chart_err)}")

# Format JSON output
import json
json.dumps({
    "success": exec_error is None,
    "stdout": stdout_buf.getvalue(),
    "stderr": stderr_buf.getvalue(),
    "error": exec_error,
    "traceback": tb_str,
    "chart": chart_base64
})
      `);

      const response = JSON.parse(resultJson);
      postMessage({ type: "run_result", payload: response });
    } catch (error: any) {
      postMessage({ type: "run_result", payload: { success: false, error: error.message, traceback: error.stack } });
    }
  }
};
