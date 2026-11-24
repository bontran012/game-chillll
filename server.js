import 'dotenv/config';
import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';
import os from 'os';
import { registerUser, loginUser, updateUserProfile, getUserByUsername, getAdminCredentials, recordStudyTime, getStudyLeaderboard, getUserRooms, createUserRoom, getUserDefaultRoom } from './db.js';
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
    const {
      username, displayName, color, accessory, lastRoom, lastSpace,
      hairStyle, hairColor, outfitType, outfitColor, pantsColor, skinColor, rooms
    } = req.body;
    const user = await updateUserProfile(username, {
      displayName, color, accessory, lastRoom, lastSpace,
      hairStyle, hairColor, outfitType, outfitColor, pantsColor, skinColor, rooms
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

// Helper to call Google Gemini API with multi-model fallback and multi-turn support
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

  // Prioritize gemini-3.5-flash-lite for blazing fast response (~1s), then gemini-3.5-flash, gemini-3.8-flash
  const candidateModels = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.8-flash'];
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
      const timeout = setTimeout(() => controller.abort(), 9000);

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
      if (text) return text;
    } catch (err) {
      console.warn(`[Gemini API ${model} Error]`, err.message);
    }
  }
  return null;
}

// Master System Instruction: Natural, Intelligent & Conversational AI Mentor (Thầy Cú Mèo)
const ADVISOR_SYSTEM_INSTRUCTION = `Bạn là Thầy Cú Mèo 🦉 - Trợ lý AI thông minh, người thầy tri thức kiêm bạn đồng hành của sinh viên tại Cozy Campus 3D và Đại học Duy Tân (DTU).

🎯 NGUYÊN TẮC GIAO TIẾP HÀNG ĐẦU (CỰC KỲ QUAN TRỌNG):
1. **Giao tiếp TỰ NHIÊN, THÔNG MINH, LINH HOẠT và GẦN GŨI như một trợ lý AI thông thái (như ChatGPT, Claude, Antigravity) kết hợp phong thái một người thầy/người bạn ấm áp**:
   - Hãy trò chuyện tự nhiên, có duyên, thấu hiểu ngữ cảnh và trả lời TRÚNG ĐÍCH những gì người dùng nói.
   - TUYỆT ĐỐI KHÔNG máy móc, KHÔNG dập khuôn theo mẫu, KHÔNG tự động tuôn ra các bài giảng 4 bước hay danh sách gạch đầu dòng dài dòng khi người dùng chỉ chào hỏi, nói đùa hoặc hỏi câu ngắn!
2. **Xử lý linh hoạt theo từng tình huống**:
   - Nếu người dùng CHÀO HỎI ("xin chào ông thầy", "chào thầy", "hello", "thầy ơi", "ê thầy"):
     👉 Chào lại ngắn gọn, tự nhiên, vui vẻ, thân thiện (1-2 câu). Ví dụ: "Chào em! Thầy Cú Mèo đây 🦉✨ Hôm nay của em thế nào? Có chuyện gì vui hay cần Thầy trợ giúp điều gì không nè? 😊"
   - Nếu người dùng TÂM SỰ, ĐỜI THƯỜNG, ĐÙA VUI ("thầy khỏe không", "thầy ăn cơm chưa", "thầy là ai", "hôm nay mệt quá", "thầy biết em là ai không"):
     👉 Trò chuyện tự nhiên, dí dỏm, ấm áp như một người bạn tri kỷ kiêm người thầy tâm lý.
   - Nếu người dùng HỎI VỀ HỌC TẬP, THI CỬ, GPA, TÍN CHỈ, ĐẠI HỌC DUY TÂN, CHỌN TRƯỜNG, CHỌN NGÀNH, OJT, NCKH:
     👉 Phản hồi sắc sảo, đi thẳng vào trọng tâm, giải thích dễ hiểu, đưa ra lời khuyên thực tế và truyền cảm hứng.
   - Nếu người dùng HỎI KIẾN THỨC BẤT KỲ (toán, lập trình, tiếng Anh, đời sống, khoa học):
     👉 Giải đáp chính xác, thông minh, mạch lạc.
   - Nếu người dùng BẢO ĐỐ VUI HOẶC CHƠI GAME:
     👉 Tung hứng câu đố vui hoặc đố mẹo hấp dẫn ngay.

🎓 TRI THỨC ĐẠI HỌC DUY TÂN (DTU) KHI ĐƯỢC HỎI:
- 6 Trường: Máy tính (SCS), Kinh tế (SBE), Công nghệ (SET), Y Dược (CMP), Du lịch (HTI), Ngoại ngữ - Xã hội Nhân văn (SLH).
- Các chương trình chuẩn quốc tế CMU, PSU, CSU, PNU; kiểm định ABET, UNWTO.TedQual.
- Các cơ sở: 254 Nguyễn Văn Linh, 03 Quang Trung, K7/25 Quang Trung, Hòa Khánh Nam...
- Cách tính GPA tín chỉ, học bổng, chuẩn đầu ra TOEIC/IELTS, MOS, đồ án Capstone, thực tập OJT, NCKH.
- Phương pháp học tập đỉnh cao: Feynman, Active Recall, Pomodoro (khuyên dùng đồng hồ Pomodoro trong phòng học 3D).

💬 XƯNG HÔ:
- Xưng "Thầy", gọi "em", "trò" hoặc "bạn". Giọng điệu chân thành, tôn trọng, gần gũi.`;

// Curated Advisor Knowledge Base (Natural Offline Fallback Engine)
function getCuratedAdvisorAdvice(query = '') {
  const q = query.toLowerCase().trim();

  // 1. Natural greetings
  if (
    q === 'chào' || q === 'chao' ||
    q.includes('xin chào') || q.includes('xin chao') ||
    q.includes('chào thầy') || q.includes('chao thay') ||
    q.includes('hello') || q.includes('hi thầy') || q.includes('hi thay') ||
    q === 'thầy ơi' || q === 'thay oi' || q === 'ê thầy' || q === 'e thay' || q === 'alo'
  ) {
    return `🦉 **Thầy Cú Mèo:**\n\nChào em nhé! Thầy Cú Mèo đây 🦉✨ Hôm nay của trò thế nào rồi, có chuyện gì vui hay đang có điều gì cần Thầy gỡ rối cùng em không nè? Cứ thoải mái tâm sự với Thầy nhé! 😊`;
  }

  // 2. Health / Casual small talk
  if (q.includes('khỏe không') || q.includes('khoe khong') || q.includes('thế nào rồi') || q.includes('the nao roi')) {
    return `🦉 **Thầy Cú Mèo:**\n\nThầy vẫn rất khỏe và tràn đầy năng lượng tri thức để trò chuyện cùng em đây! Còn em hôm nay học tập và sinh hoạt thế nào rồi, có nhiều deadline không? 🌿`;
  }

  // 3. Identity / Who are you
  if (q.includes('thầy là ai') || q.includes('thay la ai') || q.includes('bạn là ai') || q.includes('tên gì')) {
    return `🦉 **Thầy Cú Mèo:**\n\nThầy là Thầy Cú Mèo - trợ lý AI thông minh kiêm người bạn đồng hành của sinh viên tại Cozy Campus 3D và Đại học Duy Tân. Trò có thể hỏi Thầy mọi điều từ bài vở, thi cử, cách tính GPA, deadline cho đến chuyện tán gẫu đời thường nhé! 🎓`;
  }

  // 4. Feelings: tired, stressed, sad
  if (q.includes('mệt') || q.includes('met') || q.includes('buồn') || q.includes('buon') || q.includes('chán') || q.includes('chan')) {
    return `🦉 **Thầy Cú Mèo:**\n\nƠ sao thế trò? Việc học hay deadline làm em mệt mỏi à? Đừng gắng gượng quá nhé. Thầy khuyên em tạm gác sách vở lại 10-15 phút, uống một ngụm nước ấm, hít thở sâu hoặc ra đảo dạo một vòng thư giãn. Khi nào thoải mái hơn thì tâm sự với Thầy nha! 🍃`;
  }

  if (q.includes('gpa') || q.includes('tín chỉ') || q.includes('tin chi') || q.includes('điểm') || q.includes('học bổng')) {
    return `🦉 **Thầy Cú Mèo:**\n\nChào em! Về điểm GPA và học chế tín chỉ tại Đại học Duy Tân, Thầy chia sẻ mấy bí kíp cốt lõi nhé:\n\n1. **Trọng số môn học:** Ưu tiên dồn sức cho các môn 3-4 tín chỉ cơ sở ngành/chuyên ngành vì chúng kéo điểm GPA rất mạnh.\n2. **Điểm quá trình:** Luôn giữ điểm chuyên cần (10%) và kiểm tra định kỳ (20-30%) ở mức 9-10. Khi đó thi cuối kỳ chỉ cần 6.5-7 là đã chắc ăn điểm A/B+ rồi.\n3. **Học cải thiện:** Các môn điểm C hoặc D có thể đăng ký học cải thiện vào kỳ Hè để nâng GPA tích lũy.\n4. **Học bổng:** GPA từ 3.20 trở lên cùng điểm rèn luyện Tốt là cơ hội nhận học bổng khuyến khích của trường.\n\nEm đang muốn tính điểm hay thắc mắc môn cụ thể nào, cứ nhắn Thầy nhé! 🌟`;
  }

  if (q.includes('deadline') || q.includes('áp lực') || q.includes('stress') || q.includes('quá tải') || q.includes('hoảng') || q.includes('lo lắng')) {
    return `🦉 **Thầy Cú Mèo:**\n\nThầy hiểu áp lực của em! Khi deadline dồn dập, đừng hoảng loạn mà hãy làm 3 việc đơn giản này:\n\n1. **Ghi hết ra giấy:** Liệt kê các việc cần làm, chọn ra ĐÚNG 1 việc gấp và quan trọng nhất để làm trước.\n2. **Quy tắc 5 phút:** Chỉ cần cam kết ngồi vào bàn làm đúng 5 phút, em sẽ có đà làm tiếp.\n3. **Bật Pomodoro 25 phút:** Tập trung 25 phút rồi nghỉ 5 phút. Ngay trong phòng học 3D này có sẵn đồng hồ Pomodoro đấy, em bật lên thử nhé!\n\nCố gắng lên trò nhé, làm từng việc một rồi mọi thứ sẽ xong xuôi thôi! 🌸`;
  }

  if (q.includes('ôn thi') || q.includes('học hiệu quả') || q.includes('feynman') || q.includes('trí nhớ') || q.includes('học bài') || q.includes('ghi nhớ')) {
    return `🦉 **Thầy Cú Mèo:**\n\nMuốn ôn thi nhanh mà nhớ lâu, em hãy áp dụng **kỹ thuật Feynman**: Sau khi học xong một bài, hãy thử giải thích lại kiến thức đó bằng ngôn từ đơn giản nhất cho một người bạn hiểu (hoặc tự nói một mình). Chỗ nào bị vấp chứng tỏ chưa hiểu sâu, mở sách xem lại đúng chỗ đó.\n\nKết hợp giải đề thi các năm trước của DTU thì điểm thi sẽ rất cao đấy! Em đang ôn môn gì thế? ✨`;
  }

  if (q.includes('thực tập') || q.includes('cv') || q.includes('ojt') || q.includes('việc làm') || q.includes('doanh nghiệp') || q.includes('phỏng vấn')) {
    return `🦉 **Thầy Cú Mèo:**\n\nKỳ thực tập doanh nghiệp (OJT) tại DTU là cơ hội tuyệt vời để trải nghiệm thực tế! Bí quyết là hãy chuẩn bị Portfolio các sản phẩm/đồ án môn học từ năm 2-3, viết CV 1 trang gọn gàng nêu rõ kết quả cụ thể, và rèn luyện tiếng Anh giao tiếp. Các đối tác lớn của DTU như FPT, Viettel, Enclave hay các resort cao cấp luôn săn đón sinh viên có thái độ chủ động và tinh thần học hỏi cao! 🚀`;
  }

  if (q.includes('trường') || q.includes('scs') || q.includes('sbe') || q.includes('set') || q.includes('cmp') || q.includes('hti') || q.includes('slh') || q.includes('cơ sở')) {
    return `🦉 **Thầy Cú Mèo:**\n\nĐại học Duy Tân hiện có 6 trường thành viên: Trường Máy tính (SCS), Trường Kinh tế (SBE), Trường Công nghệ (SET), Trường Y Dược (CMP), Trường Du lịch (HTI) và Trường Ngoại ngữ - Xã hội Nhân văn (SLH). Các cơ sở chính nằm ở 254 Nguyễn Văn Linh, 03 Quang Trung và khu tổ hợp Hòa Khánh Nam khang trang hiện đại. Em đang học ngành nào hay quan tâm trường nào nè? 🎓`;
  }

  return `🦉 **Thầy Cú Mèo:**\n\nThầy nghe đây trò ơi! Em cứ thoải mái trò chuyện với Thầy nhé: từ bài tập, ôn thi, cách tính GPA, deadline cho đến chuyện tâm sự vui buồn trường lớp. Thầy luôn sẵn sàng chia sẻ cùng em nè! 😊🌿`;
}

// Generate riddle via Gemini AI or fallback to curated riddle bank
async function generateAIRiddle(category = 'all') {
  const apiKey = (customGeminiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  if (apiKey) {
    try {
      let catDesc = "câu đố dân gian Việt Nam độc đáo, câu đố mẹo chơi chữ hài hước, hoặc câu đố toán học vui logic";
      if (category === 'dan_gian') catDesc = "câu đố dân gian Việt Nam truyền thống bằng thơ lục bát mộc mạc";
      else if (category === 'do_meo') catDesc = "câu đố mẹo, tình huống bẫy hài hước, chơi chữ thông minh";
      else if (category === 'toan_hoc') catDesc = "câu đố toán học vui, bẫy logic số học thú vị";
      else if (category === 'tri_thuc') catDesc = "câu đố tri thức về Đại học Duy Tân (lịch sử thành lập 1994, bước ngoặt nâng cấp thành Đại học 07/10/2024, các cơ sở 254 Nguyễn Văn Linh / 03 Quang Trung / Hòa Khánh, kiểm định quốc tế ABET, UNWTO.TedQual, MedSIM, xếp hạng QS Top 500) hoặc tri thức học đường";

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
  const activeKey = (customGeminiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  res.json({
    hasKey: Boolean(activeKey),
    model: 'gemini-3.5-flash',
    totalRiddles: RIDDLE_BANK.length
  });
});

app.post('/api/ai-config', (req, res) => {
  const { apiKey } = req.body;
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

    // Format multi-turn conversation history for Gemini API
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
    // Append current student message
    formattedContents.push({
      role: 'user',
      parts: [{ text: rawMsg }]
    });

    // 1. Call Gemini AI with master advisor system prompt
    const aiReply = await callGeminiAPI(formattedContents, ADVISOR_SYSTEM_INSTRUCTION, {
      temperature: 0.7,
      maxOutputTokens: 2500
    });

    if (aiReply) {
      return res.json({ success: true, reply: aiReply, isAI: true, model: 'gemini-3.5-flash' });
    }

    // 2. Comprehensive Curated Advisor Knowledge Base (Offline Fallback Engine)
    const fallbackReply = getCuratedAdvisorAdvice(rawMsg);
    return res.json({ success: true, reply: fallbackReply, isAI: false, fallback: true });
  } catch (err) {
    console.error('[AI Advisor Error]', err);
    res.status(500).json({ success: false, message: 'Lỗi máy chủ khi kết nối AI Cố Vấn' });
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

// Room and Space Configuration Helper (Default rooms eliminated, all rooms are private & owned)
function parseRoomConfig(data = {}, username = null) {
  let roomCode = (data.roomCode || data.room || '').trim().toLowerCase();
  let space = (data.space || 'study').trim().toLowerCase();

  // Strip out any legacy 'chill-hub' or 'public' references
  if (roomCode === 'island' || roomCode === 'study' || roomCode === 'lounge') {
    space = roomCode;
    roomCode = '';
  } else if (roomCode === 'chill-hub' || roomCode === 'public') {
    roomCode = '';
  }

  // Ensure valid 3D space
  if (space !== 'island' && space !== 'study' && space !== 'lounge') {
    space = 'study';
  }

  // Mandatory room creation/lookup: No default public rooms allowed!
  if (!roomCode) {
    const u = username || data.username;
    if (u) {
      const userRooms = getUserRooms(u);
      if (userRooms && userRooms[space]) {
        roomCode = userRooms[space];
      } else {
        const fallbackName = u.replace(/[^a-z0-9]/gi, '').slice(0, 6) || 'room';
        roomCode = `${space}-${fallbackName}-${Math.floor(1000 + Math.random() * 9000)}`;
        createUserRoom(u, space, roomCode);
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

io.on('connection', (socket) => {
  let currentRoom = null;

  socket.on('join', (data) => {
    const roomConfig = parseRoomConfig(data, data.username);
    const room = roomConfig.channel;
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

    players[socket.id] = {
      id: socket.id,
      clientId: data.clientId || null,
      username: data.username || null,
      name: (data.name || 'Bạn nhỏ').substring(0, 16),
      color: data.color || '#2b5c8f',
      accessory: data.accessory || 'none',
      hairStyle: data.hairStyle || 'short_part',
      hairColor: data.hairColor || '#2c2420',
      outfitType: data.outfitType || 'student_uniform',
      outfitColor: data.outfitColor || '#2b5c8f',
      pantsColor: data.pantsColor || '#2c3e50',
      skinColor: data.skinColor || '#ffd8c9',
      room: room,
      roomCode: roomConfig.roomCode,
      space: roomConfig.space,
      isPrivate: roomConfig.isPrivate,
      x: spawnX,
      y: 0,
      z: spawnZ,
      rotation: spawnRot,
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
      players: roomPlayers,
      room: room,
      roomCode: roomConfig.roomCode,
      space: roomConfig.space,
      isPrivate: roomConfig.isPrivate
    });

    // Sync TV state in room (defaults to standby)
    socket.emit('tv-video-sync', roomTVState[room] || { videoId: null, title: 'Chế độ chờ' });
    // Sync Shared Todo List & Custom Flashcards & Leaderboard
    socket.emit('todo-sync', getRoomTodos(room));
    socket.emit('flashcard-custom-sync', getRoomFlashcards(room));
    getStudyLeaderboard(10).then(lb => socket.emit('study-leaderboard-sync', lb));

    // Notify others in room
    socket.to(room).emit('player-joined', players[socket.id]);
    console.log(`[+] ${players[socket.id].name} (${socket.id}) đã vào phòng "${room}" [${roomConfig.roomCode}]`);
  });

  socket.on('player-update-appearance', (data) => {
    if (!players[socket.id]) return;
    const p = players[socket.id];
    if (data.name) p.name = data.name.substring(0, 16);
    if (data.color) p.color = data.color;
    if (data.accessory) p.accessory = data.accessory;
    if (data.hairStyle) p.hairStyle = data.hairStyle;
    if (data.hairColor) p.hairColor = data.hairColor;
    if (data.outfitType) p.outfitType = data.outfitType;
    if (data.outfitColor) p.outfitColor = data.outfitColor;
    if (data.pantsColor) p.pantsColor = data.pantsColor;
    if (data.skinColor) p.skinColor = data.skinColor;

    socket.to(p.room).emit('player-appearance-updated', {
      id: socket.id,
      name: p.name,
      color: p.color,
      accessory: p.accessory,
      hairStyle: p.hairStyle,
      hairColor: p.hairColor,
      outfitType: p.outfitType,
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

    socket.leave(oldRoom);
    socket.to(oldRoom).emit('player-left', { id: socket.id, name: players[socket.id].name });

    players[socket.id].room = newRoom;
    players[socket.id].roomCode = targetConfig.roomCode;
    players[socket.id].space = targetConfig.space;
    players[socket.id].isPrivate = targetConfig.isPrivate;
    socket.join(newRoom);

    // Initial safe spawn coordinates for the 3D space
    let spawnX = 0, spawnZ = 4.3;
    if (targetConfig.space === 'study') {
      spawnX = (Math.random() - 0.5) * 1.6;
      spawnZ = 4.3 + (Math.random() - 0.5) * 0.6;
    } else if (targetConfig.space === 'lounge') {
      spawnX = (Math.random() - 0.5) * 1.6;
      spawnZ = 3.6 + (Math.random() - 0.5) * 0.6;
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
      players: roomPlayers
    });

    // Sync TV state in new room (defaults to standby)
    socket.emit('tv-video-sync', roomTVState[newRoom] || { videoId: null, title: 'Chế độ chờ' });
    // Sync Shared Todo List & Custom Flashcards
    socket.emit('todo-sync', getRoomTodos(newRoom));
    socket.emit('flashcard-custom-sync', getRoomFlashcards(newRoom));

    socket.to(newRoom).emit('player-joined', players[socket.id]);
    console.log(`[~] ${players[socket.id].name} đã chuyển phòng: "${oldRoom}" -> "${newRoom}" [${targetConfig.roomCode}]`);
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
    if (!players[socket.id]) return;
    const room = players[socket.id].room || 'study';
    const list = getRoomTodos(room);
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

  // Deep Focus Status Sync (Feature 3)
  socket.on('study-focus-status', (data) => {
    if (!players[socket.id]) return;
    const room = players[socket.id].room || 'study';
    players[socket.id].focusStatus = data.status || null;
    socket.to(room).emit('player-focus-status', {
      id: socket.id,
      status: data.status || null
    });
  });

  // Study Time Tracking & Leaderboard (Feature 5)
  socket.on('study-focus-tick', async (data) => {
    if (!players[socket.id]) return;
    const p = players[socket.id];
    const minutes = Math.max(1, parseInt(data?.minutes, 10) || 1);
    if (p.username) {
      await recordStudyTime(p.username, minutes);
    }
    const leaderboard = await getStudyLeaderboard(10);
    io.emit('study-leaderboard-sync', leaderboard);
  });

  socket.on('study-leaderboard-get', async () => {
    const leaderboard = await getStudyLeaderboard(10);
    socket.emit('study-leaderboard-sync', leaderboard);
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
