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
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR1amlhaXRzcWdvYmNlcnpqYXFwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUyNDEwMjYsImV4cCI6MjExMDgxNzAyNn0.fBeQXXFPfOqLVOGmYMOnzdneRzV7G6m8K4TaWylDlYU';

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
    password: adminConfig?.password || process.env.ADMIN_PASSWORD || 'AQ.Ab8RN6IY54sdVaUzyzWr0S98H9S_UsLK3wPrvb2BxPqi7z-9jQ',
    displayName: adminConfig?.displayName || '👑 Quản Trị Viên',
    color: adminConfig?.color || '#e74c3c',
    accessory: adminConfig?.accessory || 'crown',
    role: 'admin'
  };
}

// Password hashing utility with PBKDF2
function hashPassword(password, salt) {
  return crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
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

  // 2. Try saving to Supabase Cloud with fast timeout
  if (supabaseEnabled && supabase) {
    try {
      await withTimeout(
        supabase.from('users').insert([newUserRecord]).select().single(),
        2500
      );
      console.log(`[Supabase] Đăng ký thành công người dùng mới [${cleanUsername}] trên Cloud Database!`);
    } catch (sbErr) {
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

  // Check Admin Master Credentials
  const admin = getAdminCredentials();
  if (cleanUsername === admin.username) {
    if (password === admin.password) {
      return {
        username: admin.username,
        displayName: admin.displayName,
        color: admin.color,
        accessory: admin.accessory,
        role: 'admin',
        isAdmin: true,
        lastRoom: 'chill-hub',
        fishCount: 999,
        quizScore: 999
      };
    } else {
      throw new Error('Tài khoản hoặc mật khẩu không chính xác');
    }
  }

  let user = null;

  // 1. Try fetching from Supabase with fast timeout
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
        user = {
          username: res.data.username,
          passwordHash: res.data.password_hash,
          salt: res.data.salt,
          displayName: res.data.display_name,
          color: res.data.color,
          accessory: res.data.accessory,
          lastRoom: res.data.last_room,
          fishCount: res.data.fish_count || 0,
          quizScore: res.data.quiz_score || 0
        };
      }
    } catch (sbErr) {
      console.warn('[Supabase] Đọc cloud chậm/lỗi, dùng fallback local cache:', sbErr.message);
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

  const admin = getAdminCredentials();
  if (cleanUsername === admin.username) {
    return {
      username: admin.username,
      displayName: admin.displayName,
      color: admin.color,
      accessory: admin.accessory,
      role: 'admin',
      isAdmin: true,
      lastRoom: 'chill-hub',
      fishCount: 999,
      quizScore: 999
    };
  }

  // 1. Try Supabase with fast timeout
  if (supabaseEnabled && supabase) {
    try {
      const res = await withTimeout(
        supabase
          .from('users')
          .select('username, display_name, color, accessory, last_room, fish_count, quiz_score')
          .eq('username', cleanUsername)
          .maybeSingle(),
        2500
      );

      if (res && !res.error && res.data) {
        return {
          username: res.data.username,
          displayName: res.data.display_name,
          color: res.data.color,
          accessory: res.data.accessory,
          lastRoom: res.data.last_room,
          fishCount: res.data.fish_count || 0,
          quizScore: res.data.quiz_score || 0
        };
      }
    } catch (e) {
      // Fast fallback to local cache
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
