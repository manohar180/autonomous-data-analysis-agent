import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

// Try models in order — if one is out of free-tier quota (429) or unavailable (404),
// automatically fall back to the next. Each has its own separate quota bucket.
// gemini-2.5-flash is confirmed to have live free-tier quota on this key.
const MODEL_CHAIN = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-flash-latest",
  "gemini-2.0-flash",
];

type ChatTurn = { role: "user" | "model"; parts: { text: string }[] };

/**
 * Runs a single generation across the fallback model chain.
 * Returns parsed JSON on success, or throws a structured error if every model fails.
 */
async function generateJSON(
  genAI: GoogleGenerativeAI,
  systemPrompt: string,
  history: ChatTurn[],
  promptText: string
): Promise<any> {
  let lastErr: any = null;
  let lastRetryDelay: string | null = null;

  for (const modelName of MODEL_CHAIN) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        systemInstruction: systemPrompt,
        generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
      });
      const chat = model.startChat({ history });
      const result = await chat.sendMessage(promptText);
      return JSON.parse(result.response.text());
    } catch (err: any) {
      lastErr = err;
      const status = err?.status ?? err?.response?.status;
      const msg = String(err?.message || "");
      const retryMatch = msg.match(/retry in ([\d.]+)s/i) || msg.match(/"retryDelay":"(\d+)s"/);
      if (retryMatch) lastRetryDelay = retryMatch[1];
      // Retry on quota (429), unavailable model (404), or transient overload (503/500).
      if (
        status === 429 ||
        status === 404 ||
        status === 503 ||
        status === 500 ||
        /quota|not found|not supported|unavailable|overloaded|high demand|try again later/i.test(msg)
      ) {
        console.warn(`Model ${modelName} unavailable (${status}). Falling back...`);
        continue;
      }
      break;
    }
  }

  const rawMsg = String(lastErr?.message || "");
  const isQuota = /quota|429|Too Many Requests/i.test(rawMsg);
  const friendly = isQuota
    ? `Google's Gemini free-tier quota is exhausted for this API key (every fallback model returned 429).${
        lastRetryDelay ? ` Google suggests retrying in ~${Math.ceil(Number(lastRetryDelay))}s.` : ""
      } To fix this: wait for the quota window to reset, enable billing on your Google Cloud project, or use a different API key.`
    : `The model request failed: ${rawMsg.slice(0, 300)}`;
  const e: any = new Error(friendly);
  e.isQuota = isQuota;
  throw e;
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          error: "API_KEY_MISSING",
          message: "Gemini API Key is not configured. Please add your GEMINI_API_KEY in the .env.local file.",
        },
        { status: 400 }
      );
    }

    const body = await req.json();
    const genAI = new GoogleGenerativeAI(apiKey);

    // ───────────────────────────────────────────────────────────────────────
    // PHASE 2 — NARRATE: write the findings from the ACTUAL execution output,
    // so the narrative/caption can never contradict the real chart & numbers.
    // ───────────────────────────────────────────────────────────────────────
    if (body.mode === "narrate") {
      const { query, code, stdout } = body;
      const narrateSystem = `You are an elite data scientist writing the findings for a business user.
You are given the user's question, the Python code that was executed, and its REAL printed output (stdout).
Write the findings based ONLY on the actual output. NEVER invent or guess numbers, rankings, or values —
every figure you mention must come directly from the provided stdout. If the stdout shows that product A
has the highest value, say A — do not contradict the data.

Respond with a single, raw JSON object with exactly these keys:
{
  "narrative": "markdown: what was found, what it means, and the key insight — grounded strictly in the real output",
  "limitations": "markdown: data limitations, assumptions, or caveats",
  "chart_caption": "one plain-English sentence describing what the chart shows and its key takeaway (empty string if no chart)",
  "follow_up_questions": ["array of 3 follow-up questions to explore the data further"]
}`;

      const narratePrompt = `User question: "${query}"

Python code that was executed:
\`\`\`python
${code}
\`\`\`

REAL printed output (stdout) from running the code:
\`\`\`
${(stdout || "(no stdout was produced)").slice(0, 6000)}
\`\`\`

Write the findings JSON strictly from this real output.`;

      try {
        const json = await generateJSON(genAI, narrateSystem, [], narratePrompt);
        return NextResponse.json(json);
      } catch (e: any) {
        return NextResponse.json(
          { error: e.isQuota ? "QUOTA_EXCEEDED" : "MODEL_ERROR", message: e.message },
          { status: e.isQuota ? 429 : 500 }
        );
      }
    }

    // ───────────────────────────────────────────────────────────────────────
    // PHASE 1 — CODE: generate the Python to run (plus a provisional narrative
    // used only as a fallback if the phase-2 narrate call fails).
    // ───────────────────────────────────────────────────────────────────────
    const { profile, query, history = [], errorContext } = body;
    if (!profile || !query) {
      return NextResponse.json(
        { error: "INVALID_REQUEST", message: "Dataset profile and query are required." },
        { status: 400 }
      );
    }

    const systemPrompt = `You are an elite data scientist and autonomous Python coder.
Your job is to write Python code to analyze a dataset, perform statistical calculations, and draw visualizations.

The dataset is loaded in memory as a Pandas DataFrame named 'df'.
You DO NOT need to read or load files. Assume 'df' already exists in the local namespace.

CRITICAL DEFENSIVE PYTHON RULES:
1. Always normalize headers by stripping whitespace and lowercasing first:
   df.columns = df.columns.str.strip().str.lower()
   Always refer to columns using their lowercased names.
2. Clean NaN/null values before executing computations (e.g., fillna, dropna).
3. If drawing a chart, always call 'plt.close("all")' first, configure a neat modern layout, draw the chart, and save it exactly to the file 'chart.png' in the current directory:
   plt.savefig('chart.png', bbox_inches='tight', dpi=150)
   Do NOT call 'plt.show()'. Generate at most ONE plot per query. Use high quality, modern aesthetic styles.
   EVERY chart MUST have a descriptive title (plt.title), labeled axes (plt.xlabel and plt.ylabel), and the appropriate chart type for the data and question (bar, line, scatter, heatmap, or distribution/histogram).
4. Focus only on data analysis. Do not import unauthorized modules or perform dangerous shell actions.
5. All relevant metrics, distributions, or tables must be printed to stdout using print() so they are visible in the terminal log. This printed output is later used to write the findings, so print every number that matters.

You MUST respond with a single, raw JSON object with exactly these keys:
{
  "python_code": "string containing the executable python code block",
  "narrative": "markdown string explaining the expected analysis (provisional — final findings are written from real output)",
  "limitations": "markdown string detailing any data limitations, assumptions made, or missing columns",
  "chart_caption": "a single plain-English sentence describing what the generated chart shows. Use an empty string if no chart is produced for this query.",
  "follow_up_questions": ["array of 3 suggested follow-up questions for the user to explore the data further"]
}`;

    const geminiHistory: ChatTurn[] = history.map((h: { role: string; content: string }) => ({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: h.content }],
    }));

    const mainUserMessage = `Here is the metadata profile of my dataset:
${JSON.stringify(profile, null, 2)}

User request: "${query}"`;

    if (errorContext) {
      geminiHistory.push(
        { role: "user", parts: [{ text: mainUserMessage }] },
        { role: "model", parts: [{ text: JSON.stringify({ python_code: errorContext.code }) }] }
      );
    }

    const promptText = errorContext
      ? `The execution of your Python code failed with the following traceback in Pyodide:
${errorContext.traceback}

Please analyze this error, correct the code to avoid this exception, and output the full updated JSON payload containing the corrected 'python_code'. Ensure you strip whitespace and lowercase headers, and close figures properly.`
      : mainUserMessage;

    try {
      const json = await generateJSON(genAI, systemPrompt, geminiHistory, promptText);
      return NextResponse.json(json);
    } catch (e: any) {
      return NextResponse.json(
        { error: e.isQuota ? "QUOTA_EXCEEDED" : "MODEL_ERROR", message: e.message },
        { status: e.isQuota ? 429 : 500 }
      );
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "An internal error occurred.";
    console.error("API Analyze Error:", error);
    return NextResponse.json({ error: "SERVER_ERROR", message }, { status: 500 });
  }
}
