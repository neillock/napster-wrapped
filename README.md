# Napster Wrapped '98 — Winamp Edition (AI Studio / Cloud Run App)

![Napster Wrapped '98 Preview](docs/napster-wrapped-98.gif)

Generate a personalized, **strictly pre-1999 (≤ 1998)** Napster Wrapped styled like **Winamp 2.09 on Windows 98**, powered by **Gemini 3.5 Flash-Lite** (`@google/genai` Interactions API), with **one-click in-browser animated GIF export for X**.

## Features
- **Strictly ≤ 1998 Enforcement:** System prompt + server-side year clamping ensures every track is 1998 or earlier (e.g., Eminem uses *Infinite* '96 & *Slim Shady EP* '97).
- **Live Interactive 800×600 Win98 + Winamp 2.09 Canvas:** 19-band animated spectrum analyzer, 7-segment LED timer, scrolling marquee, Grunge EQ, 12-track playlist, 6 Wrapped story slides, and live Napster 56K transfers (including the 98% kitchen-phone interruption gag).
- **Pure In-Browser GIF89a Exporter:** Zero WASM or server ffmpeg needed — exports a crisp ~1–2 MB `800×600` looping GIF right from your browser.
- **Secure BFF Architecture:** `GEMINI_API_KEY` stays strictly server-side (`server/index.ts`), with per-IP rate limiting, strict CSP (`style-src 'self'`, `script-src 'self'`), and input validation.

## Run Locally (Native — No Docker Needed)
```bash
npm install
npm run dev
```
- Frontend: `http://127.0.0.1:5173`
- Backend: `http://127.0.0.1:8080`
- Runs immediately in **Demo Mode** with 3 pre-'99 presets if `GEMINI_API_KEY` is not set.
- To test live Gemini generation locally, copy `.env.example` to `.env` and add `GEMINI_API_KEY`.

## Deploy via Google AI Studio → Cloud Run
1. Push this directory to a GitHub repository (never commit `.env`).
2. Open **Google AI Studio → Build** (`https://aistudio.google.com/apps`).
3. Click **`+` → Import from GitHub** and select your repo.
4. Click **Deploy to Cloud Run** in the top bar and configure `GEMINI_API_KEY` as a server environment variable / secret.

> Alternatively, deploy directly from GitHub in the Google Cloud Run console using the included `Dockerfile`.
