# AI Models Documentation

All AI model usage in **Napster Wrapped '98** is tracked below.

| Service / Feature | Model Name | File Location | Purpose | Estimated Cost (per 1k tokens) |
| :--- | :--- | :--- | :--- | :--- |
| Personalized Pre-'99 Napster Wrapped Generator | `gemini-3.5-flash-lite` | `server/index.ts:334` | Generates structured JSON for a user's personalized strictly ≤ 1998 Winamp playlist, mislabeled MP3 Easter eggs, 56k reality-check stats, and P2P listening persona via `@google/genai` Interactions API. | Input: `$0.0003` / 1k tokens (`$0.30` / 1M)<br>Output: `$0.0025` / 1k tokens (`$2.50` / 1M) |

## Notes
- **API Surface:** Uses `@google/genai` `ai.interactions.create()` with `store: false` and strict JSON schema (`response_format`).
- **Key Isolation:** `GEMINI_API_KEY` is read exclusively on the Node/Express server (`server/index.ts`) and is never bundled into the Vite frontend.
- **Estimated per-Wrapped cost:** ~450 input tokens + ~750 output tokens ≈ **\$0.002 per generated Wrapped**.
