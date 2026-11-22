import 'dotenv/config';
import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';
import os from 'os';
import { registerUser, loginUser, updateUserProfile, getUserByUsername, getAdminCredentials } from './db.js';
import { RIDDLE_BANK, getRandomRiddle, checkRiddleAnswer } from './riddles.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
  },
  pingInterval: 8000,
  pingTimeout: 10000
});

let currentPort = parseInt(process.env.PORT, 10) || 3000;

// Body parser
app.use(express.json());

// Serve static frontend files
app.use(express.static(path.join(__dirname, 'public')));
app.use('/three', express.static(path.join(__dirname, 'node_modules/three')));

// ==========================================
// AUTH & USER DATABASE API ROUTES
// ==========================================

// Register
app.post('/api/register', async (req, res) => {
  try {
    const { username, password, displayName, color, accessory } = req.body;
    const user = await registerUser({ username, password, displayName, color, accessory });
    res.json({ success: true, user });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Login
app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await loginUser({ username, password });
    res.json({ success: true, user });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Update Profile Customization
app.post('/api/update-profile', async (req, res) => {
  try {
    const { username, displayName, color, accessory, lastRoom } = req.body;
    const user = await updateUserProfile(username, { displayName, color, accessory, lastRoom });
    if (!user) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
    }
    res.json({ success: true, user });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Get User Profile
app.get('/api/me/:username', async (req, res) => {
  const user = await getUserByUsername(req.params.username);
  if (!user) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
  }
  res.json({ success: true, user });
});

// ==========================================
// ADMIN CONTROL PANEL API ROUTES
// ==========================================
app.post('/api/admin/stats', (req, res) => {
  const { secret } = req.body;
  const admin = getAdminCredentials();
  if (secret !== admin.password) {
    return res.status(403).json({ success: false, message: 'Từ chối truy cập: Sai mật khẩu admin' });
  }
  res.json({
    success: true,
    onlineCount: players.size,
    hasGeminiKey: Boolean(customGeminiKey),
    totalRiddles: RIDDLE_BANK.length,
    activeRooms: Object.keys(roomTVState)
  });
});

app.post('/api/admin/announcement', (req, res) => {
  const { secret, message } = req.body;
  const admin = getAdminCredentials();
  if (secret !== admin.password) {
    return res.status(403).json({ success: false, message: 'Từ chối truy cập: Sai mật khẩu admin' });
  }
  const cleanMsg = (message || '').trim();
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

app.post('/api/admin/ai-key', (req, res) => {
  const { secret, apiKey } = req.body;
  const admin = getAdminCredentials();
  if (secret !== admin.password) {
    return res.status(403).json({ success: false, message: 'Từ chối truy cập: Sai mật khẩu admin' });
  }
  if (typeof apiKey === 'string') {
    customGeminiKey = apiKey.trim();
  }
  res.json({ success: true, hasKey: Boolean(customGeminiKey) });
});

// ==========================================
// AI STUDY MENTOR & DYNAMIC RIDDLE GENERATOR
// ==========================================
let customGeminiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();

// Track active riddle sessions in chat: username -> { riddle, attempts, startTime }
const activeRiddles = new Map();

// Helper to call Google Gemini API
async function callGeminiAPI(prompt, systemInstruction = '') {
  if (!customGeminiKey) return null;
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${customGeminiKey}`;
    const payload = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.8,
        maxOutputTokens: 1000
      }
    };
    if (systemInstruction) {
      payload.systemInstruction = { parts: [{ text: systemInstruction }] };
    }
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      console.warn('[Gemini API Warning]', res.status);
      return null;
    }
    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || null;
  } catch (err) {
    console.warn('[Gemini API Error]', err.message);
    return null;
  }
}

// Generate riddle via Gemini AI or fallback to curated riddle bank
async function generateAIRiddle(category = 'all') {
  if (customGeminiKey) {
    try {
      let catDesc = "câu đố dân gian Việt Nam độc đáo, câu đố mẹo chơi chữ hài hước, hoặc câu đố toán học vui logic";
      if (category === 'dan_gian') catDesc = "câu đố dân gian Việt Nam truyền thống bằng thơ lục bát mộc mạc";
      else if (category === 'do_meo') catDesc = "câu đố mẹo, tình huống bẫy hài hước, chơi chữ thông minh";
      else if (category === 'toan_hoc') catDesc = "câu đố toán học vui, bẫy logic số học thú vị";
      else if (category === 'tri_thuc') catDesc = "câu đố tri thức bách khoa, học tập hoặc công nghệ thú vị cho sinh viên";

      const prompt = `Bạn là Thầy Cú Mèo Tri Thức - một người thầy thông thái, hóm hỉnh. Hãy tạo đúng 1 câu đố mới lạ, hấp dẫn thuộc thể loại: ${catDesc}.
Bắt buộc trả về đúng cấu trúc JSON sau (không dùng markdown code block, chỉ trả về JSON thuần):
{
  "category": "🎋 Câu Đố Dân Gian",
  "catKey": "${category === 'all' ? 'dan_gian' : category}",
  "question": "Nội dung câu đố...",
  "options": ["A. Lựa chọn 1", "B. Lựa chọn 2", "C. Lựa chọn 3", "D. Lựa chọn 4"],
  "answer": 0,
  "acceptedAnswers": ["từ khóa 1", "từ khóa 2"],
  "explanation": "Lời giải thích hài hước, thông thái của Thầy Cú Mèo",
  "hint": "Gợi ý ngắn gọn giúp người chơi"
}`;

      const aiText = await callGeminiAPI(prompt, "Bạn là Thầy Cú Mèo Tri Thức của Cozy Campus. Bạn chỉ trả lời bằng cú pháp JSON hợp lệ.");
      if (aiText) {
        const cleaned = aiText.replace(/```json/gi, '').replace(/```/g, '').trim();
        const parsed = JSON.parse(cleaned);
        if (parsed.question && Array.isArray(parsed.options) && typeof parsed.answer === 'number') {
          return { ...parsed, isGeneratedByAI: true };
        }
      }
    } catch (e) {
      console.warn('[AI Riddle Parse Error]', e.message);
    }
  }

  // Fallback to rich curated local bank (50+ high quality Vietnamese riddles)
  const localRiddle = getRandomRiddle(category);
  return { ...localRiddle, isGeneratedByAI: false };
}

// API to check or set Gemini API Key dynamically
app.get('/api/ai-config', (req, res) => {
  res.json({
    hasKey: Boolean(customGeminiKey),
    model: 'gemini-1.5-flash',
    totalRiddles: RIDDLE_BANK.length
  });
});

app.post('/api/ai-config', (req, res) => {
  const { apiKey } = req.body;
  if (typeof apiKey === 'string') {
    customGeminiKey = apiKey.trim();
  }
  res.json({ success: true, hasKey: Boolean(customGeminiKey) });
});

app.post('/api/ai-mentor', async (req, res) => {
  try {
    const { message, type, category = 'all', username = 'guest', action } = req.body;

    // 1. Multiple-choice Quiz request
    if (type === 'quiz') {
      const quiz = await generateAIRiddle(category);
      return res.json({ success: true, quiz, hasAI: Boolean(customGeminiKey) });
    }

    // 2. Chat communication with Thầy Cú Mèo
    const rawMsg = (message || '').trim();
    const userText = rawMsg.toLowerCase();
    const userKey = username || 'guest';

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

      // Check if student gives up
      if (userText.includes('chịu') || userText.includes('bỏ cuộc') || userText.includes('thôi thầy') || userText.includes('đáp án là gì')) {
        activeRiddles.delete(userKey);
        const ansText = curRiddle.acceptedAnswers?.[0] || curRiddle.options?.[curRiddle.answer] || 'Đáp án bất ngờ';
        return res.json({
          success: true,
          reply: `🦉 He he, không sao cả! Câu đố này mẹo ghê lắm, đáp án đúng là: **${ansText}**!\n\n💡 *${curRiddle.explanation}*\n\nĐừng nản nhé, cứ nhắn *"Thầy đố tiếp đi"* để thử sức câu khác nha! 🌿`
        });
      }

      // Evaluate student's riddle answer
      const evalResult = checkRiddleAnswer(curRiddle, rawMsg);

      if (evalResult.isCorrect) {
        activeRiddles.delete(userKey);
        const ansText = curRiddle.acceptedAnswers?.[0] || evalResult.matched || 'Đáp án chính xác';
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
          const ansText = curRiddle.acceptedAnswers?.[0] || curRiddle.options?.[curRiddle.answer] || '';
          return res.json({
            success: true,
            reply: `🦉 Tiếc quá, vẫn chưa đúng rồi! Đáp án đúng chính là: **${ansText}**!\n\n💡 *${curRiddle.explanation}*\n\nThất bại là mẹ thành công, cứ bảo *"Thầy đố tiếp đi"* để gỡ điểm nhé! 🌿`,
            isCorrect: false
          });
        }
      }
    }

    // C. General conversation with Thầy Cú Mèo
    if (customGeminiKey) {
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

// In-memory shared Smart TV state per room
const roomTVState = {
  study: { videoId: '5qap5aO4i9A', title: 'Lofi Girl 24/7 - Beats to relax/study to', senderName: 'Hệ thống' },
  lounge: { videoId: 'q2lyc25VAR8', title: 'Ghibli Studio Chill Piano Music', senderName: 'Hệ thống' },
  island: { videoId: 'mPZkdNFkNps', title: 'Tiếng Mưa Rơi Thư Viện (Deep Study Focus)', senderName: 'Hệ thống' },
  'chill-hub': { videoId: '5qap5aO4i9A', title: 'Lofi Girl 24/7 - Beats to relax/study to', senderName: 'Hệ thống' }
};

io.on('connection', (socket) => {
  let currentRoom = null;

  socket.on('join', (data) => {
    const room = (data.room || 'chill-hub').trim().toLowerCase();
    currentRoom = room;
    socket.join(room);

    // Prevent duplicate characters:
    // If a socket with the same username or same clientId already exists, remove it immediately!
    for (const oldId in players) {
      if (oldId !== socket.id) {
        const isSameUser = data.username && players[oldId].username === data.username;
        const isSameClient = data.clientId && players[oldId].clientId === data.clientId;
        if (isSameUser || isSameClient) {
          console.log(`[!] Xoá phiên cũ ${oldId} của người chơi "${players[oldId].name}"`);
          socket.to(players[oldId].room).emit('player-left', { id: oldId, name: players[oldId].name });
          delete players[oldId];
        }
      }
    }

    // Initial player state
    const angle = Math.random() * Math.PI * 2;
    const distance = 2.5 + Math.random() * 2;
    const spawnX = Math.cos(angle) * distance;
    const spawnZ = Math.sin(angle) * distance;

    players[socket.id] = {
      id: socket.id,
      clientId: data.clientId || null,
      username: data.username || null,
      name: (data.name || 'Bạn nhỏ').substring(0, 16),
      color: data.color || '#ffb7b2',
      accessory: data.accessory || 'sprout',
      room: room,
      x: spawnX,
      y: 0,
      z: spawnZ,
      rotation: angle + Math.PI,
      isMoving: false,
      isSitting: false
    };

    // If registered user, update last room in database
    if (data.username) {
      try {
        updateUserProfile(data.username, {
          displayName: players[socket.id].name,
          color: players[socket.id].color,
          accessory: players[socket.id].accessory,
          lastRoom: room
        });
      } catch (e) {
        // Ignore db sync failure on guest
      }
    }

    // Send existing players in this room to the new player
    const roomPlayers = {};
    for (const id in players) {
      if (players[id].room === room && id !== socket.id) {
        roomPlayers[id] = players[id];
      }
    }
    socket.emit('current-players', {
      self: players[socket.id],
      players: roomPlayers
    });

    // Sync TV state in room
    socket.emit('tv-video-sync', roomTVState[room] || roomTVState.study);

    // Notify others in room
    socket.to(room).emit('player-joined', players[socket.id]);
    console.log(`[+] ${players[socket.id].name} (${socket.id}) đã vào phòng "${room}"`);
  });

  socket.on('player-update-appearance', (data) => {
    if (!players[socket.id]) return;
    const p = players[socket.id];
    if (data.name) p.name = data.name.substring(0, 16);
    if (data.color) p.color = data.color;
    if (data.accessory) p.accessory = data.accessory;

    socket.to(p.room).emit('player-appearance-updated', {
      id: socket.id,
      name: p.name,
      color: p.color,
      accessory: p.accessory
    });
  });

  socket.on('player-fish-start', () => {
    if (!players[socket.id]) return;
    socket.to(players[socket.id].room).emit('player-fished-start', { id: socket.id });
  });

  socket.on('player-fish-stop', () => {
    if (!players[socket.id]) return;
    socket.to(players[socket.id].room).emit('player-fished-stop', { id: socket.id });
  });

  socket.on('player-fish-catch', (data) => {
    if (!players[socket.id]) return;
    const p = players[socket.id];
    io.to(p.room).emit('player-fished-catch', {
      id: socket.id,
      name: p.name,
      fishName: data.fishName,
      emoji: data.emoji
    });
  });

  socket.on('player-move', (data) => {
    if (!players[socket.id]) return;
    const p = players[socket.id];
    p.x = data.x;
    p.y = data.y;
    p.z = data.z;
    p.rotation = data.rotation;
    p.isMoving = data.isMoving;
    p.isSitting = data.isSitting;

    socket.to(p.room).emit('player-moved', {
      id: socket.id,
      x: p.x,
      y: p.y,
      z: p.z,
      rotation: p.rotation,
      isMoving: p.isMoving,
      isSitting: p.isSitting
    });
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

  // Switch Room (island, study, lounge)
  socket.on('switch-room', (data) => {
    if (!players[socket.id]) return;
    const oldRoom = players[socket.id].room;
    const newRoom = (data.room || 'island').trim().toLowerCase();
    if (oldRoom === newRoom) return;

    socket.leave(oldRoom);
    socket.to(oldRoom).emit('player-left', { id: socket.id, name: players[socket.id].name });

    players[socket.id].room = newRoom;
    socket.join(newRoom);

    // Initial spawn coordinates for the room
    let spawnX = 0, spawnZ = 0;
    if (newRoom === 'study') {
      spawnX = (Math.random() - 0.5) * 3;
      spawnZ = 2 + Math.random() * 2;
    } else if (newRoom === 'lounge') {
      spawnX = (Math.random() - 0.5) * 4;
      spawnZ = 2 + Math.random() * 2;
    } else {
      const angle = Math.random() * Math.PI * 2;
      const distance = 2.5 + Math.random() * 2;
      spawnX = Math.cos(angle) * distance;
      spawnZ = Math.sin(angle) * distance;
    }
    players[socket.id].x = spawnX;
    players[socket.id].y = 0;
    players[socket.id].z = spawnZ;

    const roomPlayers = {};
    for (const id in players) {
      if (players[id].room === newRoom && id !== socket.id) {
        roomPlayers[id] = players[id];
      }
    }
    socket.emit('room-switched', {
      room: newRoom,
      self: players[socket.id],
      players: roomPlayers
    });

    // Sync TV state in new room
    socket.emit('tv-video-sync', roomTVState[newRoom] || roomTVState.study);

    socket.to(newRoom).emit('player-joined', players[socket.id]);
    console.log(`[~] ${players[socket.id].name} đã chuyển phòng: "${oldRoom}" -> "${newRoom}"`);
  });

  // Voice Chat Status & Audio Stream Broadcast
  socket.on('voice-speaking', (data) => {
    if (!players[socket.id]) return;
    socket.to(players[socket.id].room).emit('player-voice-speaking', {
      id: socket.id,
      isSpeaking: !!data.isSpeaking
    });
  });

  socket.on('voice-audio-chunk', (data) => {
    if (!players[socket.id]) return;
    // Relay raw audio buffer/base64 chunk to other peers in same room
    socket.to(players[socket.id].room).emit('player-voice-chunk', {
      id: socket.id,
      chunk: data.chunk
    });
  });

  // Shared Pomodoro Focus Timer Sync
  socket.on('pomodoro-action', (data) => {
    if (!players[socket.id]) return;
    io.to(players[socket.id].room).emit('pomodoro-sync', {
      action: data.action, // 'start', 'pause', 'reset'
      duration: data.duration || (25 * 60),
      timestamp: Date.now(),
      senderName: players[socket.id].name
    });
  });

  // Shared Smart TV Watch Together Video Sync
  socket.on('tv-change-video', (data) => {
    if (!players[socket.id]) return;
    const room = players[socket.id].room || 'study';
    const videoId = (data.videoId || '5qap5aO4i9A').trim();
    const title = (data.title || 'Video YouTube').trim();
    roomTVState[room] = {
      videoId,
      title,
      senderName: players[socket.id].name,
      updatedAt: Date.now()
    };
    io.to(room).emit('tv-video-sync', roomTVState[room]);
    io.to(room).emit('player-chatted', {
      id: 'system',
      name: '📺 Smart TV',
      message: `${players[socket.id].name} đã chuyển kênh: "${title}"!`,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });
  });

  socket.on('disconnect', () => {
    if (players[socket.id]) {
      const p = players[socket.id];
      socket.to(p.room).emit('player-left', { id: socket.id, name: p.name });
      console.log(`[-] ${p.name} rời phòng`);
      delete players[socket.id];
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
