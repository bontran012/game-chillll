import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import WebSocket from 'ws';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

// Polyfill WebSocket for Node.js 20 compatibility
if (!global.WebSocket) {
  global.WebSocket = WebSocket;
}

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_FILE = path.join(__dirname, 'users.db.json');

// Supabase Cloud Client (configured via .env / environment variables)
const SUPABASE_URL = (process.env.SUPABASE_URL || '').trim();
const SUPABASE_ANON_KEY = (process.env.SUPABASE_ANON_KEY || '').trim();

let supabase = null;
let supabaseEnabled = false;

if (SUPABASE_URL && SUPABASE_ANON_KEY) {
  try {
    supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false }
    });
    supabaseEnabled = true;
    console.log('[Supabase] Đã khởi tạo kết nối Cloud Database:', SUPABASE_URL);
  } catch (err) {
    console.warn('[Supabase] Không thể khởi tạo Supabase Client, dùng Local DB:', err.message);
  }
}

// In-memory cache of users for ultra-fast response & offline fallback (null-prototype to prevent Object.prototype collisions)
let localUsers = Object.create(null);
// Separate room-owner index preloaded from Supabase so passwordless stubs never pollute localUsers
const preloadedRoomOwners = Object.create(null);

const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
function isSafeUserKey(k) {
  return typeof k === 'string' && k.length > 0 && !RESERVED_KEYS.has(k);
}

const CORE_USER_COLS = new Set([
  'username', 'password_hash', 'salt', 'display_name',
  'color', 'accessory', 'last_room', 'fish_count', 'quiz_score',
  'created_at', 'last_login'
]);
const EXTENDED_USER_COLS = [
  'gender', 'last_space', 'rooms', 'species', 'hair_style', 'hair_color',
  'outfit_type', 'avatar_model', 'outfit_color', 'pants_color', 'skin_color', 'study_time',
  'active_rod_skin', 'fish_inventory', 'fish_records', 'study_points', 'study_tomatoes',
  'study_streak', 'study_last_date', 'study_unlocked', 'custom_decks'
];
const supportedCloudCols = new Set(CORE_USER_COLS);
let schemaProbed = false;
let schemaProbePromise = null;
let lastSchemaProbeFailMs = 0;

async function ensureCloudSchemaProbed() {
  if (!supabaseEnabled || !supabase) return;
  if (schemaProbed) return;
  if (Date.now() - lastSchemaProbeFailMs < 30000) return;
  if (schemaProbePromise) return schemaProbePromise;

  schemaProbePromise = (async () => {
    let probeCompleted = false;
    try {
      const fastRes = await withTimeout(
        supabase.from('users').select(EXTENDED_USER_COLS.join(', ')).limit(1),
        2500
      );
      if (fastRes && !fastRes.error) {
        EXTENDED_USER_COLS.forEach((c) => supportedCloudCols.add(c));
        probeCompleted = true;
      } else {
        const missing = [];
        let anySucceeded = false;
        for (const col of EXTENDED_USER_COLS) {
          const check = await withTimeout(supabase.from('users').select(col).limit(1), 1500);
          if (check && !check.error) {
            supportedCloudCols.add(col);
            anySucceeded = true;
          } else {
            missing.push(col);
          }
        }
        if (anySucceeded || missing.length < EXTENDED_USER_COLS.length) {
          probeCompleted = true;
        }
        if (missing.length > 0) {
          console.warn(`[Supabase] Bảng users đang thiếu cột mở rộng (${missing.join(', ')}). Hãy chạy supabase_schema.sql trong Supabase SQL Editor để đồng bộ 100% lên Cloud.`);
        }
      }
    } catch (e) {
      // Transient timeout/network failure: retry after cooldown instead of permanently degrading cloud sync
      lastSchemaProbeFailMs = Date.now();
    } finally {
      if (probeCompleted) {
        schemaProbed = true;
      } else {
        lastSchemaProbeFailMs = Date.now();
      }
      schemaProbePromise = null;
    }
  })();

  return schemaProbePromise;
}

function filterCloudPayload(payload) {
  const out = {};
  for (const [k, v] of Object.entries(payload || {})) {
    if (!supportedCloudCols.has(k) || v === undefined) continue;
    out[k] = (k === 'last_room' && typeof v === 'string' && !supportedCloudCols.has('last_space'))
      ? v.slice(0, 50)
      : v;
  }
  return out;
}

function mapSupabaseRowToUser(row, fallback = {}) {
  const gender = row.gender || fallback.gender || 'female';
  const resolvedOutfit = row.outfit_type || fallback.outfitType || fallback.species || (gender === 'female' ? 'female_uniform' : 'student_uniform');
  const resolvedSpecies = row.species || fallback.species || resolvedOutfit;
  const resolvedAvatar = row.avatar_model || fallback.avatarModel || resolvedOutfit;
  return {
    ...fallback,
    username: row.username,
    passwordHash: row.password_hash ?? fallback.passwordHash,
    salt: row.salt ?? fallback.salt,
    displayName: row.display_name || fallback.displayName || row.username,
    color: row.color || fallback.color || '#2b5c8f',
    accessory: row.accessory || fallback.accessory || 'none',
    gender,
    species: resolvedSpecies,
    outfitType: resolvedOutfit,
    avatarModel: resolvedAvatar,
    hairStyle: row.hair_style || fallback.hairStyle || (gender === 'female' ? 'long_wavy' : 'short_part'),
    hairColor: row.hair_color || fallback.hairColor || '#2c2420',
    outfitColor: row.outfit_color || fallback.outfitColor || row.color || '#2b5c8f',
    pantsColor: row.pants_color || fallback.pantsColor || (gender === 'female' ? '#1e272e' : '#2c3e50'),
    skinColor: row.skin_color || fallback.skinColor || '#ffeedd',
    lastRoom: row.last_room || fallback.lastRoom || null,
    lastSpace: row.last_space || fallback.lastSpace || 'study',
    rooms: row.rooms || fallback.rooms || { island: null, study: null },
    fishCount: row.fish_count ?? fallback.fishCount ?? 0,
    quizScore: row.quiz_score ?? fallback.quizScore ?? 0,
    studyTimeMinutes: row.study_time ?? fallback.studyTimeMinutes ?? 0,
    activeRodSkin: row.active_rod_skin || fallback.activeRodSkin || 'bamboo',
    fishInventory: row.fish_inventory || fallback.fishInventory || {},
    fishRecords: row.fish_records || fallback.fishRecords || {},
    studyPoints: row.study_points ?? fallback.studyPoints ?? 0,
    studyTomatoes: row.study_tomatoes ?? fallback.studyTomatoes ?? 0,
    studyStreak: row.study_streak ?? fallback.studyStreak ?? 1,
    studyLastDate: row.study_last_date ?? fallback.studyLastDate ?? null,
    studyUnlocked: Array.isArray(row.study_unlocked) ? row.study_unlocked : (fallback.studyUnlocked || []),
    customDecks: Array.isArray(row.custom_decks) ? row.custom_decks : (fallback.customDecks || [])
  };
}

function formatUserPayload(u, { includeToken = false } = {}) {
  const admin = getAdminCredentials();
  const isAdminUser = u.username === admin.username || u.role === 'admin' || Boolean(u.isAdmin);
  const gender = u.gender || 'female';
  const outfit = u.outfitType || u.species || u.avatarModel || (gender === 'female' ? 'female_uniform' : 'student_uniform');
  const rooms = u.rooms || { island: null, study: null };
  const payload = {
    username: u.username,
    displayName: u.displayName || u.username,
    color: u.color || '#2b5c8f',
    accessory: u.accessory || 'none',
    role: isAdminUser ? 'admin' : 'user',
    isAdmin: isAdminUser,
    gender,
    species: u.species || outfit,
    lastRoom: u.lastRoom || (rooms.study || rooms.island || null),
    lastSpace: u.lastSpace || 'study',
    rooms,
    hairStyle: u.hairStyle || (gender === 'female' ? 'long_wavy' : 'short_part'),
    hairColor: u.hairColor || '#2c2420',
    outfitType: outfit,
    avatarModel: u.avatarModel || outfit,
    outfitColor: u.outfitColor || u.color || '#2b5c8f',
    pantsColor: u.pantsColor || (gender === 'female' ? '#1e272e' : '#2c3e50'),
    skinColor: u.skinColor || '#ffeedd',
    fishCount: u.fishCount || 0,
    quizScore: u.quizScore || 0,
    studyTimeMinutes: u.studyTimeMinutes || 0,
    activeRodSkin: u.activeRodSkin || 'bamboo',
    fishInventory: u.fishInventory || {},
    fishRecords: u.fishRecords || {},
    studyPoints: u.studyPoints || 0,
    studyTomatoes: u.studyTomatoes || 0,
    studyStreak: u.studyStreak || 1,
    studyLastDate: u.studyLastDate || null,
    studyUnlocked: Array.isArray(u.studyUnlocked) ? u.studyUnlocked : [],
    customDecks: Array.isArray(u.customDecks) ? u.customDecks : []
  };
  if (includeToken) payload.authToken = issueAuthToken(u.username);
  return payload;
}

function buildFallbackAdminPayload(admin, { includeToken = false } = {}) {
  return formatUserPayload({
    username: admin.username,
    displayName: admin.displayName,
    color: admin.color,
    accessory: admin.accessory,
    species: 'wizard',
    outfitType: 'wizard',
    avatarModel: 'wizard',
    role: 'admin',
    isAdmin: true,
    lastRoom: null,
    lastSpace: 'study',
    rooms: getUserRooms(admin.username),
    fishCount: 999,
    quizScore: 999
  }, { includeToken });
}

async function fetchUserRecord(cleanUsername) {
  let user = null;
  if (supabaseEnabled && supabase) {
    try {
      const res = await withTimeout(
        supabase
          .from('users')
          .select('*')
          .eq('username', cleanUsername)
          .maybeSingle(),
        2500
      );
      if (res && !res.error && res.data) {
        const cached = localUsers[cleanUsername] || {};
        const fallbackRooms = cached.rooms || getUserRooms(cleanUsername) || {};
        const cloudRooms = (res.data.rooms && typeof res.data.rooms === 'object') ? res.data.rooms : {};
        const mergedRooms = {
          island: cloudRooms.island || fallbackRooms.island || null,
          study: cloudRooms.study || fallbackRooms.study || null
        };
        user = mapSupabaseRowToUser({ ...res.data, rooms: mergedRooms }, {
          ...cached,
          rooms: mergedRooms
        });
      }
    } catch (e) {
      // Fast fallback to local cache
    }
  }
  if (!user && localUsers[cleanUsername]) {
    user = {
      ...localUsers[cleanUsername],
      rooms: localUsers[cleanUsername].rooms || getUserRooms(cleanUsername)
    };
  }
  return user;
}

function loadLocalDatabase() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      const safeMap = Object.create(null);
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (isSafeUserKey(k)) safeMap[k] = v;
        }
      }
      localUsers = safeMap;
    } else {
      localUsers = Object.create(null);
      saveLocalDatabase();
    }
  } catch (err) {
    console.error('[DB] Lỗi đọc users.db.json, khởi tạo mới:', err);
    localUsers = Object.create(null);
  }
}

let saveTimer = null;
let saveInFlight = false;
let savePending = false;
let tempWriteSeq = 0;

function writeLocalDatabaseSync() {
  const tempFile = `${DB_FILE}.tmp.${process.pid}.${++tempWriteSeq}`;
  try {
    fs.writeFileSync(tempFile, JSON.stringify(localUsers, null, 2), 'utf-8');
    try {
      fs.renameSync(tempFile, DB_FILE);
    } catch (renameErr) {
      fs.copyFileSync(tempFile, DB_FILE);
      try { fs.unlinkSync(tempFile); } catch {}
    }
  } catch (err) {
    try { fs.unlinkSync(tempFile); } catch {}
    console.error('[DB] Lỗi lưu local database:', err);
  }
}

async function flushLocalDatabaseAsync() {
  if (saveInFlight) {
    savePending = true;
    return;
  }
  saveInFlight = true;
  try {
    do {
      savePending = false;
      const payload = JSON.stringify(localUsers, null, 2);
      const tempFile = `${DB_FILE}.tmp.${process.pid}.${++tempWriteSeq}`;
      try {
        await fs.promises.writeFile(tempFile, payload, 'utf-8');
        try {
          await fs.promises.rename(tempFile, DB_FILE);
        } catch {
          await fs.promises.copyFile(tempFile, DB_FILE);
          await fs.promises.unlink(tempFile).catch(() => {});
        }
      } catch (writeErr) {
        await fs.promises.unlink(tempFile).catch(() => {});
        throw writeErr;
      }
    } while (savePending);
  } catch (err) {
    console.error('[DB] Lỗi lưu local database:', err);
  } finally {
    saveInFlight = false;
  }
}

function saveLocalDatabase() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    flushLocalDatabaseAsync();
  }, 150);
  if (saveTimer.unref) saveTimer.unref();
}

process.once('beforeExit', writeLocalDatabaseSync);
process.once('SIGINT', () => { writeLocalDatabaseSync(); process.exit(0); });
process.once('SIGTERM', () => { writeLocalDatabaseSync(); process.exit(0); });

loadLocalDatabase();

// Preload registered room owners from Supabase on startup so host identity survives Render/VPS cold restarts
async function preloadSupabaseRoomOwners() {
  if (!supabaseEnabled || !supabase) return;
  try {
    await ensureCloudSchemaProbed();
    if (!supportedCloudCols.has('rooms')) return;
    const res = await withTimeout(
      supabase.from('users').select('username, rooms').limit(1000),
      4000
    );
    if (res && !res.error && Array.isArray(res.data)) {
      for (const row of res.data) {
        const uname = (row.username || '').trim().toLowerCase();
        if (!uname || !row.rooms) continue;
        preloadedRoomOwners[uname] = row.rooms;
        if (localUsers[uname] && (!localUsers[uname].rooms || Object.values(row.rooms).some(Boolean))) {
          localUsers[uname].rooms = { ...(localUsers[uname].rooms || {}), ...(row.rooms || {}) };
        }
      }
    }
  } catch (e) {
    // Non-fatal fallback to local cache
  }
}
preloadSupabaseRoomOwners();

/**
 * Get Admin Credentials from admin.config.json (or environment)
 */
export function getAdminCredentials() {
  let adminConfig = null;
  try {
    const adminFilePath = path.join(__dirname, 'admin.config.json');
    if (fs.existsSync(adminFilePath)) {
      adminConfig = JSON.parse(fs.readFileSync(adminFilePath, 'utf-8'));
    }
  } catch (e) {}

  return {
    username: (adminConfig?.username || process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase(),
    password: (adminConfig?.password || process.env.ADMIN_PASSWORD || '').trim() || null,
    passwordHash: adminConfig?.passwordHash || null,
    salt: adminConfig?.salt || null,
    displayName: adminConfig?.displayName || '👑 Quản Trị Viên',
    color: adminConfig?.color || '#e74c3c',
    accessory: adminConfig?.accessory || 'crown',
    role: 'admin'
  };
}

function constantTimeStringEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const da = crypto.createHash('sha256').update(a, 'utf8').digest();
  const db = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(da, db);
}

export function verifyAdminPassword(candidate) {
  if (typeof candidate !== 'string' || !candidate || candidate.length > 128) return false;
  const admin = getAdminCredentials();
  if (admin.passwordHash && admin.salt) {
    return verifyPassword(candidate, admin.salt, admin.passwordHash).valid;
  }
  if (admin.password) {
    return constantTimeStringEqual(candidate, admin.password);
  }
  return false;
}

const PBKDF2_ITERATIONS = 100000;
const LEGACY_PBKDF2_ITERATIONS = 1000;
const MAX_PASSWORD_LENGTH = 128;
const RUNTIME_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function pbkdf2Async(password, salt, iterations) {
  return new Promise((resolve, reject) => {
    crypto.pbkdf2(password, salt, iterations, 64, 'sha512', (err, buf) => {
      if (err) reject(err);
      else resolve(buf.toString('hex'));
    });
  });
}

// Password hashing utility with PBKDF2 (versioned iterations, legacy 1000-iter backwards-compatible)
function hashPassword(password, salt, iterations = PBKDF2_ITERATIONS) {
  const derived = crypto.pbkdf2Sync(password, salt, iterations, 64, 'sha512').toString('hex');
  return iterations === LEGACY_PBKDF2_ITERATIONS ? derived : `v2$${iterations}$${derived}`;
}

async function hashPasswordAsync(password, salt, iterations = PBKDF2_ITERATIONS) {
  const derived = await pbkdf2Async(password, salt, iterations);
  return iterations === LEGACY_PBKDF2_ITERATIONS ? derived : `v2$${iterations}$${derived}`;
}

function verifyPassword(password, salt, storedHash) {
  if (!password || typeof password !== 'string' || password.length > MAX_PASSWORD_LENGTH || !salt || !storedHash) {
    return { valid: false, needsUpgrade: false };
  }
  let iterations = LEGACY_PBKDF2_ITERATIONS;
  let expectedHex = storedHash;
  let needsUpgrade = true;
  if (storedHash.startsWith('v2$')) {
    const parts = storedHash.split('$');
    iterations = parseInt(parts[1], 10) || PBKDF2_ITERATIONS;
    expectedHex = parts[2] || '';
    needsUpgrade = iterations < PBKDF2_ITERATIONS;
  }
  const actualHex = crypto.pbkdf2Sync(password, salt, iterations, 64, 'sha512').toString('hex');
  if (actualHex.length !== expectedHex.length) return { valid: false, needsUpgrade: false };
  try {
    const valid = crypto.timingSafeEqual(Buffer.from(actualHex, 'utf8'), Buffer.from(expectedHex, 'utf8'));
    return { valid, needsUpgrade: valid && needsUpgrade };
  } catch {
    return { valid: false, needsUpgrade: false };
  }
}

async function verifyPasswordAsync(password, salt, storedHash) {
  if (!password || typeof password !== 'string' || password.length > MAX_PASSWORD_LENGTH || !salt || !storedHash) {
    return { valid: false, needsUpgrade: false };
  }
  let iterations = LEGACY_PBKDF2_ITERATIONS;
  let expectedHex = storedHash;
  let needsUpgrade = true;
  if (storedHash.startsWith('v2$')) {
    const parts = storedHash.split('$');
    iterations = parseInt(parts[1], 10) || PBKDF2_ITERATIONS;
    expectedHex = parts[2] || '';
    needsUpgrade = iterations < PBKDF2_ITERATIONS;
  }
  const actualHex = await pbkdf2Async(password, salt, iterations);
  if (actualHex.length !== expectedHex.length) return { valid: false, needsUpgrade: false };
  try {
    const valid = crypto.timingSafeEqual(Buffer.from(actualHex, 'utf8'), Buffer.from(expectedHex, 'utf8'));
    return { valid, needsUpgrade: valid && needsUpgrade };
  } catch {
    return { valid: false, needsUpgrade: false };
  }
}

function getAuthSecret() {
  return process.env.SESSION_SECRET || RUNTIME_FALLBACK_SECRET;
}

export function issueAuthToken(username) {
  const clean = (username || '').trim().toLowerCase();
  if (!clean) return null;
  const exp = Date.now() + TOKEN_TTL_MS;
  const payload = `${clean}.${exp}`;
  const sig = crypto.createHmac('sha256', getAuthSecret()).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

export function verifyAuthToken(username, token) {
  const clean = (username || '').trim().toLowerCase();
  if (!clean || typeof token !== 'string' || !token) return false;
  // Parse from right using lastIndexOf('.') so usernames containing "." remain valid
  const lastDot = token.lastIndexOf('.');
  if (lastDot <= 0) return false;
  const sig = token.slice(lastDot + 1);
  const payload = token.slice(0, lastDot);
  const prevDot = payload.lastIndexOf('.');
  if (prevDot <= 0) return false;
  const tokUser = payload.slice(0, prevDot);
  const expStr = payload.slice(prevDot + 1);
  if (tokUser !== clean) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const expectedSig = crypto.createHmac('sha256', getAuthSecret()).update(payload).digest('hex');
  if (!expectedSig || expectedSig.length !== sig.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(expectedSig, 'utf8'), Buffer.from(sig, 'utf8'));
  } catch {
    return false;
  }
}

// Helper: wrap promise with fast timeout (fallback to local cache if cloud hangs)
async function withTimeout(promise, ms = 2500) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Cloud DB Timeout')), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

/**
 * Register a new user (Writes to Supabase + Local Backup Cache)
 */
const pendingRegistrations = new Set();

export async function registerUser({ username, password, displayName, color, accessory, species, gender, hairStyle, hairColor, outfitType, avatarModel, outfitColor, pantsColor, skinColor }) {
  const cleanUsername = (username || '').trim().toLowerCase();
  const cleanDisplayName = (displayName || cleanUsername).trim();
  const cleanColor = color || (gender === 'female' ? '#ff758c' : '#2b5c8f');
  const cleanAccessory = accessory || 'none';
  const cleanGender = (gender === 'female') ? 'female' : 'male';
  const cleanHairStyle = hairStyle || (cleanGender === 'female' ? 'long_wavy' : 'short_part');
  const cleanOutfitType = outfitType || species || (cleanGender === 'female' ? 'female_uniform' : 'student_uniform');
  const cleanSpecies = species || cleanOutfitType;
  const cleanAvatarModel = avatarModel || cleanSpecies || (cleanGender === 'female' ? (cleanOutfitType === 'varsity_jacket' ? 'AvatarSample_B' : 'AvatarSample_A') : (cleanOutfitType === 'student_blazer' ? 'AvatarSample_D' : 'AvatarSample_C'));
  const cleanPantsColor = pantsColor || (cleanGender === 'female' ? '#1e272e' : '#2c3e50');

  if (!isSafeUserKey(cleanUsername) || cleanUsername.length < 3 || cleanUsername.length > 24) {
    throw new Error('Tên đăng nhập phải dài từ 3 đến 24 ký tự');
  }
  if (!/^[a-z0-9_.-]+$/.test(cleanUsername)) {
    throw new Error('Tên đăng nhập chỉ được chứa chữ thường, số và ký tự _ . - (không dấu cách)');
  }
  if (typeof password !== 'string' || password.length < 4 || password.length > MAX_PASSWORD_LENGTH) {
    throw new Error(`Mật khẩu phải dài từ 4 đến ${MAX_PASSWORD_LENGTH} ký tự`);
  }
  if (pendingRegistrations.has(cleanUsername)) {
    throw new Error('Tài khoản này đang được khởi tạo, vui lòng thử lại sau giây lát');
  }
  pendingRegistrations.add(cleanUsername);
  try {
    // 1. Check if user already exists
    const existingUser = await getUserByUsername(cleanUsername);
    if (existingUser) {
      throw new Error('Tên đăng nhập này đã có người sử dụng');
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = await hashPasswordAsync(password, salt);

    const newUserRecord = {
      username: cleanUsername,
      password_hash: passwordHash,
      salt: salt,
      display_name: cleanDisplayName,
      color: cleanColor,
      accessory: cleanAccessory,
      gender: cleanGender,
      species: cleanSpecies,
      last_room: 'study-room-1',
      last_space: 'study',
      rooms: {
        island: null,
        study: null
      },
      hair_style: cleanHairStyle,
      hair_color: hairColor || '#2c2420',
      outfit_type: cleanOutfitType,
      avatar_model: cleanAvatarModel,
      outfit_color: cleanColor,
      pants_color: cleanPantsColor,
      skin_color: skinColor || '#ffeedd',
      fish_count: 0,
      quiz_score: 0,
      study_time: 0,
      active_rod_skin: 'bamboo',
      fish_inventory: {},
      fish_records: {},
      study_points: 0,
      study_tomatoes: 0,
      study_streak: 1,
      study_last_date: null,
      study_unlocked: [],
      custom_decks: [],
      created_at: new Date().toISOString(),
      last_login: new Date().toISOString()
    };

    // 2. Try saving to Supabase Cloud with fast timeout
    if (supabaseEnabled && supabase) {
      try {
        await ensureCloudSchemaProbed();
        const cloudRecord = filterCloudPayload(newUserRecord);
        const sbRes = await withTimeout(
          supabase.from('users').insert([cloudRecord]).select().single(),
          2500
        );
        if (sbRes && sbRes.error) {
          if (sbRes.error.code === '23505' || /duplicate/i.test(sbRes.error.message || '')) {
            throw new Error('Tên đăng nhập này đã có người sử dụng');
          }
          console.warn(`[Supabase] Lỗi ghi người dùng mới [${cleanUsername}]:`, sbRes.error.message);
        } else {
          console.log(`[Supabase] Đăng ký thành công người dùng mới [${cleanUsername}] trên Cloud Database!`);
        }
      } catch (sbErr) {
        if (sbErr.message === 'Tên đăng nhập này đã có người sử dụng') throw sbErr;
        console.warn('[Supabase] Ghi cloud chậm/lỗi, dùng fallback local:', sbErr.message);
      }
    }

    // 3. Keep Local Cache synchronized
    localUsers[cleanUsername] = {
      username: cleanUsername,
      passwordHash: passwordHash,
      salt: salt,
      displayName: cleanDisplayName,
      color: cleanColor,
      accessory: cleanAccessory,
      gender: cleanGender,
      lastRoom: 'study-room-1',
      lastSpace: 'study',
      rooms: {
        island: null,
        study: null
      },
      hairStyle: cleanHairStyle,
      hairColor: hairColor || '#2c2420',
      outfitType: cleanOutfitType,
      species: cleanSpecies,
      avatarModel: cleanAvatarModel,
      outfitColor: cleanColor,
      pantsColor: cleanPantsColor,
      skinColor: skinColor || '#ffeedd',
      fishCount: 0,
      quizScore: 0,
      studyTimeMinutes: 0,
      activeRodSkin: 'bamboo',
      fishInventory: {},
      fishRecords: {},
      studyPoints: 0,
      studyTomatoes: 0,
      studyStreak: 1,
      studyLastDate: null,
      studyUnlocked: [],
      customDecks: [],
      createdAt: newUserRecord.created_at,
      lastLogin: newUserRecord.last_login
    };
    saveLocalDatabase();

    return formatUserPayload(localUsers[cleanUsername], { includeToken: true });
  } finally {
    pendingRegistrations.delete(cleanUsername);
  }
}

/**
 * Login user (Verifies against Supabase Cloud, falls back to Local Cache)
 */
export async function loginUser({ username, password }) {
  const cleanUsername = (username || '').trim().toLowerCase();
  if (!isSafeUserKey(cleanUsername) || typeof password !== 'string' || !password || password.length > MAX_PASSWORD_LENGTH) {
    throw new Error('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu hợp lệ');
  }

  // Check Admin Master Credentials (preserve real DB profile if admin username also has saved account)
  const admin = getAdminCredentials();
  let user = await fetchUserRecord(cleanUsername);

  if (cleanUsername === admin.username) {
    if (!verifyAdminPassword(password)) {
      throw new Error('Tài khoản hoặc mật khẩu không chính xác');
    }
    if (!user) {
      return buildFallbackAdminPayload(admin, { includeToken: true });
    }
  } else {
    if (!user) {
      throw new Error('Tài khoản hoặc mật khẩu không chính xác');
    }
    if (!user.salt || !user.passwordHash) {
      throw new Error('Dữ liệu xác thực đang đồng bộ từ máy chủ, vui lòng thử lại sau giây lát');
    }

    const pwCheck = await verifyPasswordAsync(password, user.salt, user.passwordHash);
    if (!pwCheck.valid) {
      throw new Error('Tài khoản hoặc mật khẩu không chính xác');
    }

    // Seamlessly upgrade legacy 1000-iteration hash to 100k iterations on login
    if (pwCheck.needsUpgrade) {
      user.passwordHash = await hashPasswordAsync(password, user.salt, PBKDF2_ITERATIONS);
      if (supabaseEnabled && supabase) {
        supabase
          .from('users')
          .update({ password_hash: user.passwordHash })
          .eq('username', cleanUsername)
          .then(() => {})
          .catch(() => {});
      }
    }
  }

  // Ensure rooms dictionary exists
  if (!user.rooms) {
    user.rooms = { island: null, study: null };
  }
  // Normalize legacy 'private:roomCode:space' or 'chill-' lastRoom strings
  if (user.lastRoom && (user.lastRoom.includes('private:') || user.lastRoom.includes('chill-'))) {
    const parts = user.lastRoom.split(':');
    const code = parts.length >= 2 ? parts[1] : user.lastRoom;
    const sp = (parts.length >= 3 && ['island', 'study'].includes(parts[2])) ? parts[2] : (user.lastSpace || 'study');
    user.lastRoom = code;
    if (!user.rooms[sp]) user.rooms[sp] = code;
  }

  // Update last login (fire and forget to cloud)
  const now = new Date().toISOString();
  if (supabaseEnabled && supabase) {
    supabase
      .from('users')
      .update({ last_login: now })
      .eq('username', cleanUsername)
      .then(() => {})
      .catch(() => {});
  }

  // Sync cloud record into local cache so room management always finds the user
  if (!localUsers[cleanUsername]) {
    localUsers[cleanUsername] = { ...user, lastLogin: now };
  } else {
    localUsers[cleanUsername] = { ...localUsers[cleanUsername], ...user, lastLogin: now };
  }
  saveLocalDatabase();

  return formatUserPayload(localUsers[cleanUsername], { includeToken: true });
}

/**
 * Update user customization / profile
 */
export async function updateUserProfile(username, {
  displayName, color, accessory, gender, species, lastRoom, lastSpace, fishCount, quizScore,
  hairStyle, hairColor, outfitType, avatarModel, outfitColor, pantsColor, skinColor, rooms,
  activeRodSkin, fishInventory, fishRecords, studyPoints, studyTomatoes, studyStreak, studyLastDate, studyUnlocked, customDecks
}) {
  const cleanUsername = (username || '').trim().toLowerCase();
  if (!cleanUsername) return null;

  const updates = {};
  const cloudUpdates = {};

  if (displayName !== undefined && displayName.trim()) {
    updates.displayName = displayName.trim();
    cloudUpdates.display_name = displayName.trim();
  }
  if (color) {
    updates.color = color;
    cloudUpdates.color = color;
  }
  if (accessory) {
    updates.accessory = accessory;
    cloudUpdates.accessory = accessory;
  }
  if (gender) {
    updates.gender = gender;
    cloudUpdates.gender = gender;
  }
  if (lastRoom) {
    updates.lastRoom = lastRoom;
    cloudUpdates.last_room = lastRoom;
  }
  if (lastSpace) {
    updates.lastSpace = lastSpace;
    cloudUpdates.last_space = lastSpace;
  }
  if (species) {
    updates.species = species;
    cloudUpdates.species = species;
    if (!outfitType) {
      updates.outfitType = species;
      cloudUpdates.outfit_type = species;
    }
  }
  if (hairStyle) {
    updates.hairStyle = hairStyle;
    cloudUpdates.hair_style = hairStyle;
  }
  if (hairColor) {
    updates.hairColor = hairColor;
    cloudUpdates.hair_color = hairColor;
  }
  if (outfitType) {
    updates.outfitType = outfitType;
    if (!species) {
      updates.species = outfitType;
      cloudUpdates.species = outfitType;
    }
    cloudUpdates.outfit_type = outfitType;
  }
  if (avatarModel) {
    updates.avatarModel = avatarModel;
    cloudUpdates.avatar_model = avatarModel;
  } else if (outfitType || species) {
    updates.avatarModel = outfitType || species;
    cloudUpdates.avatar_model = outfitType || species;
  }
  if (outfitColor) {
    updates.outfitColor = outfitColor;
    cloudUpdates.outfit_color = outfitColor;
  }
  if (pantsColor) {
    updates.pantsColor = pantsColor;
    cloudUpdates.pants_color = pantsColor;
  }
  if (skinColor) {
    updates.skinColor = skinColor;
    cloudUpdates.skin_color = skinColor;
  }
  if (rooms && typeof rooms === 'object') {
    updates.rooms = rooms;
    cloudUpdates.rooms = rooms;
  }

  if (fishInventory && typeof fishInventory === 'object' && !Array.isArray(fishInventory)) {
    updates.fishInventory = fishInventory;
    cloudUpdates.fish_inventory = fishInventory;
    if (fishCount === undefined) {
      const computedCount = Object.values(fishInventory).reduce((sum, item) => sum + (item?.count || 0), 0);
      updates.fishCount = computedCount;
      cloudUpdates.fish_count = computedCount;
    }
  }
  if (fishRecords && typeof fishRecords === 'object' && !Array.isArray(fishRecords)) {
    updates.fishRecords = fishRecords;
    cloudUpdates.fish_records = fishRecords;
  }
  if (fishCount !== undefined) {
    updates.fishCount = fishCount;
    cloudUpdates.fish_count = fishCount;
  }
  if (quizScore !== undefined) {
    updates.quizScore = quizScore;
    cloudUpdates.quiz_score = quizScore;
  }
  if (activeRodSkin) {
    updates.activeRodSkin = activeRodSkin;
    cloudUpdates.active_rod_skin = activeRodSkin;
  }
  if (studyPoints !== undefined) {
    updates.studyPoints = studyPoints;
    cloudUpdates.study_points = studyPoints;
  }
  if (studyTomatoes !== undefined) {
    updates.studyTomatoes = studyTomatoes;
    cloudUpdates.study_tomatoes = studyTomatoes;
  }
  if (studyStreak !== undefined) {
    updates.studyStreak = studyStreak;
    cloudUpdates.study_streak = studyStreak;
  }
  if (studyLastDate !== undefined) {
    updates.studyLastDate = studyLastDate;
    cloudUpdates.study_last_date = studyLastDate;
  }
  if (Array.isArray(studyUnlocked)) {
    updates.studyUnlocked = studyUnlocked;
    cloudUpdates.study_unlocked = studyUnlocked;
  }
  if (Array.isArray(customDecks)) {
    updates.customDecks = customDecks;
    cloudUpdates.custom_decks = customDecks;
  }

  // Update Supabase
  if (supabaseEnabled && supabase && Object.keys(cloudUpdates).length > 0) {
    try {
      await ensureCloudSchemaProbed();
      const filteredUpdates = filterCloudPayload(cloudUpdates);
      if (Object.keys(filteredUpdates).length > 0) {
        const updRes = await withTimeout(
          supabase
            .from('users')
            .update(filteredUpdates)
            .eq('username', cleanUsername),
          2500
        );
        if (updRes && updRes.error) {
          console.warn('[Supabase] Lỗi cập nhật profile cloud:', updRes.error.message);
        }
      }
    } catch (e) {
      console.warn('[Supabase] Lỗi cập nhật profile cloud:', e.message);
    }
  }

  // Ensure Supabase-backed user is hydrated into local cache on cold start (including real admin DB row)
  if (!localUsers[cleanUsername]) {
    await getUserByUsername(cleanUsername);
  }
  if (!localUsers[cleanUsername]) {
    const admin = getAdminCredentials();
    if (cleanUsername === admin.username) {
      return {
        username: admin.username,
        displayName: updates.displayName || admin.displayName,
        color: updates.color || admin.color,
        accessory: updates.accessory || admin.accessory,
        gender: updates.gender || 'male',
        species: updates.species || updates.outfitType || 'wizard',
        outfitType: updates.outfitType || updates.species || 'wizard',
        avatarModel: updates.avatarModel || updates.outfitType || updates.species || 'wizard',
        role: 'admin',
        isAdmin: true,
        lastRoom: updates.lastRoom || null,
        lastSpace: updates.lastSpace || 'study',
        rooms: updates.rooms || getUserRooms(admin.username),
        fishCount: 999,
        quizScore: 999,
        authToken: issueAuthToken(admin.username)
      };
    }
  }

  // Update local cache
  if (localUsers[cleanUsername]) {
    Object.assign(localUsers[cleanUsername], updates);
    saveLocalDatabase();
    return formatUserPayload(localUsers[cleanUsername], { includeToken: true });
  }

  return null;
}

/**
 * Get all rooms created by a user (Max 2 rooms: island, study)
 */
export function getUserRooms(username) {
  const cleanUsername = (username || '').trim().toLowerCase();
  if (!isSafeUserKey(cleanUsername)) return { island: null, study: null };

  const user = localUsers[cleanUsername];
  if (!user) return preloadedRoomOwners[cleanUsername] || { island: null, study: null };

  if (!user.rooms) {
    user.rooms = { island: null, study: null };
    saveLocalDatabase();
  }
  return user.rooms;
}

/**
 * Create or assign a personal room for a user (Max 1 room per space: island, study)
 */
export function createUserRoom(username, space, customRoomCode = null) {
  const cleanUsername = (username || '').trim().toLowerCase();
  if (!isSafeUserKey(cleanUsername)) throw new Error('Cần đăng nhập để sở hữu phòng');

  const validSpaces = ['island', 'study'];
  if (!validSpaces.includes(space)) {
    throw new Error('Không gian phòng cá nhân không hợp lệ');
  }
  const validSpace = space;

  // Never insert passwordless stubs into localUsers; use preloadedRoomOwners if cold cache misses
  const cachedUser = localUsers[cleanUsername] || null;
  let roomsRef = cachedUser
    ? (cachedUser.rooms || (cachedUser.rooms = { island: null, study: null }))
    : (preloadedRoomOwners[cleanUsername] || (preloadedRoomOwners[cleanUsername] = { island: null, study: null }));

  let cleanCode = (customRoomCode || '').trim().toLowerCase().replace(/[^a-z0-9\-_]/g, '');

  // Enforce "create once per space": if this space already has an assigned permanent room, do NOT overwrite it!
  if (roomsRef[validSpace]) {
    const existingRoom = roomsRef[validSpace];
    if (cleanCode && cleanCode !== existingRoom) {
      throw new Error(`Bạn đã tạo phòng [${existingRoom}] cho không gian này rồi — mỗi không gian chỉ tạo 1 lần!`);
    }
    return {
      success: true,
      alreadyExists: true,
      space: validSpace,
      roomCode: existingRoom,
      rooms: roomsRef
    };
  }

  // Clean room code & enforce unique ownership across users
  if (cleanCode) {
    const existingOwner = getRoomOwnerUsername(cleanCode);
    if (existingOwner && existingOwner !== cleanUsername) {
      throw new Error('Mã phòng này đã thuộc sở hữu của người khác, vui lòng chọn mã khác');
    }
  } else {
    for (let attempt = 0; attempt < 10; attempt++) {
      const candidate = `${validSpace}-${cleanUsername.slice(0, 6)}-${Math.floor(1000 + Math.random() * 9000)}`;
      const owner = getRoomOwnerUsername(candidate);
      if (!owner || owner === cleanUsername) {
        cleanCode = candidate;
        break;
      }
    }
    if (!cleanCode) {
      cleanCode = `${validSpace}-${cleanUsername.slice(0, 6)}-${Date.now().toString(36).slice(-4)}`;
    }
  }

  // Assign room for this space
  roomsRef[validSpace] = cleanCode;
  if (cachedUser) {
    cachedUser.lastRoom = cleanCode;
    cachedUser.lastSpace = validSpace;
    saveLocalDatabase();
  }

  // Fire-and-forget cloud sync
  if (supabaseEnabled && supabase) {
    ensureCloudSchemaProbed().then(() => {
      const payload = filterCloudPayload({ last_room: cleanCode, last_space: validSpace, rooms: roomsRef });
      if (Object.keys(payload).length === 0) return;
      return supabase.from('users').update(payload).eq('username', cleanUsername);
    }).catch(() => {});
  }

  return {
    success: true,
    space: validSpace,
    roomCode: cleanCode,
    rooms: roomsRef
  };
}

/**
 * Look up which registered username owns a given roomCode (if any)
 */
export function getRoomOwnerUsername(roomCode) {
  const cleanCode = (roomCode || '').trim().toLowerCase();
  if (!cleanCode) return null;
  for (const uname in localUsers) {
    const r = localUsers[uname]?.rooms;
    if (r && (r.island === cleanCode || r.study === cleanCode || r.lounge === cleanCode)) {
      return uname;
    }
  }
  for (const uname in preloadedRoomOwners) {
    const r = preloadedRoomOwners[uname];
    if (r && (r.island === cleanCode || r.study === cleanCode || r.lounge === cleanCode)) {
      return uname;
    }
  }
  return null;
}

/**
 * Get user's default entry room when logging in
 */
export function getUserDefaultRoom(username) {
  const cleanUsername = (username || '').trim().toLowerCase();
  const rooms = getUserRooms(cleanUsername);

  const user = localUsers[cleanUsername];
  const lastSpace = user?.lastSpace;
  
  // 1. If user was last in an active room of theirs:
  if (lastSpace && rooms[lastSpace]) {
    return { space: lastSpace, roomCode: rooms[lastSpace] };
  }
  // 2. Otherwise pick whichever room they have created:
  for (const sp of ['study', 'island', 'lounge']) {
    if (rooms[sp]) {
      return { space: sp, roomCode: rooms[sp] };
    }
  }
  // 3. If they don't have any rooms yet, auto-create their default study room:
  const defaultCode = `study-${cleanUsername.replace(/[^a-z0-9_-]/g, '').slice(0, 6) || 'room'}-${Math.floor(1000 + Math.random() * 9000)}`;
  const created = createUserRoom(cleanUsername, 'study', defaultCode);
  return { space: 'study', roomCode: created.roomCode };
}

/**
 * Record study focus time for a user (accumulates minutes in DB)
 */
export async function recordStudyTime(username, minutes = 1) {
  const cleanUsername = (username || '').trim().toLowerCase();
  const addMins = Math.max(0, parseInt(minutes, 10) || 0);
  if (!cleanUsername || addMins <= 0) return null;

  let curTime = 0;
  let cloudReadOk = false;
  if (localUsers[cleanUsername]) {
    curTime = (localUsers[cleanUsername].studyTimeMinutes || 0) + addMins;
    localUsers[cleanUsername].studyTimeMinutes = curTime;
    saveLocalDatabase();
    cloudReadOk = true;
  } else {
    let cloudPrev = 0;
    if (supabaseEnabled && supabase) {
      try {
        await ensureCloudSchemaProbed();
        if (supportedCloudCols.has('study_time')) {
          const prevRes = await withTimeout(
            supabase
              .from('users')
              .select('study_time')
              .eq('username', cleanUsername)
              .maybeSingle(),
            2500
          );
          if (prevRes && !prevRes.error) {
            cloudPrev = parseInt(prevRes.data?.study_time, 10) || 0;
            cloudReadOk = true;
          }
        }
      } catch (e) {
        // Do not overwrite cloud study_time when read fails/times out
      }
    }
    if (!cloudReadOk) return null;
    curTime = cloudPrev + addMins;
  }

  // Update Supabase
  if (supabaseEnabled && supabase && cloudReadOk) {
    try {
      await ensureCloudSchemaProbed();
      if (supportedCloudCols.has('study_time')) {
        const updRes = await withTimeout(
          supabase
            .from('users')
            .update({ study_time: curTime })
            .eq('username', cleanUsername),
          2500
        );
        if (updRes && updRes.error) {
          console.warn('[Supabase] Lỗi cập nhật study_time:', updRes.error.message);
        }
      }
    } catch (e) {
      console.warn('[Supabase] Lỗi cập nhật study_time:', e.message);
    }
  }

  return curTime;
}

/**
 * Get top ranking students by total focus study time
 */
export async function getStudyLeaderboard(limit = 10) {
  let userList = [];

  // 1. Fetch from Supabase if available
  if (supabaseEnabled && supabase) {
    try {
      await ensureCloudSchemaProbed();
      if (supportedCloudCols.has('study_time')) {
        const res = await withTimeout(
          supabase
            .from('users')
            .select('username, display_name, color, accessory, study_time')
            .order('study_time', { ascending: false })
            .limit(limit),
          2500
        );
        if (res && !res.error && res.data && res.data.length > 0) {
          userList = res.data.map((u, i) => ({
            rank: i + 1,
            username: u.username,
            displayName: u.display_name || u.username,
            color: u.color || '#ffaaa5',
            accessory: u.accessory || 'glasses',
            studyTimeMinutes: u.study_time || 0
          }));
        }
      }
    } catch (e) {
      // fallback
    }
  }

  // 2. Merge / fallback with localUsers
  if (userList.length === 0) {
    userList = Object.values(localUsers).map(u => ({
      username: u.username,
      displayName: u.displayName || u.username,
      color: u.color || '#ffaaa5',
      accessory: u.accessory || 'glasses',
      studyTimeMinutes: u.studyTimeMinutes || 0
    }));
    userList.sort((a, b) => (b.studyTimeMinutes || 0) - (a.studyTimeMinutes || 0));
    userList = userList.slice(0, limit).map((u, i) => ({ ...u, rank: i + 1 }));
  }

  return userList;
}

/**
 * Get user profile by username
 */
export async function getUserByUsername(username) {
  const cleanUsername = (username || '').trim().toLowerCase();
  if (!isSafeUserKey(cleanUsername)) return null;

  const user = await fetchUserRecord(cleanUsername);
  if (user) {
    localUsers[cleanUsername] = user;
    return formatUserPayload(user);
  }

  const admin = getAdminCredentials();
  if (cleanUsername === admin.username) {
    return buildFallbackAdminPayload(admin, { includeToken: false });
  }
  return null;
}
