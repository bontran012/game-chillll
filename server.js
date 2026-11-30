import 'dotenv/config';
import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';
import os from 'os';
import { registerUser, loginUser, updateUserProfile, getUserByUsername, getAdminCredentials, recordStudyTime, getStudyLeaderboard, getUserRooms, createUserRoom, getUserDefaultRoom, getRoomOwnerUsername, verifyAuthToken } from './db.js';
import { RIDDLE_BANK, getRandomRiddle, checkRiddleAnswer } from './riddles.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
  },
  transports: ['websocket', 'polling'],
  perMessageDeflate: false, // Zero compression latency on tiny real-time movement packets!
  pingInterval: 20000,
  pingTimeout: 30000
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
    const {
      username, password, displayName, color, accessory, species,
      gender, hairStyle, hairColor, outfitType, avatarModel, outfitColor, pantsColor, skinColor
    } = req.body;
    const user = await registerUser({
      username, password, displayName, color, accessory, species,
      gender, hairStyle, hairColor, outfitType, avatarModel, outfitColor, pantsColor, skinColor
    });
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

function extractAuthToken(req) {
  const header = req.headers?.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  return req.body?.authToken || req.headers?.['x-auth-token'] || '';
}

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
    const user = await updateUserProfile(username, {
      displayName, color, accessory, gender, species, lastRoom, lastSpace,
      hairStyle, hairColor, outfitType, avatarModel, outfitColor, pantsColor, skinColor, rooms,
      fishCount, quizScore, activeRodSkin, fishInventory,
      studyPoints, studyTomatoes, studyStreak, studyLastDate, studyUnlocked, customDecks
    });
    if (!user) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
    }
    res.json({ success: true, user });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// User Room Management API (Max 3 rooms per user: island, study, lounge)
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
    const rooms = getUserRooms(req.params.username);
    res.json({ success: true, rooms });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Get User Profile (no-store so browser refresh always gets latest rooms/profile)
app.get('/api/me/:username', async (req, res) => {
  res.set('Cache-Control', 'no-store');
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
  if (secret && secret === admin.password) return true;
  const token = extractAuthToken(req);
  return verifyAuthToken(admin.username, token);
}

app.post('/api/admin/stats', (req, res) => {
  if (!isAuthorizedAdmin(req)) {
    return res.status(403).json({ success: false, message: 'Từ chối truy cập: Sai mật khẩu hoặc thiếu quyền admin' });
  }
  res.json({
    success: true,
    onlineCount: Object.keys(players).length,
    hasGeminiKey: Boolean(customGeminiKey),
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

app.post('/api/admin/ai-key', (req, res) => {
  if (!isAuthorizedAdmin(req)) {
    return res.status(403).json({ success: false, message: 'Từ chối truy cập: Sai mật khẩu hoặc thiếu quyền admin' });
  }
  const { apiKey } = req.body || {};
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

let lastUsedGeminiModel = 'gemini-3-flash-preview';

// Helper to call Google Gemini API with Gemini 3.x priority and multi-model fallback
async function callGeminiAPI(promptOrContents, systemInstruction = '', options = {}) {
  const apiKey = (customGeminiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  if (!apiKey) return null;

  let contents;
  if (typeof promptOrContents === 'string') {
    contents = [{ parts: [{ text: promptOrContents }] }];
  } else if (Array.isArray(promptOrContents)) {
    contents = promptOrContents;
  } else {
    return null;
  }

  // Prioritize working fast Gemini 3.x models first (3 Flash Preview -> 3.5 Flash Lite -> fallbacks)
  const candidateModels = [
    'gemini-3-flash-preview',
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash',
    'gemini-3.8-flash',
    'gemini-3.0-flash'
  ];
  for (const model of candidateModels) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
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

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      clearTimeout(timeout);

      if (!res.ok) {
        console.warn(`[Gemini API ${model} Status]`, res.status);
        continue;
      }
      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) {
        lastUsedGeminiModel = model;
        return text;
      }
    } catch (err) {
      console.warn(`[Gemini API ${model} Error]`, err.message);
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

  // Helper to check if any keyword matches cleanly
  const has = (...words) => words.some(w => q.includes(w));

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

  // 10. Tâm lý: mệt mỏi, buồn, chán, mất động lực, burnout, peer pressure
  if (has('met', 'buon', 'chan', 'mat dong luc', 'nan', 'burnout', 'dong trang lua', 'peer pressure', 'ap luc gia dinh', 'khoc')) {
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

  // 15. Học lập trình / CNTT / Toán / Môn chuyên ngành khó
  if (has('lap trinh', 'code', 'cntt', 'it', 'toan cao cap', 'giai tich', 'xac suat', 'mon kho', 'khong hieu bai')) {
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
  const activeKey = (customGeminiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  res.json({
    hasKey: Boolean(activeKey),
    model: lastUsedGeminiModel || 'gemini-3-flash-preview',
    totalRiddles: RIDDLE_BANK.length
  });
});

app.post('/api/ai-config', (req, res) => {
  if (!isAuthorizedAdmin(req)) {
    return res.status(403).json({ success: false, message: 'Từ chối truy cập: Cần quyền quản trị viên' });
  }
  const { apiKey } = req.body || {};
  if (typeof apiKey === 'string') {
    customGeminiKey = apiKey.trim();
  }
  const activeKey = (customGeminiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  res.json({ success: true, hasKey: Boolean(activeKey) });
});

// ==========================================
// DEDICATED AI ACADEMIC ADVISOR ROUTE (DTU)
// ==========================================
app.post('/api/ai-advisor', async (req, res) => {
  try {
    const { message, history = [], username = 'guest' } = req.body;
    const rawMsg = (message || '').trim();
    if (!rawMsg) {
      return res.status(400).json({ success: false, message: 'Nội dung tin nhắn không được để trống' });
    }

    // Format multi-turn conversation history for Gemini API (prevent duplicate trailing user message!)
    const formattedContents = [];
    if (Array.isArray(history) && history.length > 0) {
      const recentTurns = history.slice(-8);
      for (const turn of recentTurns) {
        if (turn && turn.text && (turn.role === 'user' || turn.role === 'model')) {
          formattedContents.push({
            role: turn.role,
            parts: [{ text: turn.text }]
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
      return res.json({ success: true, reply: aiReply, isAI: true, model: lastUsedGeminiModel || 'gemini-3-flash-preview' });
    }

    // 2. Comprehensive Curated Academic & Student Life Advisor Engine
    const fallbackReply = getCuratedAdvisorAdvice(rawMsg, history);
    return res.json({ success: true, reply: fallbackReply, isAI: false, fallback: true });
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
    const { words = [], langMode = 'en-vi' } = req.body;
    if (!Array.isArray(words) || words.length === 0) {
      return res.status(400).json({ success: false, message: 'Danh sách từ vựng không được để trống' });
    }

    const cleanWords = words
      .map(w => String(w).trim())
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
      if (match) {
        return {
          q: `${w} (${match.pos})`,
          ipa: match.ipa,
          a: `${match.meaning}<br><em>Ví dụ: ${match.ex}<br>${match.exVi}</em>`,
          badge: '✨ TỪ VỰNG THÔNG DỤNG',
          author: 'Từ Điển Tích Hợp'
        };
      }
      return {
        q: `${w} (từ vựng)`,
        ipa: '',
        a: `Thuật ngữ / từ vựng cần ghi nhớ trong bài học.<br><em>Ví dụ: Remember to practice ${w} in daily conversations.</em>`,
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
Target mode is "${langMode}" (default English to Vietnamese).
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
          const parsed = JSON.parse(jsonStr);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return {
              cards: parsed.map(item => ({
                q: `${item.word} (${item.pos || 'từ vựng'})`,
                ipa: item.ipa || '',
                a: `${item.meaning}<br><em>Ví dụ: ${item.example}<br>${item.example_vi || ''}</em>`,
                badge: '✨ GOOGLE GEMINI AI',
                author: 'Google AI'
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

// ==========================================
// ROOM HOST MANAGER (Chủ phòng theo roomCode)
// ==========================================
const roomHosts = {}; // roomCode -> { hostSocketId, hostName, ownerUsername }
const roomCreators = {}; // roomCode -> { username, clientId, name }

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
  if (!info) return true;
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

// ==========================================
// BOMB ARENA 3D MULTIPLAYER LOBBY & TEAM MANAGER
// ==========================================
const roomBombLobbies = {}; // roomCode -> { status, mapId, mode, matchSize, seriesRounds, players, joinOrder, waitQueue, activeMatchIds }

function getBombLobby(roomCode) {
  const key = roomCode || 'default';
  if (!roomBombLobbies[key]) {
    roomBombLobbies[key] = {
      status: 'WAITING', // 'WAITING' | 'RUNNING'
      mapId: 'sakura',
      mode: 'team',
      matchSize: 4, // 2 | 4 | 8
      seriesRounds: 3, // 1 | 3
      players: {},
      joinOrder: [],
      waitQueue: [],
      activeMatchIds: []
    };
  }
  return roomBombLobbies[key];
}

function getBombGameHost(roomCode) {
  const lobby = getBombLobby(roomCode);
  lobby.joinOrder = (lobby.joinOrder || []).filter(id => Boolean(lobby.players[id]));
  return resolveGameLobbyHost(roomCode, lobby.players, lobby.joinOrder);
}

function promoteBombWaitQueue(lobby) {
  if (!lobby || lobby.status !== 'WAITING') return;
  lobby.waitQueue = (lobby.waitQueue || []).filter(w => players[w.id] && players[w.id].space === 'bomb_arena');
  const maxPerTeam = Math.max(1, Math.floor(lobby.matchSize / 2));
  while (lobby.waitQueue.length > 0 && Object.keys(lobby.players).length < lobby.matchSize) {
    const next = lobby.waitQueue.shift();
    if (!next || lobby.players[next.id]) continue;
    const counts = getBombTeamCounts(lobby);
    let assignedTeam = null;
    if (counts.red < maxPerTeam && counts.red <= counts.blue) assignedTeam = 'red';
    else if (counts.blue < maxPerTeam) assignedTeam = 'blue';
    else if (counts.red < maxPerTeam) assignedTeam = 'red';
    lobby.players[next.id] = { ...next, team: assignedTeam };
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
  while (Object.keys(lobby.players).length > lobby.matchSize) {
    const overflowId = lobby.joinOrder.pop();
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
  rebalanceBombTeams(lobby);
  promoteBombWaitQueue(lobby);
}

function serializeBombLobby(roomCode) {
  const lobby = getBombLobby(roomCode);
  const islandCount = Object.values(players).filter(x => x.roomCode === roomCode).length || 1;
  const maxPerTeam = Math.max(1, Math.floor(lobby.matchSize / 2));
  const lobbyPlayers = Object.values(lobby.players);
  const hostInfo = getBombGameHost(roomCode);
  return {
    roomCode,
    status: lobby.status || 'WAITING',
    mapId: lobby.mapId,
    mode: lobby.mode,
    matchSize: lobby.matchSize,
    seriesRounds: lobby.seriesRounds || 3,
    maxPerTeam,
    islandCount,
    gameHostId: hostInfo.gameHostId,
    gameHostName: hostInfo.gameHostName,
    gameHostIsRoomHost: hostInfo.isRoomHost,
    players: lobbyPlayers,
    waitQueue: (lobby.waitQueue || []).map(w => ({ id: w.id, name: w.name })),
    activeMatchIds: lobby.activeMatchIds || []
  };
}

function removePlayerFromBombLobbies(socketId) {
  for (const rc in roomBombLobbies) {
    const lobby = roomBombLobbies[rc];
    let changed = false;
    if (lobby.players[socketId]) {
      delete lobby.players[socketId];
      lobby.joinOrder = (lobby.joinOrder || []).filter(id => id !== socketId);
      changed = true;
    }
    if (lobby.waitQueue && lobby.waitQueue.some(w => w.id === socketId)) {
      lobby.waitQueue = lobby.waitQueue.filter(w => w.id !== socketId);
      changed = true;
    }
    if (lobby.activeMatchIds && lobby.activeMatchIds.includes(socketId)) {
      lobby.activeMatchIds = lobby.activeMatchIds.filter(id => id !== socketId);
      if (lobby.status === 'RUNNING' && lobby.activeMatchIds.length === 0) {
        lobby.status = 'WAITING';
        promoteBombWaitQueue(lobby);
      }
      changed = true;
    }
    if (lobby.status === 'WAITING') {
      promoteBombWaitQueue(lobby);
    }
    if (changed) {
      io.to(`private:${rc}:bomb_arena`).emit('bomb-lobby-sync', serializeBombLobby(rc));
    }
  }
}

// Room and Space Configuration Helper (Default rooms eliminated, all rooms are private & owned)
function parseRoomConfig(data = {}, username = null) {
  let roomCode = (data.roomCode || data.room || '').trim().toLowerCase();
  let space = (data.space || 'study').trim().toLowerCase();

  // Strip out any legacy 'chill-hub' or 'public' references
  if (roomCode === 'island' || roomCode === 'study' || roomCode === 'lounge' || roomCode === 'raft_race' || roomCode === 'tower_parkour' || roomCode === 'fishing_tournament' || roomCode === 'bomb_arena') {
    space = roomCode;
    roomCode = '';
  } else if (roomCode === 'chill-hub' || roomCode === 'public') {
    roomCode = '';
  }

  // Ensure valid 3D space
  if (space !== 'island' && space !== 'study' && space !== 'lounge' && space !== 'raft_race' && space !== 'tower_parkour' && space !== 'fishing_tournament' && space !== 'bomb_arena') {
    space = 'study';
  }

  // Mandatory room creation/lookup: No default public rooms allowed!
  if (!roomCode) {
    const u = username || data.username;
    const isPersonalSpace = ['island', 'study', 'lounge'].includes(space);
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
  if (p.focusStartMs) {
    const maxWallSec = Math.max(0, Math.floor((now - p.focusStartMs) / 1000) + 5);
    addSec = Math.min(addSec, maxWallSec);
  }
  p.focusStartMs = p.focusStatus ? now : null;
  if (addSec <= 0) return null;

  const key = (p.username || `guest:${p.name}`).toLowerCase();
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

  const fullMinsNow = Math.floor(prev.totalSeconds / 60);
  const deltaPersistMins = fullMinsNow - prev.persistedMinutes;
  if (p.username && deltaPersistMins > 0) {
    await recordStudyTime(p.username, deltaPersistMins);
    prev.persistedMinutes = fullMinsNow;
  }
  sessionStudyTracker.set(key, prev);

  const leaderboard = await buildLiveStudyLeaderboard();
  io.emit('study-leaderboard-sync', leaderboard);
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

const roomRaftLobbies = {};

function getRaftLobbyState(room) {
  if (!roomRaftLobbies[room]) {
    roomRaftLobbies[room] = {
      status: 'WAITING', // 'WAITING' | 'RUNNING'
      mode: 'solo',
      slots: {},
      participants: {},
      joinOrder: [],
      waitQueue: [],
      activeRaceIds: []
    };
  }
  const lobby = roomRaftLobbies[room];
  for (const k of Object.keys(lobby.slots)) {
    const entry = lobby.slots[k];
    if (!entry || !players[entry.socketId] || players[entry.socketId].room !== room) {
      delete lobby.slots[k];
    }
  }
  for (const id of Object.keys(lobby.participants)) {
    if (!players[id] || players[id].room !== room) {
      delete lobby.participants[id];
    }
  }
  lobby.joinOrder = (lobby.joinOrder || []).filter(id => Boolean(lobby.participants[id]));
  lobby.waitQueue = (lobby.waitQueue || []).filter(w => players[w.id] && players[w.id].room === room);
  lobby.activeRaceIds = (lobby.activeRaceIds || []).filter(id => players[id] && players[id].room === room);
  if (lobby.status === 'RUNNING' && lobby.activeRaceIds.length === 0) {
    lobby.status = 'WAITING';
  }
  return lobby;
}

function serializeRaftLobby(room) {
  const lobby = getRaftLobbyState(room);
  const rc = players[Object.keys(lobby.participants)[0]]?.roomCode || room.split(':')[1] || 'default';
  const hostInfo = resolveGameLobbyHost(rc, lobby.participants, lobby.joinOrder);
  return {
    status: lobby.status || 'WAITING',
    mode: lobby.mode,
    slots: lobby.slots,
    participants: Object.values(lobby.participants),
    waitQueue: lobby.waitQueue,
    activeRaceIds: lobby.activeRaceIds,
    gameHostId: hostInfo.gameHostId,
    gameHostName: hostInfo.gameHostName,
    gameHostIsRoomHost: hostInfo.isRoomHost
  };
}

function releaseRaftSlotIfHolder(socketId, room) {
  if (!room || !roomRaftLobbies[room]) return;
  const lobby = roomRaftLobbies[room];
  let changed = false;
  for (const k of Object.keys(lobby.slots)) {
    if (lobby.slots[k]?.socketId === socketId) {
      delete lobby.slots[k];
      changed = true;
    }
  }
  if (lobby.participants && lobby.participants[socketId]) {
    delete lobby.participants[socketId];
    changed = true;
  }
  if (lobby.joinOrder) {
    lobby.joinOrder = lobby.joinOrder.filter(id => id !== socketId);
  }
  if (lobby.waitQueue && lobby.waitQueue.some(w => w.id === socketId)) {
    lobby.waitQueue = lobby.waitQueue.filter(w => w.id !== socketId);
    changed = true;
  }
  if (lobby.activeRaceIds && lobby.activeRaceIds.includes(socketId)) {
    lobby.activeRaceIds = lobby.activeRaceIds.filter(id => id !== socketId);
    if (lobby.status === 'RUNNING' && lobby.activeRaceIds.length === 0) {
      lobby.status = 'WAITING';
      // Promote waiting players when race ends/empties
      const waitList = lobby.waitQueue.splice(0);
      for (const w of waitList) {
        if (players[w.id] && players[w.id].room === room) {
          lobby.participants[w.id] = { id: w.id, name: w.name };
          if (!lobby.joinOrder.includes(w.id)) lobby.joinOrder.push(w.id);
        }
      }
    }
    changed = true;
  }
  if (Object.keys(lobby.participants || {}).length === 0 && (lobby.waitQueue || []).length === 0 && lobby.status !== 'RUNNING') {
    lobby.mode = 'solo';
    lobby.slots = {};
  }
  if (changed) {
    io.to(room).emit('raft-lobby-sync', serializeRaftLobby(room));
  }
}

// ==========================================
// FISHING TOURNAMENT 3D MULTIPLAYER LOBBY & MATCH MANAGER
// ==========================================
const roomFTLobbies = {}; // roomCode -> { status, durationSec, players, joinOrder, waitQueue, activeMatchIds, endsAt, matchTimer }
const MAX_FT_PLAYERS = 8;

function getFTLobby(roomCode) {
  const key = roomCode || 'default';
  if (!roomFTLobbies[key]) {
    roomFTLobbies[key] = {
      status: 'WAITING', // 'WAITING' | 'RUNNING'
      durationSec: 150,
      players: {}, // [socketId]: { id, name, catches: [] }
      joinOrder: [],
      waitQueue: [], // [{ id, name }]
      activeMatchIds: [],
      endsAt: 0,
      matchTimer: null
    };
  }
  return roomFTLobbies[key];
}

function getFTGameHost(roomCode) {
  const lobby = getFTLobby(roomCode);
  lobby.joinOrder = (lobby.joinOrder || []).filter(id => Boolean(lobby.players[id]));
  return resolveGameLobbyHost(roomCode, lobby.players, lobby.joinOrder);
}

function serializeFTLobby(roomCode) {
  const lobby = getFTLobby(roomCode);
  const hostInfo = getFTGameHost(roomCode);
  const islandCount = Object.values(players).filter(x => x.roomCode === roomCode).length || 1;
  const remainingSec = lobby.status === 'RUNNING' && lobby.endsAt > 0
    ? Math.max(0, Math.ceil((lobby.endsAt - Date.now()) / 1000))
    : lobby.durationSec;
  return {
    roomCode,
    status: lobby.status,
    durationSec: lobby.durationSec,
    remainingSec,
    endsAt: lobby.endsAt,
    islandCount,
    maxPlayers: MAX_FT_PLAYERS,
    gameHostId: hostInfo.gameHostId,
    gameHostName: hostInfo.gameHostName,
    gameHostIsRoomHost: hostInfo.isRoomHost,
    players: Object.values(lobby.players).map(pl => ({ id: pl.id, name: pl.name, catches: pl.catches || [] })),
    waitQueue: (lobby.waitQueue || []).map(w => ({ id: w.id, name: w.name })),
    activeMatchIds: lobby.activeMatchIds || []
  };
}

function promoteFTWaitQueue(lobby, roomCode) {
  if (!lobby || lobby.status !== 'WAITING') return;
  lobby.waitQueue = (lobby.waitQueue || []).filter(w => players[w.id] && players[w.id].space === 'fishing_tournament');
  while (lobby.waitQueue.length > 0 && Object.keys(lobby.players).length < MAX_FT_PLAYERS) {
    const next = lobby.waitQueue.shift();
    if (!next || lobby.players[next.id]) continue;
    lobby.players[next.id] = { id: next.id, name: next.name, catches: [] };
    lobby.joinOrder = lobby.joinOrder || [];
    if (!lobby.joinOrder.includes(next.id)) lobby.joinOrder.push(next.id);
  }
}

function endFTMatch(roomCode, earlyEndedByName = null) {
  const lobby = getFTLobby(roomCode);
  if (lobby.matchTimer) {
    clearTimeout(lobby.matchTimer);
    lobby.matchTimer = null;
  }
  if (lobby.status !== 'RUNNING') return;
  lobby.status = 'WAITING';
  lobby.endsAt = 0;
  const endedPlayers = Object.values(lobby.players).map(pl => ({ id: pl.id, name: pl.name, catches: pl.catches || [] }));
  lobby.activeMatchIds = [];
  for (const id in lobby.players) {
    lobby.players[id].catches = [];
  }
  promoteFTWaitQueue(lobby, roomCode);
  io.to(`private:${roomCode}:fishing_tournament`).emit('ft-match-ended', {
    endedBy: earlyEndedByName,
    players: endedPlayers
  });
  io.to(`private:${roomCode}:fishing_tournament`).emit('ft-lobby-sync', serializeFTLobby(roomCode));
}

function removePlayerFromFTLobbies(socketId) {
  for (const rc in roomFTLobbies) {
    const lobby = roomFTLobbies[rc];
    let changed = false;
    if (lobby.players[socketId]) {
      delete lobby.players[socketId];
      lobby.joinOrder = (lobby.joinOrder || []).filter(id => id !== socketId);
      changed = true;
    }
    if (lobby.waitQueue && lobby.waitQueue.some(w => w.id === socketId)) {
      lobby.waitQueue = lobby.waitQueue.filter(w => w.id !== socketId);
      changed = true;
    }
    if (lobby.activeMatchIds && lobby.activeMatchIds.includes(socketId)) {
      lobby.activeMatchIds = lobby.activeMatchIds.filter(id => id !== socketId);
      if (lobby.status === 'RUNNING' && lobby.activeMatchIds.length === 0) {
        endFTMatch(rc);
        return;
      }
      changed = true;
    }
    if (lobby.status === 'WAITING') {
      promoteFTWaitQueue(lobby, rc);
    }
    if (changed) {
      io.to(`private:${rc}:fishing_tournament`).emit('ft-lobby-sync', serializeFTLobby(rc));
    }
  }
}

io.on('connection', (socket) => {
  let currentRoom = null;

  socket.on('join', (data = {}) => {
    const verifiedUsername = (data.username && verifyAuthToken(data.username, data.authToken))
      ? data.username.trim().toLowerCase()
      : null;
    const roomConfig = parseRoomConfig(data, verifiedUsername);
    const room = roomConfig.channel;
    currentRoom = room;
    socket.join(room);

    // Prevent duplicate characters:
    // If a socket with the same verified username or same clientId already exists, remove it immediately!
    for (const oldId in players) {
      if (oldId !== socket.id) {
        const isSameUser = verifiedUsername && players[oldId].username === verifiedUsername;
        const isSameClient = data.clientId && players[oldId].clientId === data.clientId;
        if (isSameUser || isSameClient) {
          console.log(`[!] Xoá phiên cũ ${oldId} của người chơi "${players[oldId].name}"`);
          const oldRoom = players[oldId].room;
          const oldRoomCode = players[oldId].roomCode;
          releaseTVControlIfHolder(oldId, oldRoom);
          releaseRaftSlotIfHolder(oldId, oldRoom);
          io.sockets.sockets.get(oldId)?.leave(oldRoom);
          socket.to(oldRoom).emit('player-left', { id: oldId, name: players[oldId].name });
          delete players[oldId];
          removePlayerFromBombLobbies(oldId);
          removePlayerFromFTLobbies(oldId);
          if (oldRoomCode && oldRoomCode !== roomConfig.roomCode) {
            broadcastRoomHost(oldRoomCode);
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
      clientId: data.clientId || null,
      username: verifiedUsername,
      name: (data.name || 'Bạn nhỏ').substring(0, 16),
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
      isAtDesk: false,
      isTyping: false,
      micActive: false
    };

    // If registered user (verified via authToken), update last room in database
    if (verifiedUsername) {
      try {
        updateUserProfile(verifiedUsername, {
          displayName: players[socket.id].name,
          color: players[socket.id].color,
          accessory: players[socket.id].accessory,
          gender: players[socket.id].gender,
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
    recordRoomCreator(roomConfig.roomCode, { ...data, username: verifiedUsername }, players[socket.id]);
    const hostInfo = ensureRoomHost(roomConfig.roomCode);
    socket.emit('current-players', {
      self: players[socket.id],
      players: roomPlayers,
      room: room,
      roomCode: roomConfig.roomCode,
      space: roomConfig.space,
      isPrivate: roomConfig.isPrivate,
      hostSocketId: hostInfo?.hostSocketId || socket.id,
      hostName: hostInfo?.hostName || players[socket.id].name
    });
    broadcastRoomHost(roomConfig.roomCode);

    // Sync TV state in room (defaults to standby)
    socket.emit('tv-video-sync', getTVSyncPayload(room));
    // Sync Shared Todo List & Custom Flashcards & Leaderboard
    socket.emit('todo-sync', getRoomTodos(room));
    socket.emit('flashcard-custom-sync', getRoomFlashcards(room));
    buildLiveStudyLeaderboard().then(lb => socket.emit('study-leaderboard-sync', lb));

    // Notify others in room
    socket.to(room).emit('player-joined', players[socket.id]);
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
    if (data.name) p.name = data.name.substring(0, 16);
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
    const movingChanged = (!!data.isMoving !== !!p.isMoving) || (!!data.isSitting !== !!p.isSitting) || (!!data.isJumping !== !!p.isJumping);
    p.x = data.x;
    p.y = data.y;
    p.z = data.z;
    p.rotation = data.rotation;
    p.isMoving = !!data.isMoving;
    p.isSprinting = !!data.isSprinting;
    p.isJumping = !!data.isJumping;
    p.isSitting = !!data.isSitting;
    p.sitStyle = data.sitStyle || null;
    p.sitSpot = data.sitSpot || null;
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
    socket.leave(oldRoom);
    socket.to(oldRoom).emit('player-left', { id: socket.id, name: players[socket.id].name });
    socket.to(oldRoom).emit('webrtc-peer-left', { id: socket.id });
    players[socket.id].micActive = false;
    if (p.space === 'bomb_arena') {
      removePlayerFromBombLobbies(socket.id);
    }
    if (p.space === 'fishing_tournament') {
      removePlayerFromFTLobbies(socket.id);
    }

    players[socket.id].room = newRoom;
    players[socket.id].roomCode = targetConfig.roomCode;
    players[socket.id].space = targetConfig.space;
    players[socket.id].isPrivate = targetConfig.isPrivate;
    if (targetConfig.space !== 'study') {
      players[socket.id].focusStatus = null;
    }
    socket.join(newRoom);

    if (oldRoomCode && oldRoomCode !== targetConfig.roomCode) {
      broadcastRoomHost(oldRoomCode);
    }
    const newHostInfo = ensureRoomHost(targetConfig.roomCode);
    broadcastRoomHost(targetConfig.roomCode);

    // Initial safe spawn coordinates for the 3D space
    let spawnX = 0, spawnZ = 4.3;
    if (targetConfig.space === 'study') {
      spawnX = (Math.random() - 0.5) * 1.6;
      spawnZ = 4.3 + (Math.random() - 0.5) * 0.6;
    } else if (targetConfig.space === 'lounge') {
      spawnX = (Math.random() - 0.5) * 1.6;
      spawnZ = 3.6 + (Math.random() - 0.5) * 0.6;
    } else if (targetConfig.space === 'raft_race') {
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
        roomPlayers[id] = players[id];
      }
    }
    socket.emit('room-switched', {
      room: newRoom,
      roomCode: targetConfig.roomCode,
      space: targetConfig.space,
      isPrivate: targetConfig.isPrivate,
      self: players[socket.id],
      players: roomPlayers,
      hostSocketId: newHostInfo?.hostSocketId || socket.id,
      hostName: newHostInfo?.hostName || players[socket.id].name
    });

    // Sync TV state in new room (defaults to standby)
    socket.emit('tv-video-sync', getTVSyncPayload(newRoom));
    // Sync Shared Todo List & Custom Flashcards
    socket.emit('todo-sync', getRoomTodos(newRoom));
    socket.emit('flashcard-custom-sync', getRoomFlashcards(newRoom));

    socket.to(newRoom).emit('player-joined', players[socket.id]);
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
    if (!players[socket.id] || !data.to || !data.sdp) return;
    io.to(data.to).emit('webrtc-offer', {
      from: socket.id,
      name: players[socket.id].name,
      sdp: data.sdp
    });
  });

  socket.on('webrtc-answer', (data = {}) => {
    if (!players[socket.id] || !data.to || !data.sdp) return;
    io.to(data.to).emit('webrtc-answer', {
      from: socket.id,
      sdp: data.sdp
    });
  });

  socket.on('webrtc-ice', (data = {}) => {
    if (!players[socket.id] || !data.to || !data.candidate) return;
    io.to(data.to).emit('webrtc-ice', {
      from: socket.id,
      candidate: data.candidate
    });
  });

  socket.on('webrtc-voice-leave', () => {
    const p = players[socket.id];
    if (!p) return;
    p.micActive = false;
    socket.to(p.room).emit('webrtc-peer-left', { id: socket.id });
  });

  // Shared Pomodoro Focus Timer Sync (Room Host Only!)
  socket.on('pomodoro-action', (data) => {
    const p = players[socket.id];
    if (!p) return;
    if (!isRoomHost(socket.id)) {
      const hostInfo = ensureRoomHost(p.roomCode);
      socket.emit('room-permission-error', {
        message: `👑 Chỉ Chủ phòng (${hostInfo?.hostName || 'Host'}) mới điều khiển Pomodoro chung của thư viện!`
      });
      return;
    }
    io.to(p.room).emit('pomodoro-sync', {
      action: data.action, // 'start', 'pause', 'reset'
      duration: data.duration || (25 * 60),
      timestamp: Date.now(),
      senderName: p.name
    });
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
    if (state.pendingPermissions && requesterSocketId) {
      delete state.pendingPermissions[requesterSocketId];
    }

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
    const videoId = (data.videoId || '4xDzrJKXOOY').trim();
    const title = (data.title || 'Video YouTube').trim();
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
    const text = (data.text || '').trim();
    if (!text) return;
    const colors = ['#fff3b0', '#cbf3f0', '#ffcbf2', '#e8dff5', '#fde2e4'];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];
    const newTodo = {
      id: 'todo-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
      text: text.slice(0, 100),
      done: false,
      author: players[socket.id].name,
      authorSocketId: socket.id,
      color: data.color || randomColor,
      createdAt: Date.now()
    };
    const list = getRoomTodos(room);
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
    const isAuthor = target.authorSocketId === socket.id || target.author === p.name;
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
    const question = (data.question || '').trim();
    const answer = (data.answer || '').trim();
    if (!question || !answer) return;
    const cards = getRoomFlashcards(room);
    const newCard = {
      id: 'fc-' + Date.now(),
      question: question.slice(0, 150),
      answer: answer.slice(0, 200),
      category: 'custom',
      author: players[socket.id].name
    };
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
    } else {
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

  // Raft Racing Multiplayer Lobby, Capacity, Host Authority, Running-Wait & Tandem Duo Sync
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

  function syncPlayerIntoRaftLobby(socketId) {
    const p = players[socketId];
    if (!p || p.space !== 'raft_race') return null;
    const room = p.room;
    const lobby = getRaftLobbyState(room);
    const maxCap = lobby.mode === 'duo' ? 8 : 4;
    if (!lobby.participants[socketId]) {
      const alreadyQueued = lobby.waitQueue.some(w => w.id === socketId);
      if (lobby.status === 'RUNNING' || Object.keys(lobby.participants).length >= maxCap) {
        if (!alreadyQueued) {
          lobby.waitQueue.push({ id: socketId, name: p.displayName || p.name || 'Người chơi' });
        }
      } else {
        lobby.participants[socketId] = { id: socketId, name: p.displayName || p.name || 'Người chơi' };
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

  socket.on('raft-lobby-get', () => {
    const p = players[socket.id];
    if (!p) return;
    syncPlayerIntoRaftLobby(socket.id);
    const payload = serializeRaftLobby(p.room);
    io.to(p.room).emit('raft-lobby-sync', payload);
    socket.emit('raft-lobby-sync', payload);
  });

  socket.on('raft-team-select', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const room = p.room;
    const lobby = syncPlayerIntoRaftLobby(socket.id) || getRaftLobbyState(room);
    if (lobby.status === 'RUNNING') {
      socket.emit('room-permission-error', {
        message: '⏳ Cuộc đua đang diễn ra! Vui lòng chờ hết trận rồi vào lượt tiếp theo.'
      });
      socket.emit('raft-lobby-sync', serializeRaftLobby(room));
      return;
    }
    if (!lobby.participants[socket.id]) {
      socket.emit('room-permission-error', {
        message: '⏳ Bàn đua hiện đã đủ người — bạn đang ở hàng chờ lượt kế tiếp!'
      });
      socket.emit('raft-lobby-sync', serializeRaftLobby(room));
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
          message: `👑 Chỉ ${hostInfo.isRoomHost ? 'Chủ phòng' : 'Chủ sảnh game'} (${hostInfo.gameHostName}) mới đổi được chế độ Solo / Đôi!`
        });
        socket.emit('raft-lobby-sync', serializeRaftLobby(room));
        return;
      }
      if (!hostInfo.gameHostId || hostInfo.gameHostId === socket.id) {
        finalMode = reqMode;
        lobby.mode = finalMode;
        lobby.slots = {}; // Reset slots cleanly when mode switches
        modeSwitched = true;
        if (finalMode === 'solo') {
          lobby.joinOrder = (lobby.joinOrder || []).filter(id => Boolean(lobby.participants[id]));
          while (Object.keys(lobby.participants).length > 4) {
            const overflowId = lobby.joinOrder.pop();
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
            io.to(room).emit('raft-lobby-sync', serializeRaftLobby(room));
            return;
          }
        }
      }
    }

    const team = ['red', 'blue', 'yellow', 'green'].includes(data.team) ? data.team : 'red';
    const role = (finalMode === 'solo') ? 'solo' : (data.role === 'right' ? 'right' : 'left');
    const slotKey = `${team}:${role}`;

    const existing = lobby.slots[slotKey];
    if (existing && existing.socketId !== socket.id && players[existing.socketId]?.room === room) {
      socket.emit('room-permission-error', {
        message: `🔒 Vị trí này đã có ${existing.name} chọn rồi! Hãy chọn bên còn lại hoặc đội khác.`
      });
      socket.emit('raft-lobby-sync', serializeRaftLobby(room));
      return;
    }

    // Remove player from any previous slot in this room lobby
    for (const k of Object.keys(lobby.slots)) {
      if (lobby.slots[k]?.socketId === socket.id) {
        delete lobby.slots[k];
      }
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
    io.to(room).emit('raft-lobby-sync', serializeRaftLobby(room));
  });

  socket.on('raft-paddle', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const room = p.room;
    const lobby = roomRaftLobbies[room];
    const side = data.side === 'right' ? 'right' : 'left';
    // Enforce Duo role lock on server as well: left role cannot trigger right paddle and vice versa
    if (lobby && lobby.slots) {
      const mySlot = Object.values(lobby.slots).find((s) => s.socketId === socket.id);
      if (mySlot && (mySlot.role === 'left' || mySlot.role === 'right') && mySlot.role !== side) {
        return;
      }
    }
    socket.to(room).emit('raft-paddle-sync', {
      playerId: socket.id,
      team: data.team,
      side
    });
  });

  socket.on('raft-steer', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const room = p.room;
    const lobby = roomRaftLobbies[room];
    const side = data.side === 'right' ? 'right' : 'left';
    if (lobby && lobby.slots) {
      const mySlot = Object.values(lobby.slots).find((s) => s.socketId === socket.id);
      if (mySlot && (mySlot.role === 'left' || mySlot.role === 'right') && mySlot.role !== side) {
        return;
      }
    }
    socket.to(room).emit('raft-steer-sync', {
      playerId: socket.id,
      team: data.team,
      side,
      pressed: !!data.pressed
    });
  });

  socket.on('raft-boat-sync', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    socket.to(p.room).emit('raft-boat-synced', {
      playerId: socket.id,
      team: data.team,
      u: data.u,
      lateral: data.lateral,
      speed: data.speed,
      latVel: data.latVel,
      finished: !!data.finished,
      finishTime: data.finishTime
    });
  });

  socket.on('raft-start-race', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const lobby = getRaftLobbyState(p.room);
    if (lobby.status === 'RUNNING') {
      socket.emit('room-permission-error', {
        message: '⏳ Cuộc đua đang diễn ra! Vui lòng chờ hết trận rồi vào lượt tiếp theo.'
      });
      socket.emit('raft-lobby-sync', serializeRaftLobby(p.room));
      return;
    }
    const rc = p.roomCode || 'default';
    const hostInfo = resolveGameLobbyHost(rc, lobby.participants, lobby.joinOrder);
    if (hostInfo.gameHostId && hostInfo.gameHostId !== socket.id) {
      socket.emit('room-permission-error', {
        message: `👑 Đang chờ ${hostInfo.isRoomHost ? 'Chủ phòng' : 'Chủ sảnh game'} (${hostInfo.gameHostName}) bấm Bắt Đầu!`
      });
      return;
    }

    lobby.status = 'RUNNING';
    const participantIds = Object.keys(lobby.participants);
    lobby.activeRaceIds = participantIds.length > 0 ? participantIds : [socket.id];
    lobby.activeRaceIds.forEach((pid) => {
      const pname = lobby.participants[pid]?.name || players[pid]?.displayName || players[pid]?.name || 'Người chơi';
      assignFreeRaftSlot(lobby, pid, pname);
    });

    const humanTeams = Array.from(new Set(
      Object.values(lobby.slots || {}).map(s => s && s.team).filter(Boolean)
    ));
    const startPayload = {
      ...data,
      starterId: socket.id,
      slots: lobby.slots,
      humanTeams
    };
    lobby.activeRaceIds.forEach((pid) => {
      io.to(pid).emit('raft-race-started', startPayload);
    });
    io.to(p.room).emit('raft-lobby-sync', serializeRaftLobby(p.room));
  });

  socket.on('raft-race-finished', () => {
    const p = players[socket.id];
    if (!p) return;
    const room = p.room;
    const lobby = getRaftLobbyState(room);
    if (lobby.status === 'RUNNING') {
      lobby.activeRaceIds = (lobby.activeRaceIds || []).filter(id => id !== socket.id && Boolean(players[id]) && players[id].room === room);
      if (lobby.activeRaceIds.length === 0) {
        lobby.status = 'WAITING';
        const maxCap = lobby.mode === 'duo' ? 8 : 4;
        while (lobby.waitQueue.length > 0 && Object.keys(lobby.participants).length < maxCap) {
          const next = lobby.waitQueue.shift();
          if (next && players[next.id] && players[next.id].room === room && !lobby.participants[next.id]) {
            lobby.participants[next.id] = { id: next.id, name: next.name };
            if (!lobby.joinOrder.includes(next.id)) lobby.joinOrder.push(next.id);
          }
        }
      }
      io.to(room).emit('raft-lobby-sync', serializeRaftLobby(room));
    }
  });

  // ==========================================
  // FISHING TOURNAMENT 3D MULTIPLAYER LOBBY & MATCH SYNC
  // ==========================================
  socket.on('ft-lobby-join', () => {
    const p = players[socket.id];
    if (!p) return;
    const rc = p.roomCode || 'default';
    const lobby = getFTLobby(rc);
    // Prune anyone who left fishing_tournament
    for (const id of Object.keys(lobby.players)) {
      if (!players[id] || players[id].roomCode !== rc || players[id].space !== 'fishing_tournament') {
        delete lobby.players[id];
      }
    }
    lobby.joinOrder = (lobby.joinOrder || []).filter(id => Boolean(lobby.players[id]));
    lobby.waitQueue = (lobby.waitQueue || []).filter(w => players[w.id] && players[w.id].roomCode === rc && players[w.id].space === 'fishing_tournament');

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
          catches: []
        };
        if (!lobby.joinOrder.includes(socket.id)) lobby.joinOrder.push(socket.id);
      }
    } else {
      lobby.players[socket.id].name = p.name || lobby.players[socket.id].name;
    }

    const payload = serializeFTLobby(rc);
    io.to(`private:${rc}:fishing_tournament`).emit('ft-lobby-sync', payload);
    socket.emit('ft-lobby-sync', payload);
  });

  socket.on('ft-lobby-config', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const rc = p.roomCode || 'default';
    const lobby = getFTLobby(rc);
    if (lobby.status === 'RUNNING') {
      socket.emit('ft-lobby-error', { message: '⏳ Cuộc thi đang diễn ra, không thể đổi cài đặt lúc này!' });
      socket.emit('ft-lobby-sync', serializeFTLobby(rc));
      return;
    }
    const hostInfo = getFTGameHost(rc);
    if (hostInfo.gameHostId && hostInfo.gameHostId !== socket.id) {
      socket.emit('ft-lobby-error', {
        message: `👑 Chỉ ${hostInfo.isRoomHost ? 'Chủ phòng' : 'Chủ sảnh game'} (${hostInfo.gameHostName}) mới có quyền chỉnh thời gian!`
      });
      socket.emit('ft-lobby-sync', serializeFTLobby(rc));
      return;
    }
    const sec = parseInt(data.durationSec, 10);
    if (!isNaN(sec)) {
      lobby.durationSec = Math.max(30, Math.min(1800, sec));
    }
    io.to(`private:${rc}:fishing_tournament`).emit('ft-lobby-sync', serializeFTLobby(rc));
  });

  socket.on('ft-match-start', (data = {}) => {
    const p = players[socket.id];
    if (!p) {
      const fallbackSec = Math.max(30, Math.min(1800, parseInt(data.durationSec, 10) || 150));
      socket.emit('ft-match-started', { durationSec: fallbackSec, players: [], startedBy: 'Bạn' });
      return;
    }
    const rc = p.roomCode || 'default';
    const lobby = getFTLobby(rc);
    if (lobby.status === 'RUNNING') {
      socket.emit('ft-lobby-error', { message: '⏳ Cuộc thi câu cá đang diễn ra! Vui lòng chờ hết giờ.' });
      socket.emit('ft-lobby-sync', serializeFTLobby(rc));
      return;
    }
    const hostInfo = getFTGameHost(rc);
    if (hostInfo.gameHostId && hostInfo.gameHostId !== socket.id) {
      socket.emit('ft-lobby-error', {
        message: `👑 Đang chờ ${hostInfo.isRoomHost ? 'Chủ phòng' : 'Chủ sảnh game'} (${hostInfo.gameHostName}) bấm Bắt Đầu!`
      });
      return;
    }
    if (!lobby.players[socket.id]) {
      socket.emit('ft-lobby-error', { message: '⏳ Bạn đang ở hàng chờ lượt sau!' });
      return;
    }

    const reqSec = parseInt(data.durationSec, 10);
    if (!isNaN(reqSec)) {
      lobby.durationSec = Math.max(30, Math.min(1800, reqSec));
    }
    lobby.status = 'RUNNING';
    lobby.activeMatchIds = Object.keys(lobby.players);
    for (const id in lobby.players) {
      lobby.players[id].catches = [];
    }
    lobby.endsAt = Date.now() + lobby.durationSec * 1000;
    if (lobby.matchTimer) clearTimeout(lobby.matchTimer);
    lobby.matchTimer = setTimeout(() => endFTMatch(rc), lobby.durationSec * 1000 + 800);

    const startPayload = {
      durationSec: lobby.durationSec,
      endsAt: lobby.endsAt,
      startedBy: p.name || 'Chủ sảnh',
      players: Object.values(lobby.players).map(pl => ({ id: pl.id, name: pl.name, catches: [] }))
    };
    lobby.activeMatchIds.forEach((pid) => {
      io.to(pid).emit('ft-match-started', startPayload);
    });
    io.to(`private:${rc}:fishing_tournament`).emit('ft-lobby-sync', serializeFTLobby(rc));
  });

  socket.on('ft-player-catch', (data = {}) => {
    const p = players[socket.id];
    if (!p || p.space !== 'fishing_tournament') return;
    const rc = p.roomCode || 'default';
    const lobby = getFTLobby(rc);
    if (lobby.status !== 'RUNNING' || !lobby.players[socket.id]) return;
    if (Array.isArray(data.catches)) {
      lobby.players[socket.id].catches = data.catches.slice(0, 120);
    }
    socket.to(`private:${rc}:fishing_tournament`).emit('ft-remote-catch', {
      id: socket.id,
      name: p.name || 'Cần thủ',
      catches: lobby.players[socket.id].catches,
      latestFish: data.latestFish || null
    });
  });

  socket.on('ft-match-finish', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const rc = p.roomCode || 'default';
    const lobby = getFTLobby(rc);
    if (lobby.status !== 'RUNNING') return;
    const hostInfo = getFTGameHost(rc);
    if (data.early) {
      if (hostInfo.gameHostId && hostInfo.gameHostId !== socket.id) {
        socket.emit('ft-lobby-error', {
          message: `👑 Chỉ ${hostInfo.isRoomHost ? 'Chủ phòng' : 'Chủ sảnh game'} (${hostInfo.gameHostName}) mới kết thúc sớm được!`
        });
        return;
      }
      endFTMatch(rc, p.name || 'Chủ sảnh');
    } else if (Date.now() >= (lobby.endsAt - 1500)) {
      endFTMatch(rc, null);
    }
  });

  // Bomb Arena 3D Multiplayer Lobby, Free Team Picking, Running-Wait, Game Host Fallback & Seeded Match Sync
  socket.on('bomb-lobby-join', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const rc = p.roomCode || 'default';
    const lobby = getBombLobby(rc);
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
          accessory: p.accessory || 'none'
        };
        lobby.joinOrder = lobby.joinOrder || [];
        if (!lobby.joinOrder.includes(socket.id)) lobby.joinOrder.push(socket.id);
      }
    } else {
      lobby.players[socket.id].name = p.name || lobby.players[socket.id].name;
      lobby.players[socket.id].species = p.species || lobby.players[socket.id].species;
    }

    const payload = serializeBombLobby(rc);
    io.to(`private:${rc}:bomb_arena`).emit('bomb-lobby-sync', payload);
    socket.emit('bomb-lobby-sync', payload);
  });

  socket.on('bomb-lobby-config', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const rc = p.roomCode || 'default';
    const lobby = getBombLobby(rc);
    if (lobby.status === 'RUNNING') {
      socket.emit('bomb-lobby-error', { message: '⏳ Trận đấu đang diễn ra, vui lòng chờ hết trận!' });
      socket.emit('bomb-lobby-sync', serializeBombLobby(rc));
      return;
    }
    const hostInfo = getBombGameHost(rc);

    if (hostInfo.gameHostId && hostInfo.gameHostId !== socket.id) {
      socket.emit('bomb-lobby-error', {
        message: `👑 Chỉ ${hostInfo.isRoomHost ? 'Chủ phòng' : 'Chủ sảnh game'} (${hostInfo.gameHostName}) mới có quyền đổi bản đồ & chế độ!`
      });
      socket.emit('bomb-lobby-sync', serializeBombLobby(rc));
      return;
    }

    if (data.mapId && ['sakura', 'desert', 'frost', 'volcano', 'random'].includes(data.mapId)) {
      lobby.mapId = data.mapId;
    }
    if (data.mode && ['solo', 'team'].includes(data.mode)) {
      lobby.mode = data.mode;
      if (lobby.mode === 'team') {
        rebalanceBombTeams(lobby);
      } else {
        for (const id in lobby.players) lobby.players[id].team = null;
      }
    }
    if (data.matchSize === 2 || data.matchSize === 4 || data.matchSize === 8) {
      resizeBombLobbyMatchSize(lobby, data.matchSize);
    }
    if (data.seriesRounds === 1 || data.seriesRounds === 3) {
      lobby.seriesRounds = data.seriesRounds;
    }

    io.to(`private:${rc}:bomb_arena`).emit('bomb-lobby-sync', serializeBombLobby(rc));
  });

  socket.on('bomb-lobby-pick-team', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const rc = p.roomCode || 'default';
    const lobby = getBombLobby(rc);
    if (lobby.status === 'RUNNING') {
      socket.emit('bomb-lobby-error', { message: '⏳ Trận đấu đang diễn ra, vui lòng chờ hết trận!' });
      socket.emit('bomb-lobby-sync', serializeBombLobby(rc));
      return;
    }
    if (!lobby.players[socket.id]) {
      socket.emit('bomb-lobby-error', { message: '⏳ Bàn đấu đã đủ người — bạn đang ở hàng chờ lượt kế tiếp!' });
      socket.emit('bomb-lobby-sync', serializeBombLobby(rc));
      return;
    }

    const targetTeam = data.team === 'blue' ? 'blue' : 'red';
    const maxPerTeam = Math.max(1, Math.floor(lobby.matchSize / 2));

    const me = lobby.players[socket.id];
    if (me.team === targetTeam) {
      socket.emit('bomb-lobby-sync', serializeBombLobby(rc));
      return;
    }

    const counts = getBombTeamCounts(lobby);
    if (counts[targetTeam] >= maxPerTeam) {
      const label = targetTeam === 'red' ? '🔴 Đội Đỏ' : '🔵 Đội Xanh';
      socket.emit('bomb-lobby-error', {
        message: `🔒 ${label} đã đủ slot (${maxPerTeam}/${maxPerTeam})! Hãy chọn đội còn lại nhé.`
      });
      socket.emit('bomb-lobby-sync', serializeBombLobby(rc));
      return;
    }

    me.team = targetTeam;
    io.to(`private:${rc}:bomb_arena`).emit('bomb-lobby-sync', serializeBombLobby(rc));
  });

  socket.on('bomb-match-start', (data = {}) => {
    const p = players[socket.id];
    const allMaps = ['sakura', 'desert', 'frost', 'volcano'];
    const reqMap = (data.mapId && ['sakura', 'desert', 'frost', 'volcano', 'random'].includes(data.mapId)) ? data.mapId : 'sakura';
    const matchSeed = Math.floor(100000 + Math.random() * 899999);

    // Fallback: if player socket reconnected without re-registering yet, still start solo/AI match cleanly!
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

    const rc = p.roomCode || 'default';
    const lobby = getBombLobby(rc);
    if (lobby.status === 'RUNNING' && !data.isNextRound) {
      socket.emit('bomb-lobby-error', { message: '⏳ Trận đấu đang diễn ra! Vui lòng chờ hết trận.' });
      socket.emit('bomb-lobby-sync', serializeBombLobby(rc));
      return;
    }
    const hostInfo = getBombGameHost(rc);

    if (hostInfo.gameHostId && hostInfo.gameHostId !== socket.id) {
      socket.emit('bomb-lobby-error', {
        message: `👑 Đang chờ ${hostInfo.isRoomHost ? 'Chủ phòng' : 'Chủ sảnh game'} (${hostInfo.gameHostName}) bấm Bắt Đầu!`
      });
      return;
    }

    if (data.mapId && ['sakura', 'desert', 'frost', 'volcano', 'random'].includes(data.mapId)) lobby.mapId = data.mapId;
    if (data.mode && ['solo', 'team'].includes(data.mode)) lobby.mode = data.mode;
    if (data.matchSize === 2 || data.matchSize === 4 || data.matchSize === 8) {
      resizeBombLobbyMatchSize(lobby, data.matchSize);
    }
    if (data.seriesRounds === 1 || data.seriesRounds === 3) {
      lobby.seriesRounds = data.seriesRounds;
    }

    lobby.status = 'RUNNING';
    const participantIds = Object.keys(lobby.players);
    lobby.activeMatchIds = participantIds.length > 0 ? participantIds : [socket.id];

    const resolvedMapId = lobby.mapId === 'random'
      ? allMaps[Math.floor(Math.random() * allMaps.length)]
      : lobby.mapId;

    const payload = {
      ...serializeBombLobby(rc),
      mapId: resolvedMapId,
      wasRandomMap: lobby.mapId === 'random',
      isNextRound: !!data.isNextRound,
      roundNumber: data.roundNumber || 1,
      matchSeed,
      startedBy: p.name || 'Chủ sảnh'
    };

    // Deliver start event ONLY to active match participants; spectators in waitQueue receive RUNNING sync
    lobby.activeMatchIds.forEach((pid) => {
      io.to(pid).emit('bomb-match-started', payload);
    });
    io.to(`private:${rc}:bomb_arena`).emit('bomb-lobby-sync', serializeBombLobby(rc));
  });

  socket.on('bomb-match-ended', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const rc = p.roomCode || 'default';
    const lobby = getBombLobby(rc);
    if (lobby.status === 'RUNNING') {
      const hostInfo = getBombGameHost(rc);
      const isHostForce = Boolean(data?.forceReset && (!hostInfo.gameHostId || hostInfo.gameHostId === socket.id));
      lobby.activeMatchIds = (lobby.activeMatchIds || []).filter(id => id !== socket.id && Boolean(players[id]) && players[id].roomCode === rc && players[id].space === 'bomb_arena');
      if (isHostForce || lobby.activeMatchIds.length === 0) {
        lobby.status = 'WAITING';
        lobby.activeMatchIds = [];
        promoteBombWaitQueue(lobby);
      }
      io.to(`private:${rc}:bomb_arena`).emit('bomb-lobby-sync', serializeBombLobby(rc));
    }
  });

  // Ultra-lightweight WebSocket RTT Ping Probe
  socket.on('ping-check', (ts, cb) => {
    if (typeof cb === 'function') cb(ts);
    else socket.emit('pong-check', { ts });
  });

  socket.on('bomb-player-state', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    const payload = {
      id: socket.id,
      x: data.x,
      z: data.z,
      rot: data.rot,
      isMoving: !!data.isMoving
    };
    if (data.reliable) {
      socket.to(p.room).emit('bomb-player-state-sync', payload);
    } else {
      socket.volatile.to(p.room).emit('bomb-player-state-sync', payload);
    }
  });

  socket.on('bomb-place', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    socket.to(p.room).emit('bomb-place-sync', {
      id: socket.id,
      gx: data.gx,
      gz: data.gz,
      serverTs: Date.now()
    });
  });

  socket.on('bomb-action', (data = {}) => {
    const p = players[socket.id];
    if (!p) return;
    socket.to(p.room).emit('bomb-action-sync', {
      id: socket.id,
      type: data.type,
      gx: data.gx,
      gz: data.gz,
      kdx: data.kdx,
      kdz: data.kdz,
      destX: data.destX,
      destZ: data.destZ,
      targetId: data.targetId,
      lives: data.lives,
      eliminated: data.eliminated,
      killerId: data.killerId,
      shield: data.shield,
      itemType: data.itemType
    });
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
      delete players[socket.id];
      removePlayerFromBombLobbies(socket.id);
      removePlayerFromFTLobbies(socket.id);
      if (oldRoomCode) broadcastRoomHost(oldRoomCode);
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
