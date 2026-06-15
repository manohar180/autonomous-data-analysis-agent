import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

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

    const { profile, query, history = [], errorContext } = await req.json();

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
5. All relevant metrics, distributions, or tables must be printed to stdout using print() so they are visible in the terminal log.

You MUST respond with a single, raw JSON object with exactly these keys:
{
  "python_code": "string containing the executable python code block",
  "narrative": "markdown string explaining the analysis results, trends, insights, and findings",
  "limitations": "markdown string detailing any data limitations, assumptions made, or missing columns",
  "chart_caption": "a single plain-English sentence describing what the generated chart shows and its key takeaway. Use an empty string if no chart is produced for this query.",
  "follow_up_questions": ["array of 3 suggested follow-up questions for the user to explore the data further"]
}`;

    const genAI = new GoogleGenerativeAI(apiKey);

    // Gemini uses "model" instead of "assistant" for the AI role
    const geminiHistory = history.map((h: { role: string; content: string }) => ({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: h.content }],
    }));

    const mainUserMessage = `Here is the metadata profile of my dataset:
${JSON.stringify(profile, null, 2)}

User request: "${query}"`;

    if (errorContext) {
      // Push the original turn + bad response into history, then ask for a fix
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

    // Try models in order — if one is out of free-tier quota (429) or unavailable (404),
    // automatically fall back to the next. Each has its own separate quota bucket.
    // gemini-2.5-flash is confirmed to have live free-tier quota on this key.
    // Others are fallbacks with their own separate quota buckets.
    const MODEL_CHAIN = [
      "gemini-2.5-flash",
      "gemini-2.5-flash-lite",
      "gemini-flash-latest",
      "gemini-2.0-flash",
    ];

    let lastErr: any = null;
    let lastRetryDelay: string | null = null;

    for (const modelName of MODEL_CHAIN) {
      try {
        const geminiModel = genAI.getGenerativeModel({
          model: modelName,
          systemInstruction: systemPrompt,
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1,
          },
        });

        const chat = geminiModel.startChat({ history: geminiHistory });
        const result = await chat.sendMessage(promptText);
        return NextResponse.json(JSON.parse(result.response.text()));
      } catch (err: any) {
        lastErr = err;
        const status = err?.status ?? err?.response?.status;
        const msg = String(err?.message || "");
        const retryMatch = msg.match(/retry in ([\d.]+)s/i) || msg.match(/"retryDelay":"(\d+)s"/);
        if (retryMatch) lastRetryDelay = retryMatch[1];

        // 429 (quota) or 404 (model not available on this key) -> try next model
        if (status === 429 || status === 404 || /quota|not found|not supported/i.test(msg)) {
          console.warn(`Model ${modelName} unavailable (${status}). Falling back...`);
          continue;
        }
        // Other errors: stop and report
        break;
      }
    }

    // All models failed — return a clean, friendly error (no raw JSON wall)
    const rawMsg = String(lastErr?.message || "");
    const isQuota = /quota|429|Too Many Requests/i.test(rawMsg);
    const friendly = isQuota
      ? `Google's Gemini free-tier quota is exhausted for this API key (every fallback model returned 429).${
          lastRetryDelay ? ` Google suggests retrying in ~${Math.ceil(Number(lastRetryDelay))}s.` : ""
        } To fix this: wait for the quota window to reset, enable billing on your Google Cloud project, or use a different API key.`
      : `The model request failed: ${rawMsg.slice(0, 300)}`;

    console.error("API Analyze Error (all models failed):", rawMsg);
    return NextResponse.json(
      { error: isQuota ? "QUOTA_EXCEEDED" : "MODEL_ERROR", message: friendly },
      { status: isQuota ? 429 : 500 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "An internal error occurred.";
    console.error("API Analyze Error:", error);
    return NextResponse.json(
      { error: "SERVER_ERROR", message },
      { status: 500 }
    );
  }
}
