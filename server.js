import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';
import os from 'os';
import { registerUser, loginUser, updateUserProfile, getUserByUsername } from './db.js';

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
// AI STUDY MENTOR & QUIZ GENERATOR API
// ==========================================
const QUIZ_BANK = [
  {
    category: "🎓 Trí tuệ Duy Tân",
    question: "Đại học Duy Tân (DTU) được thành lập vào năm nào và là trường ĐH tư thục đầu tiên tại miền Trung?",
    options: ["A. Năm 1994", "B. Năm 1997", "C. Năm 2000", "D. Năm 2004"],
    answer: 0,
    explanation: "Đại học Duy Tân được thành lập ngày 11/11/1994 theo Quyết định của Thủ tướng Chính phủ, là trường đại học ngoài công lập đầu tiên của miền Trung!"
  },
  {
    category: "💻 Công nghệ & Khoa học máy tính",
    question: "Giao thức WebSocket (Socket.IO) ưu việt hơn HTTP truyền thống trong ứng dụng thời gian thực ở điểm nào?",
    options: [
      "A. Giữ kết nối hai chiều (Full-duplex) liên tục",
      "B. Chỉ gửi được dữ liệu một chiều từ máy khách",
      "C. Không cần địa chỉ IP máy chủ",
      "D. Tự động mã hóa tệp hình ảnh thành video"
    ],
    answer: 0,
    explanation: "WebSocket duy trì một kênh kết nối hai chiều liên tục (Full-duplex) giữa Client và Server với độ trễ cực thấp, rất lý tưởng cho game nhiều người chơi!"
  },
  {
    category: "📖 Phương pháp Học tập",
    question: "Kỹ thuật Pomodoro chuẩn khuyến nghị chu kỳ học tập tập trung kéo dài bao nhiêu phút trước khi nghỉ ngắn?",
    options: ["A. 15 phút", "B. 25 phút", "C. 45 phút", "D. 60 phút"],
    answer: 1,
    explanation: "Kỹ thuật Pomodoro tiêu chuẩn gồm 25 phút tập trung cao độ (1 Pomodoro), sau đó nghỉ giải lao 5 phút để não bộ tái tạo năng lượng!"
  },
  {
    category: "🌿 Đố vui Thư giãn",
    question: "Trong thế giới đồ họa 3D Three.js của Cozy Campus, đối tượng nào quyết định góc nhìn và khung hình của bạn?",
    options: ["A. PerspectiveCamera", "B. AmbientLight", "C. BoxGeometry", "D. MeshStandardMaterial"],
    answer: 0,
    explanation: "PerspectiveCamera (Camera phối cảnh) mô phỏng mắt nhìn của con người trong không gian 3 chiều, quyết định toàn bộ góc trông của màn hình!"
  },
  {
    category: "💡 Tâm lý & Đời sống Sinh viên",
    question: "Khi đối mặt với deadline dồn dập trong kỳ thi, bước đầu tiên hiệu quả nhất để giải tỏa áp lực là gì?",
    options: [
      "A. Thức trắng đêm uống nước tăng lực",
      "B. Chia nhỏ nhiệm vụ (Ma trận Eisenhower) và ngủ đủ giấc",
      "C. Bỏ qua hoàn toàn bài tập khó",
      "D. Lướt mạng xã hội liên tục 4 tiếng"
    ],
    answer: 1,
    explanation: "Chia nhỏ nhiệm vụ theo mức độ khẩn cấp/quan trọng và duy trì giấc ngủ 6-7 tiếng giúp não bộ minh mẫn, tăng gấp đôi hiệu suất giải quyết bài tập!"
  }
];

app.post('/api/ai-mentor', (req, res) => {
  try {
    const { message, type } = req.body;

    if (type === 'quiz') {
      const randomQuiz = QUIZ_BANK[Math.floor(Math.random() * QUIZ_BANK.length)];
      return res.json({ success: true, quiz: randomQuiz });
    }

    // AI Study Mentor conversational responses
    const userText = (message || '').toLowerCase();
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
      reply = "Chào bạn nhỏ thân mến! Chúc bạn có một buổi học tập và thư giãn thật nhiều niềm vui và cảm hứng tại Cozy Campus 3D!";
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
