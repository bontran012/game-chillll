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

// Supabase Cloud Client
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://tujiaitsqgobcerzjaqp.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || '';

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

// In-memory cache of users for ultra-fast response & offline fallback
let localUsers = {};

function loadLocalDatabase() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, 'utf-8');
      localUsers = JSON.parse(data);
    } else {
      localUsers = {};
      saveLocalDatabase();
    }
  } catch (err) {
    console.error('[DB] Lỗi đọc users.db.json, khởi tạo mới:', err);
    localUsers = {};
  }
}

function saveLocalDatabase() {
  try {
    const tempFile = DB_FILE + '.tmp';
    fs.writeFileSync(tempFile, JSON.stringify(localUsers, null, 2), 'utf-8');
    fs.renameSync(tempFile, DB_FILE);
  } catch (err) {
    console.error('[DB] Lỗi lưu local database:', err);
  }
}

loadLocalDatabase();

// Password hashing utility with PBKDF2
function hashPassword(password, salt) {
  return crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
}

/**
 * Register a new user (Writes to Supabase + Local Backup Cache)
 */
export async function registerUser({ username, password, displayName, color, accessory }) {
  const cleanUsername = (username || '').trim().toLowerCase();
  const cleanDisplayName = (displayName || cleanUsername).trim();
  const cleanColor = color || '#ffaaa5';
  const cleanAccessory = accessory || 'sprout';

  if (!cleanUsername || cleanUsername.length < 3) {
    throw new Error('Tên đăng nhập phải có ít nhất 3 ký tự');
  }
  if (!password || password.length < 4) {
    throw new Error('Mật khẩu phải có ít nhất 4 ký tự');
  }

  // 1. Check if user already exists
  const existingUser = await getUserByUsername(cleanUsername);
  if (existingUser) {
    throw new Error('Tên đăng nhập này đã có người sử dụng');
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(password, salt);

  const newUserRecord = {
    username: cleanUsername,
    password_hash: passwordHash,
    salt: salt,
    display_name: cleanDisplayName,
    color: cleanColor,
    accessory: cleanAccessory,
    last_room: 'chill-hub',
    fish_count: 0,
    quiz_score: 0,
    created_at: new Date().toISOString(),
    last_login: new Date().toISOString()
  };

  // 2. Try saving to Supabase Cloud
  if (supabaseEnabled && supabase) {
    try {
      const { data, error } = await supabase
        .from('users')
        .insert([newUserRecord])
        .select()
        .single();

      if (error) {
        console.warn('[Supabase] Lỗi insert vào Supabase (chuyển fallback local):', error.message);
      } else {
        console.log(`[Supabase] Đăng ký thành công người dùng mới [${cleanUsername}] trên Cloud Database!`);
      }
    } catch (sbErr) {
      console.warn('[Supabase] Exception ghi cloud:', sbErr.message);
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
    lastRoom: 'chill-hub',
    fishCount: 0,
    quizScore: 0,
    createdAt: newUserRecord.created_at,
    lastLogin: newUserRecord.last_login
  };
  saveLocalDatabase();

  return {
    username: cleanUsername,
    displayName: cleanDisplayName,
    color: cleanColor,
    accessory: cleanAccessory,
    lastRoom: 'chill-hub'
  };
}

/**
 * Login user (Verifies against Supabase Cloud, falls back to Local Cache)
 */
export async function loginUser({ username, password }) {
  const cleanUsername = (username || '').trim().toLowerCase();
  if (!cleanUsername || !password) {
    throw new Error('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu');
  }

  let user = null;

  // 1. Try fetching from Supabase
  if (supabaseEnabled && supabase) {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('username', cleanUsername)
        .maybeSingle();

      if (!error && data) {
        user = {
          username: data.username,
          passwordHash: data.password_hash,
          salt: data.salt,
          displayName: data.display_name,
          color: data.color,
          accessory: data.accessory,
          lastRoom: data.last_room,
          fishCount: data.fish_count || 0,
          quizScore: data.quiz_score || 0
        };
      }
    } catch (sbErr) {
      console.warn('[Supabase] Lỗi đọc cloud login:', sbErr.message);
    }
  }

  // Fallback to local cache if not found on cloud
  if (!user) {
    user = localUsers[cleanUsername];
  }

  if (!user) {
    throw new Error('Tài khoản hoặc mật khẩu không chính xác');
  }

  const hash = hashPassword(password, user.salt);
  if (hash !== user.passwordHash) {
    throw new Error('Tài khoản hoặc mật khẩu không chính xác');
  }

  // Update last login
  const now = new Date().toISOString();
  if (supabaseEnabled && supabase) {
    try {
      await supabase
        .from('users')
        .update({ last_login: now })
        .eq('username', cleanUsername);
    } catch (_) {}
  }

  if (localUsers[cleanUsername]) {
    localUsers[cleanUsername].lastLogin = now;
    saveLocalDatabase();
  }

  return {
    username: user.username,
    displayName: user.displayName,
    color: user.color,
    accessory: user.accessory,
    lastRoom: user.lastRoom
  };
}

/**
 * Update user customization / profile
 */
export async function updateUserProfile(username, { displayName, color, accessory, lastRoom, fishCount, quizScore }) {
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
  if (lastRoom) {
    updates.lastRoom = lastRoom;
    cloudUpdates.last_room = lastRoom;
  }
  if (fishCount !== undefined) {
    updates.fishCount = fishCount;
    cloudUpdates.fish_count = fishCount;
  }
  if (quizScore !== undefined) {
    updates.quizScore = quizScore;
    cloudUpdates.quiz_score = quizScore;
  }

  // Update Supabase
  if (supabaseEnabled && supabase && Object.keys(cloudUpdates).length > 0) {
    try {
      await supabase
        .from('users')
        .update(cloudUpdates)
        .eq('username', cleanUsername);
    } catch (e) {
      console.warn('[Supabase] Lỗi cập nhật profile cloud:', e.message);
    }
  }

  // Update local cache
  if (localUsers[cleanUsername]) {
    Object.assign(localUsers[cleanUsername], updates);
    saveLocalDatabase();
    return {
      username: cleanUsername,
      displayName: localUsers[cleanUsername].displayName,
      color: localUsers[cleanUsername].color,
      accessory: localUsers[cleanUsername].accessory,
      lastRoom: localUsers[cleanUsername].lastRoom
    };
  }

  return null;
}

/**
 * Get user profile by username
 */
export async function getUserByUsername(username) {
  const cleanUsername = (username || '').trim().toLowerCase();
  if (!cleanUsername) return null;

  // 1. Try Supabase
  if (supabaseEnabled && supabase) {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('username, display_name, color, accessory, last_room, fish_count, quiz_score')
        .eq('username', cleanUsername)
        .maybeSingle();

      if (!error && data) {
        return {
          username: data.username,
          displayName: data.display_name,
          color: data.color,
          accessory: data.accessory,
          lastRoom: data.last_room,
          fishCount: data.fish_count || 0,
          quizScore: data.quiz_score || 0
        };
      }
    } catch (e) {
      // Ignore cloud error and fall to local
    }
  }

  // 2. Fallback to local
  const local = localUsers[cleanUsername];
  if (!local) return null;
  return {
    username: local.username,
    displayName: local.displayName,
    color: local.color,
    accessory: local.accessory,
    lastRoom: local.lastRoom,
    fishCount: local.fishCount || 0,
    quizScore: local.quizScore || 0
  };
}
