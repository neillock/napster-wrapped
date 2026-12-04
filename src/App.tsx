import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  TOTAL_DURATION,
  createSpectrumState,
  renderDesktopFrame,
  slideForTime,
  slideStartTime,
} from './canvasRenderer';
import { exportWrappedGif } from './gifExporter';
import { PRESETS } from './presets';
import type { WrappedData } from './types';

const SLIDE_NAMES = [
  '1. Intro',
  '2. Artists',
  '3. MP3s',
  '4. 56K Check',
  '5. Persona',
  '6. Receipt',
];

export default function App() {
  const [wrapped, setWrapped] = useState<WrappedData>(PRESETS.grungeDetroit.data);
  const [activePresetKey, setActivePresetKey] = useState<string>('grungeDetroit');
  const [artistsInput, setArtistsInput] = useState<string>(PRESETS.grungeDetroit.promptHint);
  const [handleInput, setHandleInput] = useState<string>('');
  const [vibe, setVibe] = useState<string>('grunge');

  const [aiEnabled, setAiEnabled] = useState<boolean | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [currentSlide, setCurrentSlide] = useState<number>(0);

  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number>(0);
  const [lastGifSizeMb, setLastGifSizeMb] = useState<string | null>(null);

  const [statusMsg, setStatusMsg] = useState<{ kind: 'info' | 'ok' | 'error'; text: string } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timeRef = useRef<number>(0);
  const frameRef = useRef<number>(0);
  const playingRef = useRef<boolean>(true);
  const wrappedRef = useRef<WrappedData>(wrapped);
  const spectrumRef = useRef(createSpectrumState());

  useEffect(() => {
    playingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    wrappedRef.current = wrapped;
  }, [wrapped]);

  // Check whether backend has GEMINI_API_KEY configured
  useEffect(() => {
    let cancelled = false;
    fetch('/api/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { aiEnabled?: boolean } | null) => {
        if (!cancelled && json) setAiEnabled(Boolean(json.aiEnabled));
      })
      .catch(() => {
        if (!cancelled) setAiEnabled(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Main 12fps retro animation loop on the 800x600 canvas
  useEffect(() => {
    let rafId = 0;
    let lastTick = performance.now();
    const frameIntervalMs = 1000 / 12;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (now - lastTick < frameIntervalMs) return;
      const dt = (now - lastTick) / 1000;
      lastTick = now;

      if (playingRef.current) {
        timeRef.current = (timeRef.current + Math.min(dt, 0.2)) % TOTAL_DURATION;
        frameRef.current += 1;
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        renderDesktopFrame(ctx, wrappedRef.current, frameRef.current, timeRef.current, spectrumRef.current);
      }

      const { slideIdx } = slideForTime(timeRef.current);
      setCurrentSlide((prev) => (prev === slideIdx ? prev : slideIdx));
    };

    // Draw initial frame immediately
    const initCtx = canvasRef.current?.getContext('2d');
    if (initCtx) {
      renderDesktopFrame(initCtx, wrappedRef.current, 0, 0, spectrumRef.current);
    }

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  function jumpToSlide(idx: number) {
    timeRef.current = slideStartTime(idx) + 0.05;
    setCurrentSlide(idx);
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      renderDesktopFrame(ctx, wrappedRef.current, frameRef.current, timeRef.current, spectrumRef.current);
    }
  }

  function selectPreset(key: string) {
    const preset = PRESETS[key];
    if (!preset) return;
    setActivePresetKey(key);
    setWrapped(preset.data);
    setArtistsInput(preset.promptHint);
    timeRef.current = 0;
    setCurrentSlide(0);
    setStatusMsg({ kind: 'ok', text: `Loaded preset: ${preset.label}` });
  }

  async function handleGenerate(e: FormEvent) {
    e.preventDefault();
    const trimmed = artistsInput.trim();
    if (trimmed.length < 2) {
      setStatusMsg({ kind: 'error', text: 'Enter at least one pre-1999 artist or band.' });
      return;
    }

    setIsGenerating(true);
    setStatusMsg({ kind: 'info', text: 'Dialing Gemini 3.5 Flash-Lite over 56K modem...' });

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          artists: trimmed,
          vibe,
          handle: handleInput.trim(),
        }),
      });

      const payload = (await res.json()) as { wrapped?: WrappedData; error?: string };
      if (!res.ok || !payload.wrapped) {
        setStatusMsg({
          kind: 'error',
          text: payload.error || 'Generation failed. Try a built-in preset or check GEMINI_API_KEY.',
        });
        return;
      }

      setActivePresetKey('custom');
      setWrapped(payload.wrapped);
      timeRef.current = 0;
      setCurrentSlide(0);
      setIsPlaying(true);
      setStatusMsg({ kind: 'ok', text: 'Generated fresh strictly pre-\'99 Napster Wrapped!' });
    } catch {
      setStatusMsg({ kind: 'error', text: 'Could not reach the backend API.' });
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleExportGif() {
    if (isExporting) return;
    setIsExporting(true);
    setExportProgress(0);
    setStatusMsg({ kind: 'info', text: 'Rendering 19s animated GIF (800×600) in your browser...' });

    try {
      const blob = await exportWrappedGif(wrapped, (pct) => setExportProgress(pct));
      const sizeMb = (blob.size / (1024 * 1024)).toFixed(2);
      setLastGifSizeMb(sizeMb);

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'napster-wrapped-98.gif';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);

      setStatusMsg({
        kind: 'ok',
        text: `Downloaded napster-wrapped-98.gif (${sizeMb} MB) — ready to upload directly on X!`,
      });
    } catch {
      setStatusMsg({ kind: 'error', text: 'GIF export failed in this browser.' });
    } finally {
      setIsExporting(false);
    }
  }

  async function handleCopyXCaption() {
    const topA = wrapped.topArtists.slice(0, 3).map((a) => a.name).join(', ');
    const caption = `My Napster Wrapped '98 (strictly pre-'99 MP3s only) 🎧⚡\nTop Artists: ${topA}\nPersona: ${wrapped.persona.line1} ${wrapped.persona.line2}\n#NapsterWrapped #Winamp #90sMusic`;
    try {
      await navigator.clipboard.writeText(caption);
      setStatusMsg({ kind: 'ok', text: 'Copied X post caption to clipboard!' });
    } catch {
      setStatusMsg({ kind: 'error', text: 'Clipboard access was blocked by the browser.' });
    }
  }

  return (
    <main className="app-shell">
      {/* Left Control Window: Generator & Export */}
      <section className="win98-window" aria-label="Napster Wrapped Generator Controls">
        <div className="win98-titlebar">
          <div className="win98-title-left">
            <span className="win98-title-badge" aria-hidden="true" />
            <span>Napster Wrapped '98 — Builder</span>
          </div>
          <span>[?] [X]</span>
        </div>

        <div className="win98-body">
          <div className="win98-crt-banner">
            <div><strong>STRICTLY PRE-1999 RULE:</strong></div>
            <div>Every track &amp; album is capped at &lt;= 1998. Powered by Gemini 3.5 Flash-Lite + Winamp 2.09 canvas.</div>
          </div>

          <form onSubmit={handleGenerate} className="field-group" noValidate>
            <div className="field-group">
              <label htmlFor="artists-input">Your Favorite Pre-'99 Artists</label>
              <input
                id="artists-input"
                className="win98-input"
                type="text"
                maxLength={200}
                value={artistsInput}
                onChange={(e) => setArtistsInput(e.target.value)}
                placeholder="Nirvana, Eminem, Foo Fighters, Soundgarden..."
                required
              />
              <p className="field-hint">Tip: Eminem uses his '96 Infinite &amp; '97 Slim Shady EP cuts!</p>
            </div>

            <div className="field-group">
              <label htmlFor="vibe-select">EQ &amp; Nostalgia Vibe</label>
              <select
                id="vibe-select"
                className="win98-select"
                value={vibe}
                onChange={(e) => setVibe(e.target.value)}
              >
                <option value="grunge">Seattle Grunge &amp; '90s Rock</option>
                <option value="hiphop">Golden Era Hip-Hop (&lt;= '98)</option>
                <option value="altrock">Alternative &amp; Indie ('91–'98)</option>
                <option value="eclectic">Late-Night 56K Crate Digger</option>
              </select>
            </div>

            <div className="field-group">
              <label htmlFor="handle-input">Window Tag / Handle (optional)</label>
              <input
                id="handle-input"
                className="win98-input"
                type="text"
                maxLength={24}
                value={handleInput}
                onChange={(e) => setHandleInput(e.target.value)}
                placeholder="@yourhandle"
              />
            </div>

            <button
              type="submit"
              className="win98-btn win98-btn-primary"
              disabled={isGenerating || aiEnabled === false}
              title={aiEnabled === false ? 'Set GEMINI_API_KEY in AI Studio or Cloud Run to enable live AI generation' : undefined}
            >
              {isGenerating
                ? 'Dialing Gemini (56K)...'
                : aiEnabled === false
                  ? 'AI Generator (Set GEMINI_API_KEY on Deploy)'
                  : 'Generate with Gemini 3.5 Flash-Lite'}
            </button>
          </form>

          <div className="divider" />

          <div className="field-group">
            <label>Instant Pre-'99 Presets (No Key Needed)</label>
            <div className="preset-grid">
              {Object.entries(PRESETS).map(([key, preset]) => (
                <button
                  key={key}
                  type="button"
                  className={`win98-btn ${activePresetKey === key ? 'win98-btn-active' : ''}`}
                  onClick={() => selectPreset(key)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divider" />

          <div className="field-group">
            <button
              type="button"
              className="win98-btn win98-btn-export"
              onClick={handleExportGif}
              disabled={isExporting}
            >
              {isExporting ? `Encoding GIF... ${exportProgress}%` : 'Export Animated GIF for X'}
            </button>

            {isExporting && (
              <progress
                className="win98-progress"
                value={exportProgress}
                max={100}
                aria-label="GIF encoding progress"
              />
            )}

            <button type="button" className="win98-btn" onClick={handleCopyXCaption}>
              Copy X Post Caption
            </button>
          </div>

          {statusMsg && (
            <div
              role="status"
              aria-live="polite"
              className={`status-box ${statusMsg.kind === 'error' ? 'status-error' : statusMsg.kind === 'ok' ? 'status-ok' : ''}`}
            >
              {statusMsg.text}
            </div>
          )}
        </div>

        <div className="win98-statusbar">
          <div className="win98-status-cell">
            API: {aiEnabled === null ? 'Checking...' : aiEnabled ? 'Gemini Live' : 'Demo Mode'}
          </div>
          <div className="win98-status-cell">
            {lastGifSizeMb ? `Last GIF: ${lastGifSizeMb} MB` : '800×600 SVGA'}
          </div>
        </div>
      </section>

      {/* Right Stage Window: Live Win98 + Winamp 2.09 Canvas */}
      <section className="win98-window stage-wrap" aria-label="Live Win98 and Winamp Preview">
        <div className="win98-titlebar">
          <div className="win98-title-left">
            <span className="win98-title-badge" aria-hidden="true" />
            <span>Desktop Preview — Winamp 2.09 + Napster v2.0 (800×600)</span>
          </div>
          <span>[_] [□] [X]</span>
        </div>

        <div className="win98-body">
          <div className="canvas-frame">
            <canvas
              ref={canvasRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              className="stage-canvas"
              aria-label="Animated Windows 98 desktop displaying Winamp 2.09, Napster Wrapped '98 story slides, and Napster 56K transfers"
            />
          </div>

          <div className="toolbar-row">
            <button
              type="button"
              className="win98-btn"
              onClick={() => setIsPlaying((p) => !p)}
            >
              {isPlaying ? 'Pause Animation' : 'Play Animation'}
            </button>

            <div className="slide-pills" role="group" aria-label="Jump to Wrapped slide">
              {SLIDE_NAMES.map((name, idx) => (
                <button
                  key={name}
                  type="button"
                  className={`win98-btn ${currentSlide === idx ? 'win98-btn-active' : ''}`}
                  onClick={() => jumpToSlide(idx)}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="win98-statusbar">
          <div className="win98-status-cell">Strict Cutoff: 1998 &amp; Earlier Only</div>
          <div className="win98-status-cell">Loop: 19.0s • X-Ready GIF89a</div>
        </div>
      </section>
    </main>
  );
}
