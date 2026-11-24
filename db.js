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
    last_room: 'study-room-1',
    last_space: 'study',
    rooms: {
      island: null,
      study: null,
      lounge: null
    },
    hair_style: 'short_part',
    hair_color: '#3d2314',
    outfit_type: 'student_uniform',
    outfit_color: '#2b5c8f',
    pants_color: '#2d3748',
    skin_color: '#ffd5c0',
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
    lastRoom: 'study-room-1',
    lastSpace: 'study',
    rooms: {
      island: null,
      study: null,
      lounge: null
    },
    hairStyle: 'short_part',
    hairColor: '#3d2314',
    outfitType: 'student_uniform',
    outfitColor: '#2b5c8f',
    pantsColor: '#2d3748',
    skinColor: '#ffd5c0',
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
    lastRoom: 'study-room-1',
    lastSpace: 'study',
    rooms: localUsers[cleanUsername].rooms,
    hairStyle: 'short_part',
    hairColor: '#3d2314',
    outfitType: 'student_uniform',
    outfitColor: '#2b5c8f',
    pantsColor: '#2d3748',
    skinColor: '#ffd5c0'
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

  // Ensure rooms dictionary exists
  if (!user.rooms) {
    user.rooms = { island: null, study: null, lounge: null };
  }
  // If user has previous private room in lastRoom, infer it
  if (user.lastRoom && user.lastRoom.includes('chill-')) {
    const parts = user.lastRoom.split(':');
    const code = parts.length >= 2 ? parts[1] : user.lastRoom;
    const sp = parts.length >= 3 ? parts[2] : (user.lastSpace || 'study');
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

  if (localUsers[cleanUsername]) {
    localUsers[cleanUsername].lastLogin = now;
    localUsers[cleanUsername].rooms = user.rooms;
    saveLocalDatabase();
  }

  return {
    username: user.username,
    displayName: user.displayName,
    color: user.color || '#ffaaa5',
    accessory: user.accessory || 'glasses',
    lastRoom: user.lastRoom || (user.rooms.study || user.rooms.island || user.rooms.lounge || null),
    lastSpace: user.lastSpace || 'study',
    rooms: user.rooms,
    hairStyle: user.hairStyle || 'short_part',
    hairColor: user.hairColor || '#3d2314',
    outfitType: user.outfitType || 'student_uniform',
    outfitColor: user.outfitColor || '#2b5c8f',
    pantsColor: user.pantsColor || '#2d3748',
    skinColor: user.skinColor || '#ffd5c0'
  };
}

/**
 * Update user customization / profile
 */
export async function updateUserProfile(username, {
  displayName, color, accessory, lastRoom, lastSpace, fishCount, quizScore,
  hairStyle, hairColor, outfitType, outfitColor, pantsColor, skinColor, rooms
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
  if (lastRoom) {
    updates.lastRoom = lastRoom;
    cloudUpdates.last_room = lastRoom;
  }
  if (lastSpace) {
    updates.lastSpace = lastSpace;
  }
  if (hairStyle) updates.hairStyle = hairStyle;
  if (hairColor) updates.hairColor = hairColor;
  if (outfitType) updates.outfitType = outfitType;
  if (outfitColor) updates.outfitColor = outfitColor;
  if (pantsColor) updates.pantsColor = pantsColor;
  if (skinColor) updates.skinColor = skinColor;
  if (rooms && typeof rooms === 'object') updates.rooms = rooms;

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
      lastRoom: localUsers[cleanUsername].lastRoom,
      lastSpace: localUsers[cleanUsername].lastSpace,
      rooms: localUsers[cleanUsername].rooms || { island: null, study: null, lounge: null },
      hairStyle: localUsers[cleanUsername].hairStyle || 'short_part',
      hairColor: localUsers[cleanUsername].hairColor || '#3d2314',
      outfitType: localUsers[cleanUsername].outfitType || 'student_uniform',
      outfitColor: localUsers[cleanUsername].outfitColor || '#2b5c8f',
      pantsColor: localUsers[cleanUsername].pantsColor || '#2d3748',
      skinColor: localUsers[cleanUsername].skinColor || '#ffd5c0'
    };
  }

  return null;
}

/**
 * Get all rooms created by a user (Max 3 rooms: island, study, lounge)
 */
export function getUserRooms(username) {
  const cleanUsername = (username || '').trim().toLowerCase();
  if (!cleanUsername) return { island: null, study: null, lounge: null };

  const user = localUsers[cleanUsername];
  if (!user) return { island: null, study: null, lounge: null };

  if (!user.rooms) {
    user.rooms = { island: null, study: null, lounge: null };
    saveLocalDatabase();
  }
  return user.rooms;
}

/**
 * Create or assign a personal room for a user (Max 1 room per space: island, study, lounge)
 */
export function createUserRoom(username, space, customRoomCode = null) {
  const cleanUsername = (username || '').trim().toLowerCase();
  if (!cleanUsername) throw new Error('Cần đăng nhập để sở hữu phòng');

  const validSpaces = ['island', 'study', 'lounge'];
  const validSpace = validSpaces.includes(space) ? space : 'study';

  const user = localUsers[cleanUsername];
  if (!user) throw new Error('Người dùng không tồn tại');

  if (!user.rooms) {
    user.rooms = { island: null, study: null, lounge: null };
  }

  // Clean room code
  let cleanCode = (customRoomCode || '').trim().toLowerCase().replace(/[^a-z0-9\-_]/g, '');
  if (!cleanCode) {
    cleanCode = `${validSpace}-${cleanUsername.slice(0, 6)}-${Math.floor(1000 + Math.random() * 9000)}`;
  }

  // Assign room for this space
  user.rooms[validSpace] = cleanCode;
  user.lastRoom = cleanCode;
  user.lastSpace = validSpace;
  saveLocalDatabase();

  return {
    success: true,
    space: validSpace,
    roomCode: cleanCode,
    rooms: user.rooms
  };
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
  const defaultCode = `study-${cleanUsername.slice(0, 6) || 'room'}-${Math.floor(1000 + Math.random() * 9000)}`;
  createUserRoom(cleanUsername, 'study', defaultCode);
  return { space: 'study', roomCode: defaultCode };
}

/**
 * Record study focus time for a user (accumulates minutes in DB)
 */
export async function recordStudyTime(username, minutes = 1) {
  const cleanUsername = (username || '').trim().toLowerCase();
  if (!cleanUsername) return null;

  let curTime = 0;
  if (localUsers[cleanUsername]) {
    curTime = (localUsers[cleanUsername].studyTimeMinutes || 0) + minutes;
    localUsers[cleanUsername].studyTimeMinutes = curTime;
    saveLocalDatabase();
  } else {
    curTime = minutes;
  }

  // Update Supabase
  if (supabaseEnabled && supabase) {
    try {
      await supabase
        .from('users')
        .update({ study_time: curTime })
        .eq('username', cleanUsername);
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

  // Ensure at least 3 entries for top 1-3 display
  const defaults = [
    { username: 'bontran012', displayName: 'bon', color: '#ffaaa5', accessory: 'glasses', studyTimeMinutes: 180 },
    { username: 'duytansinhvien', displayName: 'DuyTanSinhVien', color: '#a8e6cf', accessory: 'gradcap', studyTimeMinutes: 120 },
    { username: 'meomeo', displayName: 'Mèo Béo', color: '#ffd32a', accessory: 'lightbulb', studyTimeMinutes: 75 }
  ];

  defaults.forEach(d => {
    if (!userList.some(u => u.username === d.username) && userList.length < 3) {
      userList.push({ ...d, rank: userList.length + 1 });
    }
  });

  return userList;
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
    lastSpace: local.lastSpace || 'study',
    rooms: local.rooms || { island: null, study: null, lounge: null },
    hairStyle: local.hairStyle || 'short_part',
    hairColor: local.hairColor || '#3d2314',
    outfitType: local.outfitType || 'student_uniform',
    outfitColor: local.outfitColor || '#2b5c8f',
    pantsColor: local.pantsColor || '#2d3748',
    skinColor: local.skinColor || '#ffd5c0',
    fishCount: local.fishCount || 0,
    quizScore: local.quizScore || 0
  };
}
