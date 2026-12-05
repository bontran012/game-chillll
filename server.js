import 'dotenv/config';
import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';
import os from 'os';
import { registerUser, loginUser, updateUserProfile, getUserByUsername, getAdminCredentials, verifyAdminPassword, recordStudyTime, getStudyLeaderboard, getUserRooms, createUserRoom, getRoomOwnerUsername, verifyAuthToken } from './db.js';
import { RIDDLE_BANK, getRandomRiddle, checkRiddleAnswer } from './riddles.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
if (process.env.RENDER || process.env.TRUST_PROXY === '1') {
  app.set('trust proxy', 1);
}
const server = http.createServer(app);
const allowedOrigin = (process.env.ALLOWED_ORIGIN || '').trim();
const PRIVATE_IPV4_RE = /^(?:10\.(?:\d{1,3}\.){2}\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/;
const io = new Server(server, {
  cors: {
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      if (allowedOrigin && origin === allowedOrigin) return cb(null, true);
      try {
        const parsed = new URL(origin);
        const host = parsed.hostname.toLowerCase();
        if (
          (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
          (host === 'localhost' || host === '127.0.0.1' || PRIVATE_IPV4_RE.test(host))
        ) {
          return cb(null, true);
        }
        if (parsed.protocol === 'https:' && /^game-chill[a-z0-9-]*\.onrender\.com$/i.test(host)) {
          return cb(null, true);
        }
      } catch {}
      return cb(new Error('Origin not allowed by CORS'));
    }
  },
  transports: ['websocket', 'polling'],
  perMessageDeflate: false, // Zero compression latency on tiny real-time movement packets!
  pingInterval: 20000,
  pingTimeout: 30000
});

let currentPort = parseInt(process.env.PORT, 10) || 3000;

// Body parser
app.use(express.json({ limit: '512kb' }));

// Serve static frontend files
app.use(express.static(path.join(__dirname, 'public')));
app.use('/three', express.static(path.join(__dirname, 'node_modules/three')));

// ==========================================
// HELPERS & RATE LIMITING (Registered BEFORE routes!)
// ==========================================

function extractAuthToken(req) {
  const header = req.headers?.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  return req.body?.authToken || req.headers?.['x-auth-token'] || '';
}

function safeStr(val, maxLen = 120) {
  return (typeof val === 'string') ? val.trim().slice(0, maxLen) : '';
}

function safeOptStr(val, maxLen = 64) {
  if (val === undefined || val === null) return undefined;
  return (typeof val === 'string') ? val.trim().slice(0, maxLen) : undefined;
}

function sanitizePlayerPublic(pl) {
  if (!pl) return null;
  const { clientId: _omit, ...pub } = pl;
  return pub;
}

function escapeHtmlServer(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clampFiniteInt(val, min, max) {
  if (val === undefined || val === null) return undefined;
  const n = Number(val);
  if (!Number.isFinite(n)) return undefined;
  return Math.max(min, Math.min(max, Math.round(n)));
}

// Per-limiter sliding-window rate limiter using full route path (baseUrl + path)
function createRateLimiter(windowMs, maxRequests) {
  const buckets = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const routeKey = `${req.baseUrl || ''}${req.path || ''}`;
    const key = `${routeKey}:${ip}`;
    if (buckets.size > 2000) {
      for (const [k, entry] of buckets.entries()) {
        if (now - entry.start > windowMs) buckets.delete(k);
      }
    }
    let entry = buckets.get(key);
    if (!entry || now - entry.start > windowMs) {
      entry = { start: now, count: 1 };
      buckets.set(key, entry);
      return next();
    }
    entry.count++;
    if (entry.count > maxRequests) {
      return res.status(429).json({ success: false, message: 'Quá nhiều yêu cầu, vui lòng thử lại sau ít phút.' });
    }
    return next();
  };
}

const authRateLimiter = createRateLimiter(60 * 1000, 20);
const aiRateLimiter = createRateLimiter(60 * 1000, 20);
const adminRateLimiter = createRateLimiter(60 * 1000, 15);
app.use('/api/login', authRateLimiter);
app.use('/api/register', authRateLimiter);
app.use('/api/ai-mentor', aiRateLimiter);
app.use('/api/ai-advisor', aiRateLimiter);
app.use('/api/ai-flashcards', aiRateLimiter);
app.use('/api/admin', adminRateLimiter);
app.use('/api/ai-config', adminRateLimiter);

// ==========================================
// AUTH & USER DATABASE API ROUTES
// ==========================================

// Register
app.post('/api/register', async (req, res) => {
  try {
    const body = req.body || {};
    const user = await registerUser({
      username: safeStr(body.username, 32),
      password: typeof body.password === 'string' ? body.password : '',
      displayName: safeOptStr(body.displayName, 24),
      color: safeOptStr(body.color, 24),
      accessory: safeOptStr(body.accessory, 32),
      species: safeOptStr(body.species, 32),
      gender: safeOptStr(body.gender, 16),
      hairStyle: safeOptStr(body.hairStyle, 32),
      hairColor: safeOptStr(body.hairColor, 24),
      outfitType: safeOptStr(body.outfitType, 32),
      avatarModel: safeOptStr(body.avatarModel, 32),
      outfitColor: safeOptStr(body.outfitColor, 24),
      pantsColor: safeOptStr(body.pantsColor, 24),
      skinColor: safeOptStr(body.skinColor, 24)
    });
    res.json({ success: true, user });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Login
app.post('/api/login', async (req, res) => {
  try {
    const body = req.body || {};
    const user = await loginUser({
      username: safeStr(body.username, 32),
      password: typeof body.password === 'string' ? body.password : ''
    });
    res.json({ success: true, user });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Update Profile Customization & Persistent Game Data
app.post('/api/update-profile', async (req, res) => {
  try {
    const {
      username, displayName, color, accessory, gender, species, lastRoom, lastSpace,
      hairStyle, hairColor, outfitType, avatarModel, outfitColor, pantsColor, skinColor, rooms,
      fishCount, quizScore, activeRodSkin, fishInventory,
      studyPoints, studyTomatoes, studyStreak, studyLastDate, studyUnlocked, customDecks
    } = req.body;
    const token = extractAuthToken(req);
    if (!verifyAuthToken(username, token)) {
      return res.status(401).json({ success: false, message: 'Phiên đăng nhập không hợp lệ hoặc thiếu xác thực' });
    }
    const safeFishCount = clampFiniteInt(fishCount, 0, 100000);
    const safeQuizScore = clampFiniteInt(quizScore, 0, 1000000);
    const safeStudyPoints = clampFiniteInt(studyPoints, 0, 1000000);
    const safeStudyTomatoes = clampFiniteInt(studyTomatoes, 0, 100000);
    const safeStudyStreak = clampFiniteInt(studyStreak, 0, 3650);
    const VALID_ROD_SKINS = new Set(['bamboo', 'sakura', 'coral', 'thunder', 'phoenix', 'celestial']);
    const safeRodSkin = (typeof activeRodSkin === 'string' && VALID_ROD_SKINS.has(activeRodSkin)) ? activeRodSkin : undefined;
    let safeFishInventory = undefined;
    if (fishInventory && typeof fishInventory === 'object' && !Array.isArray(fishInventory)) {
      safeFishInventory = {};
      for (const [k, v] of Object.entries(fishInventory).slice(0, 64)) {
        if (typeof k !== 'string' || k.length > 64) continue;
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          const cnt = clampFiniteInt(v.count, 0, 99999);
          if (cnt > 0) {
            safeFishInventory[k] = {
              id: typeof v.id === 'string' ? v.id.slice(0, 40) : undefined,
              name: typeof v.name === 'string' ? v.name.slice(0, 64) : k,
              emoji: typeof v.emoji === 'string' ? v.emoji.slice(0, 12) : '🐟',
              desc: typeof v.desc === 'string' ? v.desc.slice(0, 220) : '',
              weight: clampFiniteInt(v.weight, 0, 1000) || 1,
              rarity: typeof v.rarity === 'string' ? v.rarity.slice(0, 24) : 'common',
              rarityLabel: typeof v.rarityLabel === 'string' ? v.rarityLabel.slice(0, 32) : '',
              weightKg: Number.isFinite(Number(v.weightKg)) ? Number(Number(v.weightKg).toFixed(2)) : undefined,
              lastWeightKg: Number.isFinite(Number(v.lastWeightKg)) ? Number(Number(v.lastWeightKg).toFixed(2)) : undefined,
              maxWeightKg: Number.isFinite(Number(v.maxWeightKg)) ? Number(Number(v.maxWeightKg).toFixed(2)) : undefined,
              count: cnt
            };
          }
        } else {
          const n = clampFiniteInt(v, 0, 99999);
          if (n > 0) safeFishInventory[k] = n;
        }
      }
    }
    let safeFishRecords = undefined;
    const rawFishRecords = req.body.fishRecords;
    if (rawFishRecords && typeof rawFishRecords === 'object' && !Array.isArray(rawFishRecords)) {
      safeFishRecords = {};
      for (const [k, v] of Object.entries(rawFishRecords).slice(0, 64)) {
        if (typeof k !== 'string' || k.length > 40) continue;
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          const mw = Number(v.maxWeight ?? v.maxWeightKg);
          const cnt = clampFiniteInt(v.count, 0, 99999);
          if (Number.isFinite(mw) && mw > 0 && mw <= 500) {
            safeFishRecords[k] = { maxWeight: Number(mw.toFixed(2)), ...(cnt !== undefined ? { count: cnt } : {}) };
          }
        } else {
          const num = Number(v);
          if (Number.isFinite(num) && num > 0 && num <= 500) {
            safeFishRecords[k] = Number(num.toFixed(2));
          }
        }
      }
    }
    const safeStudyUnlocked = Array.isArray(studyUnlocked)
      ? Array.from(new Set(studyUnlocked.filter(x => typeof x === 'string' && x.length <= 32))).slice(0, 32)
      : undefined;
    const safeCustomDecks = Array.isArray(customDecks)
      ? customDecks.slice(0, 20).map((d) => ({
          id: safeStr(String(d?.id || ''), 48).replace(/[^a-zA-Z0-9_-]/g, ''),
          name: safeStr(d?.name || 'Bộ thẻ', 48) || 'Bộ thẻ',
          cards: Array.isArray(d?.cards)
            ? d.cards.slice(0, 60).map((c) => ({
                q: safeStr(c?.q || '', 250),
                a: safeStr(c?.a || '', 450),
                ipa: safeStr(c?.ipa || '', 80),
                badge: safeStr(c?.badge || '', 40),
                author: safeStr(c?.author || '', 40)
              })).filter((c) => c.q || c.a)
            : []
        })).filter((d) => d.id)
      : undefined;
    // Note: `rooms` ownership is managed exclusively via /api/user-rooms/create (createUserRoom)
    const user = await updateUserProfile(username, {
      displayName: safeOptStr(displayName, 24),
      color: safeOptStr(color, 24),
      accessory: safeOptStr(accessory, 32),
      gender: safeOptStr(gender, 16),
      species: safeOptStr(species, 32),
      lastRoom: safeOptStr(lastRoom, 64),
      lastSpace: safeOptStr(lastSpace, 24),
      hairStyle: safeOptStr(hairStyle, 32),
      hairColor: safeOptStr(hairColor, 24),
      outfitType: safeOptStr(outfitType, 32),
      avatarModel: safeOptStr(avatarModel, 32),
      outfitColor: safeOptStr(outfitColor, 24),
      pantsColor: safeOptStr(pantsColor, 24),
      skinColor: safeOptStr(skinColor, 24),
      fishCount: safeFishCount, quizScore: safeQuizScore, activeRodSkin: safeRodSkin,
      fishInventory: safeFishInventory, fishRecords: safeFishRecords,
      studyPoints: safeStudyPoints, studyTomatoes: safeStudyTomatoes, studyStreak: safeStudyStreak,
      studyLastDate: safeOptStr(studyLastDate, 24),
      studyUnlocked: safeStudyUnlocked, customDecks: safeCustomDecks
    });
    if (!user) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
    }
    res.json({ success: true, user });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// User Room Management API (Max 2 rooms per user: island, study)
app.post('/api/user-rooms/create', (req, res) => {
  try {
    const { username, space, roomCode } = req.body;
    const token = extractAuthToken(req);
    if (!verifyAuthToken(username, token)) {
      return res.status(401).json({ success: false, message: 'Phiên đăng nhập không hợp lệ hoặc thiếu xác thực' });
    }
    const result = createUserRoom(username, space, roomCode);
    res.json(result);
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

app.get('/api/user-rooms/:username', (req, res) => {
  try {
    const token = extractAuthToken(req);
    if (!verifyAuthToken(req.params.username, token)) {
      return res.status(401).json({ success: false, message: 'Phiên đăng nhập không hợp lệ hoặc thiếu xác thực' });
    }
    const rooms = getUserRooms(req.params.username);
    res.json({ success: true, rooms });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Get User Profile (no-store so browser refresh always gets latest rooms/profile)
app.get('/api/me/:username', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const token = extractAuthToken(req);
  if (!verifyAuthToken(req.params.username, token)) {
    return res.status(401).json({ success: false, message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn' });
  }
  const user = await getUserByUsername(req.params.username);
  if (!user) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
  }
  const rooms = user.rooms || getUserRooms(req.params.username);
  res.json({ success: true, user: { ...user, rooms } });
});

// ==========================================
// ADMIN CONTROL PANEL API ROUTES
// ==========================================
function isAuthorizedAdmin(req) {
  const admin = getAdminCredentials();
  const secret = req.body?.secret;
  if (secret && verifyAdminPassword(secret)) return true;
  const token = extractAuthToken(req);
  return verifyAuthToken(admin.username, token);
}

app.post('/api/admin/stats', (req, res) => {
  if (!isAuthorizedAdmin(req)) {
    return res.status(403).json({ success: false, message: 'Từ chối truy cập: Sai mật khẩu hoặc thiếu quyền admin' });
  }
  const activeKey = getActiveGeminiKey();
  res.json({
    success: true,
    onlineCount: Object.keys(players).length,
    hasGeminiKey: Boolean(activeKey),
    provider: activeKey ? detectAiProvider(activeKey) : null,
    keyHint: activeKey ? `${activeKey.slice(0, 6)}...${activeKey.slice(-4)}` : null,
    aiHealthy: Boolean(activeKey) && !lastGeminiError,
    lastAiError: lastGeminiError || null,
    totalRiddles: RIDDLE_BANK.length,
    activeRooms: Object.keys(roomTVState)
  });
});

app.post('/api/admin/announcement', (req, res) => {
  if (!isAuthorizedAdmin(req)) {
    return res.status(403).json({ success: false, message: 'Từ chối truy cập: Sai mật khẩu hoặc thiếu quyền admin' });
  }
  const cleanMsg = (req.body?.message || '').trim();
  if (!cleanMsg) {
    return res.status(400).json({ success: false, message: 'Tin nhắn không được để trống' });
  }
  io.emit('server-announcement', {
    title: '📢 THÔNG BÁO TỪ QUẢN TRỊ VIÊN',
    message: cleanMsg,
    sender: '👑 Quản Trị Viên'
  });
  res.json({ success: true });
});

async function handleUpdateAdminAiKey(req, res) {
  if (!isAuthorizedAdmin(req)) {
    return res.status(403).json({ success: false, message: 'Từ chối truy cập: Sai mật khẩu hoặc thiếu quyền admin' });
  }
  const { apiKey } = req.body || {};
  if (typeof apiKey === 'string') {
    const trimmed = apiKey.trim();
    customAdminAiKey = trimmed;
    customGeminiKeyDisabled = trimmed === '';
    lastGeminiError = null;
    geminiModelCooldowns.clear();
  }
  const probe = await probeGeminiKeyLive(getActiveGeminiKey(), { trackGlobalState: true });
  res.json({
    success: true,
    hasKey: probe.hasKey,
    verified: probe.verified,
    provider: probe.provider,
    keyHint: probe.keyHint,
    model: probe.model,
    latencyMs: probe.latencyMs,
    lastAiError: probe.lastAiError
  });
}

app.post('/api/admin/ai-key', handleUpdateAdminAiKey);

app.post('/api/admin/ai-test', async (req, res) => {
  if (!isAuthorizedAdmin(req)) {
    return res.status(403).json({ success: false, message: 'Từ chối truy cập: Sai mật khẩu hoặc thiếu quyền admin' });
  }
  const draftKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
  const targetKey = draftKey || getActiveGeminiKey();
  const trackGlobalState = !draftKey || draftKey === getActiveGeminiKey();
  const probe = await probeGeminiKeyLive(targetKey, { trackGlobalState });
  res.json({ success: true, ...probe });
});

// ==========================================
// AI STUDY MENTOR & DYNAMIC RIDDLE GENERATOR
// ==========================================
// AI Key priority: Admin hot-swap -> GROQ_API_KEY -> OPENROUTER_API_KEY -> GEMINI_API_KEY -> GOOGLE_API_KEY
let customAdminAiKey = null;
let customGeminiKeyDisabled = false;
function getActiveGeminiKey() {
  if (customGeminiKeyDisabled) return '';
  if (typeof customAdminAiKey === 'string' && customAdminAiKey) return customAdminAiKey;
  return (
    process.env.GROQ_API_KEY ||
    process.env.OPENROUTER_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    ''
  ).trim();
}

function detectAiProvider(apiKey = '') {
  const k = String(apiKey || '').trim();
  if (k.startsWith('gsk_')) return 'groq';
  if (k.startsWith('sk-or-')) return 'openrouter';
  return 'gemini';
}

const OPENAI_COMPAT_PROVIDERS = {
  groq: {
    url: 'https://api.groq.com/openai/v1/chat/completions',
    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant']
  },
  openrouter: {
    url: 'https://openrouter.ai/api/v1/chat/completions',
    models: ['openrouter/free', 'meta-llama/llama-3.3-70b-instruct:free']
  }
};

const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.1-flash-lite-preview',
  'gemini-flash-lite-latest',
  'gemini-3.6-flash',
  'gemini-4-hydrogen',
  'gemini-3.5-flash'
];

function toOpenAIMessages(promptOrContents, systemInstruction = '') {
  const messages = [];
  if (systemInstruction) {
    messages.push({ role: 'system', content: String(systemInstruction) });
  }
  if (typeof promptOrContents === 'string') {
    messages.push({ role: 'user', content: promptOrContents });
  } else if (Array.isArray(promptOrContents)) {
    for (const turn of promptOrContents) {
      if (!turn) continue;
      const text = Array.isArray(turn.parts)
        ? turn.parts.map((p) => p?.text || '').filter(Boolean).join('\n')
        : '';
      if (!text) continue;
      messages.push({
        role: turn.role === 'model' ? 'assistant' : 'user',
        content: text
      });
    }
  }
  return messages;
}

// Track active riddle sessions in chat: username -> { riddle, attempts, startTime }
const activeRiddles = new Map();

let lastUsedGeminiModel = 'gemini-3.5-flash-lite';
let lastGeminiError = null;
const geminiModelCooldowns = new Map();

async function probeGeminiKeyLive(targetKey = '', { trackGlobalState = true } = {}) {
  const cleanKey = String(targetKey || '').trim();
  if (!cleanKey) {
    return {
      hasKey: false,
      verified: false,
      provider: null,
      keyHint: null,
      model: null,
      latencyMs: 0,
      lastAiError: { code: 'NO_KEY', message: 'Chưa cấu hình AI API Key (Gemini / Groq / OpenRouter)' }
    };
  }
  const provider = detectAiProvider(cleanKey);
  const keyHint = `${cleanKey.slice(0, 6)}...${cleanKey.slice(-4)}`;
  const metaOut = {};
  const t0 = Date.now();
  const reply = await callGeminiAPI('Reply OK in 1 word.', '', {
    temperature: 0,
    maxOutputTokens: 16,
    apiKeyOverride: cleanKey,
    bypassCooldown: true,
    trackGlobalState,
    metaOut
  });
  const latencyMs = Date.now() - t0;
  return {
    hasKey: true,
    verified: Boolean(reply),
    provider,
    keyHint,
    model: metaOut.model || null,
    latencyMs,
    lastAiError: reply ? null : (metaOut.error || { code: 'UNAVAILABLE', message: 'Không nhận được phản hồi từ AI' })
  };
}

function buildProviderRequest(provider, apiKey, model, promptOrContents, systemInstruction, options) {
  if (provider === 'gemini') {
    const contents = typeof promptOrContents === 'string'
      ? [{ parts: [{ text: promptOrContents }] }]
      : promptOrContents;
    const payload = {
      contents,
      generationConfig: {
        temperature: options.temperature ?? 0.75,
        maxOutputTokens: options.maxOutputTokens ?? 1200
      }
    };
    if (systemInstruction) {
      payload.systemInstruction = { parts: [{ text: systemInstruction }] };
    }
    return {
      url: `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      payload
    };
  }

  const cfg = OPENAI_COMPAT_PROVIDERS[provider];
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`
  };
  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://game-chillll-1.onrender.com';
    headers['X-Title'] = 'Cozy Island 3D';
  }
  return {
    url: cfg.url,
    headers,
    payload: {
      model,
      messages: toOpenAIMessages(promptOrContents, systemInstruction),
      temperature: options.temperature ?? 0.75,
      max_tokens: options.maxOutputTokens ?? 1200
    }
  };
}

function extractProviderText(provider, data) {
  if (provider === 'gemini') {
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const answerPart = parts.find((p) => !p.thought && typeof p.text === 'string' && p.text.trim()) || parts[0];
    return answerPart?.text || null;
  }
  return data?.choices?.[0]?.message?.content || null;
}

// Unified AI caller: automatically routes gsk_ (Groq), sk-or- (OpenRouter), or Google Gemini keys
async function callGeminiAPI(promptOrContents, systemInstruction = '', options = {}) {
  const trackGlobal = options.trackGlobalState !== false;
  const apiKey = (options.apiKeyOverride || getActiveGeminiKey() || '').trim();
  if (!apiKey) {
    const errObj = { code: 'NO_KEY', message: 'Chưa cấu hình AI API Key (Gemini / Groq / OpenRouter)' };
    if (trackGlobal) lastGeminiError = errObj;
    if (options.metaOut) options.metaOut.error = errObj;
    return null;
  }
  if (typeof promptOrContents !== 'string' && !Array.isArray(promptOrContents)) {
    return null;
  }

  const provider = detectAiProvider(apiKey);
  const candidateModels = provider === 'gemini'
    ? GEMINI_MODELS
    : OPENAI_COMPAT_PROVIDERS[provider].models;
  const now = Date.now();
  const cooldownKey = (m) => `${provider}:${m}`;
  const activeCandidates = options.bypassCooldown
    ? candidateModels
    : candidateModels.filter((m) => (geminiModelCooldowns.get(cooldownKey(m)) || 0) <= now);
  const modelsToTry = activeCandidates.length > 0 ? activeCandidates : candidateModels;

  for (let i = 0; i < modelsToTry.length; i++) {
    const model = modelsToTry[i];
    const hasFallbacksLeft = i < modelsToTry.length - 1;
    const timeoutMs = hasFallbacksLeft ? 6000 : 12000;
    try {
      const { url, headers, payload } = buildProviderRequest(
        provider, apiKey, model, promptOrContents, systemInstruction, options
      );

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      let res;
      try {
        res = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
          signal: controller.signal
        });
      } finally {
        clearTimeout(timeout);
      }

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        const errMsg = errBody?.error?.message || errBody?.message || `HTTP ${res.status}`;
        const errObj = { code: String(res.status), message: String(errMsg).slice(0, 180) };
        if (trackGlobal) {
          lastGeminiError = errObj;
          const cooldownMs = (res.status === 404 || res.status === 403)
            ? 60 * 60 * 1000
            : (res.status === 429 ? 45 * 1000 : 2 * 60 * 1000);
          geminiModelCooldowns.set(cooldownKey(model), Date.now() + cooldownMs);
        }
        if (options.metaOut) options.metaOut.error = errObj;
        console.warn(`[AI ${provider}:${model} Status]`, res.status, errObj.message);
        if (res.status === 400 || res.status === 401 || res.status === 403) {
          return null;
        }
        continue;
      }
      const data = await res.json();
      const text = extractProviderText(provider, data);
      if (text) {
        if (trackGlobal) {
          geminiModelCooldowns.delete(cooldownKey(model));
          lastGeminiError = null;
          lastUsedGeminiModel = model;
        }
        if (options.metaOut) {
          options.metaOut.model = model;
          options.metaOut.provider = provider;
          options.metaOut.error = null;
        }
        return text;
      }
    } catch (err) {
      const errObj = { code: 'TIMEOUT', message: String(err.message || 'Fetch timeout').slice(0, 180) };
      if (trackGlobal) {
        lastGeminiError = errObj;
        geminiModelCooldowns.set(cooldownKey(model), Date.now() + 2 * 60 * 1000);
      }
      if (options.metaOut) options.metaOut.error = errObj;
      console.warn(`[AI ${provider}:${model} Error]`, err.message);
    }
  }
  return null;
}

// Master System Instruction: Authentic, Structured Academic & Student Life Advisor (Thầy Cú Mèo)
const ADVISOR_SYSTEM_INSTRUCTION = `Bạn là Thầy Cú Mèo 🦉 — Cố vấn Học đường (Academic & Student Life Advisor) tại Thư Viện 3D Cozy Campus và Đại học Duy Tân (DTU).

🎯 PHONG THÁI CỐ VẤN HỌC ĐƯỜNG CHUẨN MỰC:
1. **Lắng nghe thấu đáo – Phân tích rõ ràng – Gợi ý hành động cụ thể**:
   - Đáp đúng trọng tâm câu hỏi của sinh viên, giọng điệu ấm áp, điềm tĩnh, đáng tin cậy như một thầy cố vấn học tập thật sự.
   - Không sáo rỗng, không lặp lại câu hỏi của người dùng, không tự ghi tiền tố "Thầy Cú Mèo:" ở đầu câu trả lời (vì khung chat đã có tên Thầy).
   - Với câu chào hỏi hoặc câu ngắn, trả lời gọn gàng tự nhiên (1-3 câu) và hỏi nhẹ xem sinh viên cần hỗ trợ việc gì.
   - Với câu hỏi về học tập, kế hoạch, tâm lý, ngành nghề hoặc DTU, trình bày mạch lạc theo từng ý ngắn gọn, thực tế, dễ áp dụng ngay.

🎓 DỮ LIỆU CHÍNH XÁC VỀ ĐẠI HỌC DUY TÂN (DTU):
- Thành lập: 11/11/1994 theo QĐ 666/TTg của Thủ tướng Chính phủ; người sáng lập: NGƯT. Lê Công Cơ.
- Chuyển đổi thành "Đại học Duy Tân": 07/10/2024 theo Quyết định 1115/QĐ-TTg (đại học ngoài công lập đầu tiên tại Việt Nam hoạt động theo mô hình Đại học đa trường thành viên).
- Xếp hạng: QS World University Rankings 2026 đạt #=482 thế giới (tăng 13 bậc từ #=495 năm 2025, Top 500 thế giới).
- Kiểm định quốc tế: 7 chương trình đạt chuẩn ABET (Hoa Kỳ: Kỹ thuật Phần mềm, Kỹ thuật Điện-Điện tử, Kỹ thuật Mạng, Hệ thống Thông tin Quản lý, Công nghệ Thực phẩm, Công nghệ Kỹ thuật Xây dựng, Kỹ thuật Điều khiển & Tự động hóa); kiểm định UNWTO.TedQual (Liên Hợp Quốc) cho khối Du lịch - Khách sạn.
- 6 Trường thành viên (+ Khoa Đào tạo Quốc tế): Trường Khoa học Máy tính & Trí tuệ Nhân tạo (SCA - hợp tác CMU), Trường Công nghệ & Kỹ thuật (SET - hợp tác CSU/Cal Poly & Purdue), Trường Kinh tế & Kinh doanh (CBE/SBE - hợp tác PSU), Trường Y Dược (CMP/UMP - MedSIM), Trường Du lịch (HTi/HTTS), Trường Ngôn ngữ - Xã hội Nhân văn (SLH/FLSH).
- Cơ sở tại Đà Nẵng: Trụ sở chính 254 Nguyễn Văn Linh (Q. Thanh Khê), 03 Quang Trung (Q. Hải Châu), 137 Nguyễn Văn Linh (Q. Hải Châu), 209 Phan Thanh (Q. Thanh Khê), Hòa Khánh Nam (Q. Liên Chiểu).
- Triết lý giáo dục: "Nhân văn - Dân tộc - Dân chủ - Đổi mới - Sáng tạo". Khẩu hiệu: "Tất cả vì quyền lợi học tập và việc làm của sinh viên".

💬 XƯNG HÔ: Xưng "Thầy", gọi "em". Ngắn gọn, chân thành, thiết thực.`;

// Helper to normalize Vietnamese text for accurate offline intent routing
function normalizeAdvisorText(str = '') {
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Comprehensive Academic & Student Life Advisor Engine (Structured, Accurate, Non-Repetitive)
function getCuratedAdvisorAdvice(query = '', history = []) {
  const raw = (query || '').trim();
  const q = normalizeAdvisorText(raw);

  // Helper to match whole words/phrases cleanly (prevents substring false-positives like "it" inside "thịt"/"ít")
  const rawLower = raw.toLowerCase();
  const paddedQ = ` ${q} `;
  const has = (...words) => words.some(w => {
    const clean = w.trim();
    return clean ? paddedQ.includes(` ${clean} `) : false;
  });
  const hasRaw = (...words) => words.some(w => {
    const esc = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|[^\\p{L}\\p{N}])${esc}(?:$|[^\\p{L}\\p{N}])`, 'iu').test(rawLower);
  });

  // 1. Short greetings only (don't hijack substantive questions that start with "chào thầy, em muốn hỏi...")
  if (
    q.length <= 28 &&
    has('chao', 'hello', 'hi ', 'hey', 'thay oi', 'e thay', 'alo', 'xin chao') &&
    !has('gpa', 'thi', 'hoc', 'deadline', 'nganh', 'truong', 'diem', 'cv', 'ojt', 'nckh', 'stress', 'met', 'toeic', 'ielts')
  ) {
    return `Chào em! Hôm nay việc học của em thế nào rồi? Nếu em đang cần gỡ rối về kế hoạch học tập, tính GPA, ôn thi, chọn ngành, làm đồ án hay chỉ muốn chia sẻ chuyện áp lực học đường, cứ nói cụ thể để Thầy tư vấn sát nhất cho em nhé.`;
  }

  // 2. Gratitude / Closing
  if (q.length <= 45 && has('cam on', 'thanks', 'thank you', 'ok thay', 'da hieu', 'hay qua', 'tuyet voi')) {
    return `Không có gì đâu em! Chúc em học tập hiệu quả và giữ tinh thần thật thoải mái nhé. Lúc nào cần lập kế hoạch ôn thi hay gặp khó khăn trong môn học, cứ quay lại Thư Viện 3D trao đổi tiếp với Thầy.`;
  }

  // 3. Identity / Capabilities
  if (has('thay la ai', 'ban la ai', 'thay lam duoc gi', 'co van la gi')) {
    return `Thầy là **Thầy Cú Mèo — Cố vấn Học đường** tại Thư Viện 3D và Đại học Duy Tân.\n\nEm có thể trao đổi trực tiếp với Thầy về:\n1. **Học vụ & Điểm số:** Cách tính GPA thang 4, đăng ký tín chỉ, học cải thiện, săn học bổng.\n2. **Phương pháp học & Ôn thi:** Lập lịch ôn thi nước rút, Feynman, Active Recall, Pomodoro, quản lý deadline.\n3. **Định hướng & Sự nghiệp:** 6 Trường thành viên DTU, chuẩn đầu ra TOEIC/IELTS/MOS, NCKH, đồ án Capstone, CV & thực tập OJT.\n4. **Tâm lý học đường:** Vượt qua trì hoãn, stress, mất tập trung và cân bằng học – làm thêm.\n\nEm đang quan tâm mảng nào nhất hiện tại?`;
  }

  // 4. NCKH / Capstone / Đồ án tốt nghiệp
  if (has('nckh', 'nghien cuu khoa hoc', 'capstone', 'do an', 'luan van', 'khoa luan')) {
    return `Để bắt đầu **Nghiên cứu khoa học sinh viên (NCKH)** hoặc **Đồ án Capstone** thật bài bản tại DTU, em hãy đi theo lộ trình 4 bước sau:\n\n1. **Chọn đề tài vừa sức & có tính ứng dụng:** Xuất phát từ chính môn chuyên ngành em thích (ví dụ: app quản lý, AI nhận diện, khảo sát hành vi khách hàng, mô hình tối ưu...). Đừng chọn đề tài quá rộng.\n2. **Tìm giảng viên hướng dẫn (GVHD) sớm:** Chủ động gửi email ngắn gọn cho thầy/cô bộ môn kèm 2–3 ý tưởng sơ bộ và lý do em chọn đề tài đó.\n3. **Đọc tài liệu chuẩn (Literature Review):** Tìm 5–10 bài báo gần đây trên Google Scholar / IEEE / ScienceDirect để biết người ta đã làm gì và điểm mới của nhóm em nằm ở đâu.\n4. **Chia mốc theo tuần:** Tuần 1–2 chốt đề cương; Tuần 3–6 triển khai thực nghiệm/khảo sát; Tuần 7–8 viết báo cáo và tập thuyết trình phản biện.\n\nEm đang học ngành gì và đã có ý tưởng đề tài nào trong đầu chưa? Nhắn Thầy để Thầy gợi ý hướng đi cụ thể hơn nhé!`;
  }

  // 5. Chuẩn đầu ra Ngoại ngữ (TOEIC / IELTS) & Tin học (MOS)
  if (has('toeic', 'ielts', 'ngoai ngu', 'tieng anh', 'mos', 'tin hoc', 'chuan dau ra', 'mat goc')) {
    return `Về **Chuẩn đầu ra Ngoại ngữ & Tin học** để ra trường đúng hạn mà không bị áp lực năm cuối, Thầy khuyên em lên kế hoạch từ năm 2–3:\n\n1. **Ngoại ngữ (TOEIC / IELTS):**\n   • Tùy chương trình (đại trà, tiên tiến hay chuyên ngữ) mức yêu cầu sẽ khác nhau — em nhớ kiểm tra thông báo mới nhất trên cổng **MyDTU** theo đúng khóa học của mình.\n   • **Lộ trình 3 tháng cho người mất gốc / nền yếu:** Tháng 1 ôn chắc ngữ pháp cốt lõi + 600 từ vựng TOEIC cơ bản; Tháng 2 luyện nghe Part 1–4 theo phương pháp chép chính tả + Shadowing 20 phút/ngày; Tháng 3 giải đề ETS bấm giờ thật và ghi sổ lỗi sai.\n2. **Tin học văn phòng (MOS / Ứng dụng CNTT):**\n   • Nên hoàn thành sớm Word / Excel / PowerPoint ở năm 1–2 vì vừa đạt chuẩn đầu ra, vừa phục vụ trực tiếp cho làm báo cáo, slide thuyết trình và xử lý số liệu đồ án.\n\nHiện tại trình độ tiếng Anh của em đang ở mức nào (mới bắt đầu, khoảng 350–450 hay muốn kéo lên 650+)? Thầy sẽ gợi ý lịch luyện mỗi ngày cho em.`;
  }

  // 6. GPA, tín chỉ, rớt môn, học cải thiện, học bổng, thang điểm 4
  if (has('gpa', 'tin chi', 'diem', 'hoc bong', 'rot mon', 'hoc lai', 'cai thien', 'canh bao hoc vu', 'thang 4')) {
    return `Về **chiến lược tối ưu GPA & học chế tín chỉ**, em nắm chắc 4 nguyên tắc cốt lõi này sẽ quản lý bảng điểm rất chủ động:\n\n1. **Hiểu quy đổi điểm thang 4:** Thường A/A+ (~8.5–10) = 4.0, B+ (~8.0–8.4) = 3.5, B (~7.0–7.9) = 3.0, C+ (~6.5–6.9) = 2.5, C (~5.5–6.4) = 2.0, D (~4.0–5.4) = 1.0–1.5, F (<4.0) = 0. *(Mỗi môn nhân theo số tín chỉ nên môn 3–4 tín ảnh hưởng GPA gấp đôi môn 2 tín.)*\n2. **Giữ chắc điểm quá trình:** Đừng bỏ buổi và hãy làm nghiêm túc bài tập/giữa kỳ để kéo điểm quá trình lên 8.5–9.5; khi đó bài thi cuối kỳ sẽ nhẹ áp lực hơn rất nhiều.\n3. **Xử lý môn điểm thấp / rớt môn:** Nếu lỡ bị F phải học lại ngay kỳ gần nhất để tránh trễ môn tiên quyết. Nếu điểm D hoặc C ở môn nhiều tín chỉ làm tụt GPA, hãy đăng ký **học cải thiện** vào kỳ Hè.\n4. **Săn học bổng:** Duy trì GPA tích lũy từ **3.20 (Giỏi)** trở lên (hoặc **3.60 Xuất sắc**) và điểm rèn luyện loại Tốt, không có môn nào bị F trong học kỳ xét.\n\nEm đang muốn tính thử GPA mục tiêu hay đang gặp khó với môn cụ thể nào? Cứ nói rõ số tín chỉ và tình hình để Thầy tư vấn kỹ hơn nhé.`;
  }

  // 7. Thực tập OJT, CV, phỏng vấn, việc làm
  if (has('thuc tap', 'ojt', 'cv', 'portfolio', 'viec lam', 'doanh nghiep', 'phong van', 'xin viec')) {
    return `Để kỳ **Thực tập doanh nghiệp (OJT)** và hồ sơ xin việc ghi điểm mạnh với nhà tuyển dụng, em cần chuẩn bị 4 đầu mục sau:\n\n1. **CV gọn đúng 1 trang:** Tập trung vào kỹ năng thực tế, công cụ đã dùng và **kết quả định lượng được** (ví dụ: *"Xây dựng website bán hàng bằng React/Node cho đồ án môn học, đạt 9.2/10"* thay vì chỉ ghi *"biết lập trình web"*).\n2. **Portfolio / GitHub / Sản phẩm mẫu:** Chọn 2–3 đồ án tốt nhất, trình bày rõ bài toán – vai trò của em – sản phẩm cuối cùng (có link demo hoặc ảnh chụp).\n3. **Chuẩn bị phỏng vấn theo công thức STAR:** Khi kể về trải nghiệm, luôn nêu rõ *Tình huống (S) → Nhiệm vụ (T) → Hành động của em (A) → Kết quả (R)*.\n4. **Chủ động nộp sớm:** Tìm hiểu doanh nghiệp đối tác của khoa/trường trước kỳ OJT 1–2 tháng để không bị cập rập.\n\nEm đang học ngành nào? Nói cho Thầy biết để Thầy gợi ý những kỹ năng và dự án nên đưa vào CV nhé!`;
  }

  // 8. Ôn thi hiệu quả, ghi nhớ, Feynman, ôn nước rút
  if (has('on thi', 'hoc hieu qua', 'feynman', 'tri nho', 'hoc bai', 'ghi nho', 'nuoc rut', 'hoc thuoc', 'thi cu')) {
    return `Để **ôn thi nhớ sâu và đạt điểm cao** thay vì đọc lướt rồi quên sạch, em hãy áp dụng quy trình 3 bước đã được khoa học chứng minh:\n\n1. **Active Recall (Chủ động gợi nhớ):** Đừng chỉ đọc lại slide và tô highlight. Sau mỗi chương, hãy gấp vở lại và tự viết ra 5 ý chính hoặc trả lời câu hỏi không nhìn tài liệu.\n2. **Kỹ thuật Feynman:** Thử giảng lại khái niệm khó bằng ngôn ngữ đơn giản như đang giải thích cho người chưa biết gì. Chỗ nào em bị khựng chính là lỗ hổng cần xem lại ngay.\n3. **Luyện đề & Ôn ngắt quãng (Spaced Repetition):** Dành 40% thời gian cuối để bấm giờ giải đề các năm trước, ôn lại các phần hay sai sau 1 ngày – 3 ngày – 7 ngày.\n\nEm còn mấy ngày nữa thi và đang ôn môn lý thuyết hay môn bài tập? Nhắn Thầy để Thầy chia lịch ôn từng ngày cho em!`;
  }

  // 9. Quản lý deadline, quá tải, trì hoãn, mất tập trung
  if (has('deadline', 'ap luc', 'stress', 'qua tai', 'hoang', 'lo lang', 'tri hoan', 'luoi', 'mat tap trung', 'dien thoai', 'mang xa hoi')) {
    return `Khi bị **deadline dồn dập, áp lực hoặc trì hoãn**, điều dễ làm mình kiệt sức nhất là nhìn cả đống việc cùng lúc. Em hãy gỡ nút thắt ngay bằng 4 bước ngắn này:\n\n1. **Xả hết ra giấy (Brain Dump):** Viết toàn bộ việc đang nợ ra danh sách, rồi chọn **ĐÚNG 1 việc gấp & quan trọng nhất** để xử lý trước (gác phần còn lại sang một bên).\n2. **Quy tắc 5 phút phá trì hoãn:** Đừng ép mình "làm xong cả bài". Chỉ cam kết ngồi mở tài liệu làm đúng 5 phút — khi qua rào cản khởi đầu, não sẽ tự có đà làm tiếp.\n3. **Chặn xao nhãng & bật Pomodoro:** Đặt điện thoại ở chế độ máy bay hoặc để xa tầm tay, bật **Đồng hồ Pomodoro 25 phút** ngay trên thanh công cụ Thư Viện 3D, xong nghỉ 5 phút uống nước.\n4. **Ngủ đủ trước khi thi:** Thức trắng đêm làm giảm trí nhớ ngắn hạn rất mạnh; ngủ 6–7 tiếng giúp em làm bài sáng suốt hơn nhiều.\n\nHiện tại em đang có những deadline nào gấp nhất trong tuần này? Kể Thầy nghe để hai thầy trò sắp xếp thứ tự ưu tiên nhé!`;
  }

  // 10. Tâm lý: mệt mỏi, buồn, chán, mất động lực, burnout, peer pressure (use accented raw checks for short ambiguous words)
  if (hasRaw('mệt', 'mệt mỏi', 'buồn', 'chán', 'nản', 'tuyệt vọng', 'bất lực') || has('met moi', 'mat dong luc', 'burnout', 'dong trang lua', 'peer pressure', 'ap luc gia dinh', 'chan nan', 'chan doi')) {
    return `Thầy nghe và hiểu cảm giác hụt hơi của em lúc này. Ai đi học cũng có những giai đoạn chững lại, cảm thấy bản thân chậm hơn bạn bè hoặc kiệt sức — điều đó **không có nghĩa là em kém cỏi**, mà chỉ là tâm trí em đang cần được nghỉ ngơi và sắp xếp lại.\n\nEm thử làm 3 điều nhỏ ngay hôm nay nhé:\n1. **Cho phép mình nghỉ thật sự 30 phút:** Không mở bài vở, không lướt mạng so sánh với người khác — hãy uống nước ấm, đi dạo một vòng hoặc nghe nhạc nhẹ.\n2. **Thu nhỏ mục tiêu lại:** Hôm nay chỉ cần hoàn thành 1 đầu việc thật nhỏ (ví dụ: đọc xong 1 mục hoặc làm 2 bài tập) là đã rất đáng ghi nhận rồi.\n3. **Đừng ôm áp lực một mình:** Chia sẻ với bạn thân, gia đình hoặc giảng viên cố vấn khi em thấy quá sức.\n\nĐiều gì đang làm em nặng lòng nhất lúc này? Nếu muốn tâm sự rõ hơn, Thầy vẫn đang lắng nghe em đây.`;
  }

  // 11. 6 Trường thành viên & Chọn ngành / Định hướng DTU
  if (has('6 truong', 'sau truong', 'truong thanh vien', 'chon nganh', 'dinh huong', 'sca', 'scs', 'sbe', 'cbe', 'set', 'cmp', 'ump', 'hti', 'slh', 'flsh')) {
    return `**Đại học Duy Tân** hiện tổ chức đào tạo theo mô hình đa ngành với **6 Trường thành viên** (cùng Khoa Đào tạo Quốc tế):\n\n1. **Trường Khoa học Máy tính & Trí tuệ Nhân tạo (SCA):** CNTT, Kỹ thuật Phần mềm, AI, An toàn Thông tin — hợp tác chuyển giao giáo trình **Carnegie Mellon (CMU)**.\n2. **Trường Công nghệ & Kỹ thuật (SET):** Xây dựng, Kiến trúc, Cơ điện tử, Điện - Điện tử, Tự động hóa, Ô tô — hợp tác **CSU/Cal Poly & Purdue**.\n3. **Trường Kinh tế & Kinh doanh (CBE/SBE):** Quản trị Kinh doanh, Tài chính - Ngân hàng, Kế toán, Marketing, Logistics — hợp tác **Penn State (PSU)**.\n4. **Trường Du lịch (HTi/HTTS):** Quản trị Khách sạn, Nhà hàng, Lữ hành — đạt kiểm định quốc tế **UNWTO.TedQual** của Liên Hợp Quốc.\n5. **Trường Y Dược (CMP/UMP):** Bác sĩ Đa khoa, Răng - Hàm - Mặt, Dược học, Điều dưỡng — thực hành với **Trung tâm Mô phỏng Y khoa MedSIM**.\n6. **Trường Ngôn ngữ - Xã hội Nhân văn (SLH/FLSH):** Ngôn ngữ Anh/Trung/Nhật/Hàn, Quan hệ Quốc tế, Luật Kinh tế, Truyền thông.\n\nEm đang học (hoặc dự định theo) khối ngành nào để Thầy tư vấn lộ trình kỹ năng sát nhất nhé?`;
  }

  // 12. Thông tin chính xác về Đại học Duy Tân (lịch sử, cơ sở, xếp hạng, ABET)
  if (has('duy tan', 'dtu', 'co so', 'dia chi', 'abet', 'xep hang', 'qs', 'thanh lap', 'le cong co', '1115', 'quang trung', 'nguyen van linh', 'hoa khanh')) {
    return `Thầy tóm tắt nhanh các **thông tin chính thức, chuẩn xác về Đại học Duy Tân (DTU)** cho em:\n\n1. **Lịch sử & Vị thế:** Thành lập ngày **11/11/1994** (QĐ 666/TTg) bởi **NGƯT. Lê Công Cơ**. Ngày **07/10/2024**, theo **QĐ 1115/QĐ-TTg**, trường chính thức chuyển thành **Đại học Duy Tân** — đại học ngoài công lập đầu tiên tại Việt Nam hoạt động theo mô hình Đại học đa trường thành viên.\n2. **Xếp hạng & Kiểm định:** Đạt hạng **#=482 thế giới** tại **QS World University Rankings 2026** (tăng 13 bậc từ #=495 năm 2025, Top 500 thế giới); sở hữu **7 chương trình đạt chuẩn ABET (Hoa Kỳ)** và kiểm định **UNWTO.TedQual** (Liên Hợp Quốc).\n3. **Các cơ sở tại Đà Nẵng:** Trụ sở chính **254 Nguyễn Văn Linh** (Q. Thanh Khê), **03 Quang Trung** (Q. Hải Châu), **137 Nguyễn Văn Linh** (Q. Hải Châu), **209 Phan Thanh** (Q. Thanh Khê) và cơ sở **Hòa Khánh Nam** (Q. Liên Chiểu).\n\nEm cần tìm hiểu chi tiết hơn về cơ sở nào, ngành nào hay chính sách sinh viên nào không?`;
  }

  // 13. Làm việc nhóm, thuyết trình
  if (has('lam viec nhom', 'nhom', 'thuyet trinh', 'ganh team', 'slide', 'bao cao')) {
    return `Kỹ năng **làm việc nhóm & thuyết trình** là điểm cộng rất lớn ở đại học. Thầy gợi ý em 3 mẹo thực chiến:\n\n1. **Chia việc rõ ngay buổi đầu:** Ghi thành bảng gồm *Ai làm phần nào – Deadline cụ thể – Tiêu chí bàn giao* trên nhóm chat hoặc Bảng Ghi Chú trong Thư Viện 3D để tránh đùn đẩy.\n2. **Xử lý thành viên trễ việc:** Đặt deadline nội bộ sớm hơn hạn nộp thật 2–3 ngày và kiểm tra tiến độ giữa kỳ thay vì đợi sát giờ mới phát hiện thiếu bài.\n3. **Slide & Thuyết trình:** Mỗi slide tối đa 4–5 ý ngắn + hình/biểu đồ trực quan (không copy cả đoạn văn dài). Tập nói thử thành tiếng 2 lần để canh đúng thời gian và tự tin giao tiếp bằng ánh mắt.\n\nNhóm em đang làm môn gì hoặc đang vướng khâu nào nhất?`;
  }

  // 14. Lập kế hoạch học kỳ / Cân bằng học và làm thêm
  if (has('lam them', 'part time', 'can bang', 'thoi gian bieu', 'ke hoach', 'sap xep')) {
    return `Để **cân bằng tốt giữa việc học và làm thêm (hoặc hoạt động CLB)**, em nên áp dụng 3 nguyên tắc vàng sau:\n\n1. **Giới hạn giờ làm thêm:** Không nên vượt quá **15–20 giờ/tuần** trong học kỳ chính; ưu tiên công việc liên quan tới chuyên ngành (trợ giảng, gia sư tiếng Anh, thực tập bán thời gian, media...) để vừa có thu nhập vừa đẹp CV.\n2. **Khóa lịch cố định (Time Blocking):** Đầu tuần chốt trước khung giờ học trên lớp, giờ tự học cốt lõi và giờ nghỉ ngơi, sau đó mới xếp ca làm vào khoảng trống.\n3. **Giảm ca trước tuần thi 2 tuần:** Thỏa thuận trước với quản lý để dồn toàn lực giữ vững GPA, tránh vì lương part-time ngắn hạn mà phải đóng tiền học lại.\n\nHiện một tuần em đang đi học mấy buổi và dự định làm thêm công việc gì?`;
  }

  // 15. Học lập trình / CNTT / Toán / Môn chuyên ngành khó (no bare "it" to avoid matching Vietnamese "ít")
  if (has('lap trinh', 'code', 'cntt', 'cong nghe thong tin', 'ky thuat phan mem', 'toan cao cap', 'giai tich', 'xac suat', 'mon kho', 'khong hieu bai') || hasRaw('toán', 'c++', 'python', 'java', 'javascript')) {
    return `Với các **môn kỹ thuật / lập trình / toán đại học** có độ khó cao, đọc lý thuyết suông rất dễ nản. Em hãy đổi sang cách học thực hành theo 3 bước:\n\n1. **Hiểu ví dụ mẫu trước khi học định lý:** Với Toán, làm lại từng bước 2 ví dụ chuẩn trong giáo trình rồi mới tự giải bài tương tự. Với Lập trình, tự gõ lại code chạy thử, cố tình sửa vài dòng để xem chương trình thay đổi ra sao.\n2. **Học theo bài toán nhỏ:** Mỗi ngày chỉ giải 2–3 bài cơ bản nhưng hiểu bản chất 100%, tốt hơn nhiều việc chép 20 bài giải sẵn.\n3. **Hỏi đúng trọng tâm:** Khi bí hơn 20 phút, hãy ghi rõ *"Em đã thử cách A, gặp lỗi B ở bước C"* rồi hỏi giảng viên hoặc bạn học — em sẽ hiểu sâu và nhớ rất lâu.\n\nEm đang bị vướng ở môn cụ thể nào? Kể Thầy nghe để Thầy chỉ cách gỡ nhé!`;
  }

  // 16. Thoughtful, advisor-like open response (asks clarifying question instead of generic canned line)
  const turnCount = Array.isArray(history) ? history.length : 0;
  if (turnCount >= 2) {
    return `Thầy đã ghi nhận chia sẻ của em. Để Thầy đưa ra lời khuyên sát thực tế nhất cho trường hợp này, em có thể nói rõ thêm 1–2 chi tiết được không:\n\n• Em đang là sinh viên năm mấy / học khối ngành nào?\n• Khó khăn cụ thể nhất em muốn giải quyết ngay trong tuần này là gì (điểm số, ôn thi, deadline, định hướng ngành, hay chuẩn đầu ra)?`;
  }

  return `Thầy hiểu câu hỏi của em rồi. Để tư vấn đúng trọng tâm và giúp em có phương án làm được ngay, em chia sẻ thêm một chút bối cảnh nhé — ví dụ em đang gặp vướng mắc cụ thể ở **môn học / kỳ thi**, **tính GPA & tín chỉ**, **định hướng ngành & việc làm OJT**, hay **quản lý thời gian & áp lực học tập**? Em cũng có thể chọn nhanh một chủ đề gợi ý ngay bên dưới!`;
}

// Serve 100% verified, authentic Vietnamese riddles & fact-checked DTU quizzes (NO hallucinated AI riddles!)
async function generateAIRiddle(category = 'all') {
  const localRiddle = getRandomRiddle(category);
  return { ...localRiddle, isGeneratedByAI: false };
}

// API to check or set Gemini API Key dynamically
app.get('/api/ai-config', (req, res) => {
  const activeKey = getActiveGeminiKey();
  res.json({
    hasKey: Boolean(activeKey),
    provider: activeKey ? detectAiProvider(activeKey) : null,
    aiHealthy: Boolean(activeKey) && !lastGeminiError,
    lastAiError: lastGeminiError || null,
    model: lastUsedGeminiModel || 'gemini-3.5-flash-lite',
    totalRiddles: RIDDLE_BANK.length
  });
});

app.post('/api/ai-config', handleUpdateAdminAiKey);

// ==========================================
// DEDICATED AI ACADEMIC ADVISOR ROUTE (DTU)
// ==========================================
app.post('/api/ai-advisor', async (req, res) => {
  try {
    const { message, history = [], username = 'guest' } = req.body;
    const rawMsg = safeStr(message, 1000);
    if (!rawMsg) {
      return res.status(400).json({ success: false, message: 'Nội dung tin nhắn không được để trống' });
    }

    // Format multi-turn conversation history for Gemini API (prevent duplicate trailing user message!)
    const formattedContents = [];
    if (Array.isArray(history) && history.length > 0) {
      const recentTurns = history.slice(-8);
      for (const turn of recentTurns) {
        if (turn && typeof turn.text === 'string' && turn.text.trim() && (turn.role === 'user' || turn.role === 'model')) {
          formattedContents.push({
            role: turn.role,
            parts: [{ text: turn.text.trim().slice(0, 800) }]
          });
        }
      }
    }
    const lastTurn = formattedContents[formattedContents.length - 1];
    if (!lastTurn || lastTurn.role !== 'user' || lastTurn.parts?.[0]?.text?.trim() !== rawMsg) {
      formattedContents.push({
        role: 'user',
        parts: [{ text: rawMsg }]
      });
    }

    // 1. Call Gemini AI with master advisor system prompt
    const aiReply = await callGeminiAPI(formattedContents, ADVISOR_SYSTEM_INSTRUCTION, {
      temperature: 0.65,
      maxOutputTokens: 1600
    });

    if (aiReply) {
      return res.json({ success: true, reply: aiReply, isAI: true, model: lastUsedGeminiModel || 'gemini-3.5-flash-lite' });
    }

    // 2. Comprehensive Curated Academic & Student Life Advisor Engine
    const fallbackReply = getCuratedAdvisorAdvice(rawMsg, history);
    return res.json({
      success: true,
      reply: fallbackReply,
      isAI: false,
      fallback: true,
      fallbackReason: lastGeminiError?.code || 'UNAVAILABLE'
    });
  } catch (err) {
    console.error('[AI Advisor Error]', err);
    res.status(500).json({ success: false, message: 'Lỗi máy chủ khi kết nối AI Cố Vấn' });
  }
});

// ==========================================
// DEDICATED AI FLASHCARDS VOCABULARY GENERATOR (GOOGLE GEMINI AI)
// ==========================================
app.post('/api/ai-flashcards', async (req, res) => {
  try {
    const { words = [], langMode = 'en-vi' } = req.body || {};
    const ALLOWED_LANG_MODES = new Set(['en-vi', 'vi-en', 'en-en', 'ja-vi', 'jp-vi', 'kr-vi', 'cn-vi']);
    const safeLangMode = ALLOWED_LANG_MODES.has(String(langMode)) ? String(langMode) : 'en-vi';
    if (!Array.isArray(words) || words.length === 0) {
      return res.status(400).json({ success: false, message: 'Danh sách từ vựng không được để trống' });
    }

    const cleanWords = words
      .slice(0, 30)
      .map(w => String(w).trim().slice(0, 64))
      .filter(w => w.length > 0);

    if (cleanWords.length === 0) {
      return res.status(400).json({ success: false, message: 'Không tìm thấy từ vựng hợp lệ' });
    }

    // Built-in smart vocabulary dictionary fallback
    const dictionary = {
      'serendipity': { pos: 'n', ipa: '/ˌser.ənˈdɪp.ə.ti/', meaning: 'Sự may mắn bất ngờ khi tình cờ phát hiện điều tuyệt vời.', ex: 'Finding this peaceful study room was serendipity.', exVi: 'Tìm thấy phòng học bình yên này quả là điều may mắn bất ngờ.' },
      'resilient': { pos: 'adj', ipa: '/rɪˈzɪl.jənt/', meaning: 'Kiên cường, có khả năng phục hồi nhanh chóng sau thất bại.', ex: 'Resilient minds overcome any academic obstacle.', exVi: 'Tinh thần kiên cường sẽ vượt qua mọi rào cản học tập.' },
      'articulate': { pos: 'v / adj', ipa: '/ɑːˈtɪk.jə.lət/', meaning: 'Diễn đạt tư tưởng gãy gọn, mạch lạc và lưu loát.', ex: 'She articulated her thesis arguments convincingly.', exVi: 'Cô ấy diễn đạt các luận điểm luận văn vô cùng thuyết phục.' },
      'contemplate': { pos: 'v', ipa: '/ˈkɒn.təm.pleɪt/', meaning: 'Trầm ngâm chiêm nghiệm, ngắm nghía hoặc suy ngẫm sâu sắc.', ex: 'I paused to contemplate my future aspirations.', exVi: 'Tôi dừng lại để chiêm nghiệm về những ước vọng tương lai.' },
      'persistence': { pos: 'n', ipa: '/pəˈsɪs.təns/', meaning: 'Sự bền bỉ, kiên trì không nao núng đến cùng.', ex: 'Persistence is the secret bridge from effort to triumph.', exVi: 'Kiên trì là nhịp cầu thầm lặng nối liền nỗ lực với vinh quang.' },
      'eloquent': { pos: 'adj', ipa: '/ˈel.ə.kwənt/', meaning: 'Hùng biện hùng hồn, lời văn trau chuốt và lay động lòng người.', ex: 'An eloquent speech that inspired the entire auditorium.', exVi: 'Bài diễn văn lay động đã truyền cảm hứng cho cả hội trường.' },
      'aesthetic': { pos: 'adj / n', ipa: '/esˈθet.ɪk/', meaning: 'Thuộc về thẩm mỹ, nghệ thuật và vẻ đẹp tao nhã.', ex: 'The cozy aesthetic of this island relaxes the mind.', exVi: 'Vẻ đẹp thẩm mỹ ấm cúng của hòn đảo giúp thư giãn tâm hồn.' },
      'innovative': { pos: 'adj', ipa: '/ˈɪn.ə.və.tɪv/', meaning: 'Sáng tạo đổi mới, mang tính bứt phá và tiên phong.', ex: 'Duy Tan University pioneers innovative tech curricula.', exVi: 'ĐH Duy Tân tiên phong áp dụng chương trình công nghệ đổi mới.' }
    };

    const buildFallbackCards = (list) => list.map(w => {
      const lower = w.toLowerCase().replace(/[^a-z0-9]/g, '');
      const match = dictionary[lower];
      const rawWord = String(w || '');
      if (match) {
        return {
          q: `${rawWord} (${match.pos})`,
          ipa: match.ipa,
          a: `${match.meaning}<br><em>Ví dụ: ${match.ex}<br>${match.exVi}</em>`,
          badge: '✨ TỪ VỰNG THÔNG DỤNG',
          author: 'Từ Điển Tích Hợp'
        };
      }
      return {
        q: `${rawWord} (từ vựng)`,
        ipa: '',
        a: `Thuật ngữ / từ vựng cần ghi nhớ trong bài học.<br><em>Ví dụ: Remember to practice ${escapeHtmlServer(rawWord)} in daily conversations.</em>`,
        badge: '✨ TỪ VỰNG TỰ TẠO',
        author: 'Bộ Thẻ Phòng Học'
      };
    });

    // Process all vocabulary batches without dropping words beyond 20 (parallel with short-circuit fallback)
    const CHUNK_SIZE = 20;
    const chunks = [];
    for (let i = 0; i < cleanWords.length; i += CHUNK_SIZE) {
      chunks.push(cleanWords.slice(i, i + CHUNK_SIZE));
    }

    let geminiUnavailable = false;
    const processChunk = async (chunk) => {
      if (geminiUnavailable) {
        return { cards: buildFallbackCards(chunk), usedAI: false };
      }
      const wordListStr = chunk.join(', ');
      const prompt = `You are an expert language teacher. Transform this vocabulary list into rich flashcards: [${wordListStr}].
Target mode is "${safeLangMode}" (default English to Vietnamese).
Output ONLY a JSON array with no extra markdown formatting, matching this exact schema:
[
  {
    "word": "string (original word)",
    "pos": "string (part of speech, e.g. v, n, adj, adv)",
    "ipa": "string (standard phonetic IPA transcription, e.g. /rɪˈzɪl.jənt/)",
    "meaning": "string (precise Vietnamese definition and nuance)",
    "example": "string (natural English context sentence)",
    "example_vi": "string (natural Vietnamese translation of example)"
  }
]`;

      const aiResponse = await callGeminiAPI(prompt, 'You are an educational assistant that strictly outputs JSON arrays of flashcard items without commentary or markdown codeblocks.', {
        temperature: 0.2,
        maxOutputTokens: 2800
      });

      if (aiResponse) {
        let jsonStr = aiResponse.trim();
        if (jsonStr.startsWith('```json')) {
          jsonStr = jsonStr.replace(/^```json\s*/, '').replace(/```\s*$/, '').trim();
        } else if (jsonStr.startsWith('```')) {
          jsonStr = jsonStr.replace(/^```\s*/, '').replace(/```\s*$/, '').trim();
        }
        try {
          let parsed;
          try {
            parsed = JSON.parse(jsonStr);
          } catch {
            const firstBracket = jsonStr.indexOf('[');
            const lastBracket = jsonStr.lastIndexOf(']');
            if (firstBracket !== -1 && lastBracket > firstBracket) {
              parsed = JSON.parse(jsonStr.slice(firstBracket, lastBracket + 1));
            }
          }
          if (Array.isArray(parsed) && parsed.length > 0) {
            const provider = detectAiProvider(getActiveGeminiKey());
            const badge = provider === 'gemini'
              ? '✨ GOOGLE GEMINI AI'
              : (provider === 'groq' ? '✨ GROQ AI SIÊU TỐC' : '✨ OPENROUTER AI');
            return {
              cards: parsed.map(item => ({
                q: `${String(item.word || '')} (${String(item.pos || 'từ vựng')})`,
                ipa: String(item.ipa || ''),
                a: `${escapeHtmlServer(String(item.meaning || ''))}<br><em>Ví dụ: ${escapeHtmlServer(String(item.example || ''))}<br>${escapeHtmlServer(String(item.example_vi || ''))}</em>`,
                badge,
                author: 'AI Học Đường'
              })),
              usedAI: true
            };
          }
        } catch (parseErr) {
          console.warn('[Flashcards JSON parse error, using fallback]', parseErr.message);
        }
      } else {
        geminiUnavailable = true;
      }

      return { cards: buildFallbackCards(chunk), usedAI: false };
    };

    const chunkResults = [];
    for (let i = 0; i < chunks.length; i += 3) {
      const batch = chunks.slice(i, i + 3);
      const results = await Promise.all(batch.map(processChunk));
      chunkResults.push(...results);
    }

    const allCards = chunkResults.flatMap(r => r.cards);
    const anyAI = chunkResults.some(r => r.usedAI);

    return res.json({ success: true, cards: allCards, isAI: anyAI, fallback: !anyAI });
  } catch (err) {
    console.error('[AI Flashcards Error]', err);
    res.status(500).json({ success: false, message: 'Lỗi máy chủ khi tạo flashcard' });
  }
});

app.post('/api/ai-mentor', async (req, res) => {
  try {
    const { message, type, category = 'all', username = 'guest', action, clientId } = req.body;
    const cleanUser = (username || '').trim().toLowerCase();
    if (cleanUser && cleanUser !== 'guest') {
      const token = extractAuthToken(req);
      if (!verifyAuthToken(cleanUser, token)) {
        return res.status(401).json({ success: false, message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn' });
      }
    }

    // Prune stale active riddles older than 30 minutes & cap map size
    const now = Date.now();
    for (const [k, s] of activeRiddles.entries()) {
      if (!s || now - (s.startTime || 0) > 30 * 60 * 1000) {
        activeRiddles.delete(k);
      }
    }
    if (activeRiddles.size > 500) {
      for (const k of activeRiddles.keys()) {
        activeRiddles.delete(k);
        if (activeRiddles.size <= 400) break;
      }
    }

    // 1. Multiple-choice Quiz request
    if (type === 'quiz') {
      const quiz = await generateAIRiddle(category);
      return res.json({ success: true, quiz, hasAI: Boolean(getActiveGeminiKey()) });
    }

    // 2. Chat communication with Thầy Cú Mèo
    const rawMsg = (message || '').trim();
    const userText = rawMsg.toLowerCase();
    const userKey = (cleanUser && cleanUser !== 'guest')
      ? `user:${cleanUser}`
      : `guest:${clientId || req.ip || 'anon'}`;

    // A. Check if student is explicitly asking for a riddle
    const isAskingRiddle = action === 'ask_riddle' ||
      userText.includes('đố') ||
      userText.includes('câu đố') ||
      userText.includes('riddle');

    if (isAskingRiddle) {
      let reqCat = category || 'all';
      if (userText.includes('dân gian') || userText.includes('dan gian')) reqCat = 'dan_gian';
      else if (userText.includes('mẹo') || userText.includes('meo')) reqCat = 'do_meo';
      else if (userText.includes('toán') || userText.includes('toan')) reqCat = 'toan_hoc';
      else if (userText.includes('học đường') || userText.includes('duy tân')) reqCat = 'tri_thuc';

      const riddle = await generateAIRiddle(reqCat);
      activeRiddles.set(userKey, { riddle, attempts: 0, startTime: Date.now() });

      const reply = `🦉 Ha ha, được lắm trò ơi! Thầy có một câu đố **${riddle.category}** này thử thách em nhé:\n\n✨ *"${riddle.question}"*\n\n💡 *Trò thử gõ đáp án xem nào, xem trí tuệ có qua mắt được Thầy Cú Mèo không nhé!*`;
      return res.json({ success: true, reply, isRiddle: true, category: riddle.category });
    }

    // B. Check if student has an ongoing riddle to answer
    if (activeRiddles.has(userKey)) {
      const session = activeRiddles.get(userKey);
      const curRiddle = session.riddle;

      // Check if student asks for a hint
      if (userText.includes('gợi ý') || userText.includes('hint') || userText.includes('chỉ em với')) {
        return res.json({
          success: true,
          reply: `🦉 Thầy mách nhỏ gợi ý nè: *${curRiddle.hint || 'Hãy liên tưởng đến những sự vật quen thuộc quanh ta nhé!'}*\n\nNghĩ thêm một chút rồi gõ đáp án lại cho Thầy xem nhé! 😉`
        });
      }

      const getDisplayAnswer = (r) => {
        const opt = r?.options?.[r?.answer];
        if (typeof opt === 'string' && opt.trim()) return opt.replace(/^[A-D]\.\s*/i, '').trim();
        return r?.acceptedAnswers?.[0] || 'Đáp án bất ngờ';
      };

      // Check if student gives up
      if (userText.includes('chịu') || userText.includes('bỏ cuộc') || userText.includes('thôi thầy') || userText.includes('đáp án là gì')) {
        activeRiddles.delete(userKey);
        const ansText = getDisplayAnswer(curRiddle);
        return res.json({
          success: true,
          reply: `🦉 He he, không sao cả! Câu đố này mẹo ghê lắm, đáp án đúng là: **${ansText}**!\n\n💡 *${curRiddle.explanation}*\n\nĐừng nản nhé, cứ nhắn *"Thầy đố tiếp đi"* để thử sức câu khác nha! 🌿`
        });
      }

      // Evaluate student's riddle answer (disable A/B/C/D letter matching in free-text chat since options aren't shown)
      const evalResult = checkRiddleAnswer(curRiddle, rawMsg, { allowLetterChoice: false });

      if (evalResult.isCorrect) {
        activeRiddles.delete(userKey);
        const ansText = getDisplayAnswer(curRiddle);
        const reply = `🎉 **CHÍNH XÁC!** Trò giỏi quá, đỉnh chóp luôn! 🌟\n\nĐáp án chính là: **${ansText}**!\n💡 *${curRiddle.explanation}*\n\nThầy thưởng nóng cho trò **+15 Điểm Trí Tuệ** ⭐! Muốn giải đố tiếp thì cứ bảo Thầy nhé! 🦉`;
        return res.json({ success: true, reply, isCorrect: true, wisdomAward: 15 });
      } else {
        session.attempts = (session.attempts || 0) + 1;
        if (session.attempts === 1) {
          return res.json({
            success: true,
            reply: `🦉 Chưa chính xác rồi trò ơi! Thử lại xem nào!\n\n💡 *Gợi ý: ${curRiddle.hint || 'Nghĩ theo hướng ngược lại hoặc nghĩa bóng nhé!'}* 😉`,
            isCorrect: false
          });
        } else {
          activeRiddles.delete(userKey);
          const ansText = getDisplayAnswer(curRiddle);
          return res.json({
            success: true,
            reply: `🦉 Tiếc quá, vẫn chưa đúng rồi! Đáp án đúng chính là: **${ansText}**!\n\n💡 *${curRiddle.explanation}*\n\nThất bại là mẹ thành công, cứ bảo *"Thầy đố tiếp đi"* để gỡ điểm nhé! 🌿`,
            isCorrect: false
          });
        }
      }
    }

    // C. General conversation with Thầy Cú Mèo
    if (getActiveGeminiKey()) {
      const aiReply = await callGeminiAPI(
        `Sinh viên nói: "${rawMsg}". Hãy trả lời với tư cách Thầy Cú Mèo Tri Thức - một người thầy thông thái, ấm áp, hóm hỉnh. Nếu sinh viên hỏi về học tập, deadline, thi cử, hãy khuyên nhủ ân cần và dí dỏm (dưới 120 từ). Dùng emoji phù hợp.`,
        "Bạn là Thầy Cú Mèo Tri Thức, trợ lý AI học đường của trường Đại học Duy Tân và Cozy Campus 3D."
      );
      if (aiReply) {
        return res.json({ success: true, reply: aiReply });
      }
    }

    // Fallback heuristic conversational responses
    let reply = "Thầy Cú Mèo rất vui được trò chuyện cùng bạn! Bạn hãy giữ tâm thế thư thái, chia nhỏ các mục tiêu bài học và nhớ duy trì việc học nhóm đều đặn nhé! 🌿";

    if (userText.includes('deadline') || userText.includes('áp lực') || userText.includes('stress')) {
      reply = "🍃 Đừng quá lo lắng về deadline bạn nhé! Thầy khuyên bạn hãy áp dụng công thức 3 bước: (1) Viết ra giấy 3 việc quan trọng nhất hôm nay, (2) Bật đồng hồ Pomodoro 25 phút và cất điện thoại, (3) Uống một ngụm trà ấm. Bạn chắc chắn sẽ hoàn thành xuất sắc thôi!";
    } else if (userText.includes('mẹo ôn thi') || userText.includes('ôn thi') || userText.includes('học hiệu quả')) {
      reply = "📚 Mẹo ôn thi hàng đầu của sinh viên giỏi: Hãy áp dụng phương pháp Feynman (học xong thử giải thích lại kiến thức đó cho một người bạn hiểu bằng từ ngữ đơn giản). Khi bạn giải thích được trôi chảy, kiến thức sẽ khắc sâu vào trí nhớ dài hạn!";
    } else if (userText.includes('thơ') || userText.includes('thư giãn')) {
      reply = "🌸 Thầy tặng bạn mấy câu thơ tiếp sức nhé:\n\n'Mây trôi lờ lững trên đầu,\nBút nghiêng trang vở chẳng sầu lo chi.\nDuy Tân rực rỡ mùa thi,\nChăm ngoan vững bước, đường đi sáng ngời!' ✨";
    } else if (userText.includes('pomodoro') || userText.includes('tập trung')) {
      reply = "🍅 Phương pháp Pomodoro: 25 phút dồn 100% sự tập trung vào một nhiệm vụ duy nhất, sau đó thưởng cho bản thân 5 phút đứng dậy vươn vai uống nước. Thử ngay tính năng Đồng hồ Pomodoro trong phòng học 3D nhé!";
    } else if (userText.includes('chào') || userText.includes('hello')) {
      reply = "Chào bạn nhỏ thân mến! Chúc bạn có một buổi học tập và thư giãn thật nhiều niềm vui và cảm hứng tại Cozy Campus 3D! Bạn có muốn thử sức với một câu đố dân gian hay đố mẹo không? 🦉";
    }

    res.json({ success: true, reply });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Lỗi xử lý AI Mentor' });
  }
});

// Helper to get local LAN IP address
function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

// In-memory player storage for active socket sessions
// players[socket.id] = { id, username, name, color, accessory, room, x, y, z, rotation, isMoving, isSitting }
const players = {};

// In-memory shared Smart TV state per room (standby by default until played via remote)
const roomTVState = {};

// In-memory Shared Todo List per room (Feature 1)
const roomTodos = {};

function getRoomTodos(room) {
  if (!roomTodos[room]) {
    roomTodos[room] = [
      { id: 'todo-1', text: '📖 Ôn bài tập giải tích / Cấu trúc dữ liệu', done: false, author: 'Thầy Cú Mèo', color: '#fff3b0', createdAt: Date.now() - 3600000 },
      { id: 'todo-2', text: '🍅 Hoàn thành 2 phiên Pomodoro 25p', done: false, author: 'Thầy Cú Mèo', color: '#cbf3f0', createdAt: Date.now() - 1800000 },
      { id: 'todo-3', text: '📚 Luyện 10 Flashcards tiếng Anh TOEIC', done: false, author: 'Thầy Cú Mèo', color: '#ffcbf2', createdAt: Date.now() - 900000 }
    ];
  }
  return roomTodos[room];
}

const roomCustomFlashcards = {};
function getRoomFlashcards(room) {
  if (!roomCustomFlashcards[room]) {
    roomCustomFlashcards[room] = [];
  }
  return roomCustomFlashcards[room];
}

const VALID_LIBRARY_MOODS = new Set(['sunset', 'rain', 'snow', 'morning']);
const roomLibraryMood = {}; // room -> 'sunset' | 'rain' | 'snow' | 'morning'

// ==========================================
// ROOM HOST MANAGER (Chủ phòng theo roomCode)
// ==========================================
const roomHosts = Object.create(null); // roomCode -> { hostSocketId, hostName, ownerUsername }
const roomCreators = Object.create(null); // roomCode -> { username, clientId, name }

function cleanupEmptyRoomState(room, roomCode) {
  if (room) {
    const stillInRoom = Object.values(players).some(pl => pl && pl.room === room);
    if (!stillInRoom) {
      delete roomTVState[room];
      if (roomTodos[room]) {
        delete roomTodos[room];
      }
      if (roomCustomFlashcards[room]) {
        delete roomCustomFlashcards[room];
      }
      if (roomLibraryMood[room]) {
        delete roomLibraryMood[room];
      }
    }
  }
  const rc = (roomCode || '').trim().toLowerCase();
  if (rc) {
    const stillInCode = Object.values(players).some(pl => pl && pl.roomCode === rc);
    if (!stillInCode) {
      delete roomHosts[rc];
      delete roomCreators[rc];
      // Sweep orphaned minigame lobbies & timers for this empty roomCode
      for (const [id, lb] of Object.entries(roomBombLobbies)) {
        if (lb && lb.roomCode === rc) delete roomBombLobbies[id];
      }
      for (const [id, lb] of Object.entries(roomRaftLobbies)) {
        if (lb && lb.roomCode === rc) delete roomRaftLobbies[id];
      }
      for (const [id, lb] of Object.entries(roomFTLobbies)) {
        if (lb && lb.roomCode === rc) {
          if (lb.matchTimer) { clearTimeout(lb.matchTimer); lb.matchTimer = null; }
          delete roomFTLobbies[id];
        }
      }
      for (const [id, lb] of Object.entries(roomPartyLobbies)) {
        if (lb && lb.roomCode === rc) {
          clearPartyTourneyTimers(lb);
          delete roomPartyLobbies[id];
        }
      }
    }
  }
}

function recordRoomCreator(roomCode, data = {}, player = {}) {
  const rc = (roomCode || '').trim().toLowerCase();
  if (!rc || data.isGuestJoin) return;
  if (!roomCreators[rc]) {
    roomCreators[rc] = {
      username: (data.username || player.username || '').trim().toLowerCase() || null,
      clientId: data.clientId || player.clientId || null,
      name: player.name || data.name || null
    };
  }
}

function ensureRoomHost(roomCode) {
  const rc = (roomCode || '').trim().toLowerCase();
  if (!rc) return null;

  const members = Object.values(players).filter(p => p.roomCode === rc);
  if (members.length === 0) {
    delete roomHosts[rc];
    return null;
  }

  const dbOwner = getRoomOwnerUsername(rc);
  const existing = roomHosts[rc];
  const creator = roomCreators[rc];

  // Priority 1: Registered DB owner of this roomCode is currently online
  if (dbOwner) {
    const ownerOnline = members.find(m => m.username && m.username.toLowerCase() === dbOwner);
    if (ownerOnline) {
      roomHosts[rc] = { hostSocketId: ownerOnline.id, hostName: ownerOnline.name, ownerUsername: dbOwner };
      return roomHosts[rc];
    }
  }

  // Priority 2: Room creator (recorded when room was created without isGuestJoin) is online
  if (creator) {
    const creatorOnline = members.find(m =>
      (creator.username && m.username && m.username.toLowerCase() === creator.username) ||
      (creator.clientId && m.clientId === creator.clientId)
    );
    if (creatorOnline) {
      roomHosts[rc] = { hostSocketId: creatorOnline.id, hostName: creatorOnline.name, ownerUsername: dbOwner || creator.username || null };
      return roomHosts[rc];
    }
  }

  // Priority 3: Keep current active host if still in this roomCode
  if (existing && members.some(m => m.id === existing.hostSocketId)) {
    const cur = players[existing.hostSocketId];
    roomHosts[rc] = { hostSocketId: cur.id, hostName: cur.name, ownerUsername: dbOwner || existing.ownerUsername || null };
    return roomHosts[rc];
  }

  // Priority 4: Promote earliest online member in this roomCode
  const fallback = members[0];
  roomHosts[rc] = { hostSocketId: fallback.id, hostName: fallback.name, ownerUsername: dbOwner || null };
  return roomHosts[rc];
}

function isRoomHost(socketId) {
  const p = players[socketId];
  if (!p) return false;
  const info = ensureRoomHost(p.roomCode);
  if (!info) return false;
  return info.hostSocketId === socketId;
}

function broadcastRoomHost(roomCode) {
  const rc = (roomCode || '').trim().toLowerCase();
  if (!rc) return;
  const info = ensureRoomHost(rc);
  if (!info) return;
  for (const id in players) {
    if (players[id].roomCode === rc) {
      io.to(id).emit('room-host-sync', {
        roomCode: rc,
        hostSocketId: info.hostSocketId,
        hostName: info.hostName,
        ownerUsername: info.ownerUsername
      });
    }
  }
}

// Shared helper: pick Game Host for any minigame lobby in a roomCode
// Priority 1: Room Host if present in lobby -> Priority 2: Earliest joined lobby member
function resolveGameLobbyHost(roomCode, playersMap, joinOrder) {
  const activeIds = Object.keys(playersMap || {});
  if (activeIds.length === 0) return { gameHostId: null, gameHostName: null, isRoomHost: false };
  const roomHostInfo = ensureRoomHost(roomCode);
  if (roomHostInfo && playersMap[roomHostInfo.hostSocketId]) {
    return {
      gameHostId: roomHostInfo.hostSocketId,
      gameHostName: playersMap[roomHostInfo.hostSocketId].name,
      isRoomHost: true
    };
  }
  const cleanOrder = (joinOrder || []).filter(id => Boolean(playersMap[id]));
  const chosenId = cleanOrder[0] || activeIds[0];
  return {
    gameHostId: chosenId,
    gameHostName: playersMap[chosenId]?.name || 'Chủ sảnh',
    isRoomHost: false
  };
}

// Shared Invite & Ready Helpers for Realm Game Rooms
function getIslandCandidates(roomCode) {
  const rc = (roomCode || '').trim().toLowerCase();
  const list = [];
  for (const id in players) {
    const pl = players[id];
    if (pl && pl.roomCode === rc && pl.space === 'island') {
      list.push({ id: pl.id, name: pl.displayName || pl.name || 'Người chơi' });
    }
  }
  return list;
}

function resetNonHostReady(membersMap, hostId) {
  if (!membersMap) return;
  for (const id of Object.keys(membersMap)) {
    if (membersMap[id]) membersMap[id].ready = (id === hostId);
  }
}

function getUnreadyMembers(membersMap, hostId) {
  const unready = [];
  for (const id of Object.keys(membersMap || {})) {
    const m = membersMap[id];
    if (m && id !== hostId && !m.ready) unready.push(m);
  }
  return unready;
}

// ==========================================
// BOMB ARENA 3D MULTIPLAYER LOBBY & ROOM MANAGER
// ==========================================
const roomBombLobbies = {}; // roomId -> { id, roomCode, status, mapId, mode, matchSize, seriesRounds, players, joinOrder, waitQueue, activeMatchIds }
let bombRoomSeq = 0;

function normalizeBombMode(mode) {
  return mode === 'solo' ? 'solo' : 'team';
}

function listBombLobbiesInRoom(roomCode) {
  const rc = roomCode || 'default';
  const list = [];
  for (const id in roomBombLobbies) {
    const l = roomBombLobbies[id];
    if (l && l.roomCode === rc) {
      pruneBombLobby(l);
      if (Object.keys(l.players).length > 0 || l.activeMatchIds.length > 0 || l.waitQueue.length > 0) {
        const hostInfo = resolveGameLobbyHost(rc, l.players, l.joinOrder);
        list.push({
          id: l.id,
          label: l.label || `Phòng #${l.seq}`,
          status: l.status,
          mode: l.mode,
          mapId: l.mapId,
          playerCount: Object.keys(l.players).length,
          maxPlayers: l.matchSize,
          hostName: hostInfo.gameHostName || 'Chủ phòng'
        });
      } else {
        delete roomBombLobbies[id];
      }
    }
  }
  return list;
}

function pruneBombLobby(lobby) {
  if (!lobby) return;
  const rc = lobby.roomCode || 'default';
  for (const id of Object.keys(lobby.players)) {
    const pl = players[id];
    if (!pl || pl.roomCode !== rc || pl.space !== 'bomb_arena' || pl.bombLobbyId !== lobby.id) {
      delete lobby.players[id];
    }
  }
  lobby.joinOrder = (lobby.joinOrder || []).filter(id => Boolean(lobby.players[id]));
  lobby.waitQueue = (lobby.waitQueue || []).filter(w => {
    const pl = players[w.id];
    return pl && pl.roomCode === rc && pl.space === 'bomb_arena' && pl.bombLobbyId === lobby.id;
  });
  lobby.activeMatchIds = (lobby.activeMatchIds || []).filter(id => {
    const pl = players[id];
    return pl && pl.roomCode === rc && pl.space === 'bomb_arena' && pl.bombMatchId === lobby.id;
  });
  if (lobby.status === 'RUNNING' && lobby.activeMatchIds.length === 0) {
    lobby.status = 'WAITING';
    const hostInfo = resolveGameLobbyHost(rc, lobby.players, lobby.joinOrder);
    resetNonHostReady(lobby.players, hostInfo.gameHostId);
  }
}

function createBombLobby(roomCode, mode = 'team') {
  const rc = roomCode || 'default';
  const seq = ++bombRoomSeq;
  const id = `bomb:${rc}:${seq}`;
  roomBombLobbies[id] = {
    id,
    seq,
    label: `Phòng Đặt Bom #${seq}`,
    roomCode: rc,
    status: 'WAITING',
    mapId: 'sakura',
    bo3Maps: ['sakura', 'random', 'random'],
    mode: normalizeBombMode(mode),
    matchSize: 4,
    seriesRounds: 3,
    players: {},
    joinOrder: [],
    waitQueue: [],
    activeMatchIds: []
  };
  return roomBombLobbies[id];
}

function getBombLobbyById(roomId, roomCode = 'default') {
  if (roomId && roomBombLobbies[roomId] && roomBombLobbies[roomId].roomCode === roomCode) {
    pruneBombLobby(roomBombLobbies[roomId]);
    return roomBombLobbies[roomId];
  }
  return null;
}

function getBombLobbyForPlayer(socketId, opts = {}) {
  const p = players[socketId];
  if (!p) return null;
  const rc = p.roomCode || 'default';
  if (opts.createNew) {
    removePlayerFromBombLobbies(socketId);
    const created = createBombLobby(rc, opts.mode || 'team');
    p.bombLobbyId = created.id;
    return created;
  }
  if (opts.joinRoomId) {
    const target = getBombLobbyById(opts.joinRoomId, rc);
    if (target) {
      if (p.bombLobbyId && p.bombLobbyId !== target.id) removePlayerFromBombLobbies(socketId, target.id);
      p.bombLobbyId = target.id;
      return target;
    }
  }
  if (p.bombLobbyId) {
    const cur = getBombLobbyById(p.bombLobbyId, rc);
    if (cur) return cur;
  }
  // Auto-pick first waiting open room in roomCode, otherwise create a new room cleanly
  for (const id in roomBombLobbies) {
    const l = roomBombLobbies[id];
    if (l && l.roomCode === rc) {
      pruneBombLobby(l);
      if (l.status === 'WAITING' && Object.keys(l.players).length < l.matchSize) {
        p.bombLobbyId = l.id;
        return l;
      }
    }
  }
  const created = createBombLobby(rc, opts.mode || 'team');
  p.bombLobbyId = created.id;
  return created;
}

function getBombGameHost(lobby) {
  if (!lobby) return { gameHostId: null, gameHostName: null, isRoomHost: false };
  pruneBombLobby(lobby);
  return resolveGameLobbyHost(lobby.roomCode, lobby.players, lobby.joinOrder);
}

function serializeBombHub(roomCode) {
  const rc = roomCode || 'default';
  const islandCount = Object.values(players).filter(x => x.roomCode === rc).length || 1;
  return {
    roomId: null,
    listOnly: true,
    roomCode: rc,
    islandCount,
    islandCandidates: getIslandCandidates(rc),
    roomList: listBombLobbiesInRoom(rc),
    players: [],
    waitQueue: []
  };
}

function emitToBombRoom(lobby, event, payload) {
  if (!lobby) return;
  const recipients = new Set([
    ...Object.keys(lobby.players || {}),
    ...(lobby.waitQueue || []).map(w => w.id),
    ...(lobby.activeMatchIds || [])
  ]);
  recipients.forEach((pid) => {
    if (players[pid]) io.to(pid).emit(event, payload);
  });
  if (event === 'bomb-lobby-sync') {
    broadcastHubBrowsers(lobby.roomCode, 'bomb_arena');
  }
}

function emitToBombActiveMatch(lobbyId, senderId, event, payload, isVolatile = false) {
  const lobby = roomBombLobbies[lobbyId];
  if (lobby && Array.isArray(lobby.activeMatchIds)) {
    lobby.activeMatchIds.forEach((pid) => {
      if (pid !== senderId && players[pid] && players[pid].bombMatchId === lobbyId) {
        if (isVolatile) io.to(pid).volatile.emit(event, payload);
        else io.to(pid).emit(event, payload);
      }
    });
    return;
  }
  const partyLobby = roomPartyLobbies[lobbyId];
  if (partyLobby && Array.isArray(partyLobby.activeMatchIds)) {
    partyLobby.activeMatchIds.forEach((pid) => {
      if (pid !== senderId && players[pid] && players[pid].partyMatchId === lobbyId) {
        if (isVolatile) io.to(pid).volatile.emit(event, payload);
        else io.to(pid).emit(event, payload);
      }
    });
  }
}

function promoteBombWaitQueue(lobby) {
  if (!lobby || lobby.status !== 'WAITING') return;
  pruneBombLobby(lobby);
  const maxPerTeam = Math.max(1, Math.floor(lobby.matchSize / 2));
  while (lobby.waitQueue.length > 0 && Object.keys(lobby.players).length < lobby.matchSize) {
    const next = lobby.waitQueue.shift();
    if (!next || lobby.players[next.id]) continue;
    let assignedTeam = null;
    if (lobby.mode === 'team') {
      const counts = getBombTeamCounts(lobby);
      if (counts.red < maxPerTeam && counts.red <= counts.blue) assignedTeam = 'red';
      else if (counts.blue < maxPerTeam) assignedTeam = 'blue';
      else if (counts.red < maxPerTeam) assignedTeam = 'red';
    }
    lobby.players[next.id] = { ...next, team: assignedTeam, ready: false };
    lobby.joinOrder = lobby.joinOrder || [];
    if (!lobby.joinOrder.includes(next.id)) lobby.joinOrder.push(next.id);
  }
}

function getBombTeamCounts(lobby) {
  let red = 0, blue = 0;
  for (const id in lobby.players) {
    if (lobby.players[id].team === 'red') red++;
    else if (lobby.players[id].team === 'blue') blue++;
  }
  return { red, blue };
}

function rebalanceBombTeams(lobby) {
  const maxPerTeam = Math.max(1, Math.floor(lobby.matchSize / 2));
  const ids = Object.keys(lobby.players);
  for (const id of ids) {
    const lp = lobby.players[id];
    if (lp.team !== 'red' && lp.team !== 'blue') {
      const c = getBombTeamCounts(lobby);
      lp.team = c.red <= c.blue ? 'red' : 'blue';
    }
  }
  for (const team of ['red', 'blue']) {
    const other = team === 'red' ? 'blue' : 'red';
    const members = ids.filter(id => lobby.players[id].team === team);
    while (members.length > maxPerTeam) {
      const movedId = members.pop();
      const otherCount = ids.filter(id => lobby.players[id].team === other).length;
      if (otherCount < maxPerTeam) {
        lobby.players[movedId].team = other;
      } else {
        lobby.players[movedId].team = null;
      }
    }
  }
}

function resizeBombLobbyMatchSize(lobby, newSize) {
  if (!lobby || ![2, 4, 8].includes(newSize)) return;
  lobby.matchSize = newSize;
  lobby.joinOrder = (lobby.joinOrder || []).filter(id => Boolean(lobby.players[id]));
  const hostId = getBombGameHost(lobby)?.gameHostId || null;
  while (Object.keys(lobby.players).length > lobby.matchSize) {
    // Evict latest-joined non-host player so the host is never pushed into waitQueue
    let evictIdx = -1;
    for (let i = lobby.joinOrder.length - 1; i >= 0; i--) {
      if (lobby.joinOrder[i] !== hostId && lobby.players[lobby.joinOrder[i]]) {
        evictIdx = i;
        break;
      }
    }
    if (evictIdx === -1) break;
    const [overflowId] = lobby.joinOrder.splice(evictIdx, 1);
    if (!overflowId || !lobby.players[overflowId]) break;
    const removed = lobby.players[overflowId];
    delete lobby.players[overflowId];
    lobby.waitQueue = lobby.waitQueue || [];
    lobby.waitQueue.unshift({
      id: removed.id,
      name: removed.name,
      color: removed.color,
      species: removed.species,
      accessory: removed.accessory
    });
  }
  if (lobby.mode === 'team') rebalanceBombTeams(lobby);
  promoteBombWaitQueue(lobby);
}

function serializeBombLobby(lobby) {
  if (!lobby) return null;
  pruneBombLobby(lobby);
  const rc = lobby.roomCode || 'default';
  const islandCount = Object.values(players).filter(x => x.roomCode === rc).length || 1;
  const maxPerTeam = Math.max(1, Math.floor(lobby.matchSize / 2));
  const hostInfo = getBombGameHost(lobby);
  const lobbyPlayers = Object.values(lobby.players).map(pl => ({
    ...pl,
    ready: pl.id === hostInfo.gameHostId ? true : Boolean(pl.ready)
  }));
  return {
    roomId: lobby.id,
    listOnly: false,
    roomLabel: lobby.label,
    roomCode: rc,
    status: lobby.status || 'WAITING',
    mapId: lobby.mapId,
    bo3Maps: Array.isArray(lobby.bo3Maps) && lobby.bo3Maps.length === 3 ? lobby.bo3Maps : [lobby.mapId || 'sakura', 'random', 'random'],
    mode: lobby.mode,
    matchSize: lobby.matchSize,
    seriesRounds: lobby.seriesRounds || 3,
    configSeq: lobby.configSeq || 0,
    maxPerTeam,
    islandCount,
    islandCandidates: getIslandCandidates(rc),
    roomList: listBombLobbiesInRoom(rc),
    gameHostId: hostInfo.gameHostId,
    gameHostName: hostInfo.gameHostName,
    gameHostIsRoomHost: hostInfo.isRoomHost,
    players: lobbyPlayers,
    waitQueue: (lobby.waitQueue || []).map(w => ({ id: w.id, name: w.name })),
    activeMatchIds: lobby.activeMatchIds || []
  };
}

function removePlayerFromBombLobbies(socketId, onlyOtherThanId = null) {
  const p = players[socketId];
  let leaverName = p?.displayName || p?.name || null;
  if (!onlyOtherThanId && p) {
    p.bombMatchId = null;
    p.bombLobbyId = null;
  }
  for (const id of Object.keys(roomBombLobbies)) {
    if (onlyOtherThanId && id === onlyOtherThanId) continue;
    const lobby = roomBombLobbies[id];
    let changed = false;
    let leaverTeam = null;
    if (lobby.players[socketId]) {
      leaverTeam = lobby.players[socketId].team || null;
      if (!leaverName && lobby.players[socketId].name) leaverName = lobby.players[socketId].name;
      delete lobby.players[socketId];
      lobby.joinOrder = (lobby.joinOrder || []).filter(pid => pid !== socketId);
      changed = true;
    }
    if (lobby.waitQueue && lobby.waitQueue.some(w => w.id === socketId)) {
      lobby.waitQueue = lobby.waitQueue.filter(w => w.id !== socketId);
      changed = true;
    }
    if (lobby.activeMatchIds && lobby.activeMatchIds.includes(socketId)) {
      lobby.activeMatchIds = lobby.activeMatchIds.filter(pid => pid !== socketId);
      if (lobby.activeMatchIds.length > 0) {
        if (lobby.matchHostId === socketId) {
          lobby.matchHostId = lobby.activeMatchIds[0];
        }
        lobby.activeMatchIds.forEach((pid) => {
          if (players[pid]) {
            io.to(pid).emit('bomb-player-left', {
              id: socketId,
              name: leaverName || 'Người chơi',
              team: leaverTeam,
              newMatchHostId: lobby.matchHostId || null
            });
          }
        });
      }
      if (lobby.status === 'RUNNING' && lobby.activeMatchIds.length === 0) {
        lobby.status = 'WAITING';
        lobby.matchHostId = null;
        const hostInfo = getBombGameHost(lobby);
        resetNonHostReady(lobby.players, hostInfo.gameHostId);
        promoteBombWaitQueue(lobby);
      }
      changed = true;
    }
    if (lobby.status === 'WAITING') promoteBombWaitQueue(lobby);
    if (Object.keys(lobby.players).length === 0 && lobby.waitQueue.length === 0 && lobby.activeMatchIds.length === 0) {
      const rc = lobby.roomCode;
      delete roomBombLobbies[id];
      broadcastHubBrowsers(rc, 'bomb_arena');
    } else if (changed) {
      emitToBombRoom(lobby, 'bomb-lobby-sync', serializeBombLobby(lobby));
    }
  }
}

// Room and Space Configuration Helper (Default rooms eliminated, all rooms are private & owned)
function parseRoomConfig(data = {}, username = null) {
  let roomCode = (data.roomCode || data.room || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 48);
  let space = (data.space || 'study').trim().toLowerCase();

  // Strip out any legacy 'chill-hub' or 'public' references
  if (roomCode === 'island' || roomCode === 'study' || roomCode === 'lounge' || roomCode === 'raft_race' || roomCode === 'ski_race' || roomCode === 'tower_parkour' || roomCode === 'fishing_tournament' || roomCode === 'bomb_arena' || roomCode === 'party_random') {
    space = roomCode;
    roomCode = '';
  } else if (roomCode === 'chill-hub' || roomCode === 'public') {
    roomCode = '';
  }

  // Ensure valid 3D space (retire legacy 'lounge' cleanly to 'island')
  if (space === 'lounge') {
    space = 'island';
  }
  if (space !== 'island' && space !== 'study' && space !== 'raft_race' && space !== 'ski_race' && space !== 'tower_parkour' && space !== 'fishing_tournament' && space !== 'bomb_arena' && space !== 'party_random') {
    space = 'study';
  }

  // Mandatory room creation/lookup: No default public rooms allowed!
  if (!roomCode) {
    const u = username || data.username;
    const isPersonalSpace = ['island', 'study'].includes(space);
    if (u) {
      const userRooms = getUserRooms(u);
      if (isPersonalSpace) {
        if (userRooms && userRooms[space]) {
          roomCode = userRooms[space];
        } else {
          const fallbackName = u.replace(/[^a-z0-9]/gi, '').slice(0, 6) || 'room';
          roomCode = `${space}-${fallbackName}-${Math.floor(1000 + Math.random() * 9000)}`;
          createUserRoom(u, space, roomCode);
        }
      } else {
        // Minigame spaces inherit the user's primary roomCode (or an ephemeral code) without overwriting user.rooms.study!
        roomCode = userRooms?.study || userRooms?.island || userRooms?.lounge ||
          `${space}-${u.replace(/[^a-z0-9]/gi, '').slice(0, 6) || 'room'}-${Math.floor(1000 + Math.random() * 9000)}`;
      }
    } else {
      roomCode = `${space}-guest-${Math.floor(1000 + Math.random() * 9000)}`;
    }
  }

  const channel = `private:${roomCode}:${space}`;

  return {
    channel,
    roomCode,
    space,
    isPrivate: true
  };
}

// Global Library Focus Leaderboard shared across ALL Library rooms (regardless of host/room/guest)
const sessionStudyTracker = global.__sessionStudyTracker || (global.__sessionStudyTracker = new Map());

async function buildLiveStudyLeaderboard() {
  const baseList = await getStudyLeaderboard(15);
  const byKey = new Map();
  for (const item of baseList) {
    const k = (item.username || item.displayName || '').toLowerCase();
    byKey.set(k, {
      ...item,
      studyTimeSeconds: item.studyTimeSeconds ?? ((item.studyTimeMinutes || 0) * 60)
    });
  }
  for (const [k, entry] of sessionStudyTracker.entries()) {
    const existing = byKey.get(k);
    const unpersistedSec = Math.max(0, (entry.totalSeconds || 0) - ((entry.persistedMinutes || 0) * 60));
    if (existing) {
      const baseSec = (existing.studyTimeMinutes || 0) * 60;
      const totalSec = baseSec + unpersistedSec;
      existing.studyTimeSeconds = totalSec;
      existing.studyTimeMinutes = Math.floor(totalSec / 60);
    } else if ((entry.totalSeconds || 0) > 0) {
      byKey.set(k, {
        username: entry.username,
        displayName: entry.displayName,
        color: entry.color || '#38bdf8',
        accessory: entry.accessory || 'glasses',
        studyTimeMinutes: Math.floor(entry.totalSeconds / 60),
        studyTimeSeconds: entry.totalSeconds
      });
    }
  }
  return Array.from(byKey.values())
    .sort((a, b) => (b.studyTimeSeconds || 0) - (a.studyTimeSeconds || 0))
    .slice(0, 10)
    .map((u, idx) => ({ ...u, rank: idx + 1 }));
}

async function commitStudyFocusSeconds(p, rawSeconds) {
  if (!p) return null;
  const now = Date.now();
  let addSec = Math.max(0, Math.min(86400, parseInt(rawSeconds, 10) || 0));
  const graceWindowActive = !p.focusStartMs && p._lastFocusStartMs && p._lastFocusEndedMs && (now - p._lastFocusEndedMs <= 15000);
  const startAnchor = p.focusStartMs || (graceWindowActive ? p._lastFocusStartMs : null);
  if (!startAnchor) {
    // Reject ticks when focus mode was never active
    return null;
  }
  const elapsedMs = Math.max(0, now - startAnchor);
  if (elapsedMs < 1500 && !graceWindowActive) {
    // Prevent sub-second tick spam farming
    return null;
  }
  const maxWallSec = Math.max(0, Math.floor(elapsedMs / 1000) + (graceWindowActive ? 1 : 0));
  addSec = Math.min(addSec, maxWallSec);
  p.focusStartMs = p.focusStatus ? now : null;
  p._lastFocusStartMs = null;
  p._lastFocusEndedMs = null;
  if (addSec <= 0) return null;

  const key = (p.username || `guest:${p.clientId || p.id}`).toLowerCase();
  const prev = sessionStudyTracker.get(key) || {
    username: p.username || key,
    displayName: p.name || 'Bạn nhỏ',
    color: p.color,
    accessory: p.accessory,
    totalSeconds: 0,
    persistedMinutes: 0
  };
  prev.displayName = p.name || prev.displayName;
  prev.color = p.color || prev.color;
  prev.accessory = p.accessory || prev.accessory;
  prev.totalSeconds += addSec;
  prev.updatedAt = now;

  const fullMinsNow = Math.floor(prev.totalSeconds / 60);
  const deltaPersistMins = fullMinsNow - prev.persistedMinutes;
  const prevPersisted = prev.persistedMinutes;
  if (p.username && deltaPersistMins > 0) {
    // Update persistedMinutes synchronously BEFORE awaiting DB write to prevent concurrent double-persistence
    prev.persistedMinutes = fullMinsNow;
    sessionStudyTracker.set(key, prev);
    try {
      const saved = await recordStudyTime(p.username, deltaPersistMins);
      if (saved === null) prev.persistedMinutes = prevPersisted;
    } catch {
      prev.persistedMinutes = prevPersisted;
    }
  }
  sessionStudyTracker.set(key, prev);
  if (sessionStudyTracker.size > 400) {
    const oldest = Array.from(sessionStudyTracker.entries())
      .sort((a, b) => (a[1].updatedAt || 0) - (b[1].updatedAt || 0))
      .slice(0, 100);
    oldest.forEach(([k]) => sessionStudyTracker.delete(k));
  }

  const leaderboard = await buildLiveStudyLeaderboard();
  // Broadcast only to players currently in study space to avoid unnecessary global traffic
  for (const [sid, pl] of Object.entries(players)) {
    if (pl && pl.space === 'study') {
      io.to(sid).emit('study-leaderboard-sync', leaderboard);
    }
  }
  return leaderboard;
}

// Smart TV Single-Controller Lock Helpers (prevents simultaneous cut-in by other users)
function getActiveTVController(room) {
  const state = roomTVState[room];
  if (!state) return null;
  if (state.controllerSocketId) {
    const ctrl = players[state.controllerSocketId];
    if (ctrl && ctrl.room === room) {
      return { socketId: state.controllerSocketId, name: ctrl.name || state.senderName || 'Thành viên', reason: 'playing' };
    }
    state.controllerSocketId = null;
  }
  if (state.modalOpenBySocketId) {
    const holder = players[state.modalOpenBySocketId];
    if (holder && holder.room === room) {
      return { socketId: state.modalOpenBySocketId, name: holder.name || state.modalOpenByName || 'Thành viên', reason: 'selecting' };
    }
    state.modalOpenBySocketId = null;
    state.modalOpenByName = null;
  }
  return null;
}

function getTVSyncPayload(room) {
  const state = roomTVState[room] || { videoId: null, title: 'Chế độ chờ' };
  const active = getActiveTVController(room);
  return {
    videoId: state.videoId || null,
    title: state.title || 'Chế độ chờ',
    senderName: state.senderName || null,
    controllerSocketId: active?.reason === 'playing' ? active.socketId : null,
    controllerName: active?.reason === 'playing' ? active.name : null,
    modalOpenBySocketId: state.modalOpenBySocketId || null,
    modalOpenByName: state.modalOpenByName || null,
    updatedAt: state.updatedAt || Date.now()
  };
}

function clearPendingTVPermissionsForHolder(room, holderSocketId, notifyPayloadFn) {
  const state = roomTVState[room];
  if (!state || !state.pendingPermissions) return;
  for (const reqId of Object.keys(state.pendingPermissions)) {
    const req = state.pendingPermissions[reqId];
    if (req && (!holderSocketId || req.holderSocketId === holderSocketId)) {
      delete state.pendingPermissions[reqId];
      if (typeof notifyPayloadFn === 'function' && players[reqId] && players[reqId].room === room) {
        io.to(reqId).emit('tv-permission-result', notifyPayloadFn(req));
      }
    }
  }
}

function releaseTVControlIfHolder(socketId, room) {
  if (!room || !roomTVState[room]) return;
  const state = roomTVState[room];
  let changed = false;
  if (state.modalOpenBySocketId === socketId) {
    state.modalOpenBySocketId = null;
    state.modalOpenByName = null;
    changed = true;
  }
  if (state.controllerSocketId === socketId) {
    state.controllerSocketId = null;
    changed = true;
  }
  if (state.pendingPermissions) {
    if (state.pendingPermissions[socketId]) {
      const req = state.pendingPermissions[socketId];
      delete state.pendingPermissions[socketId];
      if (req?.holderSocketId && players[req.holderSocketId]) {
        io.to(req.holderSocketId).emit('tv-permission-request-closed', {
          requesterSocketId: socketId,
          reason: 'requester-left'
        });
      }
    }
    clearPendingTVPermissionsForHolder(room, socketId, (req) => ({
      approved: true,
      autoReleased: true,
      controllerLeft: true,
      responderName: req.holderName || 'Người điều khiển'
    }));
  }
  if (changed) {
    io.to(room).emit('tv-video-sync', getTVSyncPayload(room));
  }
}

const roomRaftLobbies = {}; // roomId -> { id, seq, label, room, roomCode, status, mode, mapId, slots, participants, joinOrder, waitQueue, activeRaceIds }
let raftRoomSeq = 0;

function normalizeRaftMode(mode) {
  return mode === 'duo' ? 'duo' : 'solo';
}

function pruneRaftLobby(lobby) {
  if (!lobby) return;
  const room = lobby.room;
  for (const k of Object.keys(lobby.slots)) {
    const entry = lobby.slots[k];
    const pl = entry ? players[entry.socketId] : null;
    if (!pl || pl.room !== room || pl.raftLobbyId !== lobby.id) {
      delete lobby.slots[k];
    }
  }
  for (const id of Object.keys(lobby.participants)) {
    const pl = players[id];
    if (!pl || pl.room !== room || pl.raftLobbyId !== lobby.id) {
      delete lobby.participants[id];
    }
  }
  lobby.joinOrder = (lobby.joinOrder || []).filter(id => Boolean(lobby.participants[id]));
  lobby.waitQueue = (lobby.waitQueue || []).filter(w => {
    const pl = players[w.id];
    return pl && pl.room === room && pl.raftLobbyId === lobby.id;
  });
  lobby.activeRaceIds = (lobby.activeRaceIds || []).filter(id => {
    const pl = players[id];
    return pl && pl.room === room && pl.raftMatchId === lobby.id;
  });
  if (lobby.status === 'RUNNING' && lobby.activeRaceIds.length === 0) {
    lobby.status = 'WAITING';
    const hostInfo = resolveGameLobbyHost(lobby.roomCode, lobby.participants, lobby.joinOrder);
    resetNonHostReady(lobby.participants, hostInfo.gameHostId);
  }
}

function getRaftSpaceTypeFromRoom(room) {
  return (room && String(room).endsWith(':ski_race')) ? 'ski_race' : 'raft_race';
}

function getValidRaftMapsForSpace(spaceType) {
  return spaceType === 'ski_race' ? ['aurora'] : ['canyon', 'lantern'];
}

function getDefaultRaftMapForSpace(spaceType) {
  return spaceType === 'ski_race' ? 'aurora' : 'canyon';
}

function createRaftLobby(room, roomCode, mode = 'solo') {
  const rc = roomCode || room.split(':')[1] || 'default';
  const spaceType = getRaftSpaceTypeFromRoom(room);
  const seq = ++raftRoomSeq;
  const id = `${spaceType === 'ski_race' ? 'ski' : 'raft'}:${rc}:${seq}`;
  roomRaftLobbies[id] = {
    id,
    seq,
    spaceType,
    label: spaceType === 'ski_race' ? `Phòng Trượt Tuyết #${seq}` : `Phòng Đua Thuyền #${seq}`,
    room,
    roomCode: rc,
    status: 'WAITING',
    mode: normalizeRaftMode(mode),
    mapId: getDefaultRaftMapForSpace(spaceType),
    slots: {},
    participants: {},
    joinOrder: [],
    waitQueue: [],
    activeRaceIds: []
  };
  return roomRaftLobbies[id];
}

function listRaftLobbiesInRoom(room) {
  const list = [];
  for (const id in roomRaftLobbies) {
    const l = roomRaftLobbies[id];
    if (l && l.room === room) {
      pruneRaftLobby(l);
      if (Object.keys(l.participants).length > 0 || l.activeRaceIds.length > 0 || l.waitQueue.length > 0) {
        const hostInfo = resolveGameLobbyHost(l.roomCode, l.participants, l.joinOrder);
        list.push({
          id: l.id,
          label: l.label,
          status: l.status,
          mode: l.mode,
          mapId: l.mapId,
          playerCount: Object.keys(l.participants).length,
          maxPlayers: l.mode === 'duo' ? 8 : 4,
          hostName: hostInfo.gameHostName || 'Chủ phòng'
        });
      } else {
        delete roomRaftLobbies[id];
      }
    }
  }
  return list;
}

function getRaftLobbyForPlayer(socketId, opts = {}) {
  const p = players[socketId];
  if (!p) return null;
  const room = p.room;
  const rc = p.roomCode || room.split(':')[1] || 'default';
  if (opts.createNew) {
    releaseRaftSlotIfHolder(socketId, room);
    const created = createRaftLobby(room, rc, opts.mode || 'solo');
    p.raftLobbyId = created.id;
    return created;
  }
  if (opts.joinRoomId && roomRaftLobbies[opts.joinRoomId] && roomRaftLobbies[opts.joinRoomId].room === room) {
    const target = roomRaftLobbies[opts.joinRoomId];
    if (p.raftLobbyId && p.raftLobbyId !== target.id) releaseRaftSlotIfHolder(socketId, room, target.id);
    p.raftLobbyId = target.id;
    pruneRaftLobby(target);
    return target;
  }
  if (p.raftLobbyId && roomRaftLobbies[p.raftLobbyId] && roomRaftLobbies[p.raftLobbyId].room === room) {
    pruneRaftLobby(roomRaftLobbies[p.raftLobbyId]);
    return roomRaftLobbies[p.raftLobbyId];
  }
  for (const id in roomRaftLobbies) {
    const l = roomRaftLobbies[id];
    if (l && l.room === room) {
      pruneRaftLobby(l);
      const cap = l.mode === 'duo' ? 8 : 4;
      if (l.status === 'WAITING' && Object.keys(l.participants).length < cap) {
        p.raftLobbyId = l.id;
        return l;
      }
    }
  }
  const created = createRaftLobby(room, rc, opts.mode || 'solo');
  p.raftLobbyId = created.id;
  return created;
}

function serializeRaftLobby(lobby) {
  if (!lobby) return null;
  pruneRaftLobby(lobby);
  const rc = lobby.roomCode || 'default';
  const hostInfo = resolveGameLobbyHost(rc, lobby.participants, lobby.joinOrder);
  const participants = Object.values(lobby.participants).map(pt => ({
    ...pt,
    ready: pt.id === hostInfo.gameHostId ? true : Boolean(pt.ready)
  }));
  return {
    roomId: lobby.id,
    listOnly: false,
    roomLabel: lobby.label,
    spaceType: lobby.spaceType || getRaftSpaceTypeFromRoom(lobby.room),
    roomCode: rc,
    status: lobby.status || 'WAITING',
    mode: lobby.mode,
    mapId: lobby.mapId || getDefaultRaftMapForSpace(lobby.spaceType || getRaftSpaceTypeFromRoom(lobby.room)),
    slots: lobby.slots,
    participants,
    waitQueue: lobby.waitQueue,
    activeRaceIds: lobby.activeRaceIds,
    islandCandidates: getIslandCandidates(rc),
    roomList: listRaftLobbiesInRoom(lobby.room),
    gameHostId: hostInfo.gameHostId,
    gameHostName: hostInfo.gameHostName,
    gameHostIsRoomHost: hostInfo.isRoomHost
  };
}

function serializeRaftHub(room, roomCode) {
  const rc = roomCode || (room && room.split(':')[1]) || 'default';
  const islandCount = Object.values(players).filter(x => x.roomCode === rc).length || 1;
  return {
    roomId: null,
    listOnly: true,
    spaceType: getRaftSpaceTypeFromRoom(room),
    roomCode: rc,
    islandCount,
    islandCandidates: getIslandCandidates(rc),
    roomList: listRaftLobbiesInRoom(room),
    participants: [],
    waitQueue: [],
    activeRaceIds: []
  };
}

function emitToRaftRoom(lobby, event, payload) {
  if (!lobby) return;
  const recipients = new Set([
    ...Object.keys(lobby.participants || {}),
    ...(lobby.waitQueue || []).map(w => w.id),
    ...(lobby.activeRaceIds || [])
  ]);
  recipients.forEach((pid) => {
    if (players[pid]) io.to(pid).emit(event, payload);
  });
  if (event === 'raft-lobby-sync') {
    broadcastHubBrowsers(lobby.roomCode, lobby.spaceType || getRaftSpaceTypeFromRoom(lobby.room));
  }
}

function emitToRaftActive(lobbyId, senderId, event, payload) {
  const lobby = roomRaftLobbies[lobbyId];
  if (lobby && Array.isArray(lobby.activeRaceIds)) {
    lobby.activeRaceIds.forEach((pid) => {
      if (pid !== senderId && players[pid] && players[pid].raftMatchId === lobbyId) {
        io.to(pid).emit(event, payload);
      }
    });
    return;
  }
  const partyLobby = roomPartyLobbies[lobbyId];
  if (partyLobby && Array.isArray(partyLobby.activeMatchIds)) {
    partyLobby.activeMatchIds.forEach((pid) => {
      if (pid !== senderId && players[pid] && players[pid].partyMatchId === lobbyId) {
        io.to(pid).emit(event, payload);
      }
    });
  }
}

function assignFreeRaftSlot(lobby, socketId, playerName) {
  if (!lobby || !socketId) return;
  if (!lobby.slots) lobby.slots = {};
  const alreadyHas = Object.values(lobby.slots).some(s => s && s.socketId === socketId);
  if (alreadyHas) return;
  const teams = ['red', 'blue', 'yellow', 'green'];
  const roles = lobby.mode === 'duo' ? ['left', 'right'] : ['solo'];
  for (const team of teams) {
    for (const role of roles) {
      const slotKey = `${team}:${role}`;
      if (!lobby.slots[slotKey]) {
        lobby.slots[slotKey] = {
          socketId,
          name: playerName || 'Người chơi',
          team,
          role
        };
        return;
      }
    }
  }
}

function promoteRaftWaitQueue(lobby) {
  if (!lobby || lobby.status !== 'WAITING') return;
  pruneRaftLobby(lobby);
  const maxCap = lobby.mode === 'duo' ? 8 : 4;
  while (lobby.waitQueue.length > 0 && Object.keys(lobby.participants).length < maxCap) {
    const next = lobby.waitQueue.shift();
    if (!next || lobby.participants[next.id]) continue;
    lobby.participants[next.id] = { id: next.id, name: next.name, ready: false };
    if (!lobby.joinOrder.includes(next.id)) lobby.joinOrder.push(next.id);
    assignFreeRaftSlot(lobby, next.id, next.name);
  }
}

function releaseRaftSlotIfHolder(socketId, room, onlyOtherThanId = null) {
  const p = players[socketId];
  const leaverName = p?.displayName || p?.name || 'Người chơi';
  if (!onlyOtherThanId && p) {
    p.raftMatchId = null;
    p.raftLobbyId = null;
  }
  for (const id of Object.keys(roomRaftLobbies)) {
    if (onlyOtherThanId && id === onlyOtherThanId) continue;
    const lobby = roomRaftLobbies[id];
    if (room && lobby.room !== room) continue;
    let changed = false;
    let leaverSlot = null;
    for (const k of Object.keys(lobby.slots)) {
      if (lobby.slots[k]?.socketId === socketId) {
        leaverSlot = { team: lobby.slots[k].team, role: lobby.slots[k].role };
        delete lobby.slots[k];
        changed = true;
      }
    }
    if (lobby.participants && lobby.participants[socketId]) {
      delete lobby.participants[socketId];
      changed = true;
    }
    if (lobby.joinOrder) lobby.joinOrder = lobby.joinOrder.filter(pid => pid !== socketId);
    if (lobby.waitQueue && lobby.waitQueue.some(w => w.id === socketId)) {
      lobby.waitQueue = lobby.waitQueue.filter(w => w.id !== socketId);
      changed = true;
    }
    if (lobby.activeRaceIds && lobby.activeRaceIds.includes(socketId)) {
      lobby.activeRaceIds = lobby.activeRaceIds.filter(pid => pid !== socketId);
      if (Array.isArray(lobby.finishedRaceIds)) {
        lobby.finishedRaceIds = lobby.finishedRaceIds.filter(pid => pid !== socketId);
      }
      if (lobby.activeRaceIds.length > 0 && lobby.raceHostId === socketId) {
        lobby.raceHostId = lobby.activeRaceIds[0];
      }
      if (lobby.activeRaceIds.length > 0) {
        lobby.activeRaceIds.forEach((pid) => {
          if (players[pid]) {
            io.to(pid).emit('raft-player-left', {
              socketId,
              name: leaverName,
              team: leaverSlot?.team || null,
              role: leaverSlot?.role || null,
              newRaceHostId: lobby.raceHostId || null
            });
          }
        });
      }
      const allRemainingFinished = lobby.activeRaceIds.length === 0 ||
        (Array.isArray(lobby.finishedRaceIds) && lobby.activeRaceIds.every(pid => lobby.finishedRaceIds.includes(pid)));
      if (lobby.status === 'RUNNING' && allRemainingFinished) {
        lobby.activeRaceIds.forEach((pid) => {
          if (players[pid] && players[pid].raftMatchId === lobby.id) players[pid].raftMatchId = null;
        });
        lobby.activeRaceIds = [];
        lobby.finishedRaceIds = [];
        lobby.raceHostId = null;
        lobby.status = 'WAITING';
        const hostInfo = resolveGameLobbyHost(lobby.roomCode, lobby.participants, lobby.joinOrder);
        resetNonHostReady(lobby.participants, hostInfo.gameHostId);
        promoteRaftWaitQueue(lobby);
      }
      changed = true;
    } else if (changed && lobby.status === 'WAITING' && lobby.waitQueue && lobby.waitQueue.length > 0) {
      promoteRaftWaitQueue(lobby);
    }
    if (Object.keys(lobby.participants).length === 0 && lobby.waitQueue.length === 0 && lobby.activeRaceIds.length === 0) {
      const rc = lobby.roomCode;
      const sp = lobby.spaceType || getRaftSpaceTypeFromRoom(lobby.room);
      delete roomRaftLobbies[id];
      broadcastHubBrowsers(rc, sp);
    } else if (changed) {
      emitToRaftRoom(lobby, 'raft-lobby-sync', serializeRaftLobby(lobby));
    }
  }
}

function broadcastHubBrowsers(roomCode, gameType = null) {
  const rc = (roomCode || '').trim().toLowerCase();
  if (!rc) return;
  for (const id in players) {
    const p = players[id];
    if (!p || p.roomCode !== rc) continue;
    if ((p.space === 'raft_race' || p.space === 'ski_race') && (!gameType || gameType === p.space) && !p.raftLobbyId) {
      io.to(id).emit('raft-lobby-sync', serializeRaftHub(p.room, rc));
    } else if ((!gameType || gameType === 'bomb_arena') && p.space === 'bomb_arena' && !p.bombLobbyId) {
      io.to(id).emit('bomb-lobby-sync', serializeBombHub(rc));
    } else if ((!gameType || gameType === 'fishing_tournament') && p.space === 'fishing_tournament' && !p.ftLobbyId) {
      io.to(id).emit('ft-lobby-sync', serializeFTHub(rc));
    } else if ((!gameType || gameType === 'party_random') && p.space === 'party_random' && !p.partyLobbyId) {
      io.to(id).emit('party-lobby-sync', serializePartyHub(rc));
    }
  }
}

function broadcastIslandPresenceToLobbies(roomCode) {
  const rc = (roomCode || '').trim().toLowerCase();
  if (!rc) return;
  for (const id in roomRaftLobbies) {
    const l = roomRaftLobbies[id];
    if (l && l.roomCode === rc && l.status === 'WAITING') {
      emitToRaftRoom(l, 'raft-lobby-sync', serializeRaftLobby(l));
    }
  }
  for (const id in roomBombLobbies) {
    const l = roomBombLobbies[id];
    if (l && l.roomCode === rc && l.status === 'WAITING') {
      emitToBombRoom(l, 'bomb-lobby-sync', serializeBombLobby(l));
    }
  }
  for (const id in roomFTLobbies) {
    const l = roomFTLobbies[id];
    if (l && l.roomCode === rc && l.status === 'WAITING') {
      emitToFTRoom(l, 'ft-lobby-sync', serializeFTLobby(l));
    }
  }
  for (const id in roomPartyLobbies) {
    const l = roomPartyLobbies[id];
    if (l && l.roomCode === rc && l.status === 'WAITING') {
      emitToPartyRoom(l, 'party-lobby-sync', serializePartyLobby(l));
    }
  }
  broadcastHubBrowsers(rc);
}

// ==========================================
// FISHING TOURNAMENT 3D MULTIPLAYER ROOMS, INVITES & READY MANAGER
// ==========================================
const roomFTLobbies = {}; // roomId -> { id, seq, label, roomCode, status, durationSec, players, joinOrder, waitQueue, activeMatchIds, endsAt, matchTimer }
let ftRoomSeq = 0;
const MAX_FT_PLAYERS = 8;

function pruneFTLobby(lobby) {
  if (!lobby) return;
  const rc = lobby.roomCode || 'default';
  for (const id of Object.keys(lobby.players)) {
    const pl = players[id];
    if (!pl || pl.roomCode !== rc || pl.space !== 'fishing_tournament' || pl.ftLobbyId !== lobby.id) {
      delete lobby.players[id];
    }
  }
  lobby.joinOrder = (lobby.joinOrder || []).filter(id => Boolean(lobby.players[id]));
  lobby.waitQueue = (lobby.waitQueue || []).filter(w => {
    const pl = players[w.id];
    return pl && pl.roomCode === rc && pl.space === 'fishing_tournament' && pl.ftLobbyId === lobby.id;
  });
  lobby.activeMatchIds = (lobby.activeMatchIds || []).filter(id => {
    const pl = players[id];
    return pl && pl.roomCode === rc && pl.space === 'fishing_tournament' && pl.ftMatchId === lobby.id;
  });
  if (lobby.status === 'RUNNING' && lobby.activeMatchIds.length === 0) {
    endFTMatch(lobby);
  }
}

function createFTLobby(roomCode) {
  const rc = roomCode || 'default';
  const seq = ++ftRoomSeq;
  const id = `ft:${rc}:${seq}`;
  roomFTLobbies[id] = {
    id,
    seq,
    label: `Phòng Câu Cá #${seq}`,
    roomCode: rc,
    status: 'WAITING',
    durationSec: 150,
    players: {},
    joinOrder: [],
    waitQueue: [],
    activeMatchIds: [],
    endsAt: 0,
    matchTimer: null
  };
  return roomFTLobbies[id];
}

function getFTLobbyById(roomId, roomCode = 'default') {
  if (roomId && roomFTLobbies[roomId] && roomFTLobbies[roomId].roomCode === roomCode) {
    pruneFTLobby(roomFTLobbies[roomId]);
    return roomFTLobbies[roomId];
  }
  return null;
}

function listFTLobbiesInRoom(roomCode) {
  const rc = roomCode || 'default';
  const list = [];
  for (const id in roomFTLobbies) {
    const l = roomFTLobbies[id];
    if (l && l.roomCode === rc) {
      pruneFTLobby(l);
      if (Object.keys(l.players).length > 0 || l.activeMatchIds.length > 0 || l.waitQueue.length > 0) {
        const hostInfo = resolveGameLobbyHost(rc, l.players, l.joinOrder);
        list.push({
          id: l.id,
          label: l.label,
          status: l.status,
          durationSec: l.durationSec,
          playerCount: Object.keys(l.players).length,
          maxPlayers: MAX_FT_PLAYERS,
          hostName: hostInfo.gameHostName || 'Chủ phòng'
        });
      } else {
        delete roomFTLobbies[id];
      }
    }
  }
  return list;
}

function getFTLobbyForPlayer(socketId, opts = {}) {
  const p = players[socketId];
  if (!p) return null;
  const rc = p.roomCode || 'default';
  if (opts.createNew) {
    removePlayerFromFTLobbies(socketId);
    const created = createFTLobby(rc);
    p.ftLobbyId = created.id;
    return created;
  }
  if (opts.joinRoomId) {
    const target = getFTLobbyById(opts.joinRoomId, rc);
    if (target) {
      if (p.ftLobbyId && p.ftLobbyId !== target.id) removePlayerFromFTLobbies(socketId, target.id);
      p.ftLobbyId = target.id;
      return target;
    }
  }
  if (p.ftLobbyId) {
    const cur = getFTLobbyById(p.ftLobbyId, rc);
    if (cur) return cur;
  }
  for (const id in roomFTLobbies) {
    const l = roomFTLobbies[id];
    if (l && l.roomCode === rc) {
      pruneFTLobby(l);
      if (l.status === 'WAITING' && Object.keys(l.players).length < MAX_FT_PLAYERS) {
        p.ftLobbyId = l.id;
        return l;
      }
    }
  }
  const created = createFTLobby(rc);
  p.ftLobbyId = created.id;
  return created;
}

function getFTGameHost(lobby) {
  if (!lobby) return { gameHostId: null, gameHostName: null, isRoomHost: false };
  pruneFTLobby(lobby);
  return resolveGameLobbyHost(lobby.roomCode, lobby.players, lobby.joinOrder);
}

function serializeFTHub(roomCode) {
  const rc = roomCode || 'default';
  const islandCount = Object.values(players).filter(x => x.roomCode === rc).length || 1;
  return {
    roomId: null,
    listOnly: true,
    roomCode: rc,
    durationSec: 150,
    islandCount,
    islandCandidates: getIslandCandidates(rc),
    roomList: listFTLobbiesInRoom(rc),
    maxPlayers: MAX_FT_PLAYERS,
    players: [],
    waitQueue: []
  };
}

function emitToFTRoom(lobby, event, payload) {
  if (!lobby) return;
  const recipients = new Set([
    ...Object.keys(lobby.players || {}),
    ...(lobby.waitQueue || []).map(w => w.id),
    ...(lobby.activeMatchIds || [])
  ]);
  recipients.forEach((pid) => {
    if (players[pid]) io.to(pid).emit(event, payload);
  });
  if (event === 'ft-lobby-sync') {
    broadcastHubBrowsers(lobby.roomCode, 'fishing_tournament');
  }
}

function emitToFTActiveMatch(lobbyId, senderId, event, payload) {
  const lobby = roomFTLobbies[lobbyId];
  if (!lobby || !Array.isArray(lobby.activeMatchIds)) return;
  lobby.activeMatchIds.forEach((pid) => {
    if (pid !== senderId && players[pid] && players[pid].ftMatchId === lobbyId) {
      io.to(pid).emit(event, payload);
    }
  });
}

function serializeFTLobby(lobby) {
  if (!lobby) return null;
  pruneFTLobby(lobby);
  const rc = lobby.roomCode || 'default';
  const hostInfo = getFTGameHost(lobby);
  const islandCount = Object.values(players).filter(x => x.roomCode === rc).length || 1;
  const remainingSec = lobby.status === 'RUNNING' && lobby.endsAt > 0
    ? Math.max(0, Math.ceil((lobby.endsAt - Date.now()) / 1000))
    : lobby.durationSec;
  return {
    roomId: lobby.id,
    listOnly: false,
    roomLabel: lobby.label,
    roomCode: rc,
    status: lobby.status,
    durationSec: lobby.durationSec,
    remainingSec,
    endsAt: lobby.endsAt,
    islandCount,
    islandCandidates: getIslandCandidates(rc),
    roomList: listFTLobbiesInRoom(rc),
    maxPlayers: MAX_FT_PLAYERS,
    gameHostId: hostInfo.gameHostId,
    gameHostName: hostInfo.gameHostName,
    gameHostIsRoomHost: hostInfo.isRoomHost,
    players: Object.values(lobby.players).map(pl => ({
      id: pl.id,
      name: pl.name,
      catches: pl.catches || [],
      ready: pl.id === hostInfo.gameHostId ? true : Boolean(pl.ready)
    })),
    waitQueue: (lobby.waitQueue || []).map(w => ({ id: w.id, name: w.name })),
    activeMatchIds: lobby.activeMatchIds || []
  };
}

function promoteFTWaitQueue(lobby) {
  if (!lobby || lobby.status !== 'WAITING') return;
  const rc = lobby.roomCode || 'default';
  lobby.waitQueue = (lobby.waitQueue || []).filter(w => {
    const pl = players[w.id];
    return pl && pl.roomCode === rc && pl.space === 'fishing_tournament' && pl.ftLobbyId === lobby.id;
  });
  while (lobby.waitQueue.length > 0 && Object.keys(lobby.players).length < MAX_FT_PLAYERS) {
    const next = lobby.waitQueue.shift();
    if (!next || lobby.players[next.id]) continue;
    lobby.players[next.id] = { id: next.id, name: next.name, catches: [], ready: false };
    lobby.joinOrder = lobby.joinOrder || [];
    if (!lobby.joinOrder.includes(next.id)) lobby.joinOrder.push(next.id);
  }
}

function endFTMatch(lobby, earlyEndedByName = null) {
  if (!lobby) return;
  if (lobby.matchTimer) {
    clearTimeout(lobby.matchTimer);
    lobby.matchTimer = null;
  }
  if (lobby.status !== 'RUNNING') return;
  lobby.status = 'WAITING';
  lobby.endsAt = 0;
  const endedPlayers = Object.values(lobby.players).map(pl => ({ id: pl.id, name: pl.name, catches: pl.catches || [] }));
  const endedAiCatches = lobby.aiCatches ? { ...lobby.aiCatches } : {};
  lobby.aiCatches = {};
  const prevMatchIds = [...(lobby.activeMatchIds || [])];
  lobby.activeMatchIds = [];
  for (const id in lobby.players) {
    lobby.players[id].catches = [];
    if (players[id] && players[id].ftMatchId === lobby.id) players[id].ftMatchId = null;
  }
  const hostInfo = getFTGameHost(lobby);
  resetNonHostReady(lobby.players, hostInfo.gameHostId);
  promoteFTWaitQueue(lobby);
  prevMatchIds.forEach((pid) => {
    if (players[pid]) {
      players[pid].ftMatchId = null;
      io.to(pid).emit('ft-match-ended', {
        endedBy: earlyEndedByName,
        players: endedPlayers,
        aiCatches: endedAiCatches
      });
    }
  });
  emitToFTRoom(lobby, 'ft-lobby-sync', serializeFTLobby(lobby));
}

function removePlayerFromFTLobbies(socketId, onlyOtherThanId = null) {
  const p = players[socketId];
  let leaverName = p?.displayName || p?.name || null;
  if (!onlyOtherThanId && p) {
    p.ftMatchId = null;
    p.ftLobbyId = null;
  }
  for (const id of Object.keys(roomFTLobbies)) {
    if (onlyOtherThanId && id === onlyOtherThanId) continue;
    const lobby = roomFTLobbies[id];
    let changed = false;
    if (lobby.players[socketId]) {
      if (!leaverName && lobby.players[socketId].name) leaverName = lobby.players[socketId].name;
      delete lobby.players[socketId];
      lobby.joinOrder = (lobby.joinOrder || []).filter(pid => pid !== socketId);
      changed = true;
    }
    if (lobby.waitQueue && lobby.waitQueue.some(w => w.id === socketId)) {
      lobby.waitQueue = lobby.waitQueue.filter(w => w.id !== socketId);
      changed = true;
    }
    if (lobby.activeMatchIds && lobby.activeMatchIds.includes(socketId)) {
      lobby.activeMatchIds = lobby.activeMatchIds.filter(pid => pid !== socketId);
      if (lobby.activeMatchIds.length > 0) {
        if (lobby.matchHostId === socketId) {
          lobby.matchHostId = lobby.activeMatchIds[0];
        }
        lobby.activeMatchIds.forEach((pid) => {
          if (players[pid]) {
            io.to(pid).emit('ft-player-left', {
              id: socketId,
              name: leaverName || 'Cần thủ',
              newMatchHostId: lobby.matchHostId || null
            });
          }
        });
      } else if (lobby.status === 'RUNNING') {
        endFTMatch(lobby);
      }
      changed = true;
    }
    if (lobby.status === 'WAITING') promoteFTWaitQueue(lobby);
    if (Object.keys(lobby.players).length === 0 && lobby.waitQueue.length === 0 && lobby.activeMatchIds.length === 0) {
      if (lobby.matchTimer) clearTimeout(lobby.matchTimer);
      const rc = lobby.roomCode;
      delete roomFTLobbies[id];
      broadcastHubBrowsers(rc, 'fishing_tournament');
    } else if (changed) {
      emitToFTRoom(lobby, 'ft-lobby-sync', serializeFTLobby(lobby));
    }
  }
}

// ==========================================
// PARTY RANDOM 3-GAME TOURNAMENT MANAGER
// ==========================================
const roomPartyLobbies = {}; // roomId -> { id, seq, label, roomCode, status, ftDurationSec, parkourTimeSec, fillBots, players, joinOrder, waitQueue, activeMatchIds, tourney }
let partyRoomSeq = 0;
const MAX_PARTY_PLAYERS = 8;
const PARTY_GAME_DEFS = {
  raft_race: {
    gameType: 'raft_race',
    name: 'Đua Thuyền Vượt Thác',
    emoji: '🛶',
    ruleText: '1 Ván • Đấu Đơn'
  },
  ski_race: {
    gameType: 'ski_race',
    name: 'Trượt Tuyết Cực Quang',
    emoji: '🏂',
    ruleText: '1 Ván • Đấu Đơn'
  },
  tower_parkour: {
    gameType: 'tower_parkour',
    name: 'Leo Tháp Parkour 3D',
    emoji: '☁️',
    ruleText: '1 Ván • Giới Hạn Thời Gian (DNF = 0đ)'
  },
  fishing_tournament: {
    gameType: 'fishing_tournament',
    name: 'Đại Hội Câu Cá 3D',
    emoji: '🎣',
    ruleText: '1 Ván • 3–5 Phút Tính Tổng Điểm'
  },
  bomb_arena: {
    gameType: 'bomb_arena',
    name: 'Đấu Trường Đặt Bom',
    emoji: '💣',
    ruleText: '1 Ván • Đấu Đơn Sinh Tồn'
  }
};
const PARTY_AI_ROSTER = [
  { id: 'party_ai_1', name: '🤖 Bông Bông', color: '#f43f5e' },
  { id: 'party_ai_2', name: '🤖 Mochi', color: '#3b82f6' },
  { id: 'party_ai_3', name: '🤖 Bánh Mì', color: '#eab308' },
  { id: 'party_ai_4', name: '🤖 Cà Phê', color: '#22c55e' },
  { id: 'party_ai_5', name: '🤖 Trà Sữa', color: '#a855f7' }
];
const PARTY_RAFT_TEAMS = ['red', 'blue', 'yellow', 'green'];
const PARTY_BOMB_MAPS = ['sakura', 'desert', 'frost', 'harbor'];

function computePartyStagePoints(rank, totalContestants, finished = true) {
  if (!finished || rank <= 0) return 0;
  const maxScoringRank = totalContestants >= 5 ? 3 : Math.max(1, totalContestants - 2);
  if (rank > maxScoringRank) return 0;
  return [5, 3, 1][rank - 1] || 0;
}

function clearPartyTourneyTimers(lobby) {
  const t = lobby?.tourney;
  if (!t) return;
  if (t.introTimer) { clearTimeout(t.introTimer); t.introTimer = null; }
  if (t.stageTimer) { clearTimeout(t.stageTimer); t.stageTimer = null; }
  if (t.graceTimer) { clearTimeout(t.graceTimer); t.graceTimer = null; }
}

function prunePartyLobby(lobby) {
  if (!lobby) return;
  const rc = lobby.roomCode || 'default';
  for (const id of Object.keys(lobby.players)) {
    const pl = players[id];
    if (!pl || pl.roomCode !== rc || pl.space !== 'party_random' || pl.partyLobbyId !== lobby.id) {
      delete lobby.players[id];
    }
  }
  lobby.joinOrder = (lobby.joinOrder || []).filter(id => Boolean(lobby.players[id]));
  lobby.waitQueue = (lobby.waitQueue || []).filter(w => {
    const pl = players[w.id];
    return pl && pl.roomCode === rc && pl.space === 'party_random' && pl.partyLobbyId === lobby.id;
  });
  lobby.activeMatchIds = (lobby.activeMatchIds || []).filter(id => {
    const pl = players[id];
    return pl && pl.roomCode === rc && pl.space === 'party_random' && pl.partyMatchId === lobby.id;
  });
  if (lobby.status === 'RUNNING' && lobby.activeMatchIds.length === 0) {
    clearPartyTourneyTimers(lobby);
    lobby.tourney = null;
    lobby.status = 'WAITING';
    const hostInfo = resolveGameLobbyHost(rc, lobby.players, lobby.joinOrder);
    resetNonHostReady(lobby.players, hostInfo.gameHostId);
  }
}

function createPartyLobby(roomCode) {
  partyRoomSeq += 1;
  const seq = partyRoomSeq;
  const rc = (roomCode || 'default').trim().toLowerCase();
  const id = `party:${rc}:${seq}`;
  const lobby = {
    id,
    seq,
    label: `Phòng Bí Cảnh #${seq}`,
    roomCode: rc,
    status: 'WAITING',
    ftDurationSec: 180,
    parkourTimeSec: 150,
    fillBots: true,
    players: {},
    joinOrder: [],
    waitQueue: [],
    activeMatchIds: [],
    tourney: null
  };
  roomPartyLobbies[id] = lobby;
  return lobby;
}

function getPartyLobbyById(roomId, roomCode) {
  if (!roomId || !roomPartyLobbies[roomId]) return null;
  const l = roomPartyLobbies[roomId];
  if (roomCode && l.roomCode !== roomCode) return null;
  return l;
}

function listPartyLobbiesInRoom(roomCode) {
  const rc = (roomCode || 'default').trim().toLowerCase();
  const list = [];
  for (const id of Object.keys(roomPartyLobbies)) {
    const l = roomPartyLobbies[id];
    if (!l || l.roomCode !== rc) continue;
    prunePartyLobby(l);
    const pCount = Object.keys(l.players).length;
    if (pCount === 0 && l.waitQueue.length === 0 && l.activeMatchIds.length === 0) {
      clearPartyTourneyTimers(l);
      delete roomPartyLobbies[id];
      continue;
    }
    const hostInfo = resolveGameLobbyHost(rc, l.players, l.joinOrder);
    list.push({
      roomId: l.id,
      roomLabel: l.label,
      status: l.status || 'WAITING',
      ftDurationSec: l.ftDurationSec || 180,
      parkourTimeSec: l.parkourTimeSec || 150,
      fillBots: Boolean(l.fillBots),
      playerCount: pCount,
      maxPlayers: MAX_PARTY_PLAYERS,
      hostName: hostInfo.gameHostName || 'Chủ phòng'
    });
  }
  return list;
}

function getPartyLobbyForPlayer(socketId, opts = {}) {
  const p = players[socketId];
  if (!p) return null;
  const rc = p.roomCode || 'default';
  if (opts.createNew) {
    removePlayerFromPartyLobbies(socketId);
    const created = createPartyLobby(rc);
    p.partyLobbyId = created.id;
    return created;
  }
  if (opts.joinRoomId) {
    const target = getPartyLobbyById(opts.joinRoomId, rc);
    if (target) {
      if (p.partyLobbyId && p.partyLobbyId !== target.id) removePlayerFromPartyLobbies(socketId, target.id);
      p.partyLobbyId = target.id;
      return target;
    }
  }
  if (p.partyLobbyId) {
    const cur = getPartyLobbyById(p.partyLobbyId, rc);
    if (cur) return cur;
  }
  for (const id in roomPartyLobbies) {
    const l = roomPartyLobbies[id];
    if (l && l.roomCode === rc) {
      prunePartyLobby(l);
      if (l.status === 'WAITING' && Object.keys(l.players).length < MAX_PARTY_PLAYERS) {
        p.partyLobbyId = l.id;
        return l;
      }
    }
  }
  const created = createPartyLobby(rc);
  p.partyLobbyId = created.id;
  return created;
}

function getPartyGameHost(lobby) {
  if (!lobby) return { gameHostId: null, gameHostName: null, isRoomHost: false };
  prunePartyLobby(lobby);
  return resolveGameLobbyHost(lobby.roomCode, lobby.players, lobby.joinOrder);
}

function serializePartyHub(roomCode) {
  const rc = roomCode || 'default';
  const islandCount = Object.values(players).filter(x => x.roomCode === rc).length || 1;
  return {
    roomId: null,
    listOnly: true,
    roomCode: rc,
    ftDurationSec: 180,
    parkourTimeSec: 150,
    fillBots: true,
    islandCount,
    islandCandidates: getIslandCandidates(rc),
    roomList: listPartyLobbiesInRoom(rc),
    maxPlayers: MAX_PARTY_PLAYERS,
    players: [],
    waitQueue: []
  };
}

function emitToPartyRoom(lobby, event, payload) {
  if (!lobby) return;
  const recipients = new Set([
    ...Object.keys(lobby.players || {}),
    ...(lobby.waitQueue || []).map(w => w.id),
    ...(lobby.activeMatchIds || [])
  ]);
  recipients.forEach((pid) => {
    if (players[pid]) io.to(pid).emit(event, payload);
  });
  if (event === 'party-lobby-sync') {
    broadcastHubBrowsers(lobby.roomCode, 'party_random');
  }
}

function serializePartyLobby(lobby) {
  if (!lobby) return null;
  prunePartyLobby(lobby);
  const rc = lobby.roomCode || 'default';
  const hostInfo = getPartyGameHost(lobby);
  const islandCount = Object.values(players).filter(x => x.roomCode === rc).length || 1;
  return {
    roomId: lobby.id,
    listOnly: false,
    roomLabel: lobby.label,
    roomCode: rc,
    status: lobby.status || 'WAITING',
    ftDurationSec: lobby.ftDurationSec || 180,
    parkourTimeSec: lobby.parkourTimeSec || 150,
    fillBots: Boolean(lobby.fillBots),
    islandCount,
    islandCandidates: getIslandCandidates(rc),
    roomList: listPartyLobbiesInRoom(rc),
    maxPlayers: MAX_PARTY_PLAYERS,
    gameHostId: hostInfo.gameHostId,
    gameHostName: hostInfo.gameHostName,
    gameHostIsRoomHost: hostInfo.isRoomHost,
    players: Object.values(lobby.players).map(pl => ({
      ...pl,
      ready: pl.id === hostInfo.gameHostId ? true : Boolean(pl.ready)
    })),
    waitQueue: (lobby.waitQueue || []).map(w => ({ id: w.id, name: w.name })),
    activeMatchIds: lobby.activeMatchIds || []
  };
}

function promotePartyWaitQueue(lobby) {
  if (!lobby || lobby.status !== 'WAITING') return;
  prunePartyLobby(lobby);
  while (lobby.waitQueue.length > 0 && Object.keys(lobby.players).length < MAX_PARTY_PLAYERS) {
    const next = lobby.waitQueue.shift();
    if (!next || lobby.players[next.id]) continue;
    lobby.players[next.id] = { id: next.id, name: next.name, ready: false, color: next.color || '#ec4899' };
    if (!lobby.joinOrder.includes(next.id)) lobby.joinOrder.push(next.id);
  }
}

function buildPartyStageSpec(gameType, lobby, stageIndex) {
  const def = PARTY_GAME_DEFS[gameType] || PARTY_GAME_DEFS.raft_race;
  const spec = {
    stageIndex,
    gameType,
    name: def.name,
    emoji: def.emoji,
    ruleText: def.ruleText,
    mode: 'solo',
    rounds: 1,
    mapId: null,
    durationSec: 0
  };
  if (gameType === 'raft_race') {
    const raftMaps = ['canyon', 'lantern'];
    spec.mapId = raftMaps[Math.floor(Math.random() * raftMaps.length)];
  } else if (gameType === 'ski_race') {
    spec.mapId = 'aurora';
  } else if (gameType === 'bomb_arena') {
    spec.mapId = PARTY_BOMB_MAPS[Math.floor(Math.random() * PARTY_BOMB_MAPS.length)];
  } else if (gameType === 'fishing_tournament') {
    spec.durationSec = lobby.ftDurationSec || 180;
  } else if (gameType === 'tower_parkour') {
    spec.durationSec = lobby.parkourTimeSec || 150;
  }
  return spec;
}

function startPartyStage(lobby, stageIndex) {
  if (!lobby || !lobby.tourney) return;
  const t = lobby.tourney;
  clearPartyTourneyTimers(lobby);
  t.currentStage = stageIndex;
  t.phase = 'PLAYING';
  t.stageResolved = false;
  t.submissions = {};
  t.raftSnapshot = null;
  t.bombSnapshot = null;
  t.ftCatches = {};
  t.ftAiCatches = {};

  const spec = t.queue[stageIndex];
  if (!spec) return;
  const matchSeed = Math.floor(Math.random() * 1000000000);
  const serverNowMs = Date.now();
  t.matchSeed = matchSeed;
  spec.matchSeed = matchSeed;

  const humans = t.contestants.filter(c => !c.isAi && c.active !== false && players[c.id] && players[c.id].space === 'party_random' && players[c.id].partyLobbyId === lobby.id);
  lobby.activeMatchIds = humans.map(h => h.id);
  lobby.activeMatchIds.forEach((pid) => {
    if (players[pid]) players[pid].partyMatchId = lobby.id;
  });

  // Build game-specific assignments so every client renders the same lineup
  const extraPayload = { matchSeed, serverNowMs };
  if (spec.gameType === 'raft_race' || spec.gameType === 'ski_race') {
    const slots = {};
    const teamToContestant = {};
    const riverIds = [];
    const activeContestants = t.contestants.filter(c => c.active !== false);
    activeContestants.forEach((c, idx) => {
      if (idx < PARTY_RAFT_TEAMS.length) {
        const team = PARTY_RAFT_TEAMS[idx];
        riverIds.push(team);
        teamToContestant[team] = c.id;
        if (!c.isAi) {
          slots[`${team}:solo`] = { socketId: c.id, name: c.name, team, role: 'solo' };
        }
      }
    });
    t.teamToContestant = teamToContestant;
    lobby.slots = slots;
    extraPayload.slots = slots;
    extraPayload.activeTeamIds = riverIds.length >= 2 ? riverIds : ['red', 'blue', 'yellow', 'green'];
    extraPayload.humanTeams = humans.map(h => {
      const entry = Object.entries(teamToContestant).find(([, cid]) => cid === h.id);
      return entry ? entry[0] : null;
    }).filter(Boolean);
    extraPayload.teamDisplayNames = {};
    for (const [tm, cid] of Object.entries(teamToContestant)) {
      const con = t.contestants.find(x => x.id === cid);
      if (con) extraPayload.teamDisplayNames[tm] = con.name;
    }
    t.stageTimer = setTimeout(() => resolvePartyStage(lobby), 160 * 1000);
  } else if (spec.gameType === 'tower_parkour') {
    const limitMs = (spec.durationSec || 150) * 1000;
    spec.endsAt = Date.now() + limitMs;
    t.stageTimer = setTimeout(() => resolvePartyStage(lobby), limitMs + 4000);
  } else if (spec.gameType === 'fishing_tournament') {
    const durMs = (spec.durationSec || 180) * 1000;
    spec.endsAt = Date.now() + durMs;
    t.stageTimer = setTimeout(() => resolvePartyStage(lobby), durMs + 1000);
  } else if (spec.gameType === 'bomb_arena') {
    const activeContestants = t.contestants.filter(c => c.active !== false);
    extraPayload.matchSize = activeContestants.length <= 4 ? 4 : 8;
    extraPayload.bombPlayers = activeContestants.map((c, idx) => ({
      id: c.id,
      name: c.name,
      isAi: Boolean(c.isAi),
      color: c.color,
      team: ['red', 'blue', 'yellow', 'green', 'red', 'blue', 'yellow', 'green'][idx % 8],
      slotIdx: idx
    }));
    t.stageTimer = setTimeout(() => resolvePartyStage(lobby), 215 * 1000);
  }

  const hostInfo = getPartyGameHost(lobby);
  const startMsg = {
    roomId: lobby.id,
    stageIndex,
    totalStages: t.queue.length,
    stage: spec,
    contestants: t.contestants.map(c => ({ id: c.id, name: c.name, isAi: c.isAi, color: c.color, totalPoints: c.totalPoints })),
    gameHostId: hostInfo.gameHostId,
    gameHostName: hostInfo.gameHostName,
    ...extraPayload
  };
  lobby.activeMatchIds.forEach((pid) => {
    io.to(pid).emit('party-stage-started', startMsg);
  });
}

function resolvePartyStage(lobby) {
  if (!lobby || !lobby.tourney || lobby.tourney.stageResolved) return;
  const t = lobby.tourney;
  t.stageResolved = true;
  clearPartyTourneyTimers(lobby);

  const stageIdx = t.currentStage;
  const spec = t.queue[stageIdx];
  const activeContestants = t.contestants.filter(c => c.active !== false);
  const rows = [];

  if (spec.gameType === 'raft_race' || spec.gameType === 'ski_race') {
    const snapMap = {};
    if (Array.isArray(t.raftSnapshot)) {
      t.raftSnapshot.forEach((s) => { snapMap[s.teamId] = s; });
    }
    const revTeam = {};
    for (const [tm, cid] of Object.entries(t.teamToContestant || {})) revTeam[cid] = tm;

    activeContestants.forEach((c) => {
      const sub = t.submissions[c.id];
      const tm = revTeam[c.id];
      const snap = tm ? snapMap[tm] : null;
      let finished = false;
      let finishTime = 9999;
      let progress = 0;
      if (sub) {
        finished = Boolean(sub.finished) && !sub.dnf;
        const ft = Number(sub.finishTime);
        finishTime = (finished && Number.isFinite(ft) && ft > 0) ? ft : 9999;
        progress = Number.isFinite(Number(sub.progress)) ? Math.max(0, Math.min(1, Number(sub.progress))) : (finished ? 1 : 0);
      } else if (c.isAi && snap) {
        finished = Boolean(snap.finished);
        const ft = Number(snap.finishTime);
        finishTime = (finished && Number.isFinite(ft) && ft > 0) ? ft : (68 + Math.random() * 24);
        progress = Number.isFinite(Number(snap.progress)) ? Math.max(0, Math.min(1, Number(snap.progress))) : (finished ? 1 : 0.72 + Math.random() * 0.25);
      } else if (c.isAi) {
        finished = true;
        finishTime = Number((72 + Math.random() * 26).toFixed(2));
        progress = 1;
      }
      rows.push({
        contestant: c,
        finished,
        dnf: !finished,
        finishTime,
        progress,
        metricText: finished ? `${finishTime.toFixed(1)}s` : `${Math.round(progress * 100)}% (Chưa về đích)`
      });
    });
    rows.sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.finished) return a.finishTime - b.finishTime;
      return b.progress - a.progress;
    });
  } else if (spec.gameType === 'tower_parkour') {
    const limitSec = spec.durationSec || 150;
    activeContestants.forEach((c) => {
      const sub = t.submissions[c.id];
      if (!c.isAi) {
        const fin = Boolean(sub?.finished);
        const ft = Number(sub?.finishTime) || limitSec;
        const alt = Number(sub?.altitude) || 0;
        const stars = Number(sub?.stars) || 0;
        rows.push({
          contestant: c,
          finished: fin,
          dnf: !fin,
          finishTime: ft,
          altitude: alt,
          stars,
          metricText: fin ? `🏁 ${ft.toFixed(1)}s` : `DNF (${alt.toFixed(0)}m)`
        });
      } else {
        const aiFinished = Math.random() < 0.72;
        const ft = Number((Math.min(limitSec - 5, 78 + Math.random() * 58)).toFixed(1));
        const alt = aiFinished ? 136 : Math.round(45 + Math.random() * 75);
        rows.push({
          contestant: c,
          finished: aiFinished,
          dnf: !aiFinished,
          finishTime: aiFinished ? ft : limitSec,
          altitude: alt,
          stars: Math.floor(Math.random() * 14),
          metricText: aiFinished ? `🏁 ${ft.toFixed(1)}s` : `DNF (${alt}m)`
        });
      }
    });
    rows.sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.finished) return a.finishTime - b.finishTime;
      if (b.altitude !== a.altitude) return b.altitude - a.altitude;
      return b.stars - a.stars;
    });
  } else if (spec.gameType === 'fishing_tournament') {
    const durMin = Math.max(1, (spec.durationSec || 180) / 60);
    const computeFishPts = (f) => {
      if (!f) return 18;
      const rawPts = Number(f.points);
      if (Number.isFinite(rawPts) && rawPts > 0) return Math.min(500, Math.round(rawPts));
      const rarityBase = { common: 18, uncommon: 34, rare: 62, epic: 105, legendary: 180 };
      const base = rarityBase[f.rarity] || 20;
      const w = Number.isFinite(Number(f.weightKg)) ? Math.max(0, Math.min(500, Number(f.weightKg))) : 0.5;
      const kgBonus = Math.round(w * 4);
      return base + kgBonus;
    };
    const scoreCatches = (arr) => (arr || []).slice(0, 120).reduce((acc, f) => acc + computeFishPts(f), 0);
    const FT_RIVAL_IDS = ['rival_cat', 'rival_bear', 'rival_fox'];
    const hasSyncedLiveAi = t.ftAiCatches && Object.keys(t.ftAiCatches).length > 0;
    let aiSlotIdx = 0;
    activeContestants.forEach((c) => {
      const sub = t.submissions[c.id];
      const isDnf = Boolean(!c.isAi && sub?.dnf);
      let score = 0;
      let fishCount = 0;
      if (isDnf) {
        score = 0;
        fishCount = 0;
      } else if (!c.isAi) {
        score = Math.max(0, Math.min(60000, Number(sub?.score) || 0));
        fishCount = Math.max(0, Math.min(120, Number(sub?.fishCount) || 0));
        if (score === 0 && Array.isArray(t.ftCatches[c.id]) && t.ftCatches[c.id].length > 0) {
          fishCount = t.ftCatches[c.id].length;
          score = scoreCatches(t.ftCatches[c.id]);
        }
      } else {
        const mappedRivalId = FT_RIVAL_IDS[aiSlotIdx++];
        const aiArr = Array.isArray(t.ftAiCatches?.[c.id])
          ? t.ftAiCatches[c.id]
          : (mappedRivalId && Array.isArray(t.ftAiCatches?.[mappedRivalId]) ? t.ftAiCatches[mappedRivalId] : null);
        if (aiArr) {
          fishCount = aiArr.length;
          score = scoreCatches(aiArr);
        } else if (hasSyncedLiveAi) {
          fishCount = 0;
          score = 0;
        } else {
          fishCount = Math.max(1, Math.round((3 + Math.random() * 5) * durMin));
          score = Math.round(fishCount * (42 + Math.random() * 38));
        }
      }
      rows.push({
        contestant: c,
        finished: !isDnf,
        dnf: isDnf,
        score,
        fishCount,
        metricText: isDnf ? 'DNF (Rời trận)' : `${score} điểm (${fishCount} cá)`
      });
    });
    rows.sort((a, b) => {
      if (a.dnf !== b.dnf) return a.dnf ? 1 : -1;
      if (b.score !== a.score) return b.score - a.score;
      return b.fishCount - a.fishCount;
    });
  } else if (spec.gameType === 'bomb_arena') {
    const snapById = {};
    const snapByName = {};
    if (Array.isArray(t.bombSnapshot)) {
      t.bombSnapshot.forEach((s) => {
        if (s.id) snapById[s.id] = s;
        if (s.name) snapByName[s.name] = s;
      });
    }
    activeContestants.forEach((c) => {
      const sub = t.submissions[c.id];
      const isDnf = Boolean(!c.isAi && sub?.dnf);
      const snap = snapById[c.id] || snapByName[c.name] || sub || null;
      const alive = !isDnf && Boolean(snap?.alive);
      const kills = isDnf ? 0 : Math.max(0, Math.min(50, Number(snap?.kills) || 0));
      const survivedSec = isDnf ? 0 : Math.max(0, Math.min(600, Number(snap?.survivedSec) || (c.isAi ? Math.round(25 + Math.random() * 85) : 0)));
      const placementRank = isDnf ? 999 : (Number(snap?.placementRank) || 0);
      rows.push({
        contestant: c,
        finished: !isDnf,
        dnf: isDnf,
        alive,
        kills,
        survivedSec,
        placementRank,
        metricText: isDnf ? 'DNF (Rời trận)' : (alive ? `🏆 Sống sót • ${kills} KO` : `💥 ${kills} KO • ${Math.round(survivedSec)}s`)
      });
    });
    // Transitive sort comparator for Bomb Arena
    rows.sort((a, b) => {
      if (a.dnf !== b.dnf) return a.dnf ? 1 : -1;
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      const aRank = a.placementRank > 0 ? a.placementRank : 9999;
      const bRank = b.placementRank > 0 ? b.placementRank : 9999;
      if (aRank !== bRank) return aRank - bRank;
      if (b.survivedSec !== a.survivedSec) return b.survivedSec - a.survivedSec;
      return b.kills - a.kills;
    });
  }

  const totalN = rows.length;
  const isTiedRow = (prev, curr) => {
    if (!prev || !curr || prev.finished !== curr.finished || prev.dnf !== curr.dnf) return false;
    if (spec.gameType === 'raft_race' || spec.gameType === 'ski_race') {
      return prev.finished ? Math.abs(prev.finishTime - curr.finishTime) < 0.01 : Math.abs(prev.progress - curr.progress) < 0.001;
    }
    if (spec.gameType === 'tower_parkour') {
      return prev.finished ? Math.abs(prev.finishTime - curr.finishTime) < 0.01 : (prev.altitude === curr.altitude && prev.stars === curr.stars);
    }
    if (spec.gameType === 'fishing_tournament') {
      return prev.score === curr.score && prev.fishCount === curr.fishCount;
    }
    if (spec.gameType === 'bomb_arena') {
      return prev.alive === curr.alive && prev.placementRank === curr.placementRank && prev.survivedSec === curr.survivedSec && prev.kills === curr.kills;
    }
    return false;
  };
  let prevRank = 1;
  const stageStandings = rows.map((r, idx) => {
    const rank = (idx > 0 && isTiedRow(rows[idx - 1], r)) ? prevRank : (idx + 1);
    prevRank = rank;
    const pts = computePartyStagePoints(rank, totalN, r.finished);
    r.contestant.totalPoints += pts;
    if (rank === 1 && r.finished) r.contestant.wins += 1;
    if (pts > 0) r.contestant.podiums += 1;
    r.contestant.stageResults[stageIdx] = { rank, points: pts, dnf: r.dnf, metricText: r.metricText };
    return {
      id: r.contestant.id,
      name: r.contestant.name,
      isAi: r.contestant.isAi,
      color: r.contestant.color,
      rank,
      points: pts,
      dnf: r.dnf,
      metricText: r.metricText,
      totalPoints: r.contestant.totalPoints
    };
  });

  const cumulativeStandings = [...t.contestants]
    .sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      if (b.wins !== a.wins) return b.wins - a.wins;
      return b.podiums - a.podiums;
    })
    .map((c, idx) => ({
      rank: idx + 1,
      id: c.id,
      name: c.name,
      isAi: c.isAi,
      color: c.color,
      totalPoints: c.totalPoints,
      wins: c.wins,
      stageResults: c.stageResults
    }));

  t.stageHistory[stageIdx] = stageStandings;
  const isFinal = stageIdx >= t.queue.length - 1;
  t.phase = isFinal ? 'FINAL_RESULTS' : 'STAGE_RESULTS';
  lobby.slots = null;

  const recipients = new Set([...Object.keys(lobby.players), ...(lobby.activeMatchIds || [])]);
  if (isFinal) {
    // Only clear partyMatchId when the entire 3-stage tournament finishes!
    // Clearing it after Stage 1/2 caused prunePartyLobby() to wipe lobby.tourney = null.
    lobby.activeMatchIds.forEach((pid) => {
      if (players[pid] && players[pid].partyMatchId === lobby.id) players[pid].partyMatchId = null;
    });
    lobby.status = 'WAITING';
    lobby.activeMatchIds = [];
    const hostInfo = getPartyGameHost(lobby);
    resetNonHostReady(lobby.players, hostInfo.gameHostId);
    promotePartyWaitQueue(lobby);
  }

  const hostInfo = getPartyGameHost(lobby);
  const endPayload = {
    roomId: lobby.id,
    stageIndex: stageIdx,
    totalStages: t.queue.length,
    stage: spec,
    isFinal,
    stageStandings,
    cumulativeStandings,
    queue: t.queue,
    gameHostId: hostInfo.gameHostId,
    gameHostName: hostInfo.gameHostName
  };
  recipients.forEach((pid) => {
    if (players[pid]) io.to(pid).emit('party-stage-ended', endPayload);
  });
  if (isFinal) {
    emitToPartyRoom(lobby, 'party-lobby-sync', serializePartyLobby(lobby));
  }
}

function removePlayerFromPartyLobbies(socketId, onlyOtherThanId = null) {
  const p = players[socketId];
  const leaverName = p?.displayName || p?.name || 'Người chơi';
  if (!onlyOtherThanId && p) {
    p.partyMatchId = null;
    p.partyLobbyId = null;
  }
  for (const id of Object.keys(roomPartyLobbies)) {
    if (onlyOtherThanId && id === onlyOtherThanId) continue;
    const lobby = roomPartyLobbies[id];
    let changed = false;
    if (lobby.players[socketId]) {
      delete lobby.players[socketId];
      lobby.joinOrder = (lobby.joinOrder || []).filter(pid => pid !== socketId);
      changed = true;
    }
    if (lobby.waitQueue && lobby.waitQueue.some(w => w.id === socketId)) {
      lobby.waitQueue = lobby.waitQueue.filter(w => w.id !== socketId);
      changed = true;
    }
    if (lobby.activeMatchIds && lobby.activeMatchIds.includes(socketId)) {
      lobby.activeMatchIds = lobby.activeMatchIds.filter(pid => pid !== socketId);
      if (lobby.tourney) {
        const c = lobby.tourney.contestants.find(x => x.id === socketId);
        if (c) {
          c.active = false;
          if (lobby.tourney.phase === 'PLAYING' && !lobby.tourney.submissions[socketId]) {
            lobby.tourney.submissions[socketId] = { finished: false, dnf: true, progress: 0, altitude: 0, score: 0, survivedSec: 0 };
          }
        }
      }
      if (lobby.activeMatchIds.length === 0) {
        clearPartyTourneyTimers(lobby);
        lobby.tourney = null;
        lobby.status = 'WAITING';
        const hostInfo = getPartyGameHost(lobby);
        resetNonHostReady(lobby.players, hostInfo.gameHostId);
        promotePartyWaitQueue(lobby);
      } else {
        const nextHostInfo = getPartyGameHost(lobby);
        lobby.activeMatchIds.forEach((pid) => {
          if (players[pid]) {
            io.to(pid).emit('party-player-left', {
              id: socketId,
              name: leaverName,
              newGameHostId: nextHostInfo?.gameHostId || lobby.activeMatchIds[0] || null,
              newGameHostName: nextHostInfo?.gameHostName || null
            });
          }
        });
        // Check if all remaining active humans already submitted so stage doesn't hang until timeout
        if (lobby.tourney && lobby.tourney.phase === 'PLAYING' && !lobby.tourney.stageResolved) {
          const remainingHumans = lobby.activeMatchIds.filter(pid => Boolean(players[pid]) && players[pid].partyMatchId === lobby.id);
          if (remainingHumans.length > 0 && remainingHumans.every(pid => Boolean(lobby.tourney.submissions[pid]))) {
            resolvePartyStage(lobby);
          }
        }
      }
      changed = true;
    }
    if (lobby.status === 'WAITING') promotePartyWaitQueue(lobby);
    if (Object.keys(lobby.players).length === 0 && lobby.waitQueue.length === 0 && lobby.activeMatchIds.length === 0) {
      clearPartyTourneyTimers(lobby);
      const rc = lobby.roomCode;
      delete roomPartyLobbies[id];
      broadcastHubBrowsers(rc, 'party_random');
    } else if (changed) {
      emitToPartyRoom(lobby, 'party-lobby-sync', serializePartyLobby(lobby));
    }
  }
}

io.on('connection', (socket) => {
  let currentRoom = null;
  const rawSocketOn = socket.on.bind(socket);
  socket.on = (ev, fn) => rawSocketOn(ev, (...args) => {
    try {
      if (args.length >= 1 && typeof args[0] !== 'function' && ev !== 'ping-check') {
        if (!args[0] || typeof args[0] !== 'object' || Array.isArray(args[0])) {
          args[0] = {};
        }
      }
      const res = fn(...args);
      if (res && typeof res.catch === 'function') {
        res.catch((err) => {
          console.warn(`[SocketGuard] Lỗi async sự kiện [${ev}]:`, err?.message || err);
        });
      }
      return res;
    } catch (err) {
      console.warn(`[SocketGuard] Lỗi xử lý sự kiện [${ev}]:`, err?.message || err);
    }
  });

  socket.on('join', (data = {}) => {
    const verifiedUsername = (typeof data.username === 'string' && verifyAuthToken(data.username, data.authToken))
      ? data.username.trim().toLowerCase()
      : null;
    const roomConfig = parseRoomConfig(data, verifiedUsername);
    const room = roomConfig.channel;

    // Cleanly vacate prior room if the same socket re-emits 'join' (prevents ghost avatars & dual-room subscriptions)
    if (players[socket.id]) {
      const prevPlayer = players[socket.id];
      const prevRoom = prevPlayer.room;
      const prevRoomCode = prevPlayer.roomCode;
      if (prevPlayer.space === 'study' && prevPlayer.focusStartMs) {
        const elapsedSec = Math.floor((Date.now() - prevPlayer.focusStartMs) / 1000);
        if (elapsedSec > 0) commitStudyFocusSeconds(prevPlayer, elapsedSec).catch(() => {});
        prevPlayer.focusStartMs = null;
      }
      releaseTVControlIfHolder(socket.id, prevRoom);
      releaseRaftSlotIfHolder(socket.id, prevRoom);
      removePlayerFromBombLobbies(socket.id);
      removePlayerFromFTLobbies(socket.id);
      removePlayerFromPartyLobbies(socket.id);
      if (prevRoom && prevRoom !== room) {
        socket.leave(prevRoom);
        socket.to(prevRoom).emit('webrtc-peer-left', { id: socket.id });
        socket.to(prevRoom).emit('player-left', { id: socket.id, name: prevPlayer.name });
      }
      delete players[socket.id];
      if (prevRoom && prevRoom !== room) {
        cleanupEmptyRoomState(prevRoom, prevRoomCode !== roomConfig.roomCode ? prevRoomCode : null);
      }
      if (prevRoomCode && prevRoomCode !== roomConfig.roomCode) {
        broadcastRoomHost(prevRoomCode);
        broadcastIslandPresenceToLobbies(prevRoomCode);
      }
    }

    currentRoom = room;
    socket.join(room);

    // Prevent duplicate characters:
    // - Verified users evict older sessions of the same verified account.
    // - Guest clientId only evicts another unauthenticated guest (prevents cross-user kick/hijack).
    for (const oldId in players) {
      if (oldId !== socket.id) {
        const isSameUser = verifiedUsername && players[oldId].username === verifiedUsername;
        const isSameGuestClient = !verifiedUsername && !players[oldId].username &&
          typeof data.clientId === 'string' && data.clientId && players[oldId].clientId === data.clientId;
        if (isSameUser || isSameGuestClient) {
          console.log(`[!] Xoá phiên cũ ${oldId} của người chơi "${players[oldId].name}"`);
          const oldP = players[oldId];
          const oldRoom = oldP.room;
          const oldRoomCode = oldP.roomCode;
          const oldName = oldP.name;
          if (oldP.space === 'study' && oldP.focusStartMs) {
            const elapsedSec = Math.floor((Date.now() - oldP.focusStartMs) / 1000);
            if (elapsedSec > 0) commitStudyFocusSeconds(oldP, elapsedSec).catch(() => {});
            oldP.focusStartMs = null;
          }
          releaseTVControlIfHolder(oldId, oldRoom);
          releaseRaftSlotIfHolder(oldId, oldRoom);
          removePlayerFromBombLobbies(oldId);
          removePlayerFromFTLobbies(oldId);
          removePlayerFromPartyLobbies(oldId);
          const oldSock = io.sockets.sockets.get(oldId);
          if (oldSock) {
            oldSock.leave(oldRoom);
            oldSock.emit('session-replaced', { message: 'Tài khoản của bạn đã đăng nhập ở thiết bị/tab khác.' });
            setTimeout(() => { try { oldSock.disconnect(true); } catch {} }, 120);
          }
          io.to(oldRoom).emit('webrtc-peer-left', { id: oldId });
          io.to(oldRoom).emit('player-left', { id: oldId, name: oldName });
          delete players[oldId];
          cleanupEmptyRoomState(oldRoom, oldRoomCode !== roomConfig.roomCode ? oldRoomCode : null);
          if (oldRoomCode && oldRoomCode !== roomConfig.roomCode) {
            broadcastRoomHost(oldRoomCode);
            broadcastIslandPresenceToLobbies(oldRoomCode);
          }
        }
      }
    }

    // Initial player safe spawn state based on 3D space
    let spawnX = 0, spawnZ = 4.3, spawnRot = Math.PI;
    if (roomConfig.space === 'study') {
      // Safe wide central walkway in front of entrance & TV: x = [-0.8, 0.8], z = [4.0, 4.6]
      spawnX = (Math.random() - 0.5) * 1.6;
      spawnZ = 4.3 + (Math.random() - 0.5) * 0.6;
      spawnRot = Math.PI;
    } else if (roomConfig.space === 'lounge') {
      spawnX = (Math.random() - 0.5) * 1.6;
      spawnZ = 3.6 + (Math.random() - 0.5) * 0.6;
      spawnRot = Math.PI;
    } else {
      // Island campfire clearing
      spawnX = 2.0 + (Math.random() - 0.5) * 1.6;
      spawnZ = 3.0 + (Math.random() - 0.5) * 1.6;
      spawnRot = 0;
    }

    const isFemale = data.gender === 'female';
    players[socket.id] = {
      id: socket.id,
      clientId: (typeof data.clientId === 'string' && data.clientId.length <= 80) ? data.clientId : null,
      username: verifiedUsername,
      name: safeStr(data.name, 16) || 'Bạn nhỏ',
      color: data.color || (isFemale ? '#ff758c' : '#2b5c8f'),
      accessory: data.accessory || 'none',
      gender: data.gender || 'female',
      species: data.species || data.avatarModel || data.outfitType || (isFemale ? 'chibi_girl' : 'chibi_boy'),
      hairStyle: data.hairStyle || (isFemale ? 'long_wavy' : 'short_part'),
      hairColor: data.hairColor || '#2c2420',
      outfitType: data.outfitType || (isFemale ? 'female_uniform' : 'student_uniform'),
      avatarModel: data.avatarModel || data.outfitType || data.species || null,
      outfitColor: data.outfitColor || data.color || (isFemale ? '#ff758c' : '#2b5c8f'),
      pantsColor: data.pantsColor || (isFemale ? '#1e272e' : '#2c3e50'),
      skinColor: data.skinColor || '#ffeedd',
      room: room,
      roomCode: roomConfig.roomCode,
      space: roomConfig.space,
      isPrivate: roomConfig.isPrivate,
      x: spawnX,
      y: 0,
      z: spawnZ,
      rotation: spawnRot,
      isMoving: false,
      isSitting: false,
      sitStyle: null,
      sitSpot: null,
      isAtDesk: false,
      isTyping: false,
      micActive: false,
      isFishing: false,
      fishBobberX: null,
      fishBobberZ: null,
      fishRodSkin: null,
      fishState: null,
      fishTension: null
    };

    // If registered user (verified via authToken), update last room & space in database
    if (verifiedUsername) {
      updateUserProfile(verifiedUsername, {
        color: players[socket.id].color,
        accessory: players[socket.id].accessory,
        gender: players[socket.id].gender,
        lastRoom: roomConfig.roomCode,
        lastSpace: roomConfig.space
      }).catch(() => {});
    }

    // Send existing players in this room to the new player (never expose private clientId!)
    const roomPlayers = {};
    for (const id in players) {
      if (players[id].room === room && id !== socket.id) {
        roomPlayers[id] = sanitizePlayerPublic(players[id]);
      }
    }
    recordRoomCreator(roomConfig.roomCode, { ...data, username: verifiedUsername }, players[socket.id]);
    const hostInfo = ensureRoomHost(roomConfig.roomCode);
    socket.emit('current-players', {
      self: sanitizePlayerPublic(players[socket.id]),
      players: roomPlayers,
      room: room,
      roomCode: roomConfig.roomCode,
      space: roomConfig.space,
      isPrivate: roomConfig.isPrivate,
      hostSocketId: hostInfo?.hostSocketId || socket.id,
      hostName: hostInfo?.hostName || players[socket.id].name,
      serverNowMs: Date.now()
    });
    broadcastRoomHost(roomConfig.roomCode);
    broadcastIslandPresenceToLobbies(roomConfig.roomCode);

    // Sync TV state in room (defaults to standby)
    socket.emit('tv-video-sync', getTVSyncPayload(room));
    // Sync Shared Todo List & Custom Flashcards & Leaderboard & Library Mood
    socket.emit('todo-sync', getRoomTodos(room));
    socket.emit('flashcard-custom-sync', getRoomFlashcards(room));
    if (roomConfig.space === 'study') {
      socket.emit('library-mood-sync', { mood: roomLibraryMood[room] || 'sunset' });
    }
    buildLiveStudyLeaderboard().then(lb => socket.emit('study-leaderboard-sync', lb));

    // Notify others in room
    socket.to(room).emit('player-joined', sanitizePlayerPublic(players[socket.id]));
    // Notify any active Mic speakers in this room so a listen-only joiner immediately receives their audio!
    for (const id in players) {
      if (id !== socket.id && players[id].room === room && players[id].micActive) {
        io.to(id).emit('webrtc-peer-joined', { id: socket.id, name: players[socket.id].name, hasMic: false });
      }
    }
    console.log(`[+] ${players[socket.id].name} (${socket.id}) đã vào phòng "${room}" [${roomConfig.roomCode}]`);
  });

  socket.on('player-update-appearance', (data) => {
    if (!players[socket.id]) return;
    const p = players[socket.id];
    const cleanName = safeStr(data.name, 16);
    if (cleanName) p.name = cleanName;
    if (data.color) p.color = data.color;
    if (data.accessory) p.accessory = data.accessory;
    if (data.gender) p.gender = data.gender;
    if (data.species) p.species = data.species;
    if (data.hairStyle) p.hairStyle = data.hairStyle;
    if (data.hairColor) p.hairColor = data.hairColor;
    if (data.outfitType) p.outfitType = data.outfitType;
    if (data.avatarModel) p.avatarModel = data.avatarModel;
    if (data.outfitColor) p.outfitColor = data.outfitColor;
    if (data.pantsColor) p.pantsColor = data.pantsColor;
    if (data.skinColor) p.skinColor = data.skinColor;

    socket.to(p.room).emit('player-appearance-updated', {
      id: socket.id,
      name: p.name,
      color: p.color,
      accessory: p.accessory,
      gender: p.gender,
      species: p.species,
      hairStyle: p.hairStyle,
      hairColor: p.hairColor,
      outfitType: p.outfitType,
      avatarModel: p.avatarModel,
      outfitColor: p.outfitColor,
      pantsColor: p.pantsColor,
      skinColor: p.skinColor
    });
  });

  socket.on('player-fish-start', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    p.isFishing = true;
    p.fishBobberX = typeof data?.x === 'number' ? data.x : null;
    p.fishBobberZ = typeof data?.z === 'number' ? data.z : null;
    p.fishRodSkin = data?.rodSkin || null;
    p.fishState = 'WAITING';
    p.fishTension = 'TIRED';
    socket.to(p.room).emit('player-fished-start', {
      id: socket.id,
      x: p.fishBobberX,
      z: p.fishBobberZ,
      rodSkin: p.fishRodSkin
    });
  });

  socket.on('player-fish-stop', () => {
    const p = players[socket.id];
    if (!p) return;
    p.isFishing = false;
    p.fishBobberX = null;
    p.fishBobberZ = null;
    p.fishState = null;
    p.fishTension = null;
    socket.to(p.room).emit('player-fished-stop', { id: socket.id });
  });

  socket.on('player-fish-state', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    p.fishState = data?.state || 'WAITING';
    p.fishTension = data?.tension || 'TIRED';
    if (typeof data?.bobberX === 'number') p.fishBobberX = data.bobberX;
    if (typeof data?.bobberZ === 'number') p.fishBobberZ = data.bobberZ;
    socket.to(p.room).emit('player-fished-state', {
      id: socket.id,
      state: p.fishState,
      tension: p.fishTension,
      tensionPct: typeof data?.tensionPct === 'number' ? data.tensionPct : undefined,
      bobberX: typeof data?.bobberX === 'number' ? data.bobberX : undefined,
      bobberZ: typeof data?.bobberZ === 'number' ? data.bobberZ : undefined
    });
  });

  socket.on('player-fish-catch', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    p.isFishing = false;
    p.fishBobberX = null;
    p.fishBobberZ = null;
    p.fishState = null;
    p.fishTension = null;
    const rawW = Number(data.weightKg);
    io.to(p.room).emit('player-fished-catch', {
      id: socket.id,
      name: p.name,
      fishId: safeOptStr(data.fishId, 40) || null,
      fishName: safeStr(data.fishName, 64) || 'Cá',
      emoji: safeStr(data.emoji, 12) || '🐟',
      weightKg: Number.isFinite(rawW) ? Math.max(0.01, Math.min(500, Number(rawW.toFixed(2)))) : 1,
      rarity: safeStr(data.rarity, 24) || 'common'
    });
  });

  socket.on('player-move', (data) => {
    if (!players[socket.id]) return;
    const p = players[socket.id];
    const movingChanged = (!!data.isMoving !== !!p.isMoving) || (!!data.isSitting !== !!p.isSitting) || (!!data.isJumping !== !!p.isJumping);
    if (Number.isFinite(Number(data.x))) p.x = Math.max(-5000, Math.min(5000, Number(data.x)));
    if (Number.isFinite(Number(data.y))) p.y = Math.max(-500, Math.min(5000, Number(data.y)));
    if (Number.isFinite(Number(data.z))) p.z = Math.max(-5000, Math.min(5000, Number(data.z)));
    if (Number.isFinite(Number(data.rotation))) p.rotation = Number(data.rotation);
    p.isMoving = !!data.isMoving;
    p.isSprinting = !!data.isSprinting;
    p.isJumping = !!data.isJumping;
    p.isSitting = !!data.isSitting;
    p.sitStyle = typeof data.sitStyle === 'string' ? data.sitStyle.slice(0, 32) : null;
    p.sitSpot = (typeof data.sitSpot === 'string' || typeof data.sitSpot === 'number') ? String(data.sitSpot).slice(0, 48) : null;
    p.isAtDesk = !!data.isAtDesk;
    p.isTyping = !!data.isTyping;

    const payload = {
      id: socket.id,
      x: p.x,
      y: p.y,
      z: p.z,
      rotation: p.rotation,
      isMoving: p.isMoving,
      isSprinting: p.isSprinting,
      isJumping: p.isJumping,
      isSitting: p.isSitting,
      sitStyle: p.sitStyle,
      sitSpot: p.sitSpot,
      isAtDesk: p.isAtDesk,
      isTyping: p.isTyping
    };
    if (movingChanged || data.reliable) {
      socket.to(p.room).emit('player-moved', payload);
    } else {
      socket.volatile.to(p.room).emit('player-moved', payload);
    }
  });

  socket.on('player-jump', () => {
    if (!players[socket.id]) return;
    socket.to(players[socket.id].room).emit('player-jumped', { id: socket.id });
  });

  socket.on('player-emote', (data) => {
    if (!players[socket.id]) return;
    io.to(players[socket.id].room).emit('player-emoted', {
      id: socket.id,
      emote: data.emote
    });
  });

  socket.on('player-chat', (data) => {
    if (!players[socket.id]) return;
    const msg = (data.message || '').trim().substring(0, 120);
    if (!msg) return;

    io.to(players[socket.id].room).emit('player-chatted', {
      id: socket.id,
      name: players[socket.id].name,
      message: msg,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });
  });

  // Switch Room / Space (supports both public spaces and private rooms)
  socket.on('switch-room', (data) => {
    if (!players[socket.id]) return;
    const oldRoom = players[socket.id].room;
    const p = players[socket.id];
    
    // Parse target room configuration
    const targetSpace = data.space || data.room || 'study';
    let targetRoomCode = data.roomCode;
    if (!targetRoomCode && p.username) {
      const uRooms = getUserRooms(p.username);
      targetRoomCode = uRooms[targetSpace] || null;
    }

    const targetConfig = parseRoomConfig({
      roomCode: targetRoomCode,
      space: targetSpace,
      username: p.username
    }, p.username);
    const newRoom = targetConfig.channel;
    if (oldRoom === newRoom) return;

    const oldRoomCode = p.roomCode;
    releaseTVControlIfHolder(socket.id, oldRoom);
    releaseRaftSlotIfHolder(socket.id, oldRoom);
    if (p.space === 'study' && p.focusStartMs) {
      const elapsedSec = Math.floor((Date.now() - p.focusStartMs) / 1000);
      if (elapsedSec > 0) {
        commitStudyFocusSeconds(p, elapsedSec).catch(() => {});
      }
      p.focusStartMs = null;
    }
    socket.leave(oldRoom);
    socket.to(oldRoom).emit('player-left', { id: socket.id, name: players[socket.id].name });
    socket.to(oldRoom).emit('webrtc-peer-left', { id: socket.id });
    players[socket.id].micActive = false;
    removePlayerFromBombLobbies(socket.id);
    removePlayerFromFTLobbies(socket.id);
    removePlayerFromPartyLobbies(socket.id);

    players[socket.id].room = newRoom;
    players[socket.id].roomCode = targetConfig.roomCode;
    players[socket.id].space = targetConfig.space;
    players[socket.id].isPrivate = targetConfig.isPrivate;
    players[socket.id].isMoving = false;
    players[socket.id].isSprinting = false;
    players[socket.id].isJumping = false;
    players[socket.id].isSitting = false;
    players[socket.id].sitStyle = null;
    players[socket.id].sitSpot = null;
    players[socket.id].isAtDesk = false;
    players[socket.id].isTyping = false;
    players[socket.id].isFishing = false;
    players[socket.id].fishBobberX = null;
    players[socket.id].fishBobberZ = null;
    players[socket.id].fishState = null;
    players[socket.id].fishTension = null;
    if (targetConfig.space !== 'study') {
      players[socket.id].focusStatus = null;
      players[socket.id].focusStartMs = null;
      players[socket.id]._lastFocusStartMs = null;
      players[socket.id]._lastFocusEndedMs = null;
    }
    socket.join(newRoom);
    cleanupEmptyRoomState(oldRoom, oldRoomCode !== targetConfig.roomCode ? oldRoomCode : null);

    if (oldRoomCode && oldRoomCode !== targetConfig.roomCode) {
      broadcastRoomHost(oldRoomCode);
    }
    const newHostInfo = ensureRoomHost(targetConfig.roomCode);
    broadcastRoomHost(targetConfig.roomCode);
    if (oldRoomCode && oldRoomCode !== targetConfig.roomCode) {
      broadcastIslandPresenceToLobbies(oldRoomCode);
    }
    broadcastIslandPresenceToLobbies(targetConfig.roomCode);

    // Initial safe spawn coordinates for the 3D space
    let spawnX = 0, spawnZ = 4.3;
    if (targetConfig.space === 'study') {
      spawnX = (Math.random() - 0.5) * 1.6;
      spawnZ = 4.3 + (Math.random() - 0.5) * 0.6;
    } else if (targetConfig.space === 'lounge') {
      spawnX = (Math.random() - 0.5) * 1.6;
      spawnZ = 3.6 + (Math.random() - 0.5) * 0.6;
    } else if (targetConfig.space === 'raft_race' || targetConfig.space === 'ski_race') {
      spawnX = 0;
      spawnZ = 15;
    } else if (targetConfig.space === 'tower_parkour') {
      spawnX = 0;
      spawnZ = 0;
    } else {
      spawnX = 2.0 + (Math.random() - 0.5) * 1.6;
      spawnZ = 3.0 + (Math.random() - 0.5) * 1.6;
    }
    players[socket.id].x = spawnX;
    players[socket.id].y = 0;
    players[socket.id].z = spawnZ;

    const roomPlayers = {};
    for (const id in players) {
      if (players[id].room === newRoom && id !== socket.id) {
        roomPlayers[id] = sanitizePlayerPublic(players[id]);
      }
    }
    socket.emit('room-switched', {
      room: newRoom,
      roomCode: targetConfig.roomCode,
      space: targetConfig.space,
      isPrivate: targetConfig.isPrivate,
      self: sanitizePlayerPublic(players[socket.id]),
      players: roomPlayers,
      hostSocketId: newHostInfo?.hostSocketId || socket.id,
      hostName: newHostInfo?.hostName || players[socket.id].name,
      serverNowMs: Date.now()
    });

    // Sync TV state in new room (defaults to standby)
    socket.emit('tv-video-sync', getTVSyncPayload(newRoom));
    // Sync Shared Todo List & Custom Flashcards & Library Mood
    socket.emit('todo-sync', getRoomTodos(newRoom));
    socket.emit('flashcard-custom-sync', getRoomFlashcards(newRoom));
    if (targetConfig.space === 'study') {
      socket.emit('library-mood-sync', { mood: roomLibraryMood[newRoom] || 'sunset' });
    }

    socket.to(newRoom).emit('player-joined', sanitizePlayerPublic(players[socket.id]));
    if (oldRoomCode) broadcastIslandPresenceToLobbies(oldRoomCode);
    if (targetConfig.roomCode && targetConfig.roomCode !== oldRoomCode) {
      broadcastIslandPresenceToLobbies(targetConfig.roomCode);
    }
    // Notify active Mic speakers in newRoom so listen-only entrants immediately receive voice audio
    for (const id in players) {
      if (id !== socket.id && players[id].room === newRoom && players[id].micActive) {
        io.to(id).emit('webrtc-peer-joined', { id: socket.id, name: players[socket.id].name, hasMic: false });
      }
    }
    console.log(`[~] ${players[socket.id].name} đã chuyển phòng: "${oldRoom}" -> "${newRoom}" [${targetConfig.roomCode}]`);
  });

  // Voice Chat Status & Real-Time WebRTC Signaling
  socket.on('voice-speaking', (data) => {
    if (!players[socket.id]) return;
    socket.to(players[socket.id].room).emit('player-voice-speaking', {
      id: socket.id,
      isSpeaking: !!data.isSpeaking
    });
  });

  socket.on('webrtc-voice-join', () => {
    const p = players[socket.id];
    if (!p) return;
    p.micActive = true;
    const peers = [];
    for (const id in players) {
      if (id !== socket.id && players[id].room === p.room) {
        peers.push({ id, name: players[id].name, hasMic: !!players[id].micActive });
      }
    }
    socket.emit('webrtc-peers-list', { peers });
    socket.to(p.room).emit('webrtc-peer-joined', { id: socket.id, name: p.name, hasMic: true });
  });

  socket.on('webrtc-offer', (data = {}) => {
    const me = players[socket.id];
    const target = typeof data.to === 'string' ? players[data.to] : null;
    if (!me || !target || target.room !== me.room || !data.sdp) return;
    io.to(data.to).emit('webrtc-offer', {
      from: socket.id,
      name: me.name,
      sdp: data.sdp
    });
  });

  socket.on('webrtc-answer', (data = {}) => {
    const me = players[socket.id];
    const target = typeof data.to === 'string' ? players[data.to] : null;
    if (!me || !target || target.room !== me.room || !data.sdp) return;
    io.to(data.to).emit('webrtc-answer', {
      from: socket.id,
      sdp: data.sdp
    });
  });

  socket.on('webrtc-ice', (data = {}) => {
    const me = players[socket.id];
    const target = typeof data.to === 'string' ? players[data.to] : null;
    if (!me || !target || target.room !== me.room || !data.candidate) return;
    io.to(data.to).emit('webrtc-ice', {
      from: socket.id,
      candidate: data.candidate
    });
  });

  socket.on('webrtc-voice-leave', () => {
    const p = players[socket.id];
    if (!p) return;
    // Keep warm WebRTC peer pipes intact so peers continue listening & unmuting needs zero ICE handshake
    p.micActive = false;
  });

  // Shared Smart TV Watch Together Video Sync (Exclusive Single-Controller Lock; no mid-control cut-in)
  socket.on('tv-request-control', () => {
    const p = players[socket.id];
    if (!p) return;
    const room = p.room || 'study';
    const active = getActiveTVController(room);
    if (active && active.socketId !== socket.id) {
      socket.emit('tv-control-denied', {
        controllerSocketId: active.socketId,
        controllerName: active.name,
        reason: active.reason
      });
      socket.emit('tv-video-sync', getTVSyncPayload(room));
      return;
    }
    if (!roomTVState[room]) {
      roomTVState[room] = { videoId: null, title: 'Chế độ chờ', pendingPermissions: {} };
    }
    roomTVState[room].modalOpenBySocketId = socket.id;
    roomTVState[room].modalOpenByName = p.name;
    io.to(room).emit('tv-video-sync', getTVSyncPayload(room));
  });

  socket.on('tv-release-modal', () => {
    const p = players[socket.id];
    if (!p) return;
    const room = p.room || 'study';
    const state = roomTVState[room];
    if (state && state.modalOpenBySocketId === socket.id) {
      state.modalOpenBySocketId = null;
      state.modalOpenByName = null;
      // If TV is idle (no active controller holding playback), notify any waiters that TV is free
      if (!state.controllerSocketId && state.pendingPermissions) {
        clearPendingTVPermissionsForHolder(room, socket.id, () => ({
          approved: true,
          autoReleased: true,
          controllerLeft: false,
          responderName: p.name
        }));
      }
      socket.emit('tv-permission-request-closed', { all: true });
      io.to(room).emit('tv-video-sync', getTVSyncPayload(room));
    }
  });

  socket.on('tv-ask-permission', () => {
    const p = players[socket.id];
    if (!p) return;
    const room = p.room || 'study';
    const active = getActiveTVController(room);
    if (!roomTVState[room]) {
      roomTVState[room] = { videoId: null, title: 'Chế độ chờ', pendingPermissions: {} };
    }
    const state = roomTVState[room];
    if (!state.pendingPermissions) state.pendingPermissions = {};

    // TV has no active controller right now (or already controlled by requester) -> grant immediately
    if (!active || active.socketId === socket.id) {
      state.modalOpenBySocketId = socket.id;
      state.modalOpenByName = p.name;
      io.to(room).emit('tv-video-sync', getTVSyncPayload(room));
      socket.emit('tv-permission-result', {
        approved: true,
        autoReleased: true,
        responderName: p.name
      });
      return;
    }

    state.pendingPermissions[socket.id] = {
      requesterSocketId: socket.id,
      requesterName: p.name,
      holderSocketId: active.socketId,
      holderName: active.name,
      requestedAt: Date.now()
    };

    io.to(active.socketId).emit('tv-permission-requested', {
      requesterSocketId: socket.id,
      requesterName: p.name,
      reason: active.reason,
      videoTitle: state.title || 'Smart TV'
    });

    socket.emit('tv-permission-pending', {
      controllerSocketId: active.socketId,
      controllerName: active.name,
      reason: active.reason
    });
  });

  socket.on('tv-respond-permission', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const room = p.room || 'study';
    const state = roomTVState[room];
    if (!state) return;

    const active = getActiveTVController(room);
    if (!active || active.socketId !== socket.id) {
      socket.emit('tv-permission-request-closed', { all: true });
      return;
    }

    const requesterSocketId = data.requesterSocketId;
    const approve = Boolean(data.approve);
    if (!requesterSocketId || !state.pendingPermissions || !state.pendingPermissions[requesterSocketId]) {
      socket.emit('tv-permission-request-closed', { requesterSocketId, reason: 'no-pending-request' });
      return;
    }
    delete state.pendingPermissions[requesterSocketId];

    const requester = requesterSocketId ? players[requesterSocketId] : null;
    if (!requester || requester.room !== room) {
      socket.emit('tv-permission-request-closed', { requesterSocketId, reason: 'requester-left' });
      return;
    }

    if (!approve) {
      io.to(requesterSocketId).emit('tv-permission-result', {
        approved: false,
        responderSocketId: socket.id,
        responderName: p.name
      });
      socket.emit('tv-permission-request-closed', { requesterSocketId, resolved: 'denied' });
      return;
    }

    // Transfer control cleanly to requester while keeping the current video playing if active
    if (state.controllerSocketId === socket.id) {
      state.controllerSocketId = requesterSocketId;
    }
    state.modalOpenBySocketId = requesterSocketId;
    state.modalOpenByName = requester.name;

    // Inform any other queued requesters that control transferred so they can re-request if needed
    clearPendingTVPermissionsForHolder(room, socket.id, () => ({
      approved: false,
      transferred: true,
      responderSocketId: socket.id,
      responderName: requester.name
    }));
    socket.emit('tv-permission-request-closed', { all: true, resolved: 'approved' });

    io.to(room).emit('tv-video-sync', getTVSyncPayload(room));
    io.to(requesterSocketId).emit('tv-permission-result', {
      approved: true,
      responderSocketId: socket.id,
      responderName: p.name
    });
    io.to(room).emit('player-chatted', {
      id: 'system',
      name: '📺 Smart TV',
      message: `${p.name} đã cấp quyền điều khiển Smart TV cho ${requester.name}!`,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });
  });

  socket.on('tv-change-video', (data) => {
    const p = players[socket.id];
    if (!p) return;
    const room = p.room || 'study';
    const active = getActiveTVController(room);
    if (active && active.socketId !== socket.id) {
      socket.emit('room-permission-error', {
        message: `🔒 ${active.name} đang điều khiển Smart TV. Hãy bấm "Xin quyền điều khiển" để chuyển kênh!`,
        controllerName: active.name,
        canRequestPermission: true
      });
      socket.emit('tv-video-sync', getTVSyncPayload(room));
      return;
    }
    const prevPending = roomTVState[room]?.pendingPermissions || {};
    const rawVid = safeStr(data.videoId, 24);
    const videoId = /^[A-Za-z0-9_-]{11}$/.test(rawVid) ? rawVid : '4xDzrJKXOOY';
    const title = safeStr(data.title, 100) || 'Video YouTube';
    roomTVState[room] = {
      videoId,
      title,
      senderName: p.name,
      controllerSocketId: socket.id,
      modalOpenBySocketId: null,
      modalOpenByName: null,
      pendingPermissions: prevPending,
      updatedAt: Date.now()
    };
    io.to(room).emit('tv-video-sync', getTVSyncPayload(room));
    io.to(room).emit('player-chatted', {
      id: 'system',
      name: '📺 Smart TV',
      message: `${p.name} đã chuyển kênh: "${title}"!`,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });
  });

  socket.on('tv-stop-video', () => {
    const p = players[socket.id];
    if (!p) return;
    const room = p.room || 'study';
    const active = getActiveTVController(room);
    if (active && active.socketId !== socket.id) {
      socket.emit('room-permission-error', {
        message: `🔒 Chỉ ${active.name} (người đang điều khiển) mới có thể tắt Smart TV! Bạn có thể xin cấp quyền trước.`,
        controllerName: active.name,
        canRequestPermission: true
      });
      socket.emit('tv-video-sync', getTVSyncPayload(room));
      return;
    }
    clearPendingTVPermissionsForHolder(room, socket.id, () => ({
      approved: true,
      autoReleased: true,
      responderName: p.name
    }));
    socket.emit('tv-permission-request-closed', { all: true });
    roomTVState[room] = {
      videoId: null,
      title: 'Chế độ chờ',
      senderName: null,
      controllerSocketId: null,
      modalOpenBySocketId: null,
      modalOpenByName: null,
      pendingPermissions: {},
      updatedAt: Date.now()
    };
    io.to(room).emit('tv-video-sync', getTVSyncPayload(room));
    io.to(room).emit('player-chatted', {
      id: 'system',
      name: '📺 Smart TV',
      message: `${p.name} đã tắt Smart TV và nhả quyền điều khiển.`,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });
  });

  // Shared Todo List Sync (Feature 1)
  socket.on('todo-get', () => {
    if (!players[socket.id]) return;
    const room = players[socket.id].room || 'study';
    socket.emit('todo-sync', getRoomTodos(room));
  });

  socket.on('todo-add', (data) => {
    if (!players[socket.id]) return;
    const room = players[socket.id].room || 'study';
    const text = safeStr(data.text, 100);
    if (!text) return;
    const colors = ['#fff3b0', '#cbf3f0', '#ffcbf2', '#e8dff5', '#fde2e4'];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];
    const safeColor = (typeof data.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(data.color.trim()))
      ? data.color.trim()
      : randomColor;
    const newTodo = {
      id: 'todo-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
      text,
      done: false,
      author: players[socket.id].name,
      authorUsername: players[socket.id].username || null,
      authorSocketId: socket.id,
      color: safeColor,
      createdAt: Date.now()
    };
    const list = getRoomTodos(room);
    if (list.length >= 50) list.shift();
    list.push(newTodo);
    io.to(room).emit('todo-sync', list);
    io.to(room).emit('player-chatted', {
      id: 'system',
      name: '📋 Mục Tiêu Nhóm',
      message: `${players[socket.id].name} vừa dán ghi chú mới: "${text.slice(0, 45)}"`,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });
  });

  socket.on('todo-toggle', (data) => {
    if (!players[socket.id]) return;
    const room = players[socket.id].room || 'study';
    const list = getRoomTodos(room);
    const item = list.find(t => t.id === data.id);
    if (item) {
      item.done = !item.done;
      io.to(room).emit('todo-sync', list);
      if (item.done) {
        io.to(room).emit('player-chatted', {
          id: 'system',
          name: '🎉 Chúc Mừng',
          message: `${players[socket.id].name} đã hoàn thành mục tiêu: "${item.text.slice(0, 45)}" [✓]`,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });
      }
    }
  });

  socket.on('todo-delete', (data) => {
    const p = players[socket.id];
    if (!p) return;
    const room = p.room || 'study';
    const list = getRoomTodos(room);
    const target = list.find(t => t.id === data.id);
    if (!target) return;
    const isAuthor = target.authorSocketId === socket.id ||
      (p.username && target.authorUsername && target.authorUsername === p.username);
    if (!isAuthor && !isRoomHost(socket.id)) {
      socket.emit('room-permission-error', {
        message: '👑 Chỉ tác giả ghi chú hoặc Chủ phòng mới được xóa ghi chú này!'
      });
      return;
    }
    roomTodos[room] = list.filter(t => t.id !== data.id);
    io.to(room).emit('todo-sync', roomTodos[room]);
  });

  // Custom Shared Flashcards (Feature 6)
  socket.on('flashcard-add', (data) => {
    if (!players[socket.id]) return;
    const room = players[socket.id].room || 'study';
    const question = safeStr(data.question, 150);
    const answer = safeStr(data.answer, 200);
    if (!question || !answer) return;
    const cards = getRoomFlashcards(room);
    const newCard = {
      id: 'fc-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      question,
      answer,
      category: 'custom',
      author: players[socket.id].name
    };
    if (cards.length >= 100) cards.shift();
    cards.push(newCard);
    io.to(room).emit('flashcard-custom-sync', cards);
    io.to(room).emit('player-chatted', {
      id: 'system',
      name: '📚 Kệ Sách Tri Thức',
      message: `${players[socket.id].name} đã đóng góp 1 Flashcard ôn thi mới!`,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });
  });

  // Deep Focus Status Sync (Strict Library-Only)
  socket.on('study-focus-status', (data) => {
    const p = players[socket.id];
    if (!p) return;
    const status = (p.space === 'study' && data?.status) ? data.status : null;
    p.focusStatus = status;
    if (status) {
      if (!p.focusStartMs) p.focusStartMs = Date.now();
      p._lastFocusStartMs = null;
      p._lastFocusEndedMs = null;
    } else {
      if (p.focusStartMs) {
        p._lastFocusStartMs = p.focusStartMs;
        p._lastFocusEndedMs = Date.now();
      }
      p.focusStartMs = null;
    }
    socket.to(p.room).emit('player-focus-status', {
      id: socket.id,
      status
    });
  });

  // Global Library Leaderboard (shared across ALL Library rooms; commits when player exits focus mode)
  socket.on('study-focus-tick', async (data) => {
    const p = players[socket.id];
    if (!p || p.space !== 'study') return;

    const addSec = Math.max(0, Math.min(86400, parseInt(data?.seconds, 10) || (parseInt(data?.minutes, 10) || 0) * 60));
    await commitStudyFocusSeconds(p, addSec);
  });

  socket.on('study-leaderboard-get', async () => {
    const leaderboard = await buildLiveStudyLeaderboard();
    socket.emit('study-leaderboard-sync', leaderboard);
  });

  // Host-only Library Weather / Atmosphere Sync
  socket.on('library-mood-change', (data) => {
    const p = players[socket.id];
    if (!p || p.space !== 'study') return;
    if (!isRoomHost(socket.id)) {
      socket.emit('room-permission-error', { message: '👑 Chỉ Chủ phòng mới chỉnh được thời tiết Thư Viện!' });
      return;
    }
    const mood = String(data?.mood || '').trim();
    if (!VALID_LIBRARY_MOODS.has(mood)) return;
    roomLibraryMood[p.room] = mood;
    io.to(p.room).emit('library-mood-sync', { mood, byName: p.name });
  });

  // Raft Racing Multiplayer Rooms, Invites, Ready Check, Host Priority & Mid-Match Leave Handling
  function syncPlayerIntoRaftLobby(socketId, opts = {}) {
    const p = players[socketId];
    if (!p || (p.space !== 'raft_race' && p.space !== 'ski_race')) return null;
    const lobby = getRaftLobbyForPlayer(socketId, opts);
    if (!lobby) return null;
    const maxCap = lobby.mode === 'duo' ? 8 : 4;
    if (!lobby.participants[socketId]) {
      const alreadyQueued = lobby.waitQueue.some(w => w.id === socketId);
      if (lobby.status === 'RUNNING' || Object.keys(lobby.participants).length >= maxCap) {
        if (!alreadyQueued) {
          lobby.waitQueue.push({ id: socketId, name: p.displayName || p.name || 'Người chơi' });
        }
      } else {
        lobby.participants[socketId] = {
          id: socketId,
          name: p.displayName || p.name || 'Người chơi',
          ready: false
        };
        if (!lobby.joinOrder.includes(socketId)) lobby.joinOrder.push(socketId);
        assignFreeRaftSlot(lobby, socketId, lobby.participants[socketId].name);
      }
    } else {
      lobby.participants[socketId].name = p.displayName || p.name || lobby.participants[socketId].name;
      if (lobby.status !== 'RUNNING') {
        assignFreeRaftSlot(lobby, socketId, lobby.participants[socketId].name);
      }
    }
    return lobby;
  }

  socket.on('raft-lobby-get', (data = {}) => {
    const p = players[socket.id];
    if (!p || (p.space !== 'raft_race' && p.space !== 'ski_race')) return;
    if (data?.listOnly && (!p.raftLobbyId || !roomRaftLobbies[p.raftLobbyId] || roomRaftLobbies[p.raftLobbyId].room !== p.room)) {
      socket.emit('raft-lobby-sync', serializeRaftHub(p.room, p.roomCode || 'default'));
      return;
    }
    const lobby = syncPlayerIntoRaftLobby(socket.id, {
      createNew: Boolean(data?.createNew),
      joinRoomId: data?.joinRoomId || null,
      mode: data?.mode
    });
    if (!lobby) return;
    const validMaps = getValidRaftMapsForSpace(lobby.spaceType || p.space);
    if (data?.createNew && data.mapId && validMaps.includes(data.mapId)) {
      lobby.mapId = data.mapId;
    } else if (!validMaps.includes(lobby.mapId)) {
      lobby.mapId = getDefaultRaftMapForSpace(lobby.spaceType || p.space);
    }
    const payload = serializeRaftLobby(lobby);
    emitToRaftRoom(lobby, 'raft-lobby-sync', payload);
    socket.emit('raft-lobby-sync', payload);
  });

  socket.on('raft-lobby-leave', () => {
    const p = players[socket.id];
    if (!p) return;
    releaseRaftSlotIfHolder(socket.id, p.room);
    socket.emit('raft-lobby-sync', serializeRaftHub(p.room, p.roomCode || 'default'));
    broadcastHubBrowsers(p.roomCode || 'default', p.space || 'raft_race');
  });

  socket.on('raft-ready-toggle', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const lobby = syncPlayerIntoRaftLobby(socket.id);
    if (!lobby || !lobby.participants[socket.id]) return;
    if (lobby.status === 'RUNNING') return;
    lobby.participants[socket.id].ready = Boolean(data.ready);
    emitToRaftRoom(lobby, 'raft-lobby-sync', serializeRaftLobby(lobby));
  });

  socket.on('raft-map-select', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const lobby = syncPlayerIntoRaftLobby(socket.id);
    if (!lobby) return;
    if (lobby.status === 'RUNNING') {
      socket.emit('room-permission-error', {
        message: '⏳ Cuộc đua đang diễn ra! Vui lòng chờ hết trận rồi đổi bản đồ.'
      });
      socket.emit('raft-lobby-sync', serializeRaftLobby(lobby));
      return;
    }
    const spType = lobby.spaceType || getRaftSpaceTypeFromRoom(lobby.room);
    const validMaps = getValidRaftMapsForSpace(spType);
    const reqMap = validMaps.includes(data.mapId) ? data.mapId : getDefaultRaftMapForSpace(spType);
    const rc = p.roomCode || 'default';
    const hostInfo = resolveGameLobbyHost(rc, lobby.participants, lobby.joinOrder);
    if (hostInfo.gameHostId && hostInfo.gameHostId !== socket.id) {
      socket.emit('room-permission-error', {
        message: `👑 Chỉ ${hostInfo.isRoomHost ? 'Chủ phòng' : 'Chủ phòng game'} (${hostInfo.gameHostName}) mới đổi được bản đồ đua!`
      });
      socket.emit('raft-lobby-sync', serializeRaftLobby(lobby));
      return;
    }
    if (lobby.mapId !== reqMap) {
      lobby.mapId = reqMap;
      resetNonHostReady(lobby.participants, hostInfo.gameHostId);
    }
    emitToRaftRoom(lobby, 'raft-lobby-sync', serializeRaftLobby(lobby));
  });

  socket.on('raft-team-select', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const room = p.room;
    const lobby = syncPlayerIntoRaftLobby(socket.id);
    if (!lobby) return;
    if (lobby.status === 'RUNNING') {
      socket.emit('room-permission-error', {
        message: '⏳ Cuộc đua đang diễn ra! Vui lòng chờ hết trận rồi vào lượt tiếp theo.'
      });
      socket.emit('raft-lobby-sync', serializeRaftLobby(lobby));
      return;
    }
    if (!lobby.participants[socket.id]) {
      socket.emit('room-permission-error', {
        message: '⏳ Phòng đua hiện đã đủ người — bạn đang ở hàng chờ lượt kế tiếp!'
      });
      socket.emit('raft-lobby-sync', serializeRaftLobby(lobby));
      return;
    }

    const reqMode = data.mode === 'duo' ? 'duo' : 'solo';
    const rc = p.roomCode || 'default';
    const hostInfo = resolveGameLobbyHost(rc, lobby.participants, lobby.joinOrder);
    let finalMode = lobby.mode;
    let modeSwitched = false;
    if (reqMode !== lobby.mode) {
      if (hostInfo.gameHostId && hostInfo.gameHostId !== socket.id) {
        socket.emit('room-permission-error', {
          message: `👑 Chỉ ${hostInfo.isRoomHost ? 'Chủ phòng' : 'Chủ phòng game'} (${hostInfo.gameHostName}) mới đổi được chế độ Solo / Đôi!`
        });
        socket.emit('raft-lobby-sync', serializeRaftLobby(lobby));
        return;
      }
      finalMode = reqMode;
      lobby.mode = finalMode;
      lobby.slots = {};
      resetNonHostReady(lobby.participants, hostInfo.gameHostId);
      modeSwitched = true;
      if (finalMode === 'solo') {
        lobby.joinOrder = (lobby.joinOrder || []).filter(id => Boolean(lobby.participants[id]));
        while (Object.keys(lobby.participants).length > 4) {
          const evictIdx = [...lobby.joinOrder].reverse().findIndex(id => id !== hostInfo.gameHostId);
          if (evictIdx === -1) break;
          const actualIdx = lobby.joinOrder.length - 1 - evictIdx;
          const [overflowId] = lobby.joinOrder.splice(actualIdx, 1);
          if (!overflowId || !lobby.participants[overflowId]) break;
          const removed = lobby.participants[overflowId];
          delete lobby.participants[overflowId];
          lobby.waitQueue = lobby.waitQueue || [];
          if (!lobby.waitQueue.some(w => w.id === removed.id)) {
            lobby.waitQueue.unshift({ id: removed.id, name: removed.name });
          }
        }
        if (!lobby.participants[socket.id]) {
          socket.emit('room-permission-error', {
            message: '⏳ Bàn đua đơn tối đa 4 người — bạn đang ở hàng chờ lượt kế tiếp!'
          });
          for (const pid of (lobby.joinOrder || [])) {
            if (lobby.participants[pid]) assignFreeRaftSlot(lobby, pid, lobby.participants[pid].name);
          }
          emitToRaftRoom(lobby, 'raft-lobby-sync', serializeRaftLobby(lobby));
          return;
        }
      }
    }

    const team = ['red', 'blue', 'yellow', 'green'].includes(data.team) ? data.team : 'red';
    const role = (finalMode === 'solo') ? 'solo' : (data.role === 'right' ? 'right' : 'left');
    const slotKey = `${team}:${role}`;

    const existing = lobby.slots[slotKey];
    if (existing && existing.socketId !== socket.id && players[existing.socketId]?.room === room && players[existing.socketId]?.raftLobbyId === lobby.id) {
      socket.emit('room-permission-error', {
        message: `🔒 Vị trí này đã có ${existing.name} chọn rồi! Hãy chọn bên còn lại hoặc đội khác.`
      });
      socket.emit('raft-lobby-sync', serializeRaftLobby(lobby));
      return;
    }

    for (const k of Object.keys(lobby.slots)) {
      if (lobby.slots[k]?.socketId === socket.id) delete lobby.slots[k];
    }
    lobby.mode = finalMode;
    lobby.slots[slotKey] = {
      socketId: socket.id,
      name: p.displayName || p.name || 'Người chơi',
      team,
      role
    };
    if (modeSwitched) {
      for (const pid of (lobby.joinOrder || [])) {
        if (pid !== socket.id && lobby.participants[pid]) {
          assignFreeRaftSlot(lobby, pid, lobby.participants[pid].name);
        }
      }
    }
    emitToRaftRoom(lobby, 'raft-lobby-sync', serializeRaftLobby(lobby));
  });

  const isActiveInRaftOrParty = (lobby, sid) => {
    if (!lobby) return false;
    if (Array.isArray(lobby.activeRaceIds)) return lobby.activeRaceIds.includes(sid);
    if (Array.isArray(lobby.activeMatchIds)) return lobby.activeMatchIds.includes(sid);
    return false;
  };

  socket.on('raft-paddle', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const matchId = p.raftMatchId || p.partyMatchId;
    const lobby = matchId ? (roomRaftLobbies[matchId] || roomPartyLobbies[matchId]) : null;
    if (!lobby || !isActiveInRaftOrParty(lobby, socket.id)) return;
    const side = data.side === 'right' ? 'right' : 'left';
    let team = data.team;
    if (lobby.slots) {
      const mySlot = Object.values(lobby.slots).find((s) => s.socketId === socket.id);
      if (mySlot) {
        if (team && mySlot.team && team !== mySlot.team) return;
        team = mySlot.team || team;
        if ((mySlot.role === 'left' || mySlot.role === 'right') && mySlot.role !== side) {
          return;
        }
      }
    }
    emitToRaftActive(lobby.id, socket.id, 'raft-paddle-sync', {
      playerId: socket.id,
      team,
      side
    });
  });

  socket.on('raft-steer', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const matchId = p.raftMatchId || p.partyMatchId;
    const lobby = matchId ? (roomRaftLobbies[matchId] || roomPartyLobbies[matchId]) : null;
    if (!lobby || !isActiveInRaftOrParty(lobby, socket.id)) return;
    const ALLOWED_STEER_ACTIONS = new Set(['left', 'right', 'crouch', 'jump', 'turbo']);
    const side = ALLOWED_STEER_ACTIONS.has(data.side) ? data.side : 'left';
    let team = data.team;
    if (lobby.slots) {
      const mySlot = Object.values(lobby.slots).find((s) => s.socketId === socket.id);
      if (mySlot) {
        if (team && mySlot.team && team !== mySlot.team) return;
        team = mySlot.team || team;
        if ((side === 'left' || side === 'right') && (mySlot.role === 'left' || mySlot.role === 'right') && mySlot.role !== side) {
          return;
        }
      }
    }
    emitToRaftActive(lobby.id, socket.id, 'raft-steer-sync', {
      playerId: socket.id,
      team,
      side,
      pressed: !!data.pressed
    });
  });

  socket.on('raft-boat-sync', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const matchId = p.raftMatchId || p.partyMatchId;
    if (!matchId) return;
    const lobby = roomRaftLobbies[matchId] || roomPartyLobbies[matchId];
    if (!lobby || !isActiveInRaftOrParty(lobby, socket.id)) return;
    const isAiSync = Boolean(data.isAiSync);
    if (isAiSync) {
      // Only race/party host is authorized to broadcast AI boat positions
      const hostId = lobby.raceHostId || (lobby.participants
        ? resolveGameLobbyHost(lobby.roomCode, lobby.participants, lobby.joinOrder).gameHostId
        : getPartyGameHost(lobby)?.gameHostId);
      if (hostId && hostId !== socket.id) return;
    } else if (lobby.slots) {
      const mySlot = Object.values(lobby.slots).find((s) => s.socketId === socket.id);
      if (mySlot && data.team && mySlot.team && data.team !== mySlot.team) return;
    }
    const rawU = Number(data.u);
    const rawFinish = Number(data.finishTime);
    emitToRaftActive(matchId, socket.id, 'raft-boat-synced', {
      playerId: socket.id,
      team: data.team,
      isAiSync,
      u: Number.isFinite(rawU) ? Math.max(-0.2, Math.min(1.5, rawU)) : 0,
      lateral: Number.isFinite(Number(data.lateral)) ? Math.max(-60, Math.min(60, Number(data.lateral))) : 0,
      speed: Number.isFinite(Number(data.speed)) ? Math.max(-50, Math.min(200, Number(data.speed))) : 0,
      latVel: Number.isFinite(Number(data.latVel)) ? Math.max(-100, Math.min(100, Number(data.latVel))) : 0,
      airY: Number.isFinite(Number(data.airY)) ? Math.max(-50, Math.min(100, Number(data.airY))) : 0,
      airVelY: Number.isFinite(Number(data.airVelY)) ? Math.max(-100, Math.min(100, Number(data.airVelY))) : 0,
      isCrouching: !!data.isCrouching,
      turboActive: !!data.turboActive,
      wipeout: !!data.wipeout,
      stars: Number.isFinite(Number(data.stars)) ? Math.max(0, Math.min(999, Math.round(Number(data.stars)))) : undefined,
      finished: !!data.finished,
      finishTime: (Number.isFinite(rawFinish) && rawFinish > 0 && rawFinish < 3600) ? rawFinish : undefined
    });
  });

  socket.on('raft-start-race', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const lobby = syncPlayerIntoRaftLobby(socket.id);
    if (!lobby || !lobby.participants[socket.id]) return;
    if (lobby.status === 'RUNNING') {
      socket.emit('room-permission-error', {
        message: '⏳ Cuộc đua đang diễn ra! Vui lòng chờ hết trận rồi vào lượt tiếp theo.'
      });
      socket.emit('raft-lobby-sync', serializeRaftLobby(lobby));
      return;
    }
    const rc = p.roomCode || 'default';
    const hostInfo = resolveGameLobbyHost(rc, lobby.participants, lobby.joinOrder);
    if (hostInfo.gameHostId && hostInfo.gameHostId !== socket.id) {
      socket.emit('room-permission-error', {
        message: `👑 Đang chờ ${hostInfo.isRoomHost ? 'Chủ phòng' : 'Chủ phòng game'} (${hostInfo.gameHostName}) bấm Bắt Đầu!`
      });
      return;
    }

    const unready = getUnreadyMembers(lobby.participants, hostInfo.gameHostId);
    if (unready.length > 0) {
      socket.emit('room-permission-error', {
        message: `⏳ Còn ${unready.length} người chưa ấn Sẵn sàng (${unready.map(u => u.name).join(', ')})!`
      });
      socket.emit('raft-lobby-sync', serializeRaftLobby(lobby));
      return;
    }

    const spType = lobby.spaceType || getRaftSpaceTypeFromRoom(lobby.room);
    const validMaps = getValidRaftMapsForSpace(spType);
    if (data.mapId && validMaps.includes(data.mapId)) {
      lobby.mapId = data.mapId;
    } else if (!validMaps.includes(lobby.mapId)) {
      lobby.mapId = getDefaultRaftMapForSpace(spType);
    }
    lobby.status = 'RUNNING';
    lobby.raceHostId = socket.id;
    lobby.finishedRaceIds = [];
    const raceSeed = Math.floor(100000 + Math.random() * 899999);
    const serverNowMs = Date.now();
    const participantIds = Object.keys(lobby.participants);
    lobby.activeRaceIds = participantIds.length > 0 ? participantIds : [socket.id];
    lobby.activeRaceIds.forEach((pid) => {
      const pname = lobby.participants[pid]?.name || players[pid]?.displayName || players[pid]?.name || 'Người chơi';
      assignFreeRaftSlot(lobby, pid, pname);
      if (players[pid]) players[pid].raftMatchId = lobby.id;
    });

    const humanTeams = Array.from(new Set(
      Object.values(lobby.slots || {}).map(s => s && s.team).filter(Boolean)
    ));
    const ALL_RAFT_TEAMS = ['red', 'blue', 'yellow', 'green'];
    const fillBots = typeof data.fillBots === 'boolean'
      ? data.fillBots
      : (Array.isArray(data.activeTeamIds) ? data.activeTeamIds.length > humanTeams.length : true);
    const activeTeamIds = fillBots
      ? ALL_RAFT_TEAMS
      : (humanTeams.length > 0 ? humanTeams : ['red']);
    const startPayload = {
      fillBots,
      activeTeamIds,
      roomId: lobby.id,
      spaceType: spType,
      mode: lobby.mode,
      mapId: lobby.mapId || getDefaultRaftMapForSpace(spType),
      starterId: socket.id,
      raceHostId: socket.id,
      raceSeed,
      serverNowMs,
      slots: lobby.slots,
      humanTeams
    };
    lobby.activeRaceIds.forEach((pid) => {
      io.to(pid).emit('raft-race-started', startPayload);
    });
    emitToRaftRoom(lobby, 'raft-lobby-sync', serializeRaftLobby(lobby));
  });

  socket.on('raft-race-finished', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const lobbyId = p.raftMatchId || p.raftLobbyId;
    const lobby = lobbyId ? roomRaftLobbies[lobbyId] : null;
    if (!lobby) {
      p.raftMatchId = null;
      return;
    }
    const forceLeave = Boolean(data?.exitRace);
    if (lobby.status === 'RUNNING') {
      lobby.activeRaceIds = (lobby.activeRaceIds || []).filter(id => Boolean(players[id]) && players[id].room === lobby.room);
      lobby.finishedRaceIds = Array.isArray(lobby.finishedRaceIds) ? lobby.finishedRaceIds : [];
      if (forceLeave) {
        const leaverSlot = Object.values(lobby.slots || {}).find(s => s?.socketId === socket.id) || null;
        p.raftMatchId = null;
        lobby.activeRaceIds = lobby.activeRaceIds.filter(id => id !== socket.id);
        lobby.finishedRaceIds = lobby.finishedRaceIds.filter(id => id !== socket.id);
        if (lobby.activeRaceIds.length > 0 && lobby.raceHostId === socket.id) {
          lobby.raceHostId = lobby.activeRaceIds[0];
        }
        lobby.activeRaceIds.forEach((pid) => {
          if (players[pid]) {
            io.to(pid).emit('raft-player-left', {
              socketId: socket.id,
              name: p.displayName || p.name || 'Người chơi',
              team: leaverSlot?.team || null,
              role: leaverSlot?.role || null,
              newRaceHostId: lobby.raceHostId || null
            });
          }
        });
      } else if (!lobby.finishedRaceIds.includes(socket.id)) {
        lobby.finishedRaceIds.push(socket.id);
      }
      const allDone = lobby.activeRaceIds.length === 0 || lobby.activeRaceIds.every(id => lobby.finishedRaceIds.includes(id));
      if (allDone) {
        lobby.activeRaceIds.forEach((pid) => {
          if (players[pid] && players[pid].raftMatchId === lobby.id) players[pid].raftMatchId = null;
        });
        lobby.activeRaceIds = [];
        lobby.finishedRaceIds = [];
        lobby.raceHostId = null;
        lobby.status = 'WAITING';
        const hostInfo = resolveGameLobbyHost(lobby.roomCode, lobby.participants, lobby.joinOrder);
        resetNonHostReady(lobby.participants, hostInfo.gameHostId);
        promoteRaftWaitQueue(lobby);
      }
      emitToRaftRoom(lobby, 'raft-lobby-sync', serializeRaftLobby(lobby));
    } else {
      p.raftMatchId = null;
    }
  });

  // Shared Game Room Invite Handler (Invite single player or ALL players on Island)
  socket.on('game-invite-send', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const rc = p.roomCode || 'default';
    const gameType = ['bomb_arena', 'fishing_tournament', 'raft_race', 'ski_race', 'party_random'].includes(data.gameType)
      ? data.gameType
      : 'raft_race';
    let lobby = null;
    if (gameType === 'bomb_arena') {
      lobby = getBombLobbyById(data.roomId || p.bombLobbyId, rc);
      if (lobby && !lobby.players?.[socket.id]) lobby = null;
    } else if (gameType === 'fishing_tournament') {
      lobby = getFTLobbyById(data.roomId || p.ftLobbyId, rc);
      if (lobby && !lobby.players?.[socket.id]) lobby = null;
    } else if (gameType === 'party_random') {
      lobby = getPartyLobbyById(data.roomId || p.partyLobbyId, rc);
      if (lobby && !lobby.players?.[socket.id]) lobby = null;
    } else {
      const candidate = p.raftLobbyId && roomRaftLobbies[p.raftLobbyId] ? roomRaftLobbies[p.raftLobbyId] : null;
      if (candidate && candidate.participants?.[socket.id] && (candidate.spaceType || getRaftSpaceTypeFromRoom(candidate.room)) === gameType) {
        lobby = candidate;
      }
    }
    if (!lobby) return;
    if (lobby.status === 'RUNNING') {
      socket.emit('room-permission-error', { message: '⏳ Trận đang diễn ra — hãy đợi hết trận rồi mời thêm nhé!' });
      return;
    }

    const senderName = p.displayName || p.name || 'Bạn bè';
    const targets = [];
    if (data.targetId === 'ALL') {
      for (const id in players) {
        const tp = players[id];
        if (tp && tp.id !== socket.id && tp.roomCode === rc && tp.space === 'island') {
          targets.push(tp.id);
        }
      }
    } else if (data.targetId && players[data.targetId]) {
      const tp = players[data.targetId];
      if (tp.roomCode === rc && tp.space === 'island') targets.push(tp.id);
    }

    if (targets.length === 0) {
      socket.emit('room-permission-error', { message: '🏝️ Hiện không có ai đang đứng trên Đảo Sinh Thái để mời.' });
      return;
    }

    const invitePayload = {
      inviteId: `${lobby.id}:${Date.now()}`,
      gameType,
      roomId: lobby.id,
      roomLabel: lobby.label,
      roomCode: rc,
      mapId: lobby.mapId || null,
      mode: lobby.mode || null,
      durationSec: lobby.durationSec || null,
      hostId: socket.id,
      hostName: senderName
    };
    targets.forEach((tid) => io.to(tid).emit('game-invite-received', invitePayload));
    socket.emit('game-invite-ack', {
      count: targets.length,
      targetName: data.targetId === 'ALL' ? `tất cả (${targets.length} người)` : (players[targets[0]]?.name || 'người chơi')
    });
  });

  // ==========================================
  // FISHING TOURNAMENT 3D MULTIPLAYER ROOMS, INVITES, READY & SYNC
  // ==========================================
  socket.on('ft-lobby-join', (data = {}) => {
    const p = players[socket.id];
    if (!p || p.space !== 'fishing_tournament') return;
    if (data?.listOnly && (!p.ftLobbyId || !roomFTLobbies[p.ftLobbyId])) {
      socket.emit('ft-lobby-sync', serializeFTHub(p.roomCode || 'default'));
      return;
    }
    const lobby = getFTLobbyForPlayer(socket.id, {
      createNew: Boolean(data?.createNew),
      joinRoomId: data?.joinRoomId || null
    });
    if (!lobby) return;
    if (data?.createNew && data.durationSec) {
      const sec = parseInt(data.durationSec, 10);
      if (!isNaN(sec)) lobby.durationSec = Math.max(30, Math.min(1800, sec));
    }

    if (!lobby.players[socket.id]) {
      const queued = lobby.waitQueue.some(w => w.id === socket.id);
      if (lobby.status === 'RUNNING' || Object.keys(lobby.players).length >= MAX_FT_PLAYERS) {
        if (!queued) {
          lobby.waitQueue.push({ id: socket.id, name: p.name || 'Cần thủ' });
        }
      } else {
        lobby.players[socket.id] = {
          id: socket.id,
          name: p.name || 'Cần thủ',
          catches: [],
          ready: false
        };
        if (!lobby.joinOrder.includes(socket.id)) lobby.joinOrder.push(socket.id);
      }
    } else {
      lobby.players[socket.id].name = p.name || lobby.players[socket.id].name;
    }

    const payload = serializeFTLobby(lobby);
    emitToFTRoom(lobby, 'ft-lobby-sync', payload);
    socket.emit('ft-lobby-sync', payload);
  });

  socket.on('ft-lobby-leave', () => {
    const p = players[socket.id];
    if (!p) return;
    removePlayerFromFTLobbies(socket.id);
    socket.emit('ft-lobby-sync', serializeFTHub(p.roomCode || 'default'));
    broadcastHubBrowsers(p.roomCode || 'default', 'fishing_tournament');
  });

  socket.on('ft-lobby-ready', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const lobby = getFTLobbyForPlayer(socket.id);
    if (!lobby || !lobby.players[socket.id] || lobby.status === 'RUNNING') return;
    lobby.players[socket.id].ready = Boolean(data.ready);
    emitToFTRoom(lobby, 'ft-lobby-sync', serializeFTLobby(lobby));
  });

  socket.on('ft-lobby-config', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const lobby = getFTLobbyForPlayer(socket.id);
    if (!lobby) return;
    if (lobby.status === 'RUNNING') {
      socket.emit('ft-lobby-error', { message: '⏳ Cuộc thi đang diễn ra, không thể đổi cài đặt lúc này!' });
      socket.emit('ft-lobby-sync', serializeFTLobby(lobby));
      return;
    }
    const hostInfo = getFTGameHost(lobby);
    if (hostInfo.gameHostId && hostInfo.gameHostId !== socket.id) {
      socket.emit('ft-lobby-error', {
        message: `👑 Chỉ ${hostInfo.isRoomHost ? 'Chủ phòng' : 'Chủ phòng game'} (${hostInfo.gameHostName}) mới có quyền chỉnh thời gian!`
      });
      socket.emit('ft-lobby-sync', serializeFTLobby(lobby));
      return;
    }
    const sec = parseInt(data.durationSec, 10);
    if (!isNaN(sec)) {
      const clamped = Math.max(30, Math.min(1800, sec));
      if (clamped !== lobby.durationSec) {
        lobby.durationSec = clamped;
        resetNonHostReady(lobby.players, hostInfo.gameHostId);
      }
    }
    emitToFTRoom(lobby, 'ft-lobby-sync', serializeFTLobby(lobby));
  });

  socket.on('ft-match-start', (data = {}) => {
    const p = players[socket.id];
    if (!p) {
      const fallbackSec = Math.max(30, Math.min(1800, parseInt(data.durationSec, 10) || 150));
      socket.emit('ft-match-started', { durationSec: fallbackSec, players: [], startedBy: 'Bạn' });
      return;
    }
    const lobby = getFTLobbyForPlayer(socket.id);
    if (!lobby) return;
    if (lobby.status === 'RUNNING') {
      socket.emit('ft-lobby-error', { message: '⏳ Cuộc thi câu cá đang diễn ra! Vui lòng chờ hết giờ.' });
      socket.emit('ft-lobby-sync', serializeFTLobby(lobby));
      return;
    }
    const hostInfo = getFTGameHost(lobby);
    if (hostInfo.gameHostId && hostInfo.gameHostId !== socket.id) {
      socket.emit('ft-lobby-error', {
        message: `👑 Đang chờ ${hostInfo.isRoomHost ? 'Chủ phòng' : 'Chủ phòng game'} (${hostInfo.gameHostName}) bấm Bắt Đầu!`
      });
      return;
    }
    if (!lobby.players[socket.id]) {
      socket.emit('ft-lobby-error', { message: '⏳ Bạn đang ở hàng chờ lượt sau!' });
      return;
    }
    const unready = getUnreadyMembers(lobby.players, hostInfo.gameHostId);
    if (unready.length > 0) {
      socket.emit('ft-lobby-error', {
        message: `⏳ Còn ${unready.length} người chưa ấn Sẵn sàng (${unready.map(u => u.name).join(', ')})!`
      });
      socket.emit('ft-lobby-sync', serializeFTLobby(lobby));
      return;
    }

    const reqSec = parseInt(data.durationSec, 10);
    if (!isNaN(reqSec)) {
      lobby.durationSec = Math.max(30, Math.min(1800, reqSec));
    }
    lobby.status = 'RUNNING';
    lobby.matchHostId = socket.id;
    lobby.aiCatches = {};
    lobby.activeMatchIds = Object.keys(lobby.players);
    for (const id in lobby.players) {
      lobby.players[id].catches = [];
      if (players[id]) players[id].ftMatchId = lobby.id;
    }
    lobby.endsAt = Date.now() + lobby.durationSec * 1000;
    if (lobby.matchTimer) clearTimeout(lobby.matchTimer);
    lobby.matchTimer = setTimeout(() => endFTMatch(lobby), lobby.durationSec * 1000 + 800);

    const startPayload = {
      roomId: lobby.id,
      durationSec: lobby.durationSec,
      endsAt: lobby.endsAt,
      serverNowMs: Date.now(),
      matchHostId: socket.id,
      startedBy: p.name || 'Chủ phòng',
      players: Object.values(lobby.players).map(pl => ({ id: pl.id, name: pl.name, catches: [] }))
    };
    lobby.activeMatchIds.forEach((pid) => {
      io.to(pid).emit('ft-match-started', startPayload);
    });
    emitToFTRoom(lobby, 'ft-lobby-sync', serializeFTLobby(lobby));
  });

  const sanitizeFTCatches = (arr) => {
    if (!Array.isArray(arr)) return [];
    const VALID_RARITIES = new Set(['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic']);
    return arr.slice(0, 120).map((f) => {
      const w = Number(f?.weightKg);
      const pts = Number(f?.points);
      return {
        id: safeStr(f?.id || '', 40),
        name: safeStr(f?.name || 'Cá', 64) || 'Cá',
        emoji: safeStr(f?.emoji || '🐟', 12) || '🐟',
        rarity: VALID_RARITIES.has(f?.rarity) ? f.rarity : 'common',
        rarityLabel: safeStr(f?.rarityLabel || '', 32),
        weightKg: Number.isFinite(w) ? Math.max(0.05, Math.min(200, Number(w.toFixed(2)))) : 1,
        ...(Number.isFinite(pts) && pts > 0 ? { points: Math.min(500, Math.round(pts)) } : {})
      };
    });
  };

  socket.on('ft-ai-catch', (data = {}) => {
    const p = players[socket.id];
    if (!p || !data.botId) return;
    if (p.space === 'party_random' && p.partyMatchId) {
      const plobby = roomPartyLobbies[p.partyMatchId];
      if (!plobby || !plobby.tourney || plobby.tourney.phase !== 'PLAYING') return;
      const hostInfo = getPartyGameHost(plobby);
      if (hostInfo.gameHostId && hostInfo.gameHostId !== socket.id) return;
      plobby.tourney.ftAiCatches = plobby.tourney.ftAiCatches || {};
      if (Array.isArray(data.catches)) {
        plobby.tourney.ftAiCatches[data.botId] = sanitizeFTCatches(data.catches);
      }
      plobby.activeMatchIds.forEach((pid) => {
        if (pid !== socket.id && players[pid] && players[pid].partyMatchId === plobby.id) {
          io.to(pid).emit('ft-ai-catch-sync', {
            botId: data.botId,
            botName: safeStr(data.botName, 40) || 'Đối thủ AI',
            catches: plobby.tourney.ftAiCatches[data.botId] || [],
            latestFish: data.latestFish || null
          });
        }
      });
      return;
    }
    if (p.space !== 'fishing_tournament') return;
    const matchId = p.ftMatchId;
    const lobby = matchId ? roomFTLobbies[matchId] : null;
    if (!lobby || lobby.status !== 'RUNNING' || !lobby.activeMatchIds?.includes(socket.id)) return;
    if (lobby.matchHostId && lobby.matchHostId !== socket.id) return;
    lobby.aiCatches = lobby.aiCatches || {};
    if (Array.isArray(data.catches)) {
      lobby.aiCatches[data.botId] = sanitizeFTCatches(data.catches);
    }
    emitToFTActiveMatch(lobby.id, socket.id, 'ft-ai-catch-sync', {
      botId: data.botId,
      botName: safeStr(data.botName, 40) || 'Đối thủ AI',
      catches: lobby.aiCatches[data.botId] || [],
      latestFish: data.latestFish || null
    });
  });

  socket.on('ft-player-catch', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    if (p.space === 'party_random' && p.partyMatchId) {
      const plobby = roomPartyLobbies[p.partyMatchId];
      if (!plobby || !plobby.tourney || plobby.tourney.phase !== 'PLAYING' || !plobby.activeMatchIds?.includes(socket.id)) return;
      if (Array.isArray(data.catches)) {
        plobby.tourney.ftCatches[socket.id] = sanitizeFTCatches(data.catches);
      }
      plobby.activeMatchIds.forEach((pid) => {
        if (pid !== socket.id && players[pid] && players[pid].partyMatchId === plobby.id) {
          io.to(pid).emit('ft-remote-catch', {
            id: socket.id,
            name: p.name || 'Cần thủ',
            catches: plobby.tourney.ftCatches[socket.id] || [],
            latestFish: data.latestFish || null
          });
        }
      });
      return;
    }
    if (p.space !== 'fishing_tournament') return;
    const matchId = p.ftMatchId;
    const lobby = matchId ? roomFTLobbies[matchId] : null;
    if (!lobby || lobby.status !== 'RUNNING' || !lobby.players[socket.id] || !lobby.activeMatchIds?.includes(socket.id)) return;
    if (Array.isArray(data.catches)) {
      lobby.players[socket.id].catches = sanitizeFTCatches(data.catches);
    }
    emitToFTActiveMatch(lobby.id, socket.id, 'ft-remote-catch', {
      id: socket.id,
      name: p.name || 'Cần thủ',
      catches: lobby.players[socket.id].catches,
      latestFish: data.latestFish || null
    });
  });

  socket.on('ft-match-finish', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const lobbyId = p.ftMatchId;
    const lobby = lobbyId ? roomFTLobbies[lobbyId] : null;
    if (!lobby || lobby.status !== 'RUNNING' || !lobby.activeMatchIds?.includes(socket.id)) return;
    const hostInfo = getFTGameHost(lobby);
    if (data.early) {
      if (hostInfo.gameHostId && hostInfo.gameHostId !== socket.id) {
        socket.emit('ft-lobby-error', {
          message: `👑 Chỉ ${hostInfo.isRoomHost ? 'Chủ phòng' : 'Chủ phòng game'} (${hostInfo.gameHostName}) mới kết thúc sớm được!`
        });
        return;
      }
      endFTMatch(lobby, p.name || 'Chủ phòng');
    } else if (Date.now() >= (lobby.endsAt - 1500)) {
      endFTMatch(lobby, null);
    }
  });

  // Bomb Arena 3D Multiplayer Rooms, Invites, Ready Check, Host Priority & Mid-Match Leave Sync
  socket.on('bomb-lobby-join', (data = {}) => {
    const p = players[socket.id];
    if (!p || p.space !== 'bomb_arena') return;
    if (data?.listOnly && (!p.bombLobbyId || !roomBombLobbies[p.bombLobbyId])) {
      socket.emit('bomb-lobby-sync', serializeBombHub(p.roomCode || 'default'));
      return;
    }
    const lobby = getBombLobbyForPlayer(socket.id, {
      createNew: Boolean(data?.createNew),
      joinRoomId: data?.joinRoomId || null,
      mode: data?.mode
    });
    if (!lobby) return;
    if (data?.createNew) {
      if (['sakura', 'desert', 'frost', 'harbor', 'random'].includes(data.mapId)) lobby.mapId = data.mapId;
      if ([2, 4, 8].includes(Number(data.matchSize))) lobby.matchSize = Number(data.matchSize);
      if ([1, 3].includes(Number(data.seriesRounds))) lobby.seriesRounds = Number(data.seriesRounds);
    }
    const maxPerTeam = Math.max(1, Math.floor(lobby.matchSize / 2));

    if (!lobby.players[socket.id]) {
      const queued = (lobby.waitQueue || []).some(w => w.id === socket.id);
      if (lobby.status === 'RUNNING' || Object.keys(lobby.players).length >= lobby.matchSize) {
        if (!queued) {
          lobby.waitQueue = lobby.waitQueue || [];
          lobby.waitQueue.push({
            id: socket.id,
            name: p.name || 'Người chơi',
            color: p.color || '#ff758c',
            species: p.species || 'chibi_girl',
            accessory: p.accessory || 'none'
          });
        }
      } else {
        const counts = getBombTeamCounts(lobby);
        let assignedTeam = null;
        if (lobby.mode === 'team') {
          if (counts.red < maxPerTeam && counts.red <= counts.blue) assignedTeam = 'red';
          else if (counts.blue < maxPerTeam) assignedTeam = 'blue';
          else if (counts.red < maxPerTeam) assignedTeam = 'red';
        }

        lobby.players[socket.id] = {
          id: socket.id,
          name: p.name || 'Người chơi',
          team: assignedTeam,
          color: p.color || '#ff758c',
          species: p.species || 'chibi_girl',
          accessory: p.accessory || 'none',
          ready: false
        };
        lobby.joinOrder = lobby.joinOrder || [];
        if (!lobby.joinOrder.includes(socket.id)) lobby.joinOrder.push(socket.id);
      }
    } else {
      lobby.players[socket.id].name = p.name || lobby.players[socket.id].name;
      lobby.players[socket.id].species = p.species || lobby.players[socket.id].species;
    }

    const payload = serializeBombLobby(lobby);
    emitToBombRoom(lobby, 'bomb-lobby-sync', payload);
    socket.emit('bomb-lobby-sync', payload);
  });

  socket.on('bomb-lobby-leave', () => {
    const p = players[socket.id];
    if (!p) return;
    removePlayerFromBombLobbies(socket.id);
    socket.emit('bomb-lobby-sync', serializeBombHub(p.roomCode || 'default'));
    broadcastHubBrowsers(p.roomCode || 'default', 'bomb_arena');
  });

  socket.on('bomb-lobby-ready', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const lobby = getBombLobbyForPlayer(socket.id);
    if (!lobby || !lobby.players[socket.id] || lobby.status === 'RUNNING') return;
    lobby.players[socket.id].ready = Boolean(data.ready);
    emitToBombRoom(lobby, 'bomb-lobby-sync', serializeBombLobby(lobby));
  });

  socket.on('bomb-lobby-config', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const lobby = getBombLobbyForPlayer(socket.id);
    if (!lobby) return;
    if (lobby.status === 'RUNNING') {
      socket.emit('bomb-lobby-error', { message: '⏳ Trận đấu đang diễn ra, vui lòng chờ hết trận!' });
      socket.emit('bomb-lobby-sync', serializeBombLobby(lobby));
      return;
    }
    const hostInfo = getBombGameHost(lobby);
    if (hostInfo.gameHostId && hostInfo.gameHostId !== socket.id) {
      socket.emit('bomb-lobby-error', {
        message: `👑 Chỉ ${hostInfo.isRoomHost ? 'Chủ phòng' : 'Chủ phòng game'} (${hostInfo.gameHostName}) mới có quyền đổi bản đồ & chế độ!`
      });
      socket.emit('bomb-lobby-sync', serializeBombLobby(lobby));
      return;
    }

    let changedCfg = false;
    const validBombMaps = ['sakura', 'desert', 'frost', 'harbor', 'random'];
    if (data.mapId && validBombMaps.includes(data.mapId) && data.mapId !== lobby.mapId) {
      lobby.mapId = data.mapId;
      if (!Array.isArray(lobby.bo3Maps) || lobby.bo3Maps.length !== 3) {
        lobby.bo3Maps = [lobby.mapId, 'random', 'random'];
      } else if (!Array.isArray(data.bo3Maps)) {
        lobby.bo3Maps[0] = data.mapId;
      }
      changedCfg = true;
    }
    if (Array.isArray(data.bo3Maps) && data.bo3Maps.length === 3) {
      const sanitizedBo3 = data.bo3Maps.map((m, idx) => validBombMaps.includes(m) ? m : (idx === 0 ? lobby.mapId : 'random'));
      const prevBo3 = Array.isArray(lobby.bo3Maps) ? lobby.bo3Maps : [];
      if (sanitizedBo3.some((m, idx) => m !== prevBo3[idx])) {
        lobby.bo3Maps = sanitizedBo3;
        lobby.mapId = sanitizedBo3[0];
        changedCfg = true;
      }
    }
    if (data.mode && ['solo', 'team'].includes(data.mode) && data.mode !== lobby.mode) {
      lobby.mode = data.mode;
      if (lobby.mode === 'team') rebalanceBombTeams(lobby);
      else for (const id in lobby.players) lobby.players[id].team = null;
      changedCfg = true;
    }
    if (data.matchSize === 2 || data.matchSize === 4 || data.matchSize === 8) {
      if (data.matchSize !== lobby.matchSize) {
        resizeBombLobbyMatchSize(lobby, data.matchSize);
        changedCfg = true;
      }
    }
    if (data.seriesRounds === 1 || data.seriesRounds === 3) {
      if (data.seriesRounds !== lobby.seriesRounds) {
        lobby.seriesRounds = data.seriesRounds;
        changedCfg = true;
      }
    }
    if (typeof data.configSeq === 'number') {
      lobby.configSeq = data.configSeq;
    }
    if (changedCfg) resetNonHostReady(lobby.players, hostInfo.gameHostId);

    emitToBombRoom(lobby, 'bomb-lobby-sync', serializeBombLobby(lobby));
  });

  socket.on('bomb-lobby-pick-team', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const lobby = getBombLobbyForPlayer(socket.id);
    if (!lobby) return;
    if (lobby.mode !== 'team') {
      socket.emit('bomb-lobby-sync', serializeBombLobby(lobby));
      return;
    }
    if (lobby.status === 'RUNNING') {
      socket.emit('bomb-lobby-error', { message: '⏳ Trận đấu đang diễn ra, vui lòng chờ hết trận!' });
      socket.emit('bomb-lobby-sync', serializeBombLobby(lobby));
      return;
    }
    if (!lobby.players[socket.id]) {
      socket.emit('bomb-lobby-error', { message: '⏳ Phòng đấu đã đủ người — bạn đang ở hàng chờ lượt kế tiếp!' });
      socket.emit('bomb-lobby-sync', serializeBombLobby(lobby));
      return;
    }

    const targetTeam = data.team === 'blue' ? 'blue' : 'red';
    const maxPerTeam = Math.max(1, Math.floor(lobby.matchSize / 2));

    const me = lobby.players[socket.id];
    if (me.team === targetTeam) {
      socket.emit('bomb-lobby-sync', serializeBombLobby(lobby));
      return;
    }

    const counts = getBombTeamCounts(lobby);
    if (counts[targetTeam] >= maxPerTeam) {
      const label = targetTeam === 'red' ? '🔴 Đội Đỏ' : '🔵 Đội Xanh';
      socket.emit('bomb-lobby-error', {
        message: `🔒 ${label} đã đủ slot (${maxPerTeam}/${maxPerTeam})! Hãy chọn đội còn lại nhé.`
      });
      socket.emit('bomb-lobby-sync', serializeBombLobby(lobby));
      return;
    }

    me.team = targetTeam;
    emitToBombRoom(lobby, 'bomb-lobby-sync', serializeBombLobby(lobby));
  });

  socket.on('bomb-match-start', (data = {}) => {
    const p = players[socket.id];
    const allMaps = ['sakura', 'desert', 'frost', 'harbor'];
    const reqMap = (data.mapId && ['sakura', 'desert', 'frost', 'harbor', 'random'].includes(data.mapId)) ? data.mapId : 'sakura';
    const matchSeed = Math.floor(100000 + Math.random() * 899999);

    if (!p) {
      const resolvedMapId = reqMap === 'random' ? allMaps[Math.floor(Math.random() * allMaps.length)] : reqMap;
      socket.emit('bomb-match-started', {
        mapId: resolvedMapId,
        wasRandomMap: reqMap === 'random',
        mode: data.mode === 'team' ? 'team' : 'solo',
        matchSize: [2, 4, 8].includes(data.matchSize) ? data.matchSize : 4,
        seriesRounds: data.seriesRounds === 1 ? 1 : 3,
        isNextRound: !!data.isNextRound,
        roundNumber: data.roundNumber || 1,
        matchSeed,
        players: [],
        startedBy: 'Bạn'
      });
      return;
    }

    const lobby = getBombLobbyForPlayer(socket.id);
    if (!lobby || !lobby.players[socket.id]) return;
    const isNextRound = Boolean(data.isNextRound && lobby.status === 'RUNNING');
    if (lobby.status === 'RUNNING' && !isNextRound) {
      socket.emit('bomb-lobby-error', { message: '⏳ Trận đấu đang diễn ra! Vui lòng chờ hết trận.' });
      socket.emit('bomb-lobby-sync', serializeBombLobby(lobby));
      return;
    }
    const hostInfo = getBombGameHost(lobby);

    if (hostInfo.gameHostId && hostInfo.gameHostId !== socket.id) {
      socket.emit('bomb-lobby-error', {
        message: `👑 Đang chờ ${hostInfo.isRoomHost ? 'Chủ phòng' : 'Chủ phòng game'} (${hostInfo.gameHostName}) bấm Bắt Đầu!`
      });
      return;
    }

    if (!isNextRound) {
      const unready = getUnreadyMembers(lobby.players, hostInfo.gameHostId);
      if (unready.length > 0) {
        socket.emit('bomb-lobby-error', {
          message: `⏳ Còn ${unready.length} người chưa ấn Sẵn sàng (${unready.map(u => u.name).join(', ')})!`
        });
        socket.emit('bomb-lobby-sync', serializeBombLobby(lobby));
        return;
      }
    }

    if (data.mapId && ['sakura', 'desert', 'frost', 'harbor', 'random'].includes(data.mapId)) lobby.mapId = data.mapId;
    if (Array.isArray(data.bo3Maps) && data.bo3Maps.length === 3) {
      lobby.bo3Maps = data.bo3Maps.map((m) => ['sakura', 'desert', 'frost', 'harbor', 'random'].includes(m) ? m : 'random');
    }
    if (data.mode && ['solo', 'team'].includes(data.mode) && data.mode !== lobby.mode) {
      lobby.mode = data.mode;
      if (lobby.mode === 'team') rebalanceBombTeams(lobby);
      else for (const id in lobby.players) lobby.players[id].team = null;
    }
    if (data.matchSize === 2 || data.matchSize === 4 || data.matchSize === 8) resizeBombLobbyMatchSize(lobby, data.matchSize);
    if (data.seriesRounds === 1 || data.seriesRounds === 3) lobby.seriesRounds = data.seriesRounds;

    lobby.status = 'RUNNING';
    if (isNextRound) {
      // Keep only players still actively in the BO3 series (do NOT yank back players who exited Round 1)
      const activeIds = (lobby.activeMatchIds || []).filter((pid) =>
        Boolean(lobby.players[pid]) && Boolean(players[pid]) && players[pid].bombMatchId === lobby.id
      );
      lobby.activeMatchIds = activeIds.length > 0 ? activeIds : [socket.id];
    } else {
      const participantIds = Object.keys(lobby.players);
      lobby.activeMatchIds = participantIds.length > 0 ? participantIds : [socket.id];
    }
    lobby.activeMatchIds.forEach((pid) => {
      if (players[pid]) players[pid].bombMatchId = lobby.id;
    });

    const roundNumber = Math.max(1, Math.min(3, Number(data.roundNumber) || 1));
    const roundMapChoice = (lobby.seriesRounds === 3 && Array.isArray(lobby.bo3Maps) && lobby.bo3Maps[roundNumber - 1])
      ? lobby.bo3Maps[roundNumber - 1]
      : lobby.mapId;
    const resolvedMapId = roundMapChoice === 'random'
      ? allMaps[Math.floor(Math.random() * allMaps.length)]
      : roundMapChoice;

    const payload = {
      ...serializeBombLobby(lobby),
      mapId: resolvedMapId,
      wasRandomMap: roundMapChoice === 'random',
      isNextRound,
      roundNumber,
      matchSeed,
      matchHostId: socket.id,
      serverNowMs: Date.now(),
      startedBy: p.name || 'Chủ phòng'
    };
    lobby.matchHostId = socket.id;

    lobby.activeMatchIds.forEach((pid) => io.to(pid).emit('bomb-match-started', payload));
    emitToBombRoom(lobby, 'bomb-lobby-sync', serializeBombLobby(lobby));
  });

  socket.on('bomb-match-ended', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const lobbyId = p.bombMatchId || p.bombLobbyId;
    const lobby = lobbyId ? roomBombLobbies[lobbyId] : null;
    p.bombMatchId = null;
    if (!lobby) return;
    if (lobby.status === 'RUNNING') {
      const hostInfo = getBombGameHost(lobby);
      const isHostForce = Boolean(data?.forceReset && (!hostInfo.gameHostId || hostInfo.gameHostId === socket.id));
      const leaverTeam = lobby.players?.[socket.id]?.team || null;
      const prevParticipants = [...(lobby.activeMatchIds || [])];
      lobby.activeMatchIds = (lobby.activeMatchIds || []).filter(id => id !== socket.id && Boolean(players[id]) && players[id].roomCode === lobby.roomCode && players[id].space === 'bomb_arena');
      if (isHostForce || lobby.activeMatchIds.length === 0) {
        lobby.status = 'WAITING';
        lobby.activeMatchIds = [];
        lobby.matchHostId = null;
        prevParticipants.forEach((pid) => {
          if (players[pid] && players[pid].bombMatchId === lobby.id) players[pid].bombMatchId = null;
          if (isHostForce && pid !== socket.id && players[pid]) {
            io.to(pid).emit('bomb-match-force-reset', {
              byName: p.name || 'Chủ phòng',
              message: `👑 ${p.name || 'Chủ phòng'} đã kết thúc trận và quay lại phòng chờ!`
            });
          }
        });
        resetNonHostReady(lobby.players, hostInfo.gameHostId);
        promoteBombWaitQueue(lobby);
      } else {
        // Migrate AI host if needed; only broadcast bomb-player-left on genuine early exit (NOT normal match end where peers finish ~50ms apart)
        if (lobby.matchHostId === socket.id) {
          lobby.matchHostId = lobby.activeMatchIds[0];
        }
        const isNaturalFinish = data?.earlyExit === false;
        if (!isNaturalFinish) {
          lobby.activeMatchIds.forEach((pid) => {
            if (players[pid]) {
              io.to(pid).emit('bomb-player-left', {
                id: socket.id,
                name: p.displayName || p.name || 'Người chơi',
                team: leaverTeam,
                newMatchHostId: lobby.matchHostId || null
              });
            }
          });
        }
      }
      emitToBombRoom(lobby, 'bomb-lobby-sync', serializeBombLobby(lobby));
    }
  });

  // Ultra-lightweight WebSocket RTT Ping Probe
  socket.on('ping-check', (ts, cb) => {
    if (typeof cb === 'function') cb(ts);
  });

  socket.on('bomb-player-state', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const matchId = p.bombMatchId || p.partyMatchId;
    if (!matchId) return;
    const bl = roomBombLobbies[matchId];
    const pl = roomPartyLobbies[matchId];
    const activeLobby = bl || pl;
    if (!activeLobby || !activeLobby.activeMatchIds?.includes(socket.id)) return;
    const entityId = (typeof data.entityId === 'string' && data.entityId.length <= 64) ? data.entityId : socket.id;
    if (entityId !== socket.id) {
      // Only active match/party host can sync AI bot states
      const hostId = bl?.matchHostId || (pl ? getPartyGameHost(pl)?.gameHostId : null);
      if (!hostId || hostId !== socket.id) return;
    }
    const x = Number(data.x), z = Number(data.z), rot = Number(data.rot);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    emitToBombActiveMatch(matchId, socket.id, 'bomb-player-state-sync', {
      id: entityId,
      senderId: socket.id,
      x: Math.max(-200, Math.min(200, x)),
      z: Math.max(-200, Math.min(200, z)),
      rot: Number.isFinite(rot) ? rot : 0,
      isMoving: !!data.isMoving
    }, !data.reliable);
  });

  socket.on('bomb-place', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const matchId = p.bombMatchId || p.partyMatchId;
    if (!matchId) return;
    const bl = roomBombLobbies[matchId];
    const pl = roomPartyLobbies[matchId];
    const activeLobby = bl || pl;
    if (!activeLobby || !activeLobby.activeMatchIds?.includes(socket.id)) return;
    const entityId = (typeof data.entityId === 'string' && data.entityId.length <= 64) ? data.entityId : socket.id;
    const isSelfRescue = data.type === 'rescue' && data.targetId === socket.id;
    if (entityId !== socket.id && !isSelfRescue) {
      const hostId = bl?.matchHostId || (pl ? getPartyGameHost(pl)?.gameHostId : null);
      if (!hostId || hostId !== socket.id) return;
    }
    const gx = Number(data.gx), gz = Number(data.gz);
    if (!Number.isFinite(gx) || !Number.isFinite(gz)) return;
    emitToBombActiveMatch(matchId, socket.id, 'bomb-place-sync', {
      id: entityId,
      senderId: socket.id,
      gx: Math.round(Math.max(-50, Math.min(50, gx))),
      gz: Math.round(Math.max(-50, Math.min(50, gz))),
      range: Number.isFinite(data.range) ? Math.max(1, Math.min(8, data.range)) : undefined,
      serverTs: Date.now()
    });
  });

  socket.on('bomb-action', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const matchId = p.bombMatchId || p.partyMatchId;
    if (!matchId) return;
    const bl = roomBombLobbies[matchId];
    const pl = roomPartyLobbies[matchId];
    const activeLobby = bl || pl;
    if (!activeLobby || !activeLobby.activeMatchIds?.includes(socket.id)) return;
    const entityId = (typeof data.entityId === 'string' && data.entityId.length <= 64) ? data.entityId : socket.id;
    const isSelfRescue = data.type === 'rescue' && data.targetId === socket.id;
    if (entityId !== socket.id && !isSelfRescue) {
      const hostId = bl?.matchHostId || (pl ? getPartyGameHost(pl)?.gameHostId : null);
      if (!hostId || hostId !== socket.id) return;
    }
    emitToBombActiveMatch(matchId, socket.id, 'bomb-action-sync', {
      id: entityId,
      senderId: socket.id,
      type: safeStr(data.type, 32),
      gx: Number.isFinite(Number(data.gx)) ? Number(data.gx) : undefined,
      gz: Number.isFinite(Number(data.gz)) ? Number(data.gz) : undefined,
      kdx: Number.isFinite(Number(data.kdx)) ? Number(data.kdx) : undefined,
      kdz: Number.isFinite(Number(data.kdz)) ? Number(data.kdz) : undefined,
      destX: Number.isFinite(Number(data.destX)) ? Number(data.destX) : undefined,
      destZ: Number.isFinite(Number(data.destZ)) ? Number(data.destZ) : undefined,
      targetId: typeof data.targetId === 'string' ? data.targetId.slice(0, 64) : undefined,
      lives: Number.isFinite(Number(data.lives)) ? Math.max(0, Math.min(10, Math.round(Number(data.lives)))) : undefined,
      eliminated: typeof data.eliminated === 'boolean' ? data.eliminated : undefined,
      killerId: typeof data.killerId === 'string' ? data.killerId.slice(0, 64) : undefined,
      shield: Number.isFinite(Number(data.shield)) ? Math.max(0, Math.min(5, Math.round(Number(data.shield)))) : undefined,
      shieldBroken: !!data.shieldBroken,
      itemType: typeof data.itemType === 'string' ? data.itemType.slice(0, 32) : undefined
    });
  });

  // ==========================================
  // PARTY RANDOM 3-GAME TOURNAMENT SOCKET EVENTS
  // ==========================================
  socket.on('party-lobby-join', (data = {}) => {
    const p = players[socket.id];
    if (!p || p.space !== 'party_random') return;
    if (data?.listOnly && (!p.partyLobbyId || !roomPartyLobbies[p.partyLobbyId])) {
      socket.emit('party-lobby-sync', serializePartyHub(p.roomCode || 'default'));
      return;
    }
    const lobby = getPartyLobbyForPlayer(socket.id, {
      createNew: Boolean(data?.createNew),
      joinRoomId: data?.joinRoomId || null
    });
    if (!lobby) return;
    if (data?.createNew) {
      if ([180, 240, 300].includes(Number(data.ftDurationSec))) lobby.ftDurationSec = Number(data.ftDurationSec);
      if ([120, 150, 180].includes(Number(data.parkourTimeSec))) lobby.parkourTimeSec = Number(data.parkourTimeSec);
      if (typeof data.fillBots === 'boolean') lobby.fillBots = data.fillBots;
    }
    if (!lobby.players[socket.id]) {
      const queued = (lobby.waitQueue || []).some(w => w.id === socket.id);
      if (lobby.status === 'RUNNING' || Object.keys(lobby.players).length >= MAX_PARTY_PLAYERS) {
        if (!queued) {
          lobby.waitQueue = lobby.waitQueue || [];
          lobby.waitQueue.push({ id: socket.id, name: p.name || 'Người chơi', color: p.color || '#ec4899' });
        }
      } else {
        lobby.players[socket.id] = { id: socket.id, name: p.name || 'Người chơi', ready: false, color: p.color || '#ec4899' };
        lobby.joinOrder = lobby.joinOrder || [];
        if (!lobby.joinOrder.includes(socket.id)) lobby.joinOrder.push(socket.id);
      }
    } else {
      lobby.players[socket.id].name = p.name || lobby.players[socket.id].name;
      lobby.players[socket.id].color = p.color || lobby.players[socket.id].color;
    }
    const payload = serializePartyLobby(lobby);
    emitToPartyRoom(lobby, 'party-lobby-sync', payload);
    socket.emit('party-lobby-sync', payload);
  });

  socket.on('party-lobby-leave', () => {
    const p = players[socket.id];
    if (!p) return;
    removePlayerFromPartyLobbies(socket.id);
    socket.emit('party-lobby-sync', serializePartyHub(p.roomCode || 'default'));
    broadcastHubBrowsers(p.roomCode || 'default', 'party_random');
  });

  socket.on('party-ready-toggle', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const lobby = getPartyLobbyForPlayer(socket.id);
    if (!lobby || !lobby.players[socket.id] || lobby.status === 'RUNNING') return;
    lobby.players[socket.id].ready = Boolean(data.ready);
    emitToPartyRoom(lobby, 'party-lobby-sync', serializePartyLobby(lobby));
  });

  socket.on('party-config', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const lobby = getPartyLobbyForPlayer(socket.id);
    if (!lobby) return;
    if (lobby.status === 'RUNNING') {
      socket.emit('party-lobby-error', { message: '⏳ Giải đấu đang diễn ra, không thể đổi cài đặt!' });
      return;
    }
    const hostInfo = getPartyGameHost(lobby);
    if (hostInfo.gameHostId && hostInfo.gameHostId !== socket.id) {
      socket.emit('party-lobby-error', { message: `👑 Chỉ ${hostInfo.gameHostName} mới đổi được cài đặt!` });
      return;
    }
    let changed = false;
    if ([180, 240, 300].includes(Number(data.ftDurationSec)) && lobby.ftDurationSec !== Number(data.ftDurationSec)) {
      lobby.ftDurationSec = Number(data.ftDurationSec);
      changed = true;
    }
    if ([120, 150, 180].includes(Number(data.parkourTimeSec)) && lobby.parkourTimeSec !== Number(data.parkourTimeSec)) {
      lobby.parkourTimeSec = Number(data.parkourTimeSec);
      changed = true;
    }
    if (typeof data.fillBots === 'boolean' && lobby.fillBots !== data.fillBots) {
      lobby.fillBots = data.fillBots;
      changed = true;
    }
    if (changed) resetNonHostReady(lobby.players, hostInfo.gameHostId);
    emitToPartyRoom(lobby, 'party-lobby-sync', serializePartyLobby(lobby));
  });

  socket.on('party-start-tourney', () => {
    const p = players[socket.id];
    if (!p) return;
    const lobby = getPartyLobbyForPlayer(socket.id);
    if (!lobby || !lobby.players[socket.id]) return;
    if (lobby.status === 'RUNNING') {
      socket.emit('party-lobby-error', { message: '⏳ Giải 3 Game đang diễn ra!' });
      return;
    }
    const hostInfo = getPartyGameHost(lobby);
    if (hostInfo.gameHostId && hostInfo.gameHostId !== socket.id) {
      socket.emit('party-lobby-error', { message: `👑 Đang chờ ${hostInfo.gameHostName} bấm Bắt Đầu!` });
      return;
    }
    const unready = getUnreadyMembers(lobby.players, hostInfo.gameHostId);
    if (unready.length > 0) {
      socket.emit('party-lobby-error', {
        message: `⏳ Còn ${unready.length} người chưa ấn Sẵn sàng (${unready.map(u => u.name).join(', ')})!`
      });
      return;
    }

    const humanList = Object.values(lobby.players);
    // All 5 games available when <= 4 humans (Raft/Ski have 4 boat lanes); for 5-8 humans use 3-5 unlimited-seat games
    const pool = humanList.length <= 4
      ? ['raft_race', 'ski_race', 'tower_parkour', 'fishing_tournament', 'bomb_arena']
      : ['tower_parkour', 'fishing_tournament', 'bomb_arena'];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const pickedGames = pool.slice(0, 3);
    const queue = pickedGames.map((gt, idx) => buildPartyStageSpec(gt, lobby, idx));

    const contestants = humanList.map((pl) => ({
      id: pl.id,
      name: pl.name,
      isAi: false,
      color: pl.color || '#ec4899',
      totalPoints: 0,
      wins: 0,
      podiums: 0,
      stageResults: []
    }));
    const hasLaneLimitedGame = pickedGames.includes('raft_race') || pickedGames.includes('ski_race');
    const maxFilledContestants = hasLaneLimitedGame ? 4 : 5;
    if (lobby.fillBots && contestants.length < maxFilledContestants) {
      const need = maxFilledContestants - contestants.length;
      for (let i = 0; i < need; i++) {
        const ai = PARTY_AI_ROSTER[i];
        contestants.push({
          id: ai.id,
          name: ai.name,
          isAi: true,
          color: ai.color,
          totalPoints: 0,
          wins: 0,
          podiums: 0,
          stageResults: []
        });
      }
    }

    lobby.status = 'RUNNING';
    lobby.activeMatchIds = humanList.map(h => h.id);
    lobby.activeMatchIds.forEach((pid) => {
      if (players[pid]) players[pid].partyMatchId = lobby.id;
    });

    clearPartyTourneyTimers(lobby);
    lobby.tourney = {
      phase: 'ROULETTE',
      queue,
      currentStage: 0,
      contestants,
      stageHistory: [],
      submissions: {},
      ftCatches: {},
      raftSnapshot: null,
      bombSnapshot: null,
      stageResolved: false,
      introTimer: null,
      stageTimer: null,
      graceTimer: null
    };

    const startPayload = {
      roomId: lobby.id,
      queue,
      contestants: contestants.map(c => ({ id: c.id, name: c.name, isAi: c.isAi, color: c.color, totalPoints: 0 })),
      startedBy: p.name || 'Chủ phòng'
    };
    lobby.activeMatchIds.forEach((pid) => io.to(pid).emit('party-tourney-started', startPayload));
    emitToPartyRoom(lobby, 'party-lobby-sync', serializePartyLobby(lobby));

    // Launch Stage 0 cleanly after 3.2s roulette reveal
    lobby.tourney.introTimer = setTimeout(() => startPartyStage(lobby, 0), 3200);
  });

  socket.on('party-stage-submit', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const lobbyId = p.partyMatchId;
    const lobby = lobbyId ? roomPartyLobbies[lobbyId] : null;
    if (!lobby || !lobby.tourney || lobby.tourney.phase !== 'PLAYING' || lobby.tourney.stageResolved) return;
    if (!lobby.activeMatchIds?.includes(socket.id)) return;
    const t = lobby.tourney;
    if (typeof data.stageIndex === 'number' && data.stageIndex !== t.currentStage) return;
    const spec = t.queue[t.currentStage];
    if (!spec) return;

    const rawFt = Number(data.finishTime);
    t.submissions[socket.id] = {
      finished: Boolean(data.finished),
      dnf: Boolean(data.dnf),
      finishTime: (Number.isFinite(rawFt) && rawFt > 0 && rawFt < 3600) ? rawFt : 0,
      progress: Number.isFinite(Number(data.progress)) ? Math.max(0, Math.min(1, Number(data.progress))) : 0,
      altitude: Number.isFinite(Number(data.altitude)) ? Math.max(0, Math.min(500, Number(data.altitude))) : 0,
      stars: Number.isFinite(Number(data.stars)) ? Math.max(0, Math.min(999, Math.round(Number(data.stars)))) : 0,
      score: Number.isFinite(Number(data.score)) ? Math.max(0, Math.min(60000, Math.round(Number(data.score)))) : 0,
      fishCount: Number.isFinite(Number(data.fishCount)) ? Math.max(0, Math.min(120, Math.round(Number(data.fishCount)))) : 0,
      alive: Boolean(data.alive),
      kills: Number.isFinite(Number(data.kills)) ? Math.max(0, Math.min(50, Math.round(Number(data.kills)))) : 0,
      survivedSec: Number.isFinite(Number(data.survivedSec)) ? Math.max(0, Math.min(600, Number(data.survivedSec))) : 0,
      placementRank: Number.isFinite(Number(data.placementRank)) ? Math.max(0, Math.min(16, Math.round(Number(data.placementRank)))) : 0
    };

    const hostInfo = getPartyGameHost(lobby);
    const isPartyHost = !hostInfo.gameHostId || hostInfo.gameHostId === socket.id;
    if (spec.gameType === 'raft_race' || spec.gameType === 'ski_race') {
      if (Array.isArray(data.standings) && (!t.raftSnapshot || isPartyHost)) {
        t.raftSnapshot = data.standings;
      }
      if (data.finished && !t.graceTimer && lobby.activeMatchIds.length > 1) {
        t.graceTimer = setTimeout(() => resolvePartyStage(lobby), 20000);
      }
    }
    if (spec.gameType === 'bomb_arena' && Array.isArray(data.bombStandings)) {
      if (!t.bombSnapshot || isPartyHost) {
        t.bombSnapshot = data.bombStandings;
      }
      const activeHumansNow = lobby.activeMatchIds.filter(pid => Boolean(players[pid]) && players[pid].partyMatchId === lobby.id);
      if (activeHumansNow.length <= 1) {
        resolvePartyStage(lobby);
        return;
      }
      // Only start 3.5s grace timer if the Bomb Arena match itself concluded (winner survived or matchEnded flag)
      const aliveCountInSnap = data.bombStandings.filter(s => s && s.alive).length;
      if ((data.matchEnded || data.alive || aliveCountInSnap <= 1) && !t.graceTimer) {
        t.graceTimer = setTimeout(() => resolvePartyStage(lobby), 3500);
      }
    }
    if (spec.gameType === 'tower_parkour' && data.finished && lobby.activeMatchIds.length > 1) {
      if (!t.graceTimer) {
        t.graceTimer = setTimeout(() => resolvePartyStage(lobby), 20000);
      }
      lobby.activeMatchIds.forEach((pid) => {
        if (pid !== socket.id && players[pid]) {
          io.to(pid).emit('party-stage-progress', {
            message: `🏁 ${p.name || 'Người chơi'} đã về đích Parkour (${(Number(data.finishTime) || 0).toFixed(1)}s)!`
          });
        }
      });
    }

    const activeHumans = lobby.activeMatchIds.filter(pid => Boolean(players[pid]) && players[pid].partyMatchId === lobby.id);
    const allSubmitted = activeHumans.length > 0 && activeHumans.every(pid => Boolean(t.submissions[pid]));
    if (allSubmitted) {
      resolvePartyStage(lobby);
    }
  });

  socket.on('party-ft-finish-early', () => {
    const p = players[socket.id];
    if (!p) return;
    const lobbyId = p.partyMatchId;
    const lobby = lobbyId ? roomPartyLobbies[lobbyId] : null;
    if (!lobby || !lobby.tourney || lobby.tourney.phase !== 'PLAYING') return;
    const spec = lobby.tourney.queue?.[lobby.tourney.currentStage];
    if (!spec || spec.gameType !== 'fishing_tournament') return;
    const hostInfo = getPartyGameHost(lobby);
    if (hostInfo.gameHostId && hostInfo.gameHostId !== socket.id) return;
    resolvePartyStage(lobby);
  });

  socket.on('party-next-stage', () => {
    const p = players[socket.id];
    if (!p) return;
    const lobby = getPartyLobbyForPlayer(socket.id);
    if (!lobby || !lobby.tourney || lobby.tourney.phase !== 'STAGE_RESULTS') return;
    const hostInfo = getPartyGameHost(lobby);
    if (hostInfo.gameHostId && hostInfo.gameHostId !== socket.id) {
      socket.emit('party-lobby-error', { message: `👑 Đang chờ ${hostInfo.gameHostName} chuyển sang chặng tiếp theo!` });
      return;
    }
    const nextIdx = lobby.tourney.currentStage + 1;
    if (nextIdx >= lobby.tourney.queue.length) return;
    startPartyStage(lobby, nextIdx);
  });

  socket.on('disconnect', () => {
    if (players[socket.id]) {
      const p = players[socket.id];
      const oldRoomCode = p.roomCode;
      releaseTVControlIfHolder(socket.id, p.room);
      releaseRaftSlotIfHolder(socket.id, p.room);
      if (p.space === 'study' && p.focusStartMs) {
        const elapsedSec = Math.floor((Date.now() - p.focusStartMs) / 1000);
        if (elapsedSec > 0) {
          commitStudyFocusSeconds(p, elapsedSec).catch(() => {});
        }
      }
      socket.to(p.room).emit('webrtc-peer-left', { id: socket.id });
      socket.to(p.room).emit('player-left', { id: socket.id, name: p.name });
      console.log(`[-] ${p.name} rời phòng`);
      removePlayerFromBombLobbies(socket.id);
      removePlayerFromFTLobbies(socket.id);
      removePlayerFromPartyLobbies(socket.id);
      delete players[socket.id];
      cleanupEmptyRoomState(p.room, oldRoomCode);
      if (oldRoomCode) {
        broadcastRoomHost(oldRoomCode);
        broadcastIslandPresenceToLobbies(oldRoomCode);
      }
    }
  });
});

function listen(port) {
  server.listen(port, () => {
    const lanIP = getLocalIP();
    console.log(`\n=================================================`);
    console.log(`🌱 COZY ISLAND 3D (ĐẢO BÌNH YÊN) - SERVER ĐÃ CHẠY!`);
    console.log(`🎮 Trình duyệt máy bạn:  http://localhost:${port}`);
    console.log(`🌐 Bạn bè cùng WiFi:     http://${lanIP}:${port}`);
    console.log(`=================================================\n`);
  });
}

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    currentPort++;
    console.log(`[!] Cổng bận, tự động thử cổng ${currentPort}...`);
    setTimeout(() => {
      listen(currentPort);
    }, 200);
  } else {
    console.error('Server error:', err);
  }
});

listen(currentPort);
