import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey || apiKey === "YOUR_GROQ_API_KEY_HERE_REPLACE_ME") {
      return NextResponse.json(
        {
          error: "API_KEY_MISSING",
          message: "Groq API Key is not configured. Please add your GROQ_API_KEY in the .env.local file.",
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
4. Focus only on data analysis. Do not import unauthorized modules or perform dangerous shell actions.
5. All relevant metrics, distributions, or tables must be printed to stdout using print() so they are visible in the terminal log.

You MUST respond with a single, raw JSON object. Do not wrap your response in markdown code blocks (such as \`\`\`json). Just output the plain JSON string.
The JSON object must contain exactly these keys:
{
  "python_code": "string containing the executable python code block",
  "narrative": "markdown string explaining the analysis results, trends, insights, and findings",
  "limitations": "markdown string detailing any data limitations, assumptions made, or missing columns",
  "follow_up_questions": ["array of 3 suggested follow-up questions for the user to explore the data further"]
}
`;

    const messages = [
      { role: "system", content: systemPrompt },
    ];

    // Append session history if present
    history.forEach((h: any) => {
      messages.push({ role: h.role, content: h.content });
    });

    // Append current request
    messages.push({
      role: "user",
      content: `Here is the metadata profile of my dataset:
${JSON.stringify(profile, null, 2)}

User request: "${query}"`,
    });

    // Append error recovery context if healing loop is active
    if (errorContext) {
      messages.push(
        {
          role: "assistant",
          content: JSON.stringify({ python_code: errorContext.code }),
        },
        {
          role: "user",
          content: `The execution of your Python code failed with the following traceback in Pyodide:
${errorContext.traceback}

Please analyze this error, correct the code to avoid this exception, and output the full updated JSON payload containing the corrected 'python_code'. Ensure you strip whitespace and lowercase headers, and close figures properly.`,
        }
      );
    }

    // Call Groq API
    // We try llama-3.3-70b-versatile, and fallback to llama-3.1-8b-instant if needed
    const payload = {
      model: "llama-3.3-70b-versatile",
      messages,
      response_format: { type: "json_object" },
      temperature: 0.1,
    };

    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errText = await response.text();
      // If model not found, decommissioned, or rate limited, try fallback model
      if (
        response.status === 404 ||
        response.status === 400 ||
        response.status === 429 ||
        errText.includes("model_not_found") ||
        errText.includes("decommissioned") ||
        errText.includes("rate_limit")
      ) {
        console.log("Model llama-3.3-70b-versatile issue or rate limited, falling back to llama-3.1-8b-instant...");
        const fallbackPayload = {
          ...payload,
          model: "llama-3.1-8b-instant",
        };
        const fallbackRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(fallbackPayload),
        });

        if (!fallbackRes.ok) {
          const fallbackErr = await fallbackRes.text();
          throw new Error(`Groq API Error (Fallback): ${fallbackRes.statusText} - ${fallbackErr}`);
        }

        const fallbackData = await fallbackRes.json();
        const content = fallbackData.choices[0].message.content;
        return NextResponse.json(JSON.parse(content));
      }

      throw new Error(`Groq API Error: ${response.statusText} - ${errText}`);
    }

    const data = await response.json();
    const content = data.choices[0].message.content;
    return NextResponse.json(JSON.parse(content));
  } catch (error: any) {
    console.error("API Analyze Error:", error);
    return NextResponse.json(
      { error: "SERVER_ERROR", message: error.message || "An internal error occurred." },
      { status: 500 }
    );
  }
}
