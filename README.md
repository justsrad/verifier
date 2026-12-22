# Cross-Check
Paste a ChatGPT answer; Claude, Gemini, Vibe (Mistral) and Grok fact-check it in parallel.

## Run
Needs Node 18+. No dependencies.
```
export ANTHROPIC_API_KEY=... GEMINI_API_KEY=... MISTRAL_API_KEY=... XAI_API_KEY=...
node server.js   # open http://localhost:3000
```
Models without a key run in demo mode. Override models with CLAUDE_MODEL, GEMINI_MODEL, MISTRAL_MODEL, GROK_MODEL.
