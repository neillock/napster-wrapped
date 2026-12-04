import { GoogleGenAI } from '@google/genai';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const MODEL_ID = 'gemini-3.5-flash-lite';
const ALLOWED_METHODS = new Set(['GET', 'POST', 'HEAD']);
const ALLOWED_VIBES = new Set(['grunge', 'hiphop', 'altrock', 'eclectic']);

// In-memory sliding-window rate limiter per IP (15 requests / 10 minutes)
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 15;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (rateBuckets.get(ip) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  rateBuckets.set(ip, timestamps);
  return false;
}

function sanitizeText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

const WRAPPED_JSON_SCHEMA = {
  type: 'object',
  required: [
    'userLabel',
    'tagline',
    'totalMp3s',
    'dialupHours',
    'eqPresetName',
    'artistsFootnote',
    'topArtists',
    'topTracks',
    'playlist',
    'realityCheck',
    'persona',
    'transfers',
    'totalPlaylistDuration',
  ],
  properties: {
    userLabel: { type: 'string', description: 'Short window subtitle (max 24 chars)' },
    tagline: { type: 'string', description: 'Short witty 90s Winamp/Napster quote in double quotes (max 42 chars)' },
    totalMp3s: { type: 'string', description: 'Formatted integer string like 1,482' },
    dialupHours: { type: 'string', description: 'Short duration like 47.2h' },
    eqPresetName: { type: 'string', description: 'Short uppercase Winamp EQ preset name (max 8 chars, e.g. GRUNGE, ROCK, BASS+)' },
    artistsFootnote: { type: 'string', description: 'Clever pre-99 footnote starting with * (max 60 chars)' },
    topArtists: {
      type: 'array',
      minItems: 5,
      maxItems: 5,
      items: {
        type: 'object',
        required: ['name', 'eraNote', 'plays'],
        properties: {
          name: { type: 'string' },
          eraNote: { type: 'string', description: 'Pre-1999 albums/years only, e.g. Nevermind \'91 • In Utero \'93' },
          plays: { type: 'integer' },
        },
      },
    },
    topTracks: {
      type: 'array',
      minItems: 5,
      maxItems: 5,
      items: {
        type: 'object',
        required: ['title', 'artist', 'year', 'albumNote', 'plays'],
        properties: {
          title: { type: 'string' },
          artist: { type: 'string' },
          year: { type: 'integer', maximum: 1998, minimum: 1965 },
          albumNote: { type: 'string' },
          plays: { type: 'integer' },
        },
      },
    },
    playlist: {
      type: 'array',
      minItems: 12,
      maxItems: 12,
      items: {
        type: 'object',
        required: ['num', 'artist', 'title', 'year', 'duration', 'marqueeTag'],
        properties: {
          num: { type: 'integer' },
          artist: { type: 'string' },
          title: { type: 'string' },
          year: { type: 'integer', maximum: 1998, minimum: 1965 },
          duration: { type: 'string', description: 'mm:ss format' },
          marqueeTag: { type: 'string', description: 'Bracketed tag like [128kbps] or [1997 EP]' },
        },
      },
    },
    realityCheck: {
      type: 'object',
      required: [
        'avgSpeedKbps',
        'minsPerSong',
        'mislabeledCount',
        'mislabeledExample',
        'cdrsBurned',
        'cdrNote',
        'droppedCalls',
        'droppedNote',
        'interruptedFile',
        'interruptedReason',
      ],
      properties: {
        avgSpeedKbps: { type: 'string' },
        minsPerSong: { type: 'string' },
        mislabeledCount: { type: 'integer' },
        mislabeledExample: { type: 'string', description: 'Classic fake mislabeled pre-99 MP3 in quotes' },
        cdrsBurned: { type: 'integer' },
        cdrNote: { type: 'string' },
        droppedCalls: { type: 'integer' },
        droppedNote: { type: 'string' },
        interruptedFile: { type: 'string', description: 'Fake .mp3 filename without spaces' },
        interruptedReason: { type: 'string', description: 'Funny 90s dial-up interruption reason' },
      },
    },
    persona: {
      type: 'object',
      required: ['line1', 'line2', 'pills', 'captionLine1', 'captionLine2', 'captionHighlight'],
      properties: {
        line1: { type: 'string', description: 'Short top line like THE 2 A.M.' },
        line2: { type: 'string', description: 'Punchy archetype name like CRATE DIGGER' },
        pills: { type: 'array', minItems: 3, maxItems: 3, items: { type: 'string' } },
        captionLine1: { type: 'string', description: 'Max 44 chars' },
        captionLine2: { type: 'string', description: 'Max 44 chars' },
        captionHighlight: { type: 'string', description: 'Max 46 chars' },
      },
    },
    transfers: {
      type: 'array',
      minItems: 4,
      maxItems: 4,
      items: {
        type: 'object',
        required: ['filename', 'link', 'kind'],
        properties: {
          filename: { type: 'string', description: 'Classic Napster underscore .mp3 filename' },
          link: { type: 'string', enum: ['T1', '56K', 'Cable'] },
          kind: { type: 'string', enum: ['done', 'interrupt', 'active', 'queued'] },
        },
      },
    },
    totalPlaylistDuration: { type: 'string', description: 'e.g. 51:04/128k' },
  },
};

function clampPre99(raw: Record<string, unknown>): Record<string, unknown> {
  // Enforce strict <= 1998 release year invariant on every track returned by the model
  const topTracks = Array.isArray(raw.topTracks)
    ? raw.topTracks.slice(0, 5).map((t: Record<string, unknown>) => ({
        title: sanitizeText(t.title, 34) || 'Untitled Track',
        artist: sanitizeText(t.artist, 28) || 'Unknown Artist',
        year: Math.min(1998, Math.max(1965, Number(t.year) || 1997)),
        albumNote: sanitizeText(t.albumNote, 24) || '1997 Rip',
        plays: Math.max(10, Math.min(999, Math.round(Number(t.plays) || 64))),
      }))
    : [];

  const playlist = Array.isArray(raw.playlist)
    ? raw.playlist.slice(0, 12).map((t: Record<string, unknown>, idx: number) => ({
        num: idx + 1,
        artist: sanitizeText(t.artist, 24) || 'Artist',
        title: sanitizeText(t.title, 28) || 'Track',
        year: Math.min(1998, Math.max(1965, Number(t.year) || 1996)),
        duration: /^\d{1,2}:\d{2}$/.test(String(t.duration ?? '')) ? String(t.duration) : '4:05',
        marqueeTag: sanitizeText(t.marqueeTag, 24) || '[128kbps]',
      }))
    : [];

  const topArtists = Array.isArray(raw.topArtists)
    ? raw.topArtists.slice(0, 5).map((a: Record<string, unknown>) => ({
        name: sanitizeText(a.name, 26).toUpperCase() || 'ARTIST',
        eraNote: sanitizeText(a.eraNote, 40) || 'Pre-\'99 Archive',
        plays: Math.max(20, Math.min(999, Math.round(Number(a.plays) || 150))),
      }))
    : [];

  const kinds: Array<'done' | 'interrupt' | 'active' | 'queued'> = ['done', 'interrupt', 'active', 'queued'];
  const links: Array<'T1' | '56K' | 'Cable'> = ['T1', '56K', 'Cable', '56K'];
  const transfers = Array.isArray(raw.transfers)
    ? raw.transfers.slice(0, 4).map((tr: Record<string, unknown>, idx: number) => ({
        filename: sanitizeText(tr.filename, 36).replace(/\s+/g, '_') || `Track_${idx + 1}_97.mp3`,
        link: (['T1', '56K', 'Cable'].includes(String(tr.link)) ? String(tr.link) : links[idx]) as 'T1' | '56K' | 'Cable',
        kind: kinds[idx],
      }))
    : [];

  const rc = (raw.realityCheck ?? {}) as Record<string, unknown>;
  const p = (raw.persona ?? {}) as Record<string, unknown>;
  const rawPills = Array.isArray(p.pills) ? p.pills.map((x) => sanitizeText(x, 18)) : [];

  return {
    userLabel: sanitizeText(raw.userLabel, 24) || 'Strictly Pre-\'99',
    tagline: sanitizeText(raw.tagline, 46) || '"It really whips the llama\'s stats."',
    totalMp3s: sanitizeText(raw.totalMp3s, 10) || '1,482',
    dialupHours: sanitizeText(raw.dialupHours, 10) || '47.2h',
    eqPresetName: sanitizeText(raw.eqPresetName, 9).toUpperCase() || 'GRUNGE',
    artistsFootnote: sanitizeText(raw.artistsFootnote, 64) || '*100% strictly pre-1999 rips verified.',
    topArtists,
    topTracks,
    playlist,
    realityCheck: {
      avgSpeedKbps: sanitizeText(rc.avgSpeedKbps, 12) || '3.8 KB/s',
      minsPerSong: sanitizeText(rc.minsPerSong, 22) || '19 mins per MP3',
      mislabeledCount: Math.max(1, Math.min(99, Math.round(Number(rc.mislabeledCount) || 14))),
      mislabeledExample: sanitizeText(rc.mislabeledExample, 30) || '"Nirvana - Black Hole Sun"',
      cdrsBurned: Math.max(1, Math.min(99, Math.round(Number(rc.cdrsBurned) || 6))),
      cdrNote: sanitizeText(rc.cdrNote, 28) || '1 ruined: buffer underrun',
      droppedCalls: Math.max(1, Math.min(99, Math.round(Number(rc.droppedCalls) || 23))),
      droppedNote: sanitizeText(rc.droppedNote, 28) || 'Picked up kitchen phone',
      interruptedFile: sanitizeText(rc.interruptedFile, 30).replace(/\s+/g, '_') || 'Eminem-Infinite_1996.mp3',
      interruptedReason: sanitizeText(rc.interruptedReason, 44) || 'Mom picked up the kitchen phone.',
    },
    persona: {
      line1: sanitizeText(p.line1, 18) || 'THE 2 A.M.',
      line2: sanitizeText(p.line2, 22) || 'CRATE DIGGER',
      pills: [
        rawPills[0] || 'PRE-99 PURIST',
        rawPills[1] || '128KBPS CLUB',
        rawPills[2] || '56K SURVIVOR',
      ],
      captionLine1: sanitizeText(p.captionLine1, 46) || 'You queued rare pre-99 rips over dial-up',
      captionLine2: sanitizeText(p.captionLine2, 46) || 'while keeping Winamp running all night.',
      captionHighlight: sanitizeText(p.captionHighlight, 48) || 'Your EQ is permanently stuck in a V-curve.',
    },
    transfers,
    totalPlaylistDuration: sanitizeText(raw.totalPlaylistDuration, 14) || '50:12/128k',
  };
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Strict HTTP method allow-list & security headers
app.use((req: Request, res: Response, next: NextFunction) => {
  if (!ALLOWED_METHODS.has(req.method)) {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
  );
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.use(express.json({ limit: '8kb' }));

app.get('/api/status', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    aiEnabled: Boolean(process.env.GEMINI_API_KEY?.trim()),
    model: MODEL_ID,
  });
});

// TODO(security): Public consumer demo endpoint without user login; protected by per-IP rate limiting,
// strict input allow-listing, 8kb payload cap, and server-side GEMINI_API_KEY isolation.
// Before scaling to high-traffic public production, add Cloud Armor / Firebase App Check or OAuth.
app.post('/api/generate', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const clientIp = req.ip || '127.0.0.1';
  if (isRateLimited(clientIp)) {
    res.status(429).json({ error: 'Whoa, 56K modem overloaded! Try again in a few minutes.' });
    return;
  }

  const artists = sanitizeText(req.body?.artists, 200);
  const vibeRaw = sanitizeText(req.body?.vibe, 20).toLowerCase();
  const vibe = ALLOWED_VIBES.has(vibeRaw) ? vibeRaw : 'eclectic';
  const handleRaw = sanitizeText(req.body?.handle, 24);
  const handle = /^@?[a-zA-Z0-9_.-]{1,24}$/.test(handleRaw) ? handleRaw : '';

  if (artists.length < 2) {
    res.status(400).json({ error: 'Please enter at least one pre-1999 artist or band.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured on the server. Add it in AI Studio / Cloud Run to enable live Gemini generation, or try the built-in pre-\'99 presets.',
      aiEnabled: false,
    });
    return;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const systemInstruction = [
      'You are a witty 1998 music archivist building a nostalgic "Napster Wrapped \'98" styled like Winamp 2.09 on Windows 98.',
      'CRITICAL RULE: EVERY SINGLE SONG AND ALBUM MUST BE STRICTLY RELEASED IN 1998 OR EARLIER (year <= 1998).',
      'Never include any song released in 1999 or later (for example, for Eminem ONLY use tracks from Infinite (1996) or Slim Shady EP (1997) like "Infinite", "Just Don\'t Give a F***", "Low Down, Dirty", "Murder, Murder" — NEVER The Slim Shady LP from 1999).',
      'If the user lists a post-1998 artist, pivot cleverly to their 1990s influences released <= 1998 and mention the time-travel joke in artistsFootnote.',
      'Include one hilarious classic Napster mislabeled MP3 filename (using <= 1998 songs) in both realityCheck.mislabeledExample and the 4th transfer row.',
      'Keep all strings crisp, punchy, and within the requested character lengths so they fit cleanly on an 800x600 Win98 screen.',
    ].join(' ');

    const userPrompt = [
      `Favorite artists/bands: ${artists}`,
      `Vibe: ${vibe}`,
      handle ? `Listener handle: ${handle}` : 'Listener handle: Strictly Pre-\'99',
      'Generate a complete, authentic, hilarious Napster Wrapped \'98 JSON payload obeying all <= 1998 constraints.',
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: MODEL_ID,
      system_instruction: systemInstruction,
      input: userPrompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: WRAPPED_JSON_SCHEMA,
      },
    });

    const text = interaction.output_text;
    if (!text) {
      res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
      return;
    }

    const parsed = JSON.parse(text) as Record<string, unknown>;
    const sanitized = clampPre99(parsed);
    res.json({ wrapped: sanitized, model: MODEL_ID });
  } catch (err) {
    console.error('Gemini generation error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(502).json({ error: 'Could not generate Wrapped right now. Please try again.' });
  }
});

// Serve production Vite build when present (AI Studio / Cloud Run)
app.use(express.static(DIST_DIR, { index: 'index.html' }));
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.method !== 'GET' || req.path.startsWith('/api/')) {
    next();
    return;
  }
  res.sendFile(path.join(DIST_DIR, 'index.html'), (err) => {
    if (err) {
      res.status(404).json({ error: 'Frontend build not found. Run npm run build first.' });
    }
  });
});

const PORT = Number(process.env.PORT) || 8080;
// Listen on 127.0.0.1 locally; bind 0.0.0.0 in Cloud Run (K_SERVICE) or production container
const HOST =
  process.env.HOST ||
  (process.env.K_SERVICE || process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');

app.listen(PORT, HOST, () => {
  console.log(`Napster Wrapped '98 server running on http://${HOST}:${PORT} (AI: ${Boolean(process.env.GEMINI_API_KEY?.trim()) ? MODEL_ID : 'demo-only'})`);
});
