import * as THREE from '/three/build/three.module.js';
import { OrbitControls } from '/three/examples/jsm/controls/OrbitControls.js';
import { CozyCharacter } from './character.js';
import { CozyWorld } from './world.js';
import { cozyAudio } from './audio.js';

function getAccessoryEmoji(acc) {
  switch (acc) {
    case 'none': return '👤';
    case 'glasses': return '👓';
    case 'gradcap': return '🎓';
    case 'lightbulb': return '💡';
    case 'crown': return '👑';
    default: return '👤';
  }
}

const FISH_LOOT = [
  { name: 'Cá Chép Vàng', emoji: '🐟', desc: 'Lấp lánh dưới ánh nắng hồ nước! (+10 Thư giãn tâm hồn)', weight: 30 },
  { name: 'Cá Hề Nemo', emoji: '🐠', desc: 'Chú cá nhỏ xinh với sọc cam trắng! (+15 Vui vẻ)', weight: 25 },
  { name: 'Cá Nóc Phúng Phính', emoji: '🐡', desc: 'Tròn xoe như quả bóng nước! (+12 Đáng yêu)', weight: 15 },
  { name: 'Bạch Tuộc Tí Hon', emoji: '🐙', desc: 'Ngọ nguậy 8 cái vòi dễ thương! (+15 Khám phá)', weight: 12 },
  { name: 'Rùa Nước Mini', emoji: '🐢', desc: 'Bơi lội thong thả ngắm mây trời! (+20 Bình yên)', weight: 8 },
  { name: 'Sao Biển Lấp Lánh', emoji: '⭐', desc: 'Một điều ước may mắn cho bạn! (+25 May mắn)', weight: 5 },
  { name: 'Bức Thư Trong Chai', emoji: '📜', desc: '"Chúc bạn luôn an yên và mỉm cười mỗi ngày!"', weight: 3 },
  { name: 'Viên Ngọc Trai Sáng', emoji: '💎', desc: 'Báu vật lấp lánh dưới đáy hồ xanh! (+30 Hạnh phúc)', weight: 2 }
];

function getRandomLoot() {
  const total = FISH_LOOT.reduce((s, i) => s + i.weight, 0);
  let r = Math.random() * total;
  for (const item of FISH_LOOT) {
    if (r < item.weight) return item;
    r -= item.weight;
  }
  return FISH_LOOT[0];
}

class CozyGame {
  constructor() {
    this.container = document.getElementById('canvas-container');
    this.remotePlayers = new Map();
    this.myPlayer = null;
    this.socket = null;
    this.currentUser = null;
    this.currentRoom = 'island'; // 'island' | 'study' | 'lounge'
    this.currentRoomCode = 'public'; // 'public' | custom room code e.g. 'chill-4821'
    this.isPrivateRoom = false;

    // Movement state
    this.keys = { forward: false, backward: false, left: false, right: false };
    this.clickTarget = null;
    this.moveSpeed = 4.2;
    this.lastSentPos = new THREE.Vector3();
    this.lastSentRot = 0;
    this.sendInterval = 0;
    this.wasOnMushroom = false;

    // Fishing & Inventory State (Giỏ cá & Bộ sưu tập)
    this.isFishing = false;
    this.fishingState = 'IDLE'; // 'IDLE', 'CASTING', 'WAITING', 'NIBBLING', 'BITING', 'REELING', 'CELEBRATING'
    this.fishingTimers = [];
    this.biteTimer = null;
    this.requiredPulls = 2;
    this.currentPulls = 0;
    this.activeBobber = null;
    this.activeFlyingBobber = null;
    this.bobberDip = 0;
    this.bobberBaseY = 0.02;
    this.activeLeapingFish = null;
    this.nearPond = false;

    // Screen shake state for impactful fishing jerks
    this.screenShakeIntensity = 0;
    this.screenShakeDuration = 0;
    this.screenShakeTimer = 0;
    this.fishingLineMesh = null;

    // Load persistent fish inventory
    this.fishInventory = {};
    try {
      const savedInv = localStorage.getItem('cozy_fish_inv');
      if (savedInv) this.fishInventory = JSON.parse(savedInv) || {};
    } catch (e) {}
    this.fishCount = Object.values(this.fishInventory).reduce((sum, item) => sum + (item.count || 0), 0);

    // Voice Chat State
    this.isMicOn = false;
    this.mediaStream = null;
    this.audioContext = null;
    this.audioAnalyser = null;
    this.analyserDataArray = null;
    this.isSpeakingLocally = false;
    this.voiceCheckTimer = 0;

    // Lofi Radio State
    this.isRadioPlaying = false;
    this.currentRadioChannel = 0;

    // Pomodoro Timer State
    this.pomoState = 'PAUSED'; // 'RUNNING', 'PAUSED'
    this.pomoMode = 'WORK'; // 'WORK' (25m), 'BREAK' (5m)
    this.pomoTimeLeft = 25 * 60;
    this.pomoTimer = null;

    // AI Study Mentor & Quiz State
    this.nearNPC = null;
    this.currentQuiz = null;
    this.wisdomScore = 0;
    try {
      const savedScore = localStorage.getItem('cozy_wisdom_score');
      if (savedScore) this.wisdomScore = parseInt(savedScore, 10) || 0;
    } catch (e) {}

    // Raycaster for click-to-move
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();

    this.initThree();
    this.initAuthUI();
    this.initEvents();
  }

  initThree() {
    // 1. Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xd7ede2);

    // 2. Camera
    this.camera = new THREE.PerspectiveCamera(
      45,
      window.innerWidth / window.innerHeight,
      0.1,
      180
    );
    this.camera.position.set(0, 11, 18);

    // 3. Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // 4. Orbit Controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.05;
    this.controls.minDistance = 3.5;
    this.controls.maxDistance = 42;
    this.controls.target.set(0, 0.5, 0);

    // 5. Build Cozy World (Multi-Room)
    this.world = new CozyWorld(this.scene);

    // Clock
    this.clock = new THREE.Clock();

    window.addEventListener('resize', () => this.onWindowResize());
    this.animate();
  }

  initAuthUI() {
    const tabLogin = document.getElementById('tab-login-btn');
    const tabRegister = document.getElementById('tab-register-btn');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const authAlert = document.getElementById('auth-alert');

    const showAlert = (msg, type = 'error') => {
      authAlert.textContent = msg;
      authAlert.className = `auth-alert ${type}`;
      authAlert.style.display = 'block';
    };

    const clearAlert = () => {
      authAlert.style.display = 'none';
      authAlert.textContent = '';
    };

    // Live avatar preview in Register form
    const regCircle = document.getElementById('reg-avatar-circle');
    const regEmoji = document.getElementById('reg-avatar-acc-emoji');
    const regNamePreview = document.getElementById('reg-preview-name');
    const regNameInput = document.getElementById('reg-display-name');

    const updateRegPreview = () => {
      const color = registerForm.querySelector('input[name="reg-color"]:checked')?.value || '#ffaaa5';
      const acc = registerForm.querySelector('input[name="reg-accessory"]:checked')?.value || 'none';
      const name = regNameInput.value.trim() || 'Bạn nhỏ';
      if (regCircle) regCircle.style.backgroundColor = color;
      if (regEmoji) regEmoji.textContent = getAccessoryEmoji(acc);
      if (regNamePreview) regNamePreview.textContent = name;
    };

    registerForm.querySelectorAll('input[name="reg-color"]').forEach(r => r.addEventListener('change', updateRegPreview));
    registerForm.querySelectorAll('input[name="reg-accessory"]').forEach(r => r.addEventListener('change', updateRegPreview));
    if (regNameInput) regNameInput.addEventListener('input', updateRegPreview);

    tabLogin.addEventListener('click', () => {
      clearAlert();
      tabLogin.classList.add('active');
      tabRegister.classList.remove('active');
      loginForm.style.display = 'block';
      registerForm.style.display = 'none';
    });

    tabRegister.addEventListener('click', () => {
      clearAlert();
      tabRegister.classList.add('active');
      tabLogin.classList.remove('active');
      loginForm.style.display = 'none';
      registerForm.style.display = 'block';
      updateRegPreview();
    });

    const urlParams = new URLSearchParams(window.location.search);
    const roomParam = urlParams.get('room');

    const savedUserStr = localStorage.getItem('cozy_user');
    if (savedUserStr) {
      try {
        const savedUser = JSON.parse(savedUserStr);
        if (savedUser && savedUser.username) {
          document.getElementById('login-username').value = savedUser.username;
        }
      } catch (e) {}
    }

    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAlert();
      const username = document.getElementById('login-username').value.trim();
      const password = document.getElementById('login-password').value;

      try {
        const res = await fetch('/api/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        if (!data.success) {
          showAlert(data.message || 'Đăng nhập không thành công', 'error');
          return;
        }

        this.currentUser = data.user;
        localStorage.setItem('cozy_user', JSON.stringify(data.user));

        // If user already has an owned room, enter directly into it!
        const savedRooms = data.user.rooms || {};
        const lastSpace = data.user.lastSpace || 'study';
        const targetRoomCode = savedRooms[lastSpace] || savedRooms.study || savedRooms.island || savedRooms.lounge;
        if (targetRoomCode) {
          const targetSpace = savedRooms[lastSpace] ? lastSpace : (savedRooms.study ? 'study' : (savedRooms.island ? 'island' : 'lounge'));
          this.enterGame({
            username: data.user.username,
            name: data.user.displayName,
            color: data.user.color,
            accessory: data.user.accessory,
            roomCode: targetRoomCode,
            space: targetSpace,
            hairStyle: data.user.hairStyle,
            hairColor: data.user.hairColor,
            outfitType: data.user.outfitType,
            outfitColor: data.user.outfitColor,
            pantsColor: data.user.pantsColor,
            skinColor: data.user.skinColor
          });
          return;
        }

        this.openRoomLobby({
          username: data.user.username,
          name: data.user.displayName,
          color: data.user.color,
          accessory: data.user.accessory,
          hairStyle: data.user.hairStyle,
          hairColor: data.user.hairColor,
          outfitType: data.user.outfitType,
          outfitColor: data.user.outfitColor,
          pantsColor: data.user.pantsColor,
          skinColor: data.user.skinColor
        });
      } catch (err) {
        showAlert('Lỗi kết nối máy chủ: ' + err.message, 'error');
      }
    });

    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAlert();
      const username = document.getElementById('reg-username').value.trim();
      const password = document.getElementById('reg-password').value;
      const displayName = document.getElementById('reg-display-name').value.trim();
      const color = document.querySelector('input[name="reg-color"]:checked')?.value || '#ffaaa5';
      const accessory = document.querySelector('input[name="reg-accessory"]:checked')?.value || 'sprout';

      try {
        const res = await fetch('/api/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password, displayName, color, accessory })
        });
        const data = await res.json();
        if (!data.success) {
          showAlert(data.message || 'Đăng ký không thành công', 'error');
          return;
        }

        this.currentUser = data.user;
        localStorage.setItem('cozy_user', JSON.stringify(data.user));
        this.openRoomLobby({
          username: data.user.username,
          name: data.user.displayName,
          color: data.user.color,
          accessory: data.user.accessory,
          hairStyle: data.user.hairStyle || 'short_part',
          hairColor: data.user.hairColor || '#2c2420',
          outfitType: data.user.outfitType || 'student_uniform',
          outfitColor: data.user.outfitColor || '#2b5c8f',
          pantsColor: data.user.pantsColor || '#2c3e50',
          skinColor: data.user.skinColor || '#ffd8c9'
        });
      } catch (err) {
        showAlert('Lỗi kết nối máy chủ: ' + err.message, 'error');
      }
    });

    const guestBtn = document.getElementById('guest-play-btn');
    if (guestBtn) {
      guestBtn.addEventListener('click', () => {
        const cuteNames = ['Bé Mèo', 'Gấu Bông', 'Bắp Cải', 'Bơ Sáp', 'Hạt Dẻ', 'Mây Trắng', 'Khoai Tây', 'Bánh Bao'];
        const randomName = cuteNames[Math.floor(Math.random() * cuteNames.length)];

        this.currentUser = null;
        this.openRoomLobby({
          username: null,
          name: randomName,
          color: '#ffaaa5',
          accessory: 'sprout'
        });
      });
    }

    this.setupProfileModal();
  }

  // ==============================================
  // STEP 2: METAVERSE ROOM LOBBY (SẢNH CHỌN PHÒNG)
  // ==============================================
  openRoomLobby(config) {
    this.pendingUserConfig = config;
    const authModal = document.getElementById('auth-modal');
    const lobbyModal = document.getElementById('room-lobby-modal');
    if (authModal) authModal.style.display = 'none';
    if (!lobbyModal) {
      this.enterGame({ ...config, roomCode: 'public', space: 'island' });
      return;
    }

    lobbyModal.style.display = 'flex';

    // Update avatar circle & welcome text
    const avatarCircle = document.getElementById('lobby-avatar-circle');
    const avatarEmoji = document.getElementById('lobby-avatar-emoji');
    const welcomeText = document.getElementById('lobby-welcome-text');

    if (avatarCircle) avatarCircle.style.backgroundColor = config.color || '#ffaaa5';
    if (avatarEmoji) avatarEmoji.textContent = getAccessoryEmoji(config.accessory || 'none');
    if (welcomeText) welcomeText.textContent = `Chào mừng ${config.name}! 👋`;

    // Detect invite link query params (?room=xyz&space=study)
    const urlParams = new URLSearchParams(window.location.search);
    const roomParam = (urlParams.get('room') || '').trim().toLowerCase();
    const spaceParam = (urlParams.get('space') || 'island').trim().toLowerCase();

    const inviteBanner = document.getElementById('lobby-invite-banner');
    const inviteCodeBadge = document.getElementById('invite-room-code-badge');
    const inviteSpaceBadge = document.getElementById('invite-space-badge');
    const acceptInviteBtn = document.getElementById('lobby-accept-invite-btn');

    const spaceNames = {
      island: '🏝️ Đảo Sinh Thái Chill',
      study: '📚 Phòng Học Tập 3D',
      lounge: '🎮 Game Lounge'
    };

    if (roomParam && roomParam !== 'public' && roomParam !== 'chill-hub') {
      if (inviteBanner) inviteBanner.style.display = 'block';
      if (inviteCodeBadge) inviteCodeBadge.textContent = roomParam;
      if (inviteSpaceBadge) inviteSpaceBadge.textContent = spaceNames[spaceParam] || spaceNames.island;

      if (acceptInviteBtn) {
        acceptInviteBtn.onclick = () => {
          this.enterGame({ ...this.pendingUserConfig, roomCode: roomParam, space: spaceParam });
        };
      }

      // Pre-fill join room input
      const joinInput = document.getElementById('join-room-code-input');
      if (joinInput) joinInput.value = roomParam;

      // Switch to Join tab by default if invited
      this.switchLobbyPrivateTab('join');
    } else {
      if (inviteBanner) inviteBanner.style.display = 'none';
      this.switchLobbyPrivateTab('create');
    }

    // Generate initial random code for Create tab
    const createCodeInput = document.getElementById('create-room-code-input');
    if (createCodeInput && !createCodeInput.value) {
      createCodeInput.value = 'chill-' + Math.floor(1000 + Math.random() * 9000);
    }

    // Render user's 3 personal rooms (study, island, lounge)
    const savedRoomsBox = document.getElementById('user-saved-rooms-box');
    const userRooms = this.currentUser?.rooms || {};
    if (savedRoomsBox) {
      savedRoomsBox.style.display = 'block';
      const slotStudy = document.getElementById('slot-code-study');
      const slotIsland = document.getElementById('slot-code-island');
      const slotLounge = document.getElementById('slot-code-lounge');

      const btnStudy = document.getElementById('btn-enter-study');
      const btnIsland = document.getElementById('btn-enter-island');
      const btnLounge = document.getElementById('btn-enter-lounge');

      if (slotStudy) slotStudy.textContent = userRooms.study ? `Mã: ${userRooms.study}` : '(Chưa khởi tạo)';
      if (slotIsland) slotIsland.textContent = userRooms.island ? `Mã: ${userRooms.island}` : '(Chưa khởi tạo)';
      if (slotLounge) slotLounge.textContent = userRooms.lounge ? `Mã: ${userRooms.lounge}` : '(Chưa khởi tạo)';

      if (btnStudy) {
        btnStudy.textContent = userRooms.study ? 'Vào ngay ❯' : '+ Tạo phòng';
        btnStudy.onclick = () => {
          if (userRooms.study) {
            this.enterGame({ ...this.pendingUserConfig, roomCode: userRooms.study, space: 'study' });
          } else {
            const r = document.querySelector('input[name="create-space"][value="study"]');
            if (r) r.checked = true;
            this.switchLobbyPrivateTab('create');
          }
        };
      }
      if (btnIsland) {
        btnIsland.textContent = userRooms.island ? 'Vào ngay ❯' : '+ Tạo phòng';
        btnIsland.onclick = () => {
          if (userRooms.island) {
            this.enterGame({ ...this.pendingUserConfig, roomCode: userRooms.island, space: 'island' });
          } else {
            const r = document.querySelector('input[name="create-space"][value="island"]');
            if (r) r.checked = true;
            this.switchLobbyPrivateTab('create');
          }
        };
      }
      if (btnLounge) {
        btnLounge.textContent = userRooms.lounge ? 'Vào ngay ❯' : '+ Tạo phòng';
        btnLounge.onclick = () => {
          if (userRooms.lounge) {
            this.enterGame({ ...this.pendingUserConfig, roomCode: userRooms.lounge, space: 'lounge' });
          } else {
            const r = document.querySelector('input[name="create-space"][value="lounge"]');
            if (r) r.checked = true;
            this.switchLobbyPrivateTab('create');
          }
        };
      }
    }

    // Attach Lobby events once
    if (!this._lobbyEventsBound) {
      this._lobbyEventsBound = true;

      // 2. Tab switching in Private Room section
      const tabCreate = document.getElementById('tab-btn-create');
      const tabJoin = document.getElementById('tab-btn-join');
      if (tabCreate) tabCreate.addEventListener('click', () => this.switchLobbyPrivateTab('create'));
      if (tabJoin) tabJoin.addEventListener('click', () => this.switchLobbyPrivateTab('join'));

      // 3. Random room code generator button
      const refreshCodeBtn = document.getElementById('lobby-refresh-code-btn');
      if (refreshCodeBtn) {
        refreshCodeBtn.addEventListener('click', () => {
          if (createCodeInput) {
            createCodeInput.value = 'chill-' + Math.floor(1000 + Math.random() * 9000);
            createCodeInput.focus();
            createCodeInput.select();
          }
        });
      }

      // 4. Create Room button
      const createRoomBtn = document.getElementById('lobby-create-room-btn');
      if (createRoomBtn) {
        createRoomBtn.addEventListener('click', () => {
          const selectedSpace = document.querySelector('input[name="create-space"]:checked')?.value || 'study';
          let code = (createCodeInput?.value || '').trim().toLowerCase();
          if (!code) {
            code = 'chill-' + Math.floor(1000 + Math.random() * 9000);
          }
          code = code.replace(/[^a-z0-9_-]/g, '') || ('chill-' + Math.floor(1000 + Math.random() * 9000));
          this.enterGame({ ...this.pendingUserConfig, roomCode: code, space: selectedSpace });
        });
      }

      if (createCodeInput) {
        createCodeInput.addEventListener('keypress', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            createRoomBtn?.click();
          }
        });
      }

      // 5. Join Room button (handles raw code or full pasted URL)
      const joinRoomBtn = document.getElementById('lobby-join-room-btn');
      const joinInput = document.getElementById('join-room-code-input');
      if (joinRoomBtn) {
        joinRoomBtn.addEventListener('click', () => {
          const raw = (joinInput?.value || '').trim();
          if (!raw) {
            this.showToast('Vui lòng nhập mã phòng hoặc dán link mời! ⚠️');
            joinInput?.focus();
            return;
          }
          const parsed = this.parseRoomInput(raw);
          this.enterGame({ ...this.pendingUserConfig, roomCode: parsed.roomCode, space: parsed.space });
        });
      }

      if (joinInput) {
        joinInput.addEventListener('keypress', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            joinRoomBtn?.click();
          }
        });
      }

      // 6. Back / Logout button in lobby
      const logoutBtn = document.getElementById('lobby-logout-btn');
      if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
          lobbyModal.style.display = 'none';
          if (authModal) authModal.style.display = 'flex';
        });
      }
    }
  }

  switchLobbyPrivateTab(tab) {
    const tabCreate = document.getElementById('tab-btn-create');
    const tabJoin = document.getElementById('tab-btn-join');
    const paneCreate = document.getElementById('private-pane-create');
    const paneJoin = document.getElementById('private-pane-join');

    if (tab === 'join') {
      tabJoin?.classList.add('active');
      tabCreate?.classList.remove('active');
      if (paneJoin) paneJoin.style.display = 'flex';
      if (paneCreate) paneCreate.style.display = 'none';
    } else {
      tabCreate?.classList.add('active');
      tabJoin?.classList.remove('active');
      if (paneCreate) paneCreate.style.display = 'flex';
      if (paneJoin) paneJoin.style.display = 'none';
    }
  }

  parseRoomInput(input = '') {
    let raw = (input || '').trim();
    let space = 'island';
    let roomCode = 'public';

    if (raw.includes('room=')) {
      try {
        const u = new URL(raw, window.location.origin);
        roomCode = u.searchParams.get('room') || 'public';
        space = u.searchParams.get('space') || 'island';
      } catch (e) {
        const roomMatch = raw.match(/room=([a-zA-Z0-9_-]+)/);
        const spaceMatch = raw.match(/space=([a-zA-Z0-9_-]+)/);
        if (roomMatch) roomCode = roomMatch[1];
        if (spaceMatch) space = spaceMatch[1];
      }
    } else {
      roomCode = raw;
    }

    roomCode = roomCode.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase() || 'public';
    if (['island', 'study', 'lounge'].includes(roomCode)) {
      space = roomCode;
      roomCode = 'public';
    }

    if (!['island', 'study', 'lounge'].includes(space)) {
      space = 'island';
    }

    return { roomCode, space };
  }

  enterGame(config) {
    const authModal = document.getElementById('auth-modal');
    if (authModal) authModal.style.display = 'none';
    const lobbyModal = document.getElementById('room-lobby-modal');
    if (lobbyModal) lobbyModal.style.display = 'none';
    document.getElementById('game-ui').style.display = 'block';

    const fishCountEl = document.getElementById('fish-count-text');
    if (fishCountEl) fishCountEl.textContent = this.fishCount;

    if (this.currentUser && (this.currentUser.role === 'admin' || this.currentUser.isAdmin)) {
      const adminHudBtn = document.getElementById('admin-hud-btn');
      if (adminHudBtn) adminHudBtn.style.display = 'flex';
    }

    // Determine target roomCode and space
    let roomCode = (config.roomCode || config.room || '').trim().toLowerCase();
    let space = (config.space || 'study').trim().toLowerCase();

    if (roomCode === 'island' || roomCode === 'study' || roomCode === 'lounge' || roomCode === 'public' || roomCode === 'chill-hub') {
      roomCode = '';
    }

    if (!roomCode) {
      if (this.currentUser?.rooms?.[space]) {
        roomCode = this.currentUser.rooms[space];
      } else {
        const u = (this.currentUser?.username || 'user').slice(0, 6);
        roomCode = `${space}-${u}-${Math.floor(1000 + Math.random() * 9000)}`;
      }
    }

    if (!['island', 'study', 'lounge'].includes(space)) {
      space = 'study';
    }

    this.currentRoom = space;
    this.currentRoomCode = roomCode;
    this.isPrivateRoom = true;

    // Track room in user session & save in user's owned 3-room map
    if (this.currentUser) {
      this.currentUser.rooms = this.currentUser.rooms || { island: null, study: null, lounge: null };
      this.currentUser.rooms[space] = roomCode;
      this.currentUser.lastRoom = roomCode;
      this.currentUser.lastSpace = space;
      localStorage.setItem('cozy_user', JSON.stringify(this.currentUser));
      // Sync room ownership with backend
      fetch('/api/user-rooms/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: this.currentUser.username, space, roomCode })
      }).catch(() => {});
    }

    this.updateUserBadgeUI(config.name, config.color, config.accessory);
    this.connectSocket({
      ...config,
      roomCode,
      space,
      hairStyle: config.hairStyle || this.currentUser?.hairStyle || 'short_part',
      hairColor: config.hairColor || this.currentUser?.hairColor || '#2c2420',
      outfitType: config.outfitType || this.currentUser?.outfitType || 'student_uniform',
      outfitColor: config.outfitColor || config.color || this.currentUser?.outfitColor || '#2b5c8f',
      pantsColor: config.pantsColor || this.currentUser?.pantsColor || '#2c3e50',
      skinColor: config.skinColor || this.currentUser?.skinColor || '#ffd8c9'
    });
    cozyAudio.init();

    // Switch to target space and update HUD
    this.switchRoom(space, false, false);
    this.updateRoomBadgeUI();
  }

  updateUserBadgeUI(name, color, accessory) {
    const userTag = document.getElementById('user-display-tag');
    const avatarBadge = document.getElementById('user-avatar-badge');
    if (userTag) {
      userTag.textContent = this.currentUser ? `★ ${name}` : name;
    }
    if (avatarBadge) {
      avatarBadge.style.backgroundColor = color || '#2b5c8f';
      avatarBadge.textContent = getAccessoryEmoji(accessory);
    }
  }

  setupProfileModal() {
    const editBtn = document.getElementById('edit-profile-btn');
    const modal = document.getElementById('profile-modal');
    const closeBtn = document.getElementById('close-profile-btn');
    const form = document.getElementById('profile-form');
    const logoutBtn = document.getElementById('logout-btn');

    const profCircle = document.getElementById('profile-avatar-circle');
    const profEmoji = document.getElementById('profile-avatar-acc-emoji');
    const profNamePreview = document.getElementById('profile-preview-name');
    const profNameInput = document.getElementById('profile-name-input');

    const updateProfPreview = () => {
      const color = form.querySelector('input[name="profile-color"]:checked')?.value || '#2b5c8f';
      const acc = form.querySelector('input[name="profile-accessory"]:checked')?.value || 'none';
      const name = profNameInput.value.trim() || 'Bạn nhỏ';
      if (profCircle) profCircle.style.backgroundColor = color;
      if (profEmoji) profEmoji.textContent = getAccessoryEmoji(acc);
      if (profNamePreview) profNamePreview.textContent = name;
    };

    form.querySelectorAll('input[name="profile-color"]').forEach(r => r.addEventListener('change', updateProfPreview));
    form.querySelectorAll('input[name="profile-accessory"]').forEach(r => r.addEventListener('change', updateProfPreview));
    form.querySelectorAll('input[name="profile-hair-style"]').forEach(r => r.addEventListener('change', updateProfPreview));
    form.querySelectorAll('input[name="profile-hair-color"]').forEach(r => r.addEventListener('change', updateProfPreview));
    form.querySelectorAll('input[name="profile-outfit-type"]').forEach(r => r.addEventListener('change', updateProfPreview));
    if (profNameInput) profNameInput.addEventListener('input', updateProfPreview);

    if (editBtn && modal) {
      editBtn.addEventListener('click', () => {
        if (!this.myPlayer) return;
        document.getElementById('profile-name-input').value = this.myPlayer.name;
        
        const colorRadio = form.querySelector(`input[name="profile-color"][value="${this.myPlayer.outfitColor || this.myPlayer.color}"]`);
        if (colorRadio) colorRadio.checked = true;

        const accRadio = form.querySelector(`input[name="profile-accessory"][value="${this.myPlayer.accessory}"]`);
        if (accRadio) accRadio.checked = true;

        const hairRadio = form.querySelector(`input[name="profile-hair-style"][value="${this.myPlayer.hairStyle}"]`);
        if (hairRadio) hairRadio.checked = true;

        const hairColRadio = form.querySelector(`input[name="profile-hair-color"][value="${this.myPlayer.hairColor}"]`);
        if (hairColRadio) hairColRadio.checked = true;

        const outfitRadio = form.querySelector(`input[name="profile-outfit-type"][value="${this.myPlayer.outfitType}"]`);
        if (outfitRadio) outfitRadio.checked = true;

        updateProfPreview();
        modal.style.display = 'flex';
      });
    }

    if (closeBtn && modal) {
      closeBtn.addEventListener('click', () => {
        modal.style.display = 'none';
      });
    }

    if (form && modal) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const newName = document.getElementById('profile-name-input').value.trim();
        const newColor = form.querySelector('input[name="profile-color"]:checked')?.value || '#2b5c8f';
        const newAcc = form.querySelector('input[name="profile-accessory"]:checked')?.value || 'none';
        const newHairStyle = form.querySelector('input[name="profile-hair-style"]:checked')?.value || 'short_part';
        const newHairColor = form.querySelector('input[name="profile-hair-color"]:checked')?.value || '#2c2420';
        const newOutfitType = form.querySelector('input[name="profile-outfit-type"]:checked')?.value || 'student_uniform';

        if (this.myPlayer) {
          this.myPlayer.updateAppearance(newColor, newAcc, newName, {
            hairStyle: newHairStyle,
            hairColor: newHairColor,
            outfitType: newOutfitType,
            outfitColor: newColor
          });
          this.updateUserBadgeUI(newName, newColor, newAcc);

          if (this.socket) {
            this.socket.emit('player-update-appearance', {
              name: newName,
              color: newColor,
              accessory: newAcc,
              hairStyle: newHairStyle,
              hairColor: newHairColor,
              outfitType: newOutfitType,
              outfitColor: newColor
            });
          }
        }

        if (this.currentUser) {
          try {
            const res = await fetch('/api/update-profile', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                username: this.currentUser.username,
                displayName: newName,
                color: newColor,
                accessory: newAcc,
                hairStyle: newHairStyle,
                hairColor: newHairColor,
                outfitType: newOutfitType,
                outfitColor: newColor
              })
            });
            const data = await res.json();
            if (data.success) {
              this.currentUser = data.user;
              localStorage.setItem('cozy_user', JSON.stringify(data.user));
              this.showToast('Đã lưu diện mạo mới vào Database! ✨');
            }
          } catch (err) {
            console.error('Failed to sync to database:', err);
          }
        } else {
          this.showToast('Đã cập nhật diện mạo! ✨');
        }

        modal.style.display = 'none';
      });
    }

    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        localStorage.removeItem('cozy_user');
        window.location.reload();
      });
    }

    // Catch modal close button
    const closeCatchBtn = document.getElementById('close-catch-btn');
    if (closeCatchBtn) {
      closeCatchBtn.addEventListener('click', () => {
        document.getElementById('catch-modal').style.display = 'none';
        if (this.myPlayer && this.myPlayer.caughtFishGroup) {
          this.myPlayer.caughtFishTimer = Math.min(this.myPlayer.caughtFishTimer, 2.2);
        }
      });
    }
  }

  connectSocket(playerConfig) {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }

    let clientId = sessionStorage.getItem('cozy_client_id');
    if (!clientId) {
      clientId = 'client_' + Math.random().toString(36).substring(2, 10);
      sessionStorage.setItem('cozy_client_id', clientId);
    }

    this.socket = io();

    this.socket.on('connect', () => {
      console.log('Connected to server with ID:', this.socket.id);
      this.socket.emit('join', { ...playerConfig, clientId });
    });

    this.socket.on('current-players', (data) => {
      const selfData = data.self;

      // Sync room configuration from server
      this.currentRoomCode = data.roomCode || this.currentRoomCode || 'public';
      this.isPrivateRoom = !!data.isPrivate;
      this.currentRoom = data.space || this.currentRoom || 'island';

      // 1. Destroy old self model if already existed
      if (this.myPlayer) {
        this.myPlayer.destroy();
        this.myPlayer = null;
      }

      // 2. Clear out all existing remote models to avoid ghost clones
      this.remotePlayers.forEach((p) => p.destroy());
      this.remotePlayers.clear();

      // 3. Create fresh self player
      this.myPlayer = new CozyCharacter({
        id: selfData.id,
        name: selfData.name,
        color: selfData.color,
        accessory: selfData.accessory,
        hairStyle: selfData.hairStyle || this.currentUser?.hairStyle || 'short_part',
        hairColor: selfData.hairColor || this.currentUser?.hairColor || '#2c2420',
        outfitType: selfData.outfitType || this.currentUser?.outfitType || 'student_uniform',
        outfitColor: selfData.outfitColor || selfData.color || this.currentUser?.outfitColor || '#2b5c8f',
        pantsColor: selfData.pantsColor || this.currentUser?.pantsColor || '#2c3e50',
        skinColor: selfData.skinColor || this.currentUser?.skinColor || '#ffd8c9',
        x: selfData.x,
        y: selfData.y,
        z: selfData.z,
        rotation: selfData.rotation,
        isSelf: true
      });
      this.scene.add(this.myPlayer.group);
      this.cameraFollowPlayer(true);

      // 4. Add other players, strictly filtering out self or duplicate username
      for (const id in data.players) {
        const other = data.players[id];
        if (other.id === selfData.id) continue;
        if (selfData.username && other.username === selfData.username) continue;
        if (other.clientId && other.clientId === clientId) continue;
        this.addRemotePlayer(other);
      }
      this.updatePlayerCount();
      this.updateRoomBadgeUI();
      const welcomeMsg = this.isPrivateRoom
        ? `Chào mừng bạn đến phòng riêng [${this.currentRoomCode}]! 🎉`
        : `Chào mừng ${selfData.name} đến với Đảo Bình Yên 3D! 🌸`;
      this.showToast(welcomeMsg);
    });

    this.socket.on('player-joined', (data) => {
      if (this.myPlayer && data.id === this.myPlayer.id) return;
      if (this.currentUser && data.username && data.username === this.currentUser.username) return;
      if (data.clientId && data.clientId === clientId) return;

      this.addRemotePlayer(data);
      this.updatePlayerCount();
      this.showToast(`${data.name} vừa đặt chân lên đảo! 👋`);
      cozyAudio.playEmote();
    });

    this.socket.on('player-moved', (data) => {
      const p = this.remotePlayers.get(data.id);
      if (p) {
        p.targetPos.set(data.x, data.y, data.z);
        p.targetRot = data.rotation;
        p.isMoving = data.isMoving;
        p.isSitting = data.isSitting;
        p.sitY = data.isSitting ? data.y : 0;
      }
    });

    this.socket.on('player-appearance-updated', (data) => {
      const p = this.remotePlayers.get(data.id);
      if (p) {
        p.updateAppearance(data.color, data.accessory, data.name, {
          hairStyle: data.hairStyle,
          hairColor: data.hairColor,
          outfitType: data.outfitType,
          outfitColor: data.outfitColor,
          pantsColor: data.pantsColor,
          skinColor: data.skinColor
        });
      }
    });

    this.socket.on('player-jumped', (data) => {
      const p = this.remotePlayers.get(data.id);
      if (p) p.jump();
    });

    this.socket.on('player-emoted', (data) => {
      const p = (this.myPlayer && this.myPlayer.id === data.id)
        ? this.myPlayer
        : this.remotePlayers.get(data.id);
      if (p) {
        p.showBubble(data.emote, true);
        cozyAudio.playEmote();
      }
    });

    this.socket.on('player-chatted', (data) => {
      const p = (this.myPlayer && this.myPlayer.id === data.id)
        ? this.myPlayer
        : this.remotePlayers.get(data.id);
      if (p) {
        p.showBubble(data.message, false);
      }
      this.appendChatLog(data.name, data.message, data.time);
    });

    // Remote Fishing socket listeners
    this.socket.on('player-fished-start', (data) => {
      const p = this.remotePlayers.get(data.id);
      if (p) p.setFishing(true);
    });

    this.socket.on('player-fished-stop', (data) => {
      const p = this.remotePlayers.get(data.id);
      if (p) p.setFishing(false);
    });

    this.socket.on('player-fished-catch', (data) => {
      const p = this.remotePlayers.get(data.id);
      if (p) {
        p.showBubble(data.emoji, true);
        p.showCaughtFish3D({ name: data.fishName });
        this.showToast(`${data.name} vừa câu được: ${data.fishName} ${data.emoji}! 🎣`);
      }
    });

    // Deep Focus & Study Overhead Badge
    this.socket.on('player-focus-status', (data) => {
      const p = this.remotePlayers.get(data.id);
      if (p && p.setFocusStatus) {
        p.setFocusStatus(data.status);
      }
    });

    // Shared Todo List Sync (Feature 1)
    this.socket.on('todo-sync', (list) => {
      this.roomTodos = list || [];
      this.renderTodoNotes();
    });

    // Custom Shared Flashcards (Feature 6)
    this.socket.on('flashcard-custom-sync', (cards) => {
      this.roomCustomCards = cards || [];
      if (this.currentFCCategory === 'custom') {
        this.renderFlashcard();
      }
    });

    // Study Leaderboard & Focus Time Rankings Sync (Feature 5)
    this.socket.on('study-leaderboard-sync', (list) => {
      this.studyLeaderboardData = list || [];
      if (this.world && this.world.updateStudyLeaderboardTexture) {
        this.world.updateStudyLeaderboardTexture(this.studyLeaderboardData);
      }
      this.updateLeaderboardModalUI();
    });

    // Multi-room synchronization
    this.socket.on('room-switched', (data) => {
      this.currentRoomCode = data.roomCode || this.currentRoomCode || 'public';
      this.isPrivateRoom = !!data.isPrivate;
      this.currentRoom = data.space || 'island';

      // Clear remote players of old room
      this.remotePlayers.forEach((p) => p.destroy());
      this.remotePlayers.clear();

      // Populate players present in new room
      if (data.players) {
        for (const id in data.players) {
          const other = data.players[id];
          if (other.id === this.socket.id) continue;
          if (this.myPlayer && other.id === this.myPlayer.id) continue;
          this.addRemotePlayer(other);
        }
      }
      this.updatePlayerCount();
      this.updateRoomBadgeUI();
    });

    // Realtime Voice Indicator from remote players
    this.socket.on('player-voice-speaking', (data) => {
      const p = this.remotePlayers.get(data.id);
      if (p) {
        p.setSpeaking(data.isSpeaking);
      }
    });

    // Pomodoro Timer Room Synchronization
    this.socket.on('pomodoro-sync', (data) => {
      if (data.action === 'start') {
        this.pomoState = 'RUNNING';
        this.pomoTimeLeft = data.timeLeft || this.pomoTimeLeft;
        this.pomoMode = data.mode || this.pomoMode;
        this.startLocalPomodoroInterval();
      } else if (data.action === 'pause') {
        this.pomoState = 'PAUSED';
        this.clearPomodoroInterval();
      } else if (data.action === 'reset') {
        this.pomoState = 'PAUSED';
        this.clearPomodoroInterval();
        this.pomoTimeLeft = 25 * 60;
        this.pomoMode = 'WORK';
      }
      this.updatePomodoroDisplay();
    });

    // Smart TV Watch Together Video Synchronization
    this.socket.on('tv-video-sync', (data) => {
      this.handleTVSync(data);
    });

    // Server-wide Admin Announcement
    this.socket.on('server-announcement', (data) => {
      this.showToast(`📢 [THÔNG BÁO] ${data.message}`, 6000);
      if (window.cozyAudio && window.cozyAudio.playEmote) window.cozyAudio.playEmote();
      const chatList = document.getElementById('chat-messages');
      if (chatList) {
        const item = document.createElement('div');
        item.className = 'chat-item announcement-item';
        item.style.background = '#fef2f2';
        item.style.border = '1px solid #fecaca';
        item.style.color = '#991b1b';
        item.style.fontWeight = '700';
        item.style.borderRadius = '8px';
        item.style.padding = '6px 10px';
        item.style.margin = '4px 0';
        item.innerHTML = `📢 <strong>${this.escapeHTML(data.sender || 'Quản Trị Viên')}:</strong> ${this.escapeHTML(data.message)}`;
        chatList.appendChild(item);
        chatList.scrollTop = chatList.scrollHeight;
      }
    });

    this.socket.on('player-left', (data) => {
      const p = this.remotePlayers.get(data.id);
      if (p) {
        p.destroy();
        this.remotePlayers.delete(data.id);
        this.updatePlayerCount();
        this.showToast(`${data.name} đã rời đảo.`);
      }
    });
  }

  addRemotePlayer(data) {
    if (this.myPlayer && data.id === this.myPlayer.id) return;
    if (this.currentUser && data.username && data.username === this.currentUser.username) return;

    if (this.remotePlayers.has(data.id)) {
      this.remotePlayers.get(data.id).destroy();
      this.remotePlayers.delete(data.id);
    }

    const player = new CozyCharacter({
      id: data.id,
      name: data.name,
      color: data.color,
      accessory: data.accessory,
      hairStyle: data.hairStyle || 'short_part',
      hairColor: data.hairColor || '#2c2420',
      outfitType: data.outfitType || 'student_uniform',
      outfitColor: data.outfitColor || data.color || '#2b5c8f',
      pantsColor: data.pantsColor || '#2c3e50',
      skinColor: data.skinColor || '#ffd8c9',
      x: data.x,
      y: data.y,
      z: data.z,
      rotation: data.rotation,
      isSelf: false
    });
    player.room = data.space || data.room || this.currentRoom;
    player.roomCode = data.roomCode || this.currentRoomCode;
    // Sockets are already isolated per room/channel by server, guarantee visibility
    player.group.visible = true;
    this.scene.add(player.group);
    this.remotePlayers.set(data.id, player);
  }

  updatePlayerCount() {
    const total = 1 + this.remotePlayers.size;
    const el = document.getElementById('player-count-text');
    if (el) el.textContent = `👥 ${total} online`;
  }

  // ==========================================
  // MULTI-ROOM VIRTUAL SPACES SWITCHER
  // ==========================================
  switchRoom(roomName, announce = true, syncSocket = true) {
    this.currentRoom = roomName;
    if (this.isFishing) this.stopFishing();

    // 1. Tell 3D World to switch room groups & environment lighting
    if (this.world) {
      this.world.switchRoom(roomName);
    }

    // 2. Teleport player avatar to room center/entrance
    this.pendingSitSpot = null;
    this.nearRemote = false;
    this.nearChair = null;
    const tvActionBtn = document.getElementById('tv-action-btn');
    if (tvActionBtn) tvActionBtn.style.display = 'none';

    if (this.myPlayer) {
      this.clickTarget = null;
      this.myPlayer.isMoving = false;
      this.myPlayer.isSitting = false;
      this.myPlayer.sitY = 0;
      if (roomName === 'island') {
        this.myPlayer.group.position.set(0, 0, 3);
        this.myPlayer.group.rotation.y = 0;
      } else if (roomName === 'study') {
        this.myPlayer.group.position.set(0, 0, 4.0);
        this.myPlayer.group.rotation.y = Math.PI;
      } else if (roomName === 'lounge') {
        this.myPlayer.group.position.set(0, 0, 3.5);
        this.myPlayer.group.rotation.y = Math.PI;
      }
      this.cameraFollowPlayer(true);
      this.sendNetworkMove();
      this.updateHUDControlsText();
    }

    // 3. Keep remote players visible
    this.remotePlayers.forEach((p) => {
      p.group.visible = true;
    });

    // 4. Update UI Header Bar Dropdown text & icon
    this.updateRoomBadgeUI();

    const pomodoroBar = document.getElementById('pomodoro-bar');
    const minimap = document.getElementById('minimap-container');

    // Toggle Pomodoro timer bar (primarily used in Study Room)
    if (pomodoroBar) {
      pomodoroBar.style.display = (roomName === 'study' || this.isPomoRunning) ? 'inline-flex' : 'none';
    }

    // Toggle Minimap (outdoor island only)
    if (minimap) {
      minimap.style.display = (roomName === 'island') ? 'block' : 'none';
    }

    // Toggle Fish Basket Badge (Only available on outdoor Island)
    const fishBasketBadge = document.getElementById('fish-basket-badge');
    if (fishBasketBadge) {
      fishBasketBadge.style.display = (roomName === 'island') ? 'inline-flex' : 'none';
    }

    // Toggle In-World 3D TV Screen (Only in study room)
    const tvContainer = document.getElementById('tv-world-container');
    const tvIframe = document.getElementById('tv-world-iframe');
    if (roomName !== 'study') {
      this.exitCinemaCamera();
      if (tvContainer) tvContainer.style.display = 'none';
      if (tvIframe) tvIframe.src = '';
      if (this.world && this.world.studyTVScreenMesh) {
        this.world.studyTVScreenMesh.visible = true;
      }
    } else if (this.currentTVVideoId && tvIframe) {
      if (!tvIframe.src || !tvIframe.src.includes(this.currentTVVideoId)) {
        tvIframe.src = `https://www.youtube.com/embed/${this.currentTVVideoId}?autoplay=1&mute=0&controls=1&enablejsapi=1&playsinline=1&rel=0`;
      }
      if (tvContainer) {
        this.updateTVScreenProjection();
      }
      if (this.world && this.world.studyTVScreenMesh) {
        this.world.studyTVScreenMesh.visible = false;
      }
    }

    // Highlight active dropdown option
    document.querySelectorAll('.room-option').forEach((opt) => {
      opt.classList.toggle('active', opt.getAttribute('data-room') === roomName);
    });

    // Close dropdown
    const dropdown = document.getElementById('room-dropdown');
    if (dropdown) dropdown.style.display = 'none';

    // Broadcast room switch to socket server
    if (syncSocket && this.socket) {
      this.socket.emit('switch-room', {
        space: roomName,
        roomCode: this.currentRoomCode || 'public'
      });
    }

    const roomDetails = {
      island: { icon: '🏝️', title: 'Đảo Sinh Thái' },
      study: { icon: '📚', title: 'Phòng Học Tập 3D' },
      lounge: { icon: '🎮', title: 'Game Lounge' }
    };
    const details = roomDetails[roomName] || roomDetails.island;

    if (announce) {
      cozyAudio.playWhoosh();
      this.showToast(`Bạn đã chuyển sang: ${details.icon} ${details.title}! ✨`);
    }
  }

  updateRoomBadgeUI() {
    const roomIcon = document.getElementById('current-room-icon');
    const roomTitle = document.getElementById('current-room-title');
    const dropdownStatus = document.getElementById('dropdown-room-status');
    const privateActions = document.getElementById('dropdown-private-actions');
    const shareBtnText = document.getElementById('share-btn-text');

    const spaceDetails = {
      island: { icon: '🏝️', title: 'Đảo Sinh Thái' },
      study: { icon: '📚', title: 'Phòng Học Tập 3D' },
      lounge: { icon: '🎮', title: 'Game Lounge' }
    };
    const details = spaceDetails[this.currentRoom] || spaceDetails.island;

    if (this.isPrivateRoom) {
      if (roomIcon) roomIcon.textContent = '🔑';
      if (roomTitle) roomTitle.textContent = `${this.currentRoomCode} • ${details.icon} ${details.title}`;
      if (dropdownStatus) dropdownStatus.textContent = `🔑 Phòng riêng: ${this.currentRoomCode.toUpperCase()}`;
      if (privateActions) privateActions.style.display = 'block';
      if (shareBtnText) shareBtnText.textContent = `Mời bạn`;
    } else {
      if (roomIcon) roomIcon.textContent = details.icon;
      if (roomTitle) roomTitle.textContent = details.title;
      if (dropdownStatus) dropdownStatus.textContent = '🌐 Sảnh Công Cộng';
      if (privateActions) privateActions.style.display = 'none';
      if (shareBtnText) shareBtnText.textContent = 'Mời bạn';
    }
  }

  openShareModal() {
    const modal = document.getElementById('share-room-modal');
    if (!modal) return;

    // Hide 3D TV container so it never overlaps share modal
    const tvContainer = document.getElementById('tv-world-container');
    if (tvContainer) tvContainer.style.display = 'none';

    const codeEl = document.getElementById('share-modal-room-code');
    const spaceEl = document.getElementById('share-modal-space-name');
    const urlInput = document.getElementById('share-modal-url-input');

    const spaceDetails = {
      island: '🏝️ Đảo Sinh Thái Chill',
      study: '📚 Phòng Học Tập 3D',
      lounge: '🎮 Game Lounge'
    };

    const code = this.isPrivateRoom ? this.currentRoomCode : 'public';
    const space = this.currentRoom || 'island';
    const inviteUrl = `${window.location.origin}/?room=${encodeURIComponent(code)}&space=${encodeURIComponent(space)}`;

    if (codeEl) codeEl.textContent = this.isPrivateRoom ? this.currentRoomCode.toUpperCase() : 'CÔNG CỘNG (PUBLIC)';
    if (spaceEl) spaceEl.textContent = spaceDetails[space] || spaceDetails.island;
    if (urlInput) urlInput.value = inviteUrl;

    modal.style.display = 'flex';
  }

  copyInviteLink() {
    const code = this.isPrivateRoom ? this.currentRoomCode : 'public';
    const space = this.currentRoom || 'island';
    const inviteUrl = `${window.location.origin}/?room=${encodeURIComponent(code)}&space=${encodeURIComponent(space)}`;

    navigator.clipboard.writeText(inviteUrl).then(() => {
      this.showToast(this.isPrivateRoom 
        ? `Đã sao chép link mời phòng [${code}]! Gửi cho bạn bè ngay nhé ✨`
        : 'Đã sao chép link mời vào Đảo Chill! ✨');
    }).catch(() => {
      // Fallback
    });

    this.openShareModal();
  }

  // ==========================================
  // REAL-TIME VOICE CHAT
  // ==========================================
  async toggleVoiceChat() {
    const btn = document.getElementById('voice-toggle-btn');
    const label = document.getElementById('voice-btn-label');

    if (this.isMicOn) {
      // Turn Off Mic
      this.isMicOn = false;
      if (this.mediaStream) {
        this.mediaStream.getTracks().forEach((track) => track.stop());
        this.mediaStream = null;
      }
      if (this.audioContext) {
        this.audioContext.close();
        this.audioContext = null;
      }
      this.isSpeakingLocally = false;
      if (this.myPlayer) this.myPlayer.setSpeaking(false);
      if (this.socket) this.socket.emit('voice-speaking', { isSpeaking: false });

      if (btn) btn.classList.remove('active');
      if (label) label.textContent = 'Mic: Tắt';
      this.showToast('Đã tắt Micro.');
    } else {
      // Turn On Mic
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        this.mediaStream = stream;

        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.audioContext = new AudioCtx();
        const source = this.audioContext.createMediaStreamSource(stream);
        this.audioAnalyser = this.audioContext.createAnalyser();
        this.audioAnalyser.fftSize = 256;
        source.connect(this.audioAnalyser);

        this.analyserDataArray = new Uint8Array(this.audioAnalyser.frequencyBinCount);
        this.isMicOn = true;

        if (btn) btn.classList.add('active');
        if (label) label.textContent = 'Mic: BẬT';
        this.showToast('Micro đã sẵn sàng! Biểu tượng 🔊 trên đầu bạn sẽ sáng khi bạn nói.');
      } catch (err) {
        console.warn('Microphone permission denied or unavailable:', err);
        this.showToast('Không thể truy cập Micro. Hãy cấp quyền Micro trong trình duyệt!');
      }
    }
  }

  updateVoiceDetection(delta) {
    if (!this.isMicOn || !this.audioAnalyser || !this.analyserDataArray) return;

    this.voiceCheckTimer += delta;
    if (this.voiceCheckTimer < 0.1) return; // check ~10 times per sec
    this.voiceCheckTimer = 0;

    this.audioAnalyser.getByteFrequencyData(this.analyserDataArray);
    let sum = 0;
    for (let i = 0; i < this.analyserDataArray.length; i++) {
      sum += this.analyserDataArray[i];
    }
    const avg = sum / this.analyserDataArray.length;

    // Threshold for speaking
    const speakingNow = avg > 16;
    if (speakingNow !== this.isSpeakingLocally) {
      this.isSpeakingLocally = speakingNow;
      if (this.myPlayer) {
        this.myPlayer.setSpeaking(speakingNow);
      }
      if (this.socket) {
        this.socket.emit('voice-speaking', { isSpeaking: speakingNow });
      }
    }
  }

  // ==========================================
  // COZY LOFI RADIO STATION
  // ==========================================
  toggleRadioPlay() {
    const playBtn = document.getElementById('radio-play-btn');
    const disc = document.getElementById('radio-disc-icon');
    const statusText = document.getElementById('radio-track-status');
    const radioBtn = document.getElementById('radio-toggle-btn');

    if (this.isRadioPlaying) {
      // Stop
      cozyAudio.stopRadio();
      this.isRadioPlaying = false;
      if (playBtn) playBtn.textContent = '▶ Bật nhạc';
      if (disc) disc.classList.remove('spinning');
      if (statusText) statusText.textContent = 'Web Audio Procedural • Đang tắt';
      if (radioBtn) radioBtn.classList.remove('active');
    } else {
      // Play
      cozyAudio.playChannel(this.currentRadioChannel);
      this.isRadioPlaying = true;
      if (playBtn) playBtn.textContent = '⏸ Tạm dừng';
      if (disc) disc.classList.add('spinning');
      if (statusText) statusText.textContent = 'Web Audio Procedural • Đang phát trực tiếp 🎵';
      if (radioBtn) radioBtn.classList.add('active');
    }
    this.updateRadioChannelUI();
  }

  selectRadioChannel(idx) {
    this.currentRadioChannel = idx;
    if (this.isRadioPlaying) {
      cozyAudio.playChannel(this.currentRadioChannel);
    }
    this.updateRadioChannelUI();
  }

  updateRadioChannelUI() {
    const titles = [
      '☕ 1. Cozy Campus Chill (Cmaj7-Am7)',
      '🌧️ 2. Rainy Library (Tiếng mưa & Piano)',
      '⛺ 3. Campfire Acoustic (Củi lửa & Guitar)',
      '🌊 4. Ocean Waves Dream (Sóng biển êm đềm)'
    ];
    const trackTitle = document.getElementById('radio-track-title');
    if (trackTitle) trackTitle.textContent = titles[this.currentRadioChannel] || titles[0];

    document.querySelectorAll('.radio-chan').forEach((chan, idx) => {
      chan.classList.toggle('active', idx === this.currentRadioChannel);
    });
  }

  // ==========================================
  // POMODORO FOCUS TIMER (Study Room)
  // ==========================================
  togglePomodoro() {
    if (this.pomoState === 'RUNNING') {
      this.pomoState = 'PAUSED';
      this.clearPomodoroInterval();
      if (this.socket) {
        this.socket.emit('pomodoro-action', { action: 'pause' });
      }
    } else {
      this.pomoState = 'RUNNING';
      this.startLocalPomodoroInterval();
      if (this.socket) {
        this.socket.emit('pomodoro-action', {
          action: 'start',
          timeLeft: this.pomoTimeLeft,
          mode: this.pomoMode
        });
      }
    }
    this.updatePomodoroDisplay();
  }

  resetPomodoro() {
    this.pomoState = 'PAUSED';
    this.clearPomodoroInterval();
    this.pomoTimeLeft = 25 * 60;
    this.pomoMode = 'WORK';
    if (this.socket) {
      this.socket.emit('pomodoro-action', { action: 'reset' });
    }
    this.updatePomodoroDisplay();
  }

  startLocalPomodoroInterval() {
    this.clearPomodoroInterval();
    this.pomoTimer = setInterval(() => {
      if (this.pomoState !== 'RUNNING') return;
      this.pomoTimeLeft--;

      // Accumulate 1 minute study focus in database
      if (this.pomoMode === 'WORK') {
        this.pomoSecondsFocused = (this.pomoSecondsFocused || 0) + 1;
        if (this.pomoSecondsFocused >= 60) {
          this.pomoSecondsFocused = 0;
          this.myStudyMinutes = (this.myStudyMinutes || 0) + 1;
          if (this.socket) {
            this.socket.emit('study-focus-tick', { minutes: 1 });
          }
        }
      }

      if (this.pomoTimeLeft <= 0) {
        // Switch between WORK and BREAK
        cozyAudio.playPomodoroBell();
        if (this.pomoMode === 'WORK') {
          this.pomoMode = 'BREAK';
          this.pomoTimeLeft = 5 * 60;
          this.addPomodoroTomato();
          if (this.socket) {
            this.socket.emit('study-focus-tick', { minutes: 5 });
          }
          this.showToast('🎉 Hoàn thành phiên Pomodoro 25 phút! (+1 🍅 Cà Chua, +25 🌟 Điểm Tri Thức)');
        } else {
          this.pomoMode = 'WORK';
          this.pomoTimeLeft = 25 * 60;
          this.showToast('⏱️ Hết giờ nghỉ giải lao! Bắt đầu phiên tập trung mới nào! 📚');
        }
      }
      this.updatePomodoroDisplay();
    }, 1000);
  }

  clearPomodoroInterval() {
    if (this.pomoTimer) {
      clearInterval(this.pomoTimer);
      this.pomoTimer = null;
    }
    if (this.myPlayer) {
      this.myPlayer.setFocusStatus(null);
      this.myPlayer.isTyping = false;
    }
    if (this.socket && this.lastSentFocus) {
      this.lastSentFocus = null;
      this.socket.emit('study-focus-status', { status: null });
    }
  }

  updatePomodoroDisplay() {
    const timeDisplay = document.getElementById('pomo-time-display');
    const modeLabel = document.getElementById('pomo-mode-label');
    const toggleBtn = document.getElementById('pomo-toggle-btn');

    const m = Math.floor(this.pomoTimeLeft / 60);
    const s = this.pomoTimeLeft % 60;
    const str = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;

    if (timeDisplay) timeDisplay.textContent = str;
    if (modeLabel) {
      modeLabel.textContent = (this.pomoMode === 'WORK') ? 'Tập trung:' : 'Giải lao:';
    }
    if (toggleBtn) {
      toggleBtn.textContent = (this.pomoState === 'RUNNING') ? 'Tạm dừng ⏸️' : 'Bắt đầu ⏱️';
    }

    // Deep Focus Visuals: screen glow, lamp warmth, typing hands & overhead badge
    const isWorking = (this.pomoState === 'RUNNING' && this.pomoMode === 'WORK');
    if (isWorking) {
      if (this.myPlayer) {
        this.myPlayer.setFocusStatus(`🍅 Tập trung (${str})`);
        if (this.myPlayer.isSitting && this.currentRoom === 'study') {
          this.myPlayer.isTyping = true;
          this.myPlayer.isAtDesk = true;
        }
      }
      if (this.socket && (!this.lastSentFocus || Date.now() - this.lastSentFocus > 12000)) {
        this.lastSentFocus = Date.now();
        this.socket.emit('study-focus-status', { status: `🍅 Tập trung (${str})` });
      }
      if (this.world && this.world.studyLamps) {
        this.world.studyLamps.forEach(lamp => {
          if (lamp.light) lamp.light.intensity = 1.35;
        });
      }
      if (this.world && this.world.studyLaptops) {
        this.world.studyLaptops.forEach(lap => {
          if (lap.screenGlow) lap.screenGlow.material.opacity = 0.95;
        });
      }
    } else {
      if (this.myPlayer) {
        this.myPlayer.setFocusStatus(null);
        this.myPlayer.isTyping = false;
      }
      if (this.socket && this.lastSentFocus) {
        this.lastSentFocus = null;
        this.socket.emit('study-focus-status', { status: null });
      }
      if (this.world && this.world.studyLamps) {
        this.world.studyLamps.forEach(lamp => {
          if (lamp.light) lamp.light.intensity = 0.85;
        });
      }
      if (this.world && this.world.studyLaptops) {
        this.world.studyLaptops.forEach(lap => {
          if (lap.screenGlow) lap.screenGlow.material.opacity = 0.55;
        });
      }
    }
  }

  // ==========================================
  // AI STUDY MENTOR & QUIZ GAME
  // ==========================================
  openNPCModal() {
    const modal = document.getElementById('npc-modal');
    if (!modal) return;

    const npc = this.nearNPC || {
      name: 'Thầy Cú Mèo',
      role: 'Cố vấn học tập AI, Đố vui dân gian & Đố mẹo thông thái',
      emoji: '🦉'
    };

    const nameTitle = document.getElementById('npc-name-title');
    const roleSub = document.getElementById('npc-role-subtitle');
    const avatar = document.getElementById('npc-avatar-circle');

    if (nameTitle) nameTitle.textContent = `${npc.name} (${npc.emoji})`;
    if (roleSub) roleSub.textContent = npc.role;
    if (avatar) avatar.textContent = npc.emoji;

    // Load initial quiz question if not yet loaded
    if (!this.currentQuiz) {
      this.fetchNewQuizQuestion();
    }

    const scoreDisplay = document.getElementById('quiz-score-display');
    if (scoreDisplay) scoreDisplay.textContent = `⭐ Điểm: ${this.wisdomScore || 0}`;

    const streakDisplay = document.getElementById('quiz-streak-display');
    if (streakDisplay) {
      if (this.quizStreak && this.quizStreak >= 2) {
        streakDisplay.style.display = 'inline-block';
        streakDisplay.textContent = `🔥 Chuỗi: ${this.quizStreak}`;
      } else {
        streakDisplay.style.display = 'none';
      }
    }

    // Initialize DTU section
    this.renderDTUSection(this.currentDTUSubTab || 'tong_quan');

    modal.style.display = 'flex';
  }

  async fetchNewQuizQuestion() {
    const questionText = document.getElementById('quiz-question-text');
    const catTag = document.getElementById('quiz-category-tag');
    const sourceTag = document.getElementById('quiz-source-tag');
    const optionsContainer = document.getElementById('quiz-options-container');
    const feedbackBox = document.getElementById('quiz-feedback-box');
    const nextBtn = document.getElementById('next-quiz-btn');

    if (questionText) questionText.textContent = 'Đang nạp câu đố từ Trí tuệ AI... 💭';
    if (optionsContainer) optionsContainer.innerHTML = '';
    if (feedbackBox) feedbackBox.style.display = 'none';
    if (nextBtn) nextBtn.style.display = 'none';

    try {
      const res = await fetch('/api/ai-mentor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'quiz',
          category: this.currentQuizCategory || 'all'
        })
      });
      const data = await res.json();
      if (data.success && data.quiz) {
        if (sourceTag) {
          sourceTag.textContent = '✨ Trí Tuệ Thầy Cú Mèo';
        }
        this.renderQuizQuestion(data.quiz);
      }
    } catch (err) {
      this.renderQuizQuestion({
        category: '🎋 Câu Đố Dân Gian',
        question: 'Thân em xưa ở bụi tre,\nMùa đông xếp lại mùa hè mở ra?\n(Là cái gì?)',
        options: ['A. Chiếc quạt nan', 'B. Chiếc chiếu trúc', 'C. Đôi đũa tre', 'D. Cây gậy tre'],
        answer: 0,
        explanation: 'Chiếc quạt nan / quạt giấy truyền thống: mùa hè mở ra quạt mát, mùa đông xếp lại cất đi!'
      });
    }
  }

  renderQuizQuestion(quiz) {
    this.currentQuiz = quiz;
    const questionText = document.getElementById('quiz-question-text');
    const catTag = document.getElementById('quiz-category-tag');
    const optionsContainer = document.getElementById('quiz-options-container');

    if (catTag) catTag.textContent = quiz.category;
    if (questionText) questionText.innerHTML = this.escapeHTML(quiz.question).replace(/\n/g, '<br>');
    if (!optionsContainer) return;

    optionsContainer.innerHTML = '';
    quiz.options.forEach((opt, idx) => {
      const cleanOpt = String(opt).replace(/^[A-D]\.\s*/, '');
      const btn = document.createElement('button');
      btn.className = 'quiz-opt-btn';
      btn.innerHTML = `<span class="opt-prefix" style="color: #2b7a78; font-weight: 800; margin-right: 6px;">${String.fromCharCode(65 + idx)}.</span> <span>${cleanOpt}</span>`;
      btn.addEventListener('click', () => this.handleQuizAnswer(idx, btn));
      optionsContainer.appendChild(btn);
    });
  }

  handleQuizAnswer(selectedIdx, clickedBtn) {
    if (!this.currentQuiz) return;
    const feedbackBox = document.getElementById('quiz-feedback-box');
    const nextBtn = document.getElementById('next-quiz-btn');
    const streakDisplay = document.getElementById('quiz-streak-display');
    const allBtns = document.querySelectorAll('.quiz-opt-btn');
    allBtns.forEach(b => b.disabled = true);

    const isCorrect = selectedIdx === this.currentQuiz.answer;

    if (isCorrect) {
      clickedBtn.classList.add('correct');
      cozyAudio.playQuizSuccess();
      const isDTUQuiz = this.currentQuiz.catKey === 'tri_thuc';
      const pointsEarned = isDTUQuiz ? 15 : 10;
      this.wisdomScore = (this.wisdomScore || 0) + pointsEarned;
      this.quizStreak = (this.quizStreak || 0) + 1;
      try {
        localStorage.setItem('cozy_wisdom_score', this.wisdomScore.toString());
      } catch (e) {}

      const scoreDisplay = document.getElementById('quiz-score-display');
      if (scoreDisplay) scoreDisplay.textContent = `⭐ Điểm: ${this.wisdomScore}`;

      if (streakDisplay) {
        streakDisplay.style.display = 'inline-block';
        streakDisplay.textContent = `🔥 Chuỗi: ${this.quizStreak}`;
      }

      if (feedbackBox) {
        feedbackBox.className = 'quiz-feedback-box success-msg';
        feedbackBox.style.background = '#e8f8f5';
        feedbackBox.style.color = '#00796b';
        feedbackBox.style.border = '1px solid #a3e4d7';
        const bonusMsg = isDTUQuiz ? '🎉 Xuất sắc! Bạn rất am hiểu về Đại học Duy Tân! (+15 Điểm Trí Tuệ)' : '🎉 Chính xác! (+10 Điểm Trí Tuệ)';
        feedbackBox.innerHTML = `<strong>${bonusMsg}</strong><p style="margin: 4px 0 0 0;">${this.currentQuiz.explanation}</p>`;
        feedbackBox.style.display = 'block';
      }
      this.showToast(isDTUQuiz ? 'Xuất sắc! Bạn vừa ghi +15 Điểm Trí Tuệ Duy Tân! 🎓⭐' : 'Chúc mừng! Bạn đã giải chính xác câu đố! ⭐');
    } else {
      clickedBtn.classList.add('wrong');
      cozyAudio.playQuizWrong();
      this.quizStreak = 0;
      if (streakDisplay) streakDisplay.style.display = 'none';

      // Highlight correct answer
      allBtns[this.currentQuiz.answer]?.classList.add('correct');

      if (feedbackBox) {
        feedbackBox.className = 'quiz-feedback-box error-msg';
        feedbackBox.style.background = '#ffeaa7';
        feedbackBox.style.color = '#d63031';
        feedbackBox.style.border = '1px solid #fab1a0';
        feedbackBox.innerHTML = `<strong>Chưa chính xác rồi!</strong><p style="margin: 4px 0 0 0;">${this.currentQuiz.explanation}</p>`;
        feedbackBox.style.display = 'block';
      }
    }

    if (nextBtn) nextBtn.style.display = 'inline-block';
  }

  formatMentorMarkdown(text) {
    if (!text) return '';
    let html = this.escapeHTML(text);
    // Bold: **text**
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    // Italic: *text*
    html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
    // Inline code: `text`
    html = html.replace(/`([^`]+)`/g, '<code style="background: rgba(43,122,120,0.08); padding: 1px 5px; border-radius: 4px; font-family: monospace; font-size: 11px;">$1</code>');
    // Blockquote: > text
    html = html.replace(/^>\s*(.*?)$/gm, '<blockquote style="border-left: 3px solid #2b7a78; margin: 4px 0; padding-left: 8px; color: #4a5568;">$1</blockquote>');
    // Numbered list items: 1. text
    html = html.replace(/^(\d+)\.\s+(.*?)$/gm, '<div style="margin: 3px 0 3px 6px;"><strong>$1.</strong> $2</div>');
    // Bullet list items: • text, - text, * text
    html = html.replace(/^[•\-\*]\s+(.*?)$/gm, '<div style="margin: 2px 0 2px 6px;">• $1</div>');
    // Paragraph spacing
    html = html.replace(/\n\n/g, '<div style="height: 6px;"></div>');
    html = html.replace(/\n/g, '<br>');
    return html;
  }

  async sendMentorMessage(userMsg) {
    const chatList = document.getElementById('mentor-chat-list');
    const input = document.getElementById('mentor-msg-input');
    if (!userMsg || !chatList) return;

    if (!this.mentorChatHistory) this.mentorChatHistory = [];

    // Append student message
    const userDiv = document.createElement('div');
    userDiv.className = 'mentor-msg-item student';
    userDiv.innerHTML = `<strong>Bạn:</strong><p>${this.escapeHTML(userMsg)}</p>`;
    chatList.appendChild(userDiv);
    chatList.scrollTop = chatList.scrollHeight;

    if (input) input.value = '';

    // Record student turn in history
    this.mentorChatHistory.push({ role: 'user', text: userMsg });

    // Typing indicator with animated dots
    const typingDiv = document.createElement('div');
    typingDiv.className = 'mentor-msg-item ai typing';
    typingDiv.innerHTML = `
      <div class="mentor-msg-header">
        <span class="mentor-msg-avatar">🦉</span>
        <strong class="mentor-msg-author">Thầy Cú Mèo</strong>
      </div>
      <div style="display: flex; align-items: center; gap: 7px;">
        <span>Thầy đang phân tích và soạn lời khuyên cho em</span>
        <div class="mentor-typing-dots"><span></span><span></span><span></span></div>
      </div>
    `;
    chatList.appendChild(typingDiv);
    chatList.scrollTop = chatList.scrollHeight;

    try {
      const res = await fetch('/api/ai-advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMsg,
          username: this.myUsername || 'Sinh viên Duy Tân',
          history: this.mentorChatHistory.slice(-8)
        })
      });
      const data = await res.json();
      if (typingDiv.parentNode) chatList.removeChild(typingDiv);

      const aiDiv = document.createElement('div');
      aiDiv.className = 'mentor-msg-item ai';
      const formattedReply = this.formatMentorMarkdown(data.reply || 'Thầy luôn ở đây đồng hành cùng các bạn sinh viên Duy Tân!');
      
      const aiTagHtml = data.isAI 
        ? `<span class="mentor-ai-tag" style="margin-left: auto;">Gemini 3.5</span>`
        : `<span class="mentor-ai-tag" style="margin-left: auto; background: #64748b;">Expert System</span>`;

      aiDiv.innerHTML = `
        <div class="mentor-msg-header">
          <span class="mentor-msg-avatar">🦉</span>
          <strong class="mentor-msg-author">Thầy Cú Mèo (Cố Vấn DTU)</strong>
          ${aiTagHtml}
        </div>
        <div class="mentor-msg-body">${formattedReply}</div>
      `;
      chatList.appendChild(aiDiv);
      chatList.scrollTop = chatList.scrollHeight;

      // Record AI turn in history
      this.mentorChatHistory.push({ role: 'model', text: data.reply || '' });

      // Audio feedback
      try {
        if (typeof cozyAudio !== 'undefined' && cozyAudio.playPop) {
          cozyAudio.playPop();
        }
      } catch (e) {}

    } catch (err) {
      if (typingDiv.parentNode) chatList.removeChild(typingDiv);
      const errDiv = document.createElement('div');
      errDiv.className = 'mentor-msg-item ai';
      errDiv.innerHTML = `
        <div class="mentor-msg-header">
          <span class="mentor-msg-avatar">🦉</span>
          <strong class="mentor-msg-author">Thầy Cú Mèo (Cố Vấn DTU)</strong>
        </div>
        <div class="mentor-msg-body">Thầy đang bận xem qua giáo trình một chút hoặc mạng chập chờn. Trò thử bấm gửi lại câu hỏi cho Thầy nhé! 🌿</div>
      `;
      chatList.appendChild(errDiv);
      chatList.scrollTop = chatList.scrollHeight;
    }
  }

  renderDTUSection(subTab = 'tong_quan') {
    const box = document.getElementById('dtu-content-box');
    if (!box) return;

    this.currentDTUSubTab = subTab;

    if (subTab === 'tong_quan') {
      box.innerHTML = `
        <div class="dtu-stat-grid">
          <div class="dtu-stat-item">
            <div class="dtu-stat-val">#482</div>
            <div class="dtu-stat-lbl">QS World 2025</div>
          </div>
          <div class="dtu-stat-item">
            <div class="dtu-stat-val">1994</div>
            <div class="dtu-stat-lbl">Năm Thành Lập</div>
          </div>
          <div class="dtu-stat-item">
            <div class="dtu-stat-val">07/10/24</div>
            <div class="dtu-stat-lbl">Chuyển "Đại Học"</div>
          </div>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">🌟 Bước Ngoặt Lịch Sử Thành "Đại Học"</span>
            <span class="dtu-card-badge">07/10/2024</span>
          </div>
          <p class="dtu-card-desc">Thủ tướng Chính phủ ký Quyết định số 1110/QĐ-TTg chuyển đổi mô hình từ <em>"Trường Đại học Duy Tân"</em> thành <strong>"ĐẠI HỌC DUY TÂN"</strong>. Đây là Đại học thứ 8 của Việt Nam và là Đại học ngoài công lập ĐẦU TIÊN của cả nước chuyển đổi thành công sang mô hình Đại học đa trường thành viên.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">🏛️ Cội Nguồn & Người Sáng Lập</span>
            <span class="dtu-card-badge">11/11/1994</span>
          </div>
          <p class="dtu-card-desc">Thành lập ngày 11/11/1994 bởi <strong>NGƯT. Lê Công Cơ</strong> - Chủ tịch Hội đồng Trường. Khởi đầu từ những ngày tháng gian khó, Duy Tân đã kiên định phát triển thành cơ sở giáo dục đại học tư thục hàng đầu, tiên phong trong công tác đào tạo và nghiên cứu khoa học tại miền Trung & cả nước.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">🎯 Triết Lý Giáo Dục & Sứ Mệnh</span>
            <span class="dtu-card-badge">Cốt Lõi</span>
          </div>
          <p class="dtu-card-desc"><strong>Triết lý giáo dục:</strong> <em>"Nhân văn - Dân tộc - Dân chủ - Đổi mới - Sáng tạo"</em>.<br><strong>Sứ mệnh:</strong> <em>"Tất cả vì quyền lợi học tập và việc làm của sinh viên"</em>, gắn kết đào tạo với thực tiễn doanh nghiệp và hội nhập quốc tế.</p>
        </div>
      `;
    } else if (subTab === 'co_so') {
      box.innerHTML = `
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">📍 Trụ Sở Chính (HQ)</span>
            <span class="dtu-card-badge">254 Nguyễn Văn Linh</span>
          </div>
          <p class="dtu-card-desc">Tọa lạc ngay trung tâm kinh tế - tài chính sầm uất của TP. Đà Nẵng, kết nối Cầu Rồng và Sân bay Quốc tế. Trụ sở đặt trung tâm điều hành, ban giám hiệu, thư viện điện tử thông minh và các hội trường lớn tổ chức hội nghị khoa học quốc tế.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">💻 Cơ Sở Công Nghệ Cao</span>
            <span class="dtu-card-badge">03 Quang Trung</span>
          </div>
          <p class="dtu-card-desc">Tòa nhà 8 tầng hiện đại giữa lòng thành phố, là "thủ phủ" của <strong>Trường Khoa học Máy tính (SCA)</strong>. Nơi quy tụ các phòng Lab lập trình AI, An toàn thông tin, Kỹ thuật phần mềm và hệ thống máy chủ đào tạo chuẩn quốc tế.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">🌿 Cơ Sở Sinh Thái & Y Khoa</span>
            <span class="dtu-card-badge">Hòa Khánh Nam</span>
          </div>
          <p class="dtu-card-desc">Khuôn viên xanh sinh thái rộng lớn tại phía Tây Bắc Đà Nẵng. Nơi sở hữu các xưởng thực hành cơ khí, kiến trúc công nghệ cao và đặc biệt là <strong>Trung tâm Mô phỏng Y khoa MedSIM</strong> chuẩn quốc tế hiện đại bậc nhất khu vực.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">📚 Cơ Sở Khoa Học Xã Hội</span>
            <span class="dtu-card-badge">209 Phan Thanh</span>
          </div>
          <p class="dtu-card-desc">Cơ sở giàu truyền thống gắn liền với lịch sử DTU, là không gian học tập sôi nổi của khối ngành Ngoại ngữ (Anh, Trung, Nhật, Hàn) và Khoa học Xã hội & Nhân văn.</p>
        </div>
      `;
    } else if (subTab === 'bang_vang') {
      box.innerHTML = `
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">🏆 QS World University Rankings 2025</span>
            <span class="dtu-card-badge">Top 500 Thế Giới</span>
          </div>
          <p class="dtu-card-desc">Đại học Duy Tân xuất sắc xếp hạng <strong>=482 thế giới</strong> trong bảng xếp hạng QS World danh giá, khẳng định vị thế uy tín trên bản đồ học thuật toàn cầu về chất lượng đào tạo và nghiên cứu.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">🇺🇸 Kiểm Định ABET (Hoa Kỳ)</span>
            <span class="dtu-card-badge">Chuẩn Mỹ Cao Nhất</span>
          </div>
          <p class="dtu-card-desc">Trường ngoài công lập ĐẦU TIÊN tại Việt Nam đạt chuẩn kiểm định ABET danh giá của Mỹ cho các chương trình <strong>Kỹ thuật Mạng</strong> và <strong>Hệ thống Thông tin</strong>. Bằng cấp được công nhận trên toàn thế giới.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">🌐 Kiểm Định UNWTO.TedQual</span>
            <span class="dtu-card-badge">Liên Hợp Quốc</span>
          </div>
          <p class="dtu-card-desc">Viện Đào tạo & Nghiên cứu Du lịch (HTi) được Tổ chức Du lịch Thế giới của Liên Hợp Quốc (UNWTO) chứng nhận kiểm định chất lượng đào tạo đạt chuẩn TedQual quốc tế.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">🩺 Trung Tâm Mô Phỏng Y Khoa MedSIM</span>
            <span class="dtu-card-badge">Y Dược Hiện Đại</span>
          </div>
          <p class="dtu-card-desc">Hệ thống mô hình bệnh nhân ảo và thiết bị mô phỏng phẫu thuật, cấp cứu lâm sàng tiên tiến giúp sinh viên Y đa khoa, Răng-Hàm-Mặt và Điều dưỡng cọ xát thực tế ngay từ giảng đường.</p>
        </div>
      `;
    } else if (subTab === 'sau_truong') {
      box.innerHTML = `
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">1. Trường Khoa Học Máy Tính (SCA)</span>
            <span class="dtu-card-badge">SCA</span>
          </div>
          <p class="dtu-card-desc">Đào tạo Kỹ thuật Phần mềm, Khoa học Máy tính, Trí tuệ Nhân tạo (AI), An toàn Thông tin & Mạng máy tính. Hợp tác chuyển giao giáo trình Carnegie Mellon University (CMU - Top 1 Hoa Kỳ về CNTT).</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">2. Trường Công Nghệ (SET)</span>
            <span class="dtu-card-badge">SET</span>
          </div>
          <p class="dtu-card-desc">Đào tạo Kỹ thuật Xây dựng, Kiến trúc, Kỹ thuật Cơ điện tử, Kỹ thuật Ô tô, Điện - Điện tử, Tự động hóa. Hợp tác chương trình tiên tiến với Cal Poly và Purdue University.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">3. Trường Kinh Tế (SBE)</span>
            <span class="dtu-card-badge">SBE</span>
          </div>
          <p class="dtu-card-desc">Đào tạo Quản trị Kinh doanh, Marketing, Tài chính - Ngân hàng, Kế toán, Thương mại Điện tử, Logistics và Quản lý chuỗi cung ứng. Hợp tác Penn State University.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">4. Viện Đào Tạo & Nghiên Cứu Du Lịch (HTi)</span>
            <span class="dtu-card-badge">HTi</span>
          </div>
          <p class="dtu-card-desc">Đào tạo Quản trị Khách sạn, Quản trị Nhà hàng & Dịch vụ Ăn uống, Hướng dẫn Du lịch đạt chuẩn kiểm định quốc tế UNWTO.TedQual.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">5. Trường Y - Dược (CMP)</span>
            <span class="dtu-card-badge">CMP</span>
          </div>
          <p class="dtu-card-desc">Đào tạo Bác sĩ Đa khoa, Bác sĩ Răng - Hàm - Mặt, Dược sĩ Đại học, Điều dưỡng Đa khoa với sự đồng hành của Đại học Y khoa Pittsburgh (Mỹ) và MedSIM.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">6. Trường KH Xã Hội & Ngôn Ngữ</span>
            <span class="dtu-card-badge">Social Sciences</span>
          </div>
          <p class="dtu-card-desc">Đào tạo chuyên sâu Ngôn ngữ Anh, Tiếng Trung thương mại, Tiếng Nhật, Tiếng Hàn, Quan hệ Quốc tế, Luật Kinh tế và Truyền thông Đa phương tiện.</p>
        </div>
      `;
    } else if (subTab === 'clb') {
      box.innerHTML = `
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">🗣️ CLB Tiếng Anh DEC (Duy Tan English Club)</span>
            <span class="dtu-card-badge">Ngôn Ngữ</span>
          </div>
          <p class="dtu-card-desc">CLB tiếng Anh lâu đời và sôi động bậc nhất, môi trường lý tưởng để rèn luyện kỹ năng nói tiếng Anh phản xạ, hùng biện, thuyết trình và đón tiếp các đoàn sinh viên quốc tế.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">🎸 CLB Âm Nhạc DTU Acoustic Club</span>
            <span class="dtu-card-badge">Âm Nhạc</span>
          </div>
          <p class="dtu-card-desc">Nơi hội tụ những tâm hồn yêu âm nhạc, guitar, cajon và ca hát. Thường xuyên tổ chức các đêm nhạc acoustic gây quỹ và biểu diễn tại các sự kiện trường.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">💃 Đội Nhảy Hiện Đại Rio Crew</span>
            <span class="dtu-card-badge">Vũ Đạo</span>
          </div>
          <p class="dtu-card-desc">Nhóm nhảy phong cách hiphop, Kpop cover và choreography đầy nhiệt huyết của DTU, giành nhiều giải thưởng cao trong các giải đấu Dance Battle sinh viên Đà Nẵng.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">🤝 Đội Tình Nguyện & Công Tác Xã Hội</span>
            <span class="dtu-card-badge">Thiện Nguyện</span>
          </div>
          <p class="dtu-card-desc">Chiến dịch Mùa hè xanh, Tiếp sức mùa thi, Hiến máu nhân đạo và các dự án vì cộng đồng, lan tỏa giá trị cốt lõi <em>"Nhân văn"</em> của sinh viên Đại học Duy Tân.</p>
        </div>
      `;
    }
  }

  initEvents() {
    window.addEventListener('keydown', (e) => {
      if (document.activeElement.tagName === 'INPUT') return;

      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          this.keys.forward = true;
          this.clickTarget = null;
          this.pendingSitSpot = null;
          if (this.isFishing) this.stopFishing();
          break;
        case 'KeyS':
        case 'ArrowDown':
          this.keys.backward = true;
          this.clickTarget = null;
          this.pendingSitSpot = null;
          if (this.isFishing) this.stopFishing();
          break;
        case 'KeyA':
        case 'ArrowLeft':
          this.keys.left = true;
          this.clickTarget = null;
          this.pendingSitSpot = null;
          if (this.isFishing) this.stopFishing();
          break;
        case 'KeyD':
        case 'ArrowRight':
          this.keys.right = true;
          this.clickTarget = null;
          this.pendingSitSpot = null;
          if (this.isFishing) this.stopFishing();
          break;
        case 'Space':
          e.preventDefault();
          this.triggerJump();
          break;
        case 'KeyT':
          this.toggleSmartTV();
          break;
        case 'KeyE':
          if (this.myPlayer && this.myPlayer.isSitting) {
            this.toggleSit();
          } else if (this.nearCorkboard) {
            this.toggleTodoModal();
          } else if (this.nearLeaderboard) {
            this.toggleLeaderboardModal();
          } else if (this.nearBookshelf) {
            this.toggleFlashcardModal();
          } else if (this.nearNPC) {
            this.openNPCModal();
          } else if (this.nearRemote) {
            this.toggleSmartTV();
          } else if (this.nearChair) {
            this.sitAtSpot(this.nearChair);
          } else {
            this.toggleSit();
          }
          break;
        case 'KeyF':
          this.handleFishingAction();
          break;
        case 'Digit1': this.sendEmote('❤️'); break;
        case 'Digit2': this.sendEmote('👋'); break;
        case 'Digit3': this.sendEmote('☕'); break;
        case 'Digit4': this.sendEmote('💤'); break;
        case 'Digit5': this.sendEmote('🎵'); break;
        case 'Digit6': this.sendEmote('🌸'); break;
      }
    });

    window.addEventListener('keyup', (e) => {
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp': this.keys.forward = false; break;
        case 'KeyS':
        case 'ArrowDown': this.keys.backward = false; break;
        case 'KeyA':
        case 'ArrowLeft': this.keys.left = false; break;
        case 'KeyD':
        case 'ArrowRight': this.keys.right = false; break;
      }
    });

    let isDragging = false;
    let downPos = { x: 0, y: 0 };

    // Allow seamless right-click camera rotation even when cursor starts over 3D TV screen
    window.addEventListener('mousedown', (e) => {
      if (e.button === 2) {
        const tvContainer = document.getElementById('tv-world-container');
        if (tvContainer) tvContainer.style.pointerEvents = 'none';
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) {
        const tvContainer = document.getElementById('tv-world-container');
        if (tvContainer) tvContainer.style.pointerEvents = 'auto';
      }
    });

    this.renderer.domElement.addEventListener('pointerdown', (e) => {
      downPos = { x: e.clientX, y: e.clientY };
      isDragging = false;
    });

    this.renderer.domElement.addEventListener('pointermove', (e) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) {
        isDragging = true;
      }
      if (this.currentRoom === 'study' && this.world) {
        const mouseX = (e.clientX / window.innerWidth) * 2 - 1;
        const mouseY = -(e.clientY / window.innerHeight) * 2 + 1;
        this.raycaster.setFromCamera({ x: mouseX, y: mouseY }, this.camera);
        const interactables = [
          ...(this.world.studyTVGroup ? this.world.studyTVGroup.children : [this.world.studyTVScreenMesh]),
          ...(this.world.studyTVRemoteGroup ? this.world.studyTVRemoteGroup.children : [this.world.studyTVRemoteMesh]),
          ...(this.world.studyChairs || []),
          ...(this.world.studyNPCMeshes || [])
        ].filter(Boolean);
        const hits = this.raycaster.intersectObjects(interactables, true);
        this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'default';
      }
    });

    this.renderer.domElement.addEventListener('pointerup', (e) => {
      if (isDragging || e.button !== 0) return;
      this.handleClickToMove(e.clientX, e.clientY);
    });

    this.setupHUDControls();
  }

  handleClickToMove(clientX, clientY) {
    if (!this.myPlayer) return;
    if (this.isFishing) this.stopFishing();

    this.mouse.x = (clientX / window.innerWidth) * 2 - 1;
    this.mouse.y = -(clientY / window.innerHeight) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);

    // In Study Room: Check interactive 3D TV Remote, 3D TV Screen, all study chairs, and Teacher NPC
    if (this.currentRoom === 'study' && this.world) {
      // 1. Click 3D Remote on Table A
      const remoteTargets = (this.world.studyTVRemoteGroup ? this.world.studyTVRemoteGroup.children : [this.world.studyTVRemoteMesh]).filter(Boolean);
      if (remoteTargets.length > 0) {
        const remoteHits = this.raycaster.intersectObjects(remoteTargets, true);
        if (remoteHits.length > 0) {
          this.toggleSmartTV();
          return;
        }
      }

      // 2. Click directly on 3D Smart TV on wall
      const tvTargets = (this.world.studyTVGroup ? this.world.studyTVGroup.children : [this.world.studyTVScreenMesh]).filter(Boolean);
      const tvHits = this.raycaster.intersectObjects(tvTargets, true);
      if (tvHits.length > 0) {
        this.toggleSmartTV();
        return;
      }

      // 3. Click directly on ANY chair in study room to sit down
      if (this.world.studyChairs && this.world.studyChairs.length > 0) {
        const chairHits = this.raycaster.intersectObjects(this.world.studyChairs, true);
        if (chairHits.length > 0) {
          let hitObj = chairHits[0].object;
          while (hitObj && (!hitObj.userData || !hitObj.userData.spot) && hitObj.parent) {
            hitObj = hitObj.parent;
          }
          if (hitObj && hitObj.userData && hitObj.userData.spot) {
            this.sitAtSpot(hitObj.userData.spot);
            return;
          }
        }
      }

      // 4. Click directly on Teacher NPC (Thầy Cú Mèo)
      if (this.world.studyNPCMeshes && this.world.studyNPCMeshes.length > 0) {
        const npcHits = this.raycaster.intersectObjects(this.world.studyNPCMeshes, true);
        if (npcHits.length > 0) {
          const curP = this.myPlayer.group.position;
          const distToNPC = Math.hypot(curP.x - (-2.6), curP.z - (-3.8));
          if (distToNPC <= 3.6) {
            this.nearNPC = {
              name: 'Thầy Cú Mèo',
              role: 'Cố vấn học tập AI, Đố vui dân gian & Đố mẹo thông thái',
              emoji: '🦉'
            };
            this.openNPCModal();
          } else {
            // Student clicked from across the room: walk character smoothly right up to the Teacher!
            this.pendingNPCTalk = true;
            this.clickTarget = new THREE.Vector3(-1.8, 0, -3.2);
            if (this.world) this.world.showClickTarget(-1.8, -3.2);
            if (this.myPlayer.isSitting) {
              this.myPlayer.isSitting = false;
              this.myPlayer.sitY = 0;
            }
            this.showToast('Đang bước tới chỗ Thầy Cú Mèo... 🦉🚶');
          }
          return;
        }
      }

      // 5. Click Corkboard on back wall (Shared Todo List)
      if (this.world.studyCorkboardMeshes && this.world.studyCorkboardMeshes.length > 0) {
        const corkHits = this.raycaster.intersectObjects(this.world.studyCorkboardMeshes, true);
        if (corkHits.length > 0) {
          this.toggleTodoModal();
          return;
        }
      }

      // 6. Click Leaderboard Plaque on back wall (Study Points & Streaks)
      if (this.world.studyLeaderboardMeshes && this.world.studyLeaderboardMeshes.length > 0) {
        const lbHits = this.raycaster.intersectObjects(this.world.studyLeaderboardMeshes, true);
        if (lbHits.length > 0) {
          this.toggleLeaderboardModal();
          return;
        }
      }

      // 7. Click Bookshelves (Interactive Flashcards)
      if (this.world.studyBookshelves && this.world.studyBookshelves.length > 0) {
        const bsHits = this.raycaster.intersectObjects(this.world.studyBookshelves, true);
        if (bsHits.length > 0) {
          this.toggleFlashcardModal();
          return;
        }
      }
    }

    let targets = [];
    if (this.currentRoom === 'island') {
      targets = [
        this.world.grassMesh,
        this.world.waterMesh,
        this.world.shoreMesh,
        this.world.pondBedMesh,
        this.world.dockMesh
      ].filter(Boolean);
    } else if (this.currentRoom === 'study' && this.world.studyFloor) {
      targets = [this.world.studyFloor];
    } else if (this.currentRoom === 'lounge' && this.world.loungeFloor) {
      targets = [this.world.loungeFloor];
    }

    const intersects = this.raycaster.intersectObjects(targets);

    if (intersects.length > 0) {
      this.pendingSitSpot = null;
      const point = intersects[0].point;
      if (this.currentRoom === 'island') {
        const dist = Math.hypot(point.x, point.z);
        if (dist < 24.2) {
          this.clickTarget = new THREE.Vector3(point.x, point.y, point.z);
          this.world.showClickTarget(point.x, point.z);
          if (this.myPlayer.isSitting) {
            this.myPlayer.isSitting = false;
            this.myPlayer.sitY = 0;
          }
        }
      } else {
        this.clickTarget = new THREE.Vector3(point.x, 0, point.z);
        this.world.showClickTarget(point.x, point.z);
        if (this.myPlayer.isSitting) {
          this.myPlayer.isSitting = false;
          this.myPlayer.sitY = 0;
        }
      }
    }
  }

  triggerJump() {
    if (!this.myPlayer) return;
    if (this.isFishing) this.stopFishing();
    
    let isSuperBounce = false;
    let power = 8.5;
    let hitBouncer = null;

    if (this.currentRoom === 'island' && this.world.bouncers) {
      this.world.bouncers.forEach(b => {
        const pDist = Math.hypot(this.myPlayer.group.position.x - b.x, this.myPlayer.group.position.z - b.z);
        if (pDist < b.radius) {
          isSuperBounce = true;
          power = b.bouncePower;
          hitBouncer = b;
        }
      });
    }

    if (!this.myPlayer.isJumping || isSuperBounce) {
      this.myPlayer.jump(power);
      if (isSuperBounce) {
        this.world.squashMushroom(hitBouncer);
        cozyAudio.playBounce();
        this.showToast('BOING! 🍄 Nấm nhún lò xo!');
      } else {
        cozyAudio.playJump();
      }
      if (this.socket) {
        this.socket.emit('player-jump');
      }
      if (this.myPlayer.isSitting) {
        this.myPlayer.isSitting = false;
        this.myPlayer.sitY = 0;
      }
    }
  }

  toggleSit() {
    if (!this.myPlayer) return;
    if (this.isFishing) this.stopFishing();
    this.myPlayer.isSitting = !this.myPlayer.isSitting;
    if (this.myPlayer.isSitting) {
      this.clickTarget = null;
      this.myPlayer.isMoving = false;

      // Find nearest sit spot in current room
      let nearestSpot = null;
      let minDist = 2.4;
      if (this.world && this.world.sitSpots) {
        for (const spot of this.world.sitSpots) {
          if (spot.room && spot.room !== this.currentRoom) continue;
          if (!spot.room && this.currentRoom !== 'island') continue;
          const dist = Math.hypot(this.myPlayer.group.position.x - spot.x, this.myPlayer.group.position.z - spot.z);
          if (dist < minDist) {
            minDist = dist;
            nearestSpot = spot;
          }
        }
      }

      if (nearestSpot) {
        this.myPlayer.sitY = nearestSpot.y !== undefined ? nearestSpot.y : 0;
        this.myPlayer.group.position.set(nearestSpot.x, this.myPlayer.sitY, nearestSpot.z);
        if (nearestSpot.rot !== undefined) {
          this.myPlayer.group.rotation.y = nearestSpot.rot;
        } else if (nearestSpot.lookX !== undefined) {
          const dx = nearestSpot.lookX - nearestSpot.x;
          const dz = nearestSpot.lookZ - nearestSpot.z;
          this.myPlayer.group.rotation.y = Math.atan2(dx, dz);
        }
        const label = nearestSpot.label || (this.currentRoom === 'study' ? 'vị trí học tập' : 'chỗ ngồi');
        this.showToast(`Đã ngồi vào ${label}! 🪑`);
      } else {
        this.myPlayer.sitY = 0;
        this.myPlayer.isAtDesk = (this.currentRoom === 'study');
        if (this.pomoState === 'RUNNING' && this.pomoMode === 'WORK') {
          this.myPlayer.isTyping = true;
        }
        this.showToast(this.currentRoom === 'study' ? 'Bạn đang ngồi học tập chăm chỉ... 🍅' : 'Bạn đang ngồi thư giãn... 🍃');
      }
    } else {
      this.myPlayer.sitY = 0;
      this.myPlayer.isAtDesk = false;
      this.myPlayer.isTyping = false;
      this.myPlayer.group.position.y = this.myPlayer.floorY || 0;
      this.showToast('Đã đứng dậy! 🚶');
    }
    this.sendNetworkMove();
    this.updateHUDControlsText();
  }

  sitAtSpot(spot) {
    if (!this.myPlayer || !spot) return;
    if (this.isFishing) this.stopFishing();

    const curPos = this.myPlayer.group.position;
    const dist = Math.hypot(curPos.x - spot.x, curPos.z - spot.z);

    // If close enough (within 2.2m), snap and sit down immediately
    if (dist <= 2.2) {
      this.clickTarget = null;
      this.pendingSitSpot = null;
      this.myPlayer.isMoving = false;
      this.myPlayer.isSitting = true;
      this.myPlayer.isAtDesk = (spot.room === 'study');
      if (this.pomoState === 'RUNNING' && this.pomoMode === 'WORK') {
        this.myPlayer.isTyping = true;
      }
      this.myPlayer.sitY = spot.y !== undefined ? spot.y : 0.46;
      this.myPlayer.group.position.set(spot.x, this.myPlayer.sitY, spot.z);
      if (spot.rot !== undefined) {
        this.myPlayer.group.rotation.y = spot.rot;
      } else if (spot.lookX !== undefined) {
        const dx = spot.lookX - spot.x;
        const dz = spot.lookZ - spot.z;
        this.myPlayer.group.rotation.y = Math.atan2(dx, dz);
      }
      this.showToast(`Đã ngồi vào ${spot.label || 'ghế'}! 🪑`);
      this.sendNetworkMove();
      this.updateHUDControlsText();
    } else {
      // Otherwise walk over to the chair and sit down upon arrival
      this.pendingSitSpot = spot;
      this.clickTarget = new THREE.Vector3(spot.x, 0, spot.z);
      if (this.world) this.world.showClickTarget(spot.x, spot.z);
      if (this.myPlayer.isSitting) {
        this.myPlayer.isSitting = false;
        this.myPlayer.sitY = 0;
      }
      this.showToast(`Đang đi tới ${spot.label || 'ghế'}... 🚶`);
    }
  }

  updateHUDControlsText() {
    const sitBtn = document.getElementById('sit-btn');
    if (sitBtn) {
      if (this.myPlayer && this.myPlayer.isSitting) {
        sitBtn.innerHTML = '🚶 Đứng dậy [E]';
      } else if (this.nearCorkboard) {
        sitBtn.innerHTML = '📋 Mục Tiêu [E]';
      } else if (this.nearLeaderboard) {
        sitBtn.innerHTML = '🏆 Bảng Vàng [E]';
      } else if (this.nearBookshelf) {
        sitBtn.innerHTML = '📚 Flashcards [E]';
      } else if (this.nearChair) {
        sitBtn.innerHTML = '🪑 Ngồi [E]';
      } else {
        sitBtn.innerHTML = '🍃 Ngồi [E]';
      }
    }
  }

  triggerScreenShake(intensity = 0.22, duration = 0.22) {
    this.screenShakeIntensity = intensity;
    this.screenShakeDuration = duration;
    this.screenShakeTimer = duration;
  }

  initFishingLine() {
    if (this.fishingLineMesh) return;
    const lineGeo = new THREE.BufferGeometry();
    const pos = new Float32Array(6);
    lineGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.82
    });
    this.fishingLineMesh = new THREE.Line(lineGeo, lineMat);
    this.scene.add(this.fishingLineMesh);
  }

  updateFishingLine() {
    if (!this.myPlayer || !this.activeBobber) {
      this.removeFishingLine();
      return;
    }
    this.initFishingLine();

    const tipPos = new THREE.Vector3();
    this.myPlayer.getRodTipWorldPosition(tipPos);
    const bobberPos = this.activeBobber.group.position;

    const posAttr = this.fishingLineMesh.geometry.attributes.position;
    const pos = posAttr.array;

    pos[0] = tipPos.x;
    pos[1] = tipPos.y;
    pos[2] = tipPos.z;

    pos[3] = bobberPos.x;
    pos[4] = bobberPos.y + 0.06;
    pos[5] = bobberPos.z;

    posAttr.needsUpdate = true;
  }

  removeFishingLine() {
    if (this.fishingLineMesh) {
      this.scene.remove(this.fishingLineMesh);
      this.fishingLineMesh.geometry.dispose();
      this.fishingLineMesh.material.dispose();
      this.fishingLineMesh = null;
    }
  }

  // ==========================================
  // COZY REALISTIC FISHING SYSTEM
  // ==========================================
  handleFishingAction() {
    if (!this.nearPond || this.currentRoom !== 'island') return;

    if (this.fishingState === 'IDLE') {
      this.startFishing();
    } else if (this.fishingState === 'BITING' || this.fishingState === 'REELING') {
      this.onReelTap();
    } else if (this.fishingState === 'WAITING' || this.fishingState === 'NIBBLING') {
      this.stopFishing();
      this.showToast('Bạn đã thu cần câu lại. 🍃');
    }
  }

  startFishing() {
    if (!this.myPlayer) return;
    this.isFishing = true;
    this.fishingState = 'CASTING';
    this.clickTarget = null;
    this.myPlayer.isMoving = false;
    if (this.myPlayer.isSitting) {
      this.myPlayer.isSitting = false;
      this.myPlayer.sitY = 0;
    }
    this.currentPulls = 0;
    this.requiredPulls = 2 + Math.floor(Math.random() * 3);
    this.bobberDip = 0;

    // Face towards pond center (-9.5, 7.5)
    const pPos = this.myPlayer.group.position;
    const dx = -9.5 - pPos.x;
    const dz = 7.5 - pPos.z;
    this.myPlayer.group.rotation.y = Math.atan2(dx, dz);

    const fishBtn = document.getElementById('fish-btn');
    if (fishBtn) {
      fishBtn.classList.remove('biting');
      fishBtn.innerHTML = '🎣 Đang quăng cần...';
    }

    if (this.socket) {
      this.socket.emit('player-fish-start');
    }

    const d = Math.hypot(dx, dz) || 1;
    const targetBobberX = pPos.x + (dx / d) * 2.3;
    const targetBobberZ = pPos.z + (dz / d) * 2.3;

    this.myPlayer.playCastAnimation(
      () => {
        cozyAudio.playWhoosh();
        const flyGeo = new THREE.SphereGeometry(0.08, 8, 8);
        const flyMat = new THREE.MeshToonMaterial({ color: 0xff4757 });
        const flyMesh = new THREE.Mesh(flyGeo, flyMat);
        const startPos = new THREE.Vector3(pPos.x, pPos.y + 1.25, pPos.z);
        flyMesh.position.copy(startPos);
        this.scene.add(flyMesh);

        this.activeFlyingBobber = {
          mesh: flyMesh,
          start: startPos,
          end: new THREE.Vector3(targetBobberX, 0.02, targetBobberZ),
          targetX: targetBobberX,
          targetZ: targetBobberZ,
          time: 0,
          duration: 0.36
        };
      },
      () => {}
    );
  }

  scheduleFishingBite() {
    this.clearFishingTimers();

    const nibble1Time = 1500 + Math.random() * 900;
    const t1 = setTimeout(() => {
      if (!this.isFishing || this.fishingState !== 'WAITING') return;
      this.fishingState = 'NIBBLING';
      this.triggerNibble(1);

      const nibble2Time = 1300 + Math.random() * 700;
      const t2 = setTimeout(() => {
        if (!this.isFishing || (this.fishingState !== 'WAITING' && this.fishingState !== 'NIBBLING')) return;
        this.triggerNibble(2);

        const biteTime = 1100 + Math.random() * 600;
        const t3 = setTimeout(() => {
          if (!this.isFishing) return;
          this.triggerBite();
        }, biteTime);
        this.fishingTimers.push(t3);
      }, nibble2Time);
      this.fishingTimers.push(t2);
    }, nibble1Time);
    this.fishingTimers.push(t1);
  }

  triggerNibble(num) {
    cozyAudio.playNibble();
    if (this.activeBobber) {
      this.bobberDip = 0.08;
      if (this.activeBobber.ring) {
        this.activeBobber.ring.scale.set(1.9, 1.9, 1.9);
        this.activeBobber.ring.material.opacity = 0.85;
      }
    }
    const fishBtn = document.getElementById('fish-btn');
    if (fishBtn) {
      fishBtn.innerHTML = num === 1 ? '🐟 Cá đang rỉa mồi nhẹ...' : '🐟 Cá chú ý đến phao...';
    }
  }

  triggerBite() {
    this.fishingState = 'BITING';
    this.currentPulls = 0;
    cozyAudio.playFishBite();
    this.myPlayer.showBubble('❗', true);
    this.myPlayer.bendRod(true);

    if (this.activeBobber) {
      this.bobberDip = 0.22;
      this.world.spawnFishingSplash(this.activeBobber.group.position.x, this.activeBobber.group.position.z, 14, 1.0);
      if (this.activeBobber.ring) {
        this.activeBobber.ring.scale.set(2.8, 2.8, 2.8);
        this.activeBobber.ring.material.opacity = 1.0;
      }
    }

    this.triggerScreenShake(0.12, 0.18);

    const fishBtn = document.getElementById('fish-btn');
    if (fishBtn) {
      fishBtn.classList.add('biting');
      fishBtn.innerHTML = '⚡ GIẬT CẦN NGAY! [F]';
    }

    this.biteTimer = setTimeout(() => {
      if (this.fishingState === 'BITING' || this.fishingState === 'REELING') {
        this.showToast('Cá đã giật mạnh rồi bơi mất... Hãy thử lại nhé! 🍃');
        this.stopFishing();
      }
    }, 3600);
  }

  onReelTap() {
    if (!this.isFishing) return;
    if (this.fishingState !== 'BITING' && this.fishingState !== 'REELING') return;

    this.fishingState = 'REELING';
    this.currentPulls++;

    this.myPlayer.playJerkAnimation(false);
    cozyAudio.playRodJerk();
    this.triggerScreenShake(0.24, 0.22);

    if (this.activeBobber) {
      this.world.spawnFishingSplash(this.activeBobber.group.position.x, this.activeBobber.group.position.z, 18, 1.4);
      this.bobberDip = 0.22;
      if (this.activeBobber.ring) {
        this.activeBobber.ring.scale.set(2.8 + this.currentPulls * 0.4, 2.8 + this.currentPulls * 0.4, 1);
        this.activeBobber.ring.material.opacity = 1.0;
      }
    }

    const jerkEmotes = ['⚡ GIẬT!', '⚡ KÉO!', '⚡ RÁNG LÊN!', '⚡ GẮNG SỨC!'];
    this.myPlayer.showBubble(jerkEmotes[(this.currentPulls - 1) % jerkEmotes.length], true);

    if (this.requiredPulls > 1 && this.currentPulls < this.requiredPulls && Math.random() < 0.12) {
      this.showToast('Úi! Cá đã cắn đứt mồi rồi bơi mất... Hãy thử lại nhé! 🍃');
      this.stopFishing();
      return;
    }

    clearTimeout(this.biteTimer);
    this.biteTimer = setTimeout(() => {
      if (this.fishingState === 'REELING') {
        this.showToast('Cá đã tuột mất khỏi lưỡi câu... 🍃');
        this.stopFishing();
      }
    }, 2800);

    const fishBtn = document.getElementById('fish-btn');
    if (this.currentPulls >= this.requiredPulls) {
      this.triggerCatchSuccess();
    } else {
      if (fishBtn) {
        const prompts = [
          '⚡ GIẰNG CO CÁ! [F]',
          '⚡ KÉO MẠNH DÂY CÂU! [F]',
          '⚡ CÁ ĐANG VÙNG VẪY! [F]',
          '⚡ DÙNG SỨC GIẬT LÊN! [F]'
        ];
        fishBtn.innerHTML = prompts[(this.currentPulls - 1) % prompts.length];
      }
    }
  }

  triggerCatchSuccess() {
    this.fishingState = 'CELEBRATING';
    this.clearFishingTimers();

    const caught = getRandomLoot();
    this.fishCount++;

    if (!this.fishInventory[caught.name]) {
      this.fishInventory[caught.name] = {
        name: caught.name,
        emoji: caught.emoji,
        desc: caught.desc,
        weight: caught.weight,
        count: 0
      };
    }
    this.fishInventory[caught.name].count++;

    try {
      localStorage.setItem('cozy_fish_inv', JSON.stringify(this.fishInventory));
    } catch (e) {}

    const fishCountEl = document.getElementById('fish-count-text');
    if (fishCountEl) fishCountEl.textContent = this.fishCount;

    const fishBtn = document.getElementById('fish-btn');
    if (fishBtn) {
      fishBtn.classList.remove('biting');
      fishBtn.innerHTML = '🎣 Buông cần [F]';
    }

    this.myPlayer.playJerkAnimation(true);
    this.triggerScreenShake(0.38, 0.35);

    const startPos = this.activeBobber ? this.activeBobber.group.position.clone() : new THREE.Vector3(-9.5, 0, 7.5);
    const pPos = this.myPlayer.group.position;
    const endPos = new THREE.Vector3(pPos.x, pPos.y + 1.48, pPos.z);
    this.world.spawnFishingSplash(startPos.x, startPos.z, 28, 2.2);

    cozyAudio.playHeavySplash();
    cozyAudio.playFishCatch();

    if (this.activeBobber) {
      this.scene.remove(this.activeBobber.group);
      this.activeBobber = null;
    }
    this.removeFishingLine();

    this.myPlayer.bendRod(false);
    this.isFishing = false;

    this.launchLeapingFish(startPos, endPos, caught, () => {
      this.myPlayer.showCaughtFish3D(caught);

      const catchTitle = document.getElementById('catch-title');
      if (catchTitle) catchTitle.textContent = '🎉 TUYỆT VỜI! BẠN VỪA CÂU ĐƯỢC:';
      document.getElementById('catch-emoji').textContent = caught.emoji;
      document.getElementById('catch-name').textContent = caught.name;
      document.getElementById('catch-desc').textContent = caught.desc;
      document.getElementById('catch-modal').style.display = 'flex';

      this.myPlayer.showBubble(caught.emoji, true);

      if (this.socket) {
        this.socket.emit('player-fish-catch', {
          fishName: caught.name,
          emoji: caught.emoji
        });
      }

      this.fishingState = 'IDLE';
    });
  }

  launchLeapingFish(startPos, endPos, fishData, onComplete) {
    const leapGroup = new THREE.Group();
    leapGroup.position.copy(startPos);

    const name = fishData.name || '';
    let fishColor = 0xffa500;
    if (name.includes('Nemo')) fishColor = 0xff5400;
    else if (name.includes('Nóc')) fishColor = 0xffee32;
    else if (name.includes('Bạch Tuộc')) fishColor = 0xff70a6;
    else if (name.includes('Rùa')) fishColor = 0x52b788;
    else if (name.includes('Ngọc')) fishColor = 0x70d6ff;
    else if (name.includes('Thư')) fishColor = 0x06d6a0;

    let tailMesh = null;

    if (name.includes('Thư')) {
      const botGeo = new THREE.CylinderGeometry(0.09, 0.1, 0.35, 8);
      const botMat = new THREE.MeshToonMaterial({ color: 0x83c5be, transparent: true, opacity: 0.8 });
      const bottle = new THREE.Mesh(botGeo, botMat);
      bottle.rotation.z = Math.PI / 4;
      leapGroup.add(bottle);
      const corkGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.08, 8);
      const cork = new THREE.Mesh(corkGeo, new THREE.MeshToonMaterial({ color: 0x9c6644 }));
      cork.position.set(-0.14, 0.14, 0);
      leapGroup.add(cork);
    } else {
      const bodyGeo = new THREE.SphereGeometry(0.22, 10, 8);
      bodyGeo.scale(1.8, 0.8, 0.5);
      const bodyMat = new THREE.MeshToonMaterial({ color: fishColor, roughness: 0.3 });
      const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
      leapGroup.add(bodyMesh);

      const eyeGeo = new THREE.SphereGeometry(0.05, 6, 6);
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
      const eye1 = new THREE.Mesh(eyeGeo, eyeMat);
      eye1.position.set(0.22, 0.08, 0.1);
      leapGroup.add(eye1);
      const eye2 = new THREE.Mesh(eyeGeo, eyeMat);
      eye2.position.set(0.22, 0.08, -0.1);
      leapGroup.add(eye2);

      const tailGeo = new THREE.ConeGeometry(0.16, 0.32, 4);
      tailGeo.rotateX(Math.PI / 2);
      tailMesh = new THREE.Mesh(tailGeo, bodyMat);
      tailMesh.position.set(-0.4, 0, 0);
      leapGroup.add(tailMesh);
    }

    const splashCount = 14;
    const splashGeo = new THREE.BufferGeometry();
    const splashPos = new Float32Array(splashCount * 3);
    for (let i = 0; i < splashCount; i++) {
      const a = (i / splashCount) * Math.PI * 2;
      splashPos[i * 3 + 0] = Math.cos(a) * 0.35;
      splashPos[i * 3 + 1] = Math.random() * 0.45;
      splashPos[i * 3 + 2] = Math.sin(a) * 0.35;
    }
    splashGeo.setAttribute('position', new THREE.BufferAttribute(splashPos, 3));
    const splashMat = new THREE.PointsMaterial({
      color: 0xcae9ff,
      size: 0.14,
      transparent: true,
      opacity: 0.95
    });
    const splashPoints = new THREE.Points(splashGeo, splashMat);
    splashPoints.position.copy(startPos);
    this.scene.add(splashPoints);

    this.scene.add(leapGroup);

    this.activeLeapingFish = {
      group: leapGroup,
      tail: tailMesh,
      splash: splashPoints,
      splashTimer: 0.5,
      start: startPos.clone(),
      end: endPos.clone(),
      time: 0,
      duration: 0.72,
      onComplete: onComplete
    };
  }

  stopFishing() {
    this.clearFishingTimers();

    if (this.activeFlyingBobber) {
      this.scene.remove(this.activeFlyingBobber.mesh);
      this.activeFlyingBobber = null;
    }

    if (this.activeBobber) {
      this.scene.remove(this.activeBobber.group);
      this.activeBobber = null;
    }

    this.removeFishingLine();

    this.isFishing = false;
    this.fishingState = 'IDLE';
    this.currentPulls = 0;
    this.bobberDip = 0;

    if (this.myPlayer) {
      this.myPlayer.setFishing(false);
      this.myPlayer.bendRod(false);
    }

    const fishBtn = document.getElementById('fish-btn');
    if (fishBtn) {
      fishBtn.classList.remove('biting');
      fishBtn.innerHTML = '🎣 Buông cần [F]';
    }

    if (this.socket) {
      this.socket.emit('player-fish-stop');
    }
  }

  clearFishingTimers() {
    if (this.fishingTimers && this.fishingTimers.length) {
      this.fishingTimers.forEach(t => clearTimeout(t));
      this.fishingTimers = [];
    }
    clearTimeout(this.biteTimer);
    this.biteTimer = null;
  }

  setupHUDControls() {
    // 1. Room Switcher Dropdown
    const roomSwitchBtn = document.getElementById('room-switch-btn');
    const roomDropdown = document.getElementById('room-dropdown');
    if (roomSwitchBtn && roomDropdown) {
      roomSwitchBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = roomDropdown.style.display === 'block';
        roomDropdown.style.display = isOpen ? 'none' : 'block';
      });

      document.addEventListener('click', (e) => {
        if (!roomDropdown.contains(e.target) && !roomSwitchBtn.contains(e.target)) {
          roomDropdown.style.display = 'none';
        }
      });

      document.querySelectorAll('.room-option').forEach((opt) => {
        opt.addEventListener('click', () => {
          const room = opt.getAttribute('data-room');
          if (room && room !== this.currentRoom) {
            this.switchRoom(room);
          }
        });
      });

      // Leave Private Room button
      const leaveRoomBtn = document.getElementById('dropdown-leave-room-btn');
      if (leaveRoomBtn) {
        leaveRoomBtn.addEventListener('click', () => {
          this.currentRoomCode = 'public';
          this.isPrivateRoom = false;
          if (this.socket) {
            this.socket.emit('switch-room', {
              roomCode: 'public',
              space: this.currentRoom || 'island'
            });
          }
          this.updateRoomBadgeUI();
          this.showToast('Bạn đã rời phòng riêng và trở lại Sảnh Công Cộng! 🌐');
          roomDropdown.style.display = 'none';
        });
      }

      // Dropdown Copy Link button
      const dropdownCopyBtn = document.getElementById('dropdown-copy-link-btn');
      if (dropdownCopyBtn) {
        dropdownCopyBtn.addEventListener('click', () => {
          this.copyInviteLink();
          roomDropdown.style.display = 'none';
        });
      }
    }

    // 2. Real-Time Voice Chat Button
    const voiceBtn = document.getElementById('voice-toggle-btn');
    if (voiceBtn) {
      voiceBtn.addEventListener('click', () => this.toggleVoiceChat());
    }

    // 3. Cozy Lofi Radio Controls
    const radioBtn = document.getElementById('radio-toggle-btn');
    const radioPanel = document.getElementById('radio-panel');
    const closeRadioBtn = document.getElementById('close-radio-btn');
    const radioPlayBtn = document.getElementById('radio-play-btn');
    const radioPrevBtn = document.getElementById('radio-prev-btn');
    const radioNextBtn = document.getElementById('radio-next-btn');
    const radioVolumeSlider = document.getElementById('radio-volume-slider');

    if (radioBtn && radioPanel) {
      radioBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = radioPanel.style.display === 'block';
        radioPanel.style.display = isOpen ? 'none' : 'block';
      });

      document.addEventListener('click', (e) => {
        if (!radioPanel.contains(e.target) && !radioBtn.contains(e.target)) {
          radioPanel.style.display = 'none';
        }
      });
    }

    if (closeRadioBtn && radioPanel) {
      closeRadioBtn.addEventListener('click', () => {
        radioPanel.style.display = 'none';
      });
    }

    if (radioPlayBtn) {
      radioPlayBtn.addEventListener('click', () => this.toggleRadioPlay());
    }

    if (radioPrevBtn) {
      radioPrevBtn.addEventListener('click', () => {
        const nextIdx = (this.currentRadioChannel - 1 + 4) % 4;
        this.selectRadioChannel(nextIdx);
      });
    }

    if (radioNextBtn) {
      radioNextBtn.addEventListener('click', () => {
        const nextIdx = (this.currentRadioChannel + 1) % 4;
        this.selectRadioChannel(nextIdx);
      });
    }

    document.querySelectorAll('.radio-chan').forEach((chan) => {
      chan.addEventListener('click', () => {
        const idx = parseInt(chan.getAttribute('data-chan'), 10);
        this.selectRadioChannel(idx);
      });
    });

    if (radioVolumeSlider) {
      radioVolumeSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value, 10) / 100;
        cozyAudio.setMasterVolume(val);
      });
    }

    // 4. Pomodoro Focus Timer Controls
    const pomoToggleBtn = document.getElementById('pomo-toggle-btn');
    const pomoResetBtn = document.getElementById('pomo-reset-btn');
    if (pomoToggleBtn) {
      pomoToggleBtn.addEventListener('click', () => this.togglePomodoro());
    }
    if (pomoResetBtn) {
      pomoResetBtn.addEventListener('click', () => this.resetPomodoro());
    }

    // 5. Jump & Sit Buttons
    const jumpBtn = document.getElementById('jump-btn');
    if (jumpBtn) {
      jumpBtn.addEventListener('click', () => this.triggerJump());
    }

    const sitBtn = document.getElementById('sit-btn');
    if (sitBtn) {
      sitBtn.addEventListener('click', () => {
        if (this.myPlayer && this.myPlayer.isSitting) {
          this.toggleSit();
        } else if (this.nearCorkboard) {
          this.toggleTodoModal();
        } else if (this.nearLeaderboard) {
          this.toggleLeaderboardModal();
        } else if (this.nearBookshelf) {
          this.toggleFlashcardModal();
        } else if (this.nearChair) {
          this.sitAtSpot(this.nearChair);
        } else {
          this.toggleSit();
        }
      });
    }

    const tvActionBtn = document.getElementById('tv-action-btn');
    if (tvActionBtn) {
      tvActionBtn.addEventListener('click', () => {
        this.toggleSmartTV();
      });
    }

    // 6. Fishing Action Button
    const fishBtn = document.getElementById('fish-btn');
    if (fishBtn) {
      fishBtn.addEventListener('click', () => this.handleFishingAction());
    }

    // 7. NPC Interaction Button & Modal
    const npcBtn = document.getElementById('npc-btn');
    const closeNpcBtn = document.getElementById('close-npc-btn');
    const npcModal = document.getElementById('npc-modal');
    if (npcBtn) {
      npcBtn.addEventListener('click', () => this.openNPCModal());
    }
    if (closeNpcBtn && npcModal) {
      closeNpcBtn.addEventListener('click', () => {
        npcModal.style.display = 'none';
      });
      npcModal.addEventListener('click', (e) => {
        if (e.target === npcModal) {
          npcModal.style.display = 'none';
        }
      });
    }

    // NPC Tabs: Quiz vs DTU vs Mentor
    const tabQuiz = document.getElementById('npc-tab-quiz');
    const tabDtu = document.getElementById('npc-tab-dtu');
    const tabMentor = document.getElementById('npc-tab-mentor');
    const quizView = document.getElementById('npc-quiz-view');
    const dtuView = document.getElementById('npc-dtu-view');
    const mentorView = document.getElementById('npc-mentor-view');

    const switchNPCTab = (activeTab) => {
      [tabQuiz, tabDtu, tabMentor].forEach(t => t && t.classList.remove('active'));
      if (quizView) quizView.style.display = 'none';
      if (dtuView) dtuView.style.display = 'none';
      if (mentorView) mentorView.style.display = 'none';

      if (activeTab === 'quiz') {
        tabQuiz?.classList.add('active');
        if (quizView) quizView.style.display = 'block';
      } else if (activeTab === 'dtu') {
        tabDtu?.classList.add('active');
        if (dtuView) dtuView.style.display = 'block';
        this.renderDTUSection(this.currentDTUSubTab || 'tong_quan');
      } else if (activeTab === 'mentor') {
        tabMentor?.classList.add('active');
        if (mentorView) mentorView.style.display = 'block';
      }
    };

    if (tabQuiz) tabQuiz.addEventListener('click', () => switchNPCTab('quiz'));
    if (tabDtu) tabDtu.addEventListener('click', () => switchNPCTab('dtu'));
    if (tabMentor) tabMentor.addEventListener('click', () => switchNPCTab('mentor'));

    // DTU Subtabs Navigation
    document.querySelectorAll('.dtu-sub-tab').forEach((subBtn) => {
      subBtn.addEventListener('click', () => {
        document.querySelectorAll('.dtu-sub-tab').forEach(b => b.classList.remove('active'));
        subBtn.classList.add('active');
        const sub = subBtn.getAttribute('data-sub') || 'tong_quan';
        this.renderDTUSection(sub);
      });
    });

    // DTU Quick Action: Launch DTU Quiz
    const dtuQuizLaunchBtn = document.getElementById('dtu-quiz-launch-btn');
    if (dtuQuizLaunchBtn) {
      dtuQuizLaunchBtn.addEventListener('click', () => {
        switchNPCTab('quiz');
        document.querySelectorAll('.quiz-cat-pill').forEach(p => {
          if (p.getAttribute('data-cat') === 'tri_thuc') {
            p.classList.add('active');
          } else {
            p.classList.remove('active');
          }
        });
        this.currentQuizCategory = 'tri_thuc';
        this.fetchNewQuizQuestion();
        this.showToast('🎯 Bắt đầu thử thách Đố Vui Duy Tân (+15⭐ Trí Tuệ)!');
      });
    }

    const nextQuizBtn = document.getElementById('next-quiz-btn');
    if (nextQuizBtn) {
      nextQuizBtn.addEventListener('click', () => this.fetchNewQuizQuestion());
    }

    // Mentor Quick Chips & Form
    document.querySelectorAll('.mentor-chip-btn').forEach((chip) => {
      chip.addEventListener('click', () => {
        const prompt = chip.getAttribute('data-prompt');
        this.sendMentorMessage(prompt);
      });
    });

    const mentorForm = document.getElementById('mentor-form');
    const mentorInput = document.getElementById('mentor-msg-input');
    if (mentorForm && mentorInput) {
      mentorForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const msg = mentorInput.value.trim();
        if (msg) this.sendMentorMessage(msg);
      });
    }

    // Clear Advisor Chat Button
    const clearChatBtn = document.getElementById('clear-mentor-chat-btn');
    if (clearChatBtn) {
      clearChatBtn.addEventListener('click', () => {
        this.mentorChatHistory = [];
        const chatList = document.getElementById('mentor-chat-list');
        if (chatList) {
          chatList.innerHTML = `
            <div class="mentor-msg-item ai">
              <div class="mentor-msg-header">
                <span class="mentor-msg-avatar">🦉</span>
                <strong class="mentor-msg-author">Thầy Cú Mèo (Cố Vấn Học Đường DTU)</strong>
              </div>
              <div class="mentor-msg-body">
                Chào em! Cuộc trò chuyện đã được làm mới. Hôm nay có chuyện gì muốn tâm sự hay cần Thầy gỡ rối không nè? Cứ thoải mái chia sẻ nhé! 😊🌿
              </div>
            </div>
          `;
        }
        this.showToast('✨ Đã làm mới cuộc trò chuyện với Thầy Cú Mèo!');
      });
    }

    // Category Filter Pills
    document.querySelectorAll('.quiz-cat-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        document.querySelectorAll('.quiz-cat-pill').forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        this.currentQuizCategory = pill.getAttribute('data-cat') || 'all';
        this.fetchNewQuizQuestion();
      });
    });

    // Re-generate / Next Quiz Button
    const aiGenQuizBtn = document.getElementById('ai-generate-quiz-btn');
    if (aiGenQuizBtn) {
      aiGenQuizBtn.addEventListener('click', () => this.fetchNewQuizQuestion());
    }

    // Admin HUD Button & Control Modal
    const adminHudBtn = document.getElementById('admin-hud-btn');
    const adminModal = document.getElementById('admin-modal');
    const closeAdminBtn = document.getElementById('close-admin-btn');
    const adminSendAnnouncementBtn = document.getElementById('admin-send-announcement-btn');
    const adminAnnouncementInput = document.getElementById('admin-announcement-input');
    const adminSaveKeyBtn = document.getElementById('admin-save-key-btn');
    const adminRefreshStatsBtn = document.getElementById('admin-refresh-stats-btn');
    const adminApiKeyInput = document.getElementById('admin-api-key-input');
    const adminKeyStatus = document.getElementById('admin-key-status');
    const adminStatOnline = document.getElementById('admin-stat-online');
    const adminStatRiddles = document.getElementById('admin-stat-riddles');

    const loadAdminStats = async () => {
      try {
        const res = await fetch('/api/admin/stats', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ secret: 'AQ.Ab8RN6IY54sdVaUzyzWr0S98H9S_UsLK3wPrvb2BxPqi7z-9jQ' })
        });
        const data = await res.json();
        if (data.success) {
          if (adminStatOnline) adminStatOnline.textContent = data.onlineCount || 1;
          if (adminStatRiddles) adminStatRiddles.textContent = `${data.totalRiddles || 34}+`;
          if (adminKeyStatus) {
            adminKeyStatus.style.display = 'block';
            adminKeyStatus.textContent = data.hasGeminiKey
              ? '✅ Gemini AI API Key đang được kích hoạt trên máy chủ!'
              : '⚡ Đang chạy kho hơn 34 câu đố dân gian & đố mẹo mặc định.';
          }
        }
      } catch (e) {}
    };

    if (adminHudBtn && adminModal) {
      adminHudBtn.addEventListener('click', () => {
        adminModal.style.display = 'flex';
        loadAdminStats();
      });
    }

    if (closeAdminBtn && adminModal) {
      closeAdminBtn.addEventListener('click', () => {
        adminModal.style.display = 'none';
      });
      adminModal.addEventListener('click', (e) => {
        if (e.target === adminModal) adminModal.style.display = 'none';
      });
    }

    if (adminSendAnnouncementBtn && adminAnnouncementInput) {
      adminSendAnnouncementBtn.addEventListener('click', async () => {
        const msg = adminAnnouncementInput.value.trim();
        if (!msg) return;
        try {
          const res = await fetch('/api/admin/announcement', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              secret: 'AQ.Ab8RN6IY54sdVaUzyzWr0S98H9S_UsLK3wPrvb2BxPqi7z-9jQ',
              message: msg
            })
          });
          const data = await res.json();
          if (data.success) {
            this.showToast('🚀 Đã phát thông báo toàn máy chủ!');
            adminAnnouncementInput.value = '';
          }
        } catch (e) {
          this.showToast('Lỗi gửi thông báo');
        }
      });
    }

    if (adminSaveKeyBtn && adminApiKeyInput) {
      adminSaveKeyBtn.addEventListener('click', async () => {
        const key = adminApiKeyInput.value.trim();
        if (!key) return;
        try {
          const res = await fetch('/api/admin/ai-key', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              secret: 'AQ.Ab8RN6IY54sdVaUzyzWr0S98H9S_UsLK3wPrvb2BxPqi7z-9jQ',
              apiKey: key
            })
          });
          const data = await res.json();
          if (data.success) {
            this.showToast('🚀 Đã cập nhật Gemini Key trên máy chủ!');
            adminApiKeyInput.value = '';
            loadAdminStats();
          }
        } catch (e) {
          this.showToast('Lỗi cập nhật Key');
        }
      });
    }

    if (adminRefreshStatsBtn) {
      adminRefreshStatsBtn.addEventListener('click', () => loadAdminStats());
    }

    // 8. Fish Basket Modal Toggle
    const fishBasketBadge = document.getElementById('fish-basket-badge');
    const fishBasketModal = document.getElementById('fish-basket-modal');
    if (fishBasketBadge && fishBasketModal) {
      fishBasketBadge.addEventListener('click', () => {
        this.renderFishBasketModal();
        fishBasketModal.style.display = 'flex';
        cozyAudio.playEmote();
      });
    }

    const closeBasketBtn = document.getElementById('close-basket-btn');
    const closeBasketBtn2 = document.getElementById('close-basket-btn-2');
    if (closeBasketBtn) {
      closeBasketBtn.addEventListener('click', () => {
        if (fishBasketModal) fishBasketModal.style.display = 'none';
      });
    }
    if (closeBasketBtn2) {
      closeBasketBtn2.addEventListener('click', () => {
        if (fishBasketModal) fishBasketModal.style.display = 'none';
      });
    }
    if (fishBasketModal) {
      fishBasketModal.addEventListener('click', (e) => {
        if (e.target === fishBasketModal) {
          fishBasketModal.style.display = 'none';
        }
      });
    }

    // 9. Quick Emotes Collapsible Drawer
    const emoteToggleBtn = document.getElementById('emote-toggle-btn');
    const emoteDrawer = document.getElementById('emote-drawer');
    if (emoteToggleBtn && emoteDrawer) {
      emoteToggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = emoteDrawer.style.display !== 'none';
        emoteDrawer.style.display = isOpen ? 'none' : 'flex';
        cozyAudio.playEmote();
      });

      document.addEventListener('click', (e) => {
        if (!emoteDrawer.contains(e.target) && e.target !== emoteToggleBtn) {
          emoteDrawer.style.display = 'none';
        }
      });
    }

    document.querySelectorAll('.emote-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const emote = btn.getAttribute('data-emote');
        this.sendEmote(emote);
        if (emoteDrawer) emoteDrawer.style.display = 'none';
      });
    });

    // 10. Cozy Chat Form
    const chatForm = document.getElementById('chat-form');
    const chatInput = document.getElementById('chat-input');
    if (chatForm && chatInput) {
      chatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = chatInput.value.trim();
        if (text) {
          this.sendChat(text);
          chatInput.value = '';
          chatInput.blur();
        }
      });
    }

    const chatBox = document.getElementById('chat-box');
    const chatToggle = document.getElementById('chat-toggle-btn');
    if (chatBox && chatToggle) {
      chatToggle.addEventListener('click', () => {
        chatBox.classList.toggle('minimized');
        chatToggle.textContent = chatBox.classList.contains('minimized') ? '💬' : '−';
      });
    }

    // 11. Hint Dismiss
    const closeHint = document.getElementById('close-hint-btn');
    const hintPill = document.getElementById('hint-pill');
    if (closeHint && hintPill) {
      closeHint.addEventListener('click', () => {
        hintPill.style.display = 'none';
      });
    }

    // 12. Share Link Button & Share Modal
    const shareBtn = document.getElementById('share-btn');
    if (shareBtn) {
      shareBtn.addEventListener('click', () => {
        this.copyInviteLink();
      });
    }

    const closeShareModalBtn = document.getElementById('close-share-modal-btn');
    const shareModal = document.getElementById('share-room-modal');
    if (closeShareModalBtn && shareModal) {
      closeShareModalBtn.addEventListener('click', () => {
        shareModal.style.display = 'none';
      });
      shareModal.addEventListener('click', (e) => {
        if (e.target === shareModal) shareModal.style.display = 'none';
      });
    }

    const copyCodeOnlyBtn = document.getElementById('copy-code-only-btn');
    if (copyCodeOnlyBtn) {
      copyCodeOnlyBtn.addEventListener('click', () => {
        const code = this.isPrivateRoom ? this.currentRoomCode : 'public';
        navigator.clipboard.writeText(code).then(() => {
          this.showToast(`Đã sao chép mã phòng: ${code.toUpperCase()} 📑`);
        });
      });
    }

    const copyUrlBtn = document.getElementById('copy-url-btn');
    const urlInput = document.getElementById('share-modal-url-input');
    if (copyUrlBtn && urlInput) {
      copyUrlBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(urlInput.value).then(() => {
          this.showToast('Đã sao chép link mời bạn bè! ✨');
        });
      });
    }

    // 13. Mini-map expand/collapse toggle
    const minimap = document.getElementById('minimap-container');
    if (minimap) {
      minimap.addEventListener('click', () => {
        minimap.classList.toggle('expanded');
        const canvas = document.getElementById('minimap-canvas');
        if (canvas) {
          const isExp = minimap.classList.contains('expanded');
          canvas.width = isExp ? 200 : 130;
          canvas.height = isExp ? 200 : 130;
        }
      });
    }

    // 14. Smart TV & Watch Together Controls
    this.setupSmartTV();

    // 15. Study Room Interactive Features (Corkboard, Flashcards, Leaderboard, Deep Focus)
    this.initStudyFeatures();
  }

  setCinemaCamera() {
    if (this.controls && this.camera) {
      this.isCinemaMode = true;
      this.controls.target.set(0, 3.3, -7.75);
      this.camera.position.set(0, 3.3, -1.8);
      this.controls.update();
      this.showToast('🎬 Đã chuyển góc nhìn thẳng vào TV 3D! (Di chuyển WASD để quay lại)', 3500);
      this.closeSmartTV();
      this.updateTVScreenProjection();
    }
  }

  exitCinemaCamera() {
    if (!this.isCinemaMode) return;
    this.isCinemaMode = false;
    this.cameraFollowPlayer(true);
    this.updateTVScreenProjection();
  }

  setupSmartTV() {
    const closeTvBtn = document.getElementById('close-tv-btn');
    const stopTvBtn = document.getElementById('tv-remote-stop-btn');
    const tvForm = document.getElementById('tv-url-form');
    const tvInput = document.getElementById('tv-url-input');

    if (closeTvBtn) {
      closeTvBtn.addEventListener('click', () => this.closeSmartTV());
    }

    if (stopTvBtn) {
      stopTvBtn.addEventListener('click', () => this.stopTVVideo());
    }

    if (tvForm && tvInput) {
      tvForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const url = tvInput.value.trim();
        const videoId = this.extractYouTubeId(url);
        if (!videoId) {
          this.showToast('⚠️ Link YouTube không hợp lệ! Vui lòng kiểm tra lại.', 3000);
          return;
        }
        tvInput.value = '';
        this.changeTVVideo(videoId, 'Video người dùng chia sẻ');
        this.closeSmartTV();
      });
    }

    // Preset Channel Chips
    document.querySelectorAll('.tv-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('.tv-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        const videoId = chip.getAttribute('data-vid');
        const title = chip.getAttribute('data-title') || chip.innerText.trim();
        this.changeTVVideo(videoId, title);
        this.closeSmartTV();
      });
    });
  }

  extractYouTubeId(url) {
    if (!url) return null;
    const trimmed = url.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
    const regExp = /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|live\/|shorts\/|watch\?v=|watch\?.+&v=))([\w-]{11})/;
    const match = trimmed.match(regExp);
    if (match && match[1]) return match[1];
    const secondaryMatch = trimmed.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
    return secondaryMatch ? secondaryMatch[1] : null;
  }

  toggleSmartTV() {
    const tvModal = document.getElementById('tv-modal');
    if (!tvModal) return;
    if (tvModal.style.display === 'none') {
      tvModal.style.display = 'flex';
      cozyAudio.playEmote();
    } else {
      tvModal.style.display = 'none';
    }
  }

  closeSmartTV() {
    const tvModal = document.getElementById('tv-modal');
    if (tvModal) {
      tvModal.style.display = 'none';
    }
  }

  changeTVVideo(videoId, title) {
    if (!videoId) return;
    if (this.socket) {
      this.socket.emit('tv-change-video', { videoId, title });
    }
    this.updateTVPlayer(videoId, title, this.myPlayer ? this.myPlayer.name : 'Bạn');
    this.showToast(`🚀 Đang chiếu lên TV 3D: ${title}`, 3500);
  }

  handleTVSync(data) {
    if (!data || !data.videoId) {
      this.currentTVVideoId = null;
      const tvIframe = document.getElementById('tv-world-iframe');
      if (tvIframe) tvIframe.src = '';
      const tvContainer = document.getElementById('tv-world-container');
      if (tvContainer) tvContainer.style.display = 'none';
      if (this.world && this.world.studyTVScreenMesh) {
        this.world.studyTVScreenMesh.visible = (this.currentRoom === 'study');
      }
      return;
    }
    this.updateTVPlayer(data.videoId, data.title, data.senderName);
  }

  updateTVPlayer(videoId, title, senderName) {
    this.currentTVVideoId = videoId;
    this.currentTVTitle = title;
    this.currentTVSender = senderName || 'Hệ thống';

    const subtitle = document.getElementById('tv-status-subtitle');
    if (subtitle) {
      subtitle.innerText = `Đang chiếu trên TV 3D: ${title} • Người chọn: ${this.currentTVSender}`;
    }

    const tvIframe = document.getElementById('tv-world-iframe');
    const tvContainer = document.getElementById('tv-world-container');
    if (tvIframe) {
      const targetSrc = `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=0&controls=1&enablejsapi=1&playsinline=1&rel=0`;
      if (!tvIframe.src || !tvIframe.src.includes(videoId)) {
        tvIframe.src = targetSrc;
      }
    }
    if (tvContainer && this.currentRoom === 'study') {
      this.updateTVScreenProjection();
      if (this.world && this.world.studyTVScreenMesh) {
        this.world.studyTVScreenMesh.visible = false;
      }
    }

    // Stop procedural radio so it doesn't clash with the YouTube video audio
    if (window.cozyAudio && window.cozyAudio.stopRadio) {
      window.cozyAudio.stopRadio();
    }
  }

  stopTVVideo() {
    this.currentTVVideoId = null;
    const tvIframe = document.getElementById('tv-world-iframe');
    if (tvIframe) tvIframe.src = '';
    const tvContainer = document.getElementById('tv-world-container');
    if (tvContainer) tvContainer.style.display = 'none';
    this.exitCinemaCamera();
    if (this.world && this.world.studyTVScreenMesh) {
      this.world.studyTVScreenMesh.visible = true;
      if (this.world.setStudyTVChannel) {
        this.world.setStudyTVChannel('lofi', 'Màn hình chờ TV 3D (Đang tắt)', 'Hệ thống', null);
      }
    }
    this.closeSmartTV();
    this.showToast('📺 Đã tắt phát video trên TV 3D!', 2500);
  }

  updateTVScreenProjection() {
    const container = document.getElementById('tv-world-container');
    if (!container) return;

    if (this.currentRoom !== 'study' || !this.currentTVVideoId || !this.camera || !this.world || !this.world.studyTVScreenMesh) {
      container.style.display = 'none';
      if (this.world && this.world.studyTVScreenMesh) {
        this.world.studyTVScreenMesh.visible = (this.currentRoom === 'study' && !this.currentTVVideoId);
      }
      return;
    }

    // Hide 3D TV element when any UI modal or dialogue is open so it never occludes UI
    const npcModal = document.getElementById('npc-modal');
    const tvModal = document.getElementById('tv-modal') || document.getElementById('smart-tv-modal');
    const profileModal = document.getElementById('profile-modal');
    const adminModal = document.getElementById('admin-modal');
    const shareModal = document.getElementById('share-room-modal');
    const lobbyModal = document.getElementById('room-lobby-modal');
    const authModal = document.getElementById('auth-modal');
    const todoModal = document.getElementById('todo-board-modal');
    const flashcardModal = document.getElementById('flashcard-modal');
    const lbModal = document.getElementById('study-leaderboard-modal');
    if (
      (npcModal && npcModal.style.display !== 'none' && npcModal.style.display !== '') ||
      (tvModal && tvModal.style.display !== 'none' && tvModal.style.display !== '') ||
      (profileModal && profileModal.style.display !== 'none' && profileModal.style.display !== '') ||
      (adminModal && adminModal.style.display !== 'none' && adminModal.style.display !== '') ||
      (shareModal && shareModal.style.display !== 'none' && shareModal.style.display !== '') ||
      (lobbyModal && lobbyModal.style.display !== 'none' && lobbyModal.style.display !== '') ||
      (authModal && authModal.style.display !== 'none' && authModal.style.display !== '') ||
      (todoModal && todoModal.style.display !== 'none' && todoModal.style.display !== '') ||
      (flashcardModal && flashcardModal.style.display !== 'none' && flashcardModal.style.display !== '') ||
      (lbModal && lbModal.style.display !== 'none' && lbModal.style.display !== '')
    ) {
      container.style.display = 'none';
      return;
    }

    const mesh = this.world.studyTVScreenMesh;
    mesh.updateMatrixWorld(true);

    const tvWorldPos = new THREE.Vector3(0, 3.3, -7.63);
    const camPos = this.camera.position;

    // Check if camera is in front of the TV wall
    if (camPos.z <= -7.5) {
      container.style.display = 'none';
      return;
    }

    // Check if camera is facing towards the TV
    const toTV = tvWorldPos.clone().sub(camPos);
    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);
    if (toTV.dot(camDir) <= 0.1) {
      container.style.display = 'none';
      return;
    }

    // Direct Homogeneous Projection Matrix from 1280x720 element directly to screen pixels:
    const W_view = window.innerWidth;
    const H_view = window.innerHeight;
    const W_e = 1280, H_e = 720;
    const w_m = 6.4, h_m = 3.6;

    const S = new THREE.Matrix4().set(
      w_m / W_e, 0, 0, -w_m / 2,
      0, -h_m / H_e, 0, h_m / 2,
      0, 0, 1, 0,
      0, 0, 0, 1
    );

    const V_screen = new THREE.Matrix4().set(
      W_view / 2, 0, 0, W_view / 2,
      0, -H_view / 2, 0, H_view / 2,
      0, 0, 1, 0,
      0, 0, 0, 1
    );

    const M_proj = new THREE.Matrix4()
      .multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse)
      .multiply(mesh.matrixWorld)
      .multiply(S);

    const M_full = new THREE.Matrix4()
      .multiplyMatrices(V_screen, M_proj);

    const w0 = M_full.elements[15];
    if (Math.abs(w0) < 1e-6) {
      container.style.display = 'none';
      return;
    }

    const m = Array.from(M_full.elements).map(v => (v / w0).toFixed(6));

    container.style.display = 'block';
    container.style.transformOrigin = '0 0';
    container.style.transform = `matrix3d(${m.join(',')})`;

    // Hide WebGL screen mesh so there is STRICTLY ONLY ONE SCREEN!
    mesh.visible = false;
  }

  renderFishBasketModal() {
    const grid = document.getElementById('fish-grid');
    const summary = document.getElementById('basket-summary-text');
    if (!grid) return;

    grid.innerHTML = '';
    let caughtSpecies = 0;
    let totalCaughtCount = 0;

    FISH_LOOT.forEach(loot => {
      const entry = this.fishInventory[loot.name];
      const count = entry ? entry.count : 0;
      if (count > 0) {
        caughtSpecies++;
        totalCaughtCount += count;
      }

      let rarityClass = 'rarity-common';
      let rarityText = 'Thường';
      if (loot.weight <= 2) {
        rarityClass = 'rarity-epic';
        rarityText = 'Huyền thoại';
      } else if (loot.weight <= 5) {
        rarityClass = 'rarity-rare';
        rarityText = 'Quý hiếm';
      } else if (loot.weight <= 15) {
        rarityClass = 'rarity-uncommon';
        rarityText = 'Đặc biệt';
      }

      const card = document.createElement('div');
      card.className = `fish-card ${count > 0 ? '' : 'locked'}`;
      card.innerHTML = `
        <div class="fish-card-emoji">${count > 0 ? loot.emoji : '❓'}</div>
        <div class="fish-card-info">
          <div class="fish-card-title">
            <span>${count > 0 ? loot.name : '??? (Chưa câu được)'}</span>
            ${count > 0 ? `<span class="fish-card-qty">x${count}</span>` : ''}
          </div>
          <div class="fish-card-desc">${count > 0 ? loot.desc : 'Hãy buông cần câu tại hồ nước để khám phá loài này!'}</div>
          <div><span class="fish-card-rarity ${rarityClass}">${rarityText}</span></div>
        </div>
      `;
      grid.appendChild(card);
    });

    if (summary) {
      summary.textContent = `Đã câu được ${caughtSpecies}/${FISH_LOOT.length} loài sinh vật (${totalCaughtCount} cá trong giỏ)`;
    }
  }

  sendEmote(emote) {
    if (!this.myPlayer || !this.socket) return;
    this.socket.emit('player-emote', { emote });
  }

  sendChat(message) {
    if (!this.myPlayer || !this.socket) return;
    this.socket.emit('player-chat', { message });
  }

  appendChatLog(name, message, time) {
    const list = document.getElementById('chat-messages');
    if (!list) return;

    const li = document.createElement('div');
    li.className = 'chat-item';
    li.innerHTML = `<span class="chat-time">${time}</span> <strong>${name}:</strong> <span>${this.escapeHTML(message)}</span>`;
    list.appendChild(li);
    list.scrollTop = list.scrollHeight;

    while (list.children.length > 40) {
      list.removeChild(list.firstChild);
    }
  }

  escapeHTML(str) {
    return String(str).replace(/[&<>'"]/g, 
      tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
    );
  }

  showToast(msg) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 3800);
  }

  checkStudyCollision(x, z, pr = 0.20) {
    // 1. Room walls (Floor: 22m x 16m)
    if (Math.abs(x) > 10.2 || Math.abs(z) > 7.2) return true;

    // 2. Table A (Pod 1): center (-5.2, 0.5), size 5.8 x 2.4 (x: -8.1 to -2.3, z: -0.7 to 1.7)
    // Desks are solid blocks. North chairs at z = -0.9, South chairs at z = 1.9.
    // Collision z span [-0.55, 1.55] allows player to freely walk and sit in chairs while preventing passing through the table.
    if (x >= -8.15 - pr && x <= -2.25 + pr && z >= -0.55 && z <= 1.55) {
      return true;
    }

    // 3. Table B (Pod 2): center (5.2, 0.5), size 5.8 x 2.4 (x: 2.3 to 8.1, z: -0.7 to 1.7)
    if (x >= 2.25 - pr && x <= 8.15 + pr && z >= -0.55 && z <= 1.55) {
      return true;
    }

    // 4. Bookshelves along walls
    if (x <= -9.5 + pr && ((z >= -4.9 && z <= -2.1) || (z >= 1.1 && z <= 3.9))) {
      return true;
    }
    if (x >= 9.5 - pr && ((z >= -4.9 && z <= -2.1) || (z >= 1.1 && z <= 3.9))) {
      return true;
    }

    // 5. Professor Owl Podium: center (-2.6, -3.8)
    if (Math.hypot(x - (-2.6), z - (-3.8)) < 0.65 + pr) {
      return true;
    }

    // 6. Corner Armchairs: (-8.5, 5.2) and (8.5, 5.2)
    const isArm1Target = (this.pendingSitSpot && this.pendingSitSpot.id === 'study-armchair-1') ||
                         (this.myPlayer?.isSitting && Math.hypot(this.myPlayer.group.position.x - (-8.5), this.myPlayer.group.position.z - 5.2) < 1.0);
    if (!isArm1Target && Math.hypot(x - (-8.5), z - 5.2) < 0.70 + pr) {
      return true;
    }

    const isArm2Target = (this.pendingSitSpot && this.pendingSitSpot.id === 'study-armchair-2') ||
                         (this.myPlayer?.isSitting && Math.hypot(this.myPlayer.group.position.x - 8.5, this.myPlayer.group.position.z - 5.2) < 1.0);
    if (!isArm2Target && Math.hypot(x - 8.5, z - 5.2) < 0.70 + pr) {
      return true;
    }

    // 7. Corner Monstera Plants
    if (Math.hypot(Math.abs(x) - 9.8, Math.abs(z) - 6.8) < 0.55 + pr) {
      return true;
    }

    return false;
  }

  resolveStudyMovement(curX, curZ, moveX, moveZ) {
    // Safety Unstuck: If player is currently inside an obstacle (e.g. from old bad spawn), push toward open center aisle (0, 4.2)
    if (this.checkStudyCollision(curX, curZ) && (!this.myPlayer || !this.myPlayer.isSitting)) {
      const dirX = 0 - curX;
      const dirZ = 4.2 - curZ;
      const len = Math.hypot(dirX, dirZ) || 1;
      return { x: curX + (dirX / len) * 0.20, z: curZ + (dirZ / len) * 0.20 };
    }

    const targetX = curX + moveX;
    const targetZ = curZ + moveZ;

    // 1. Try full diagonal move
    if (!this.checkStudyCollision(targetX, targetZ)) {
      return { x: targetX, z: targetZ };
    }

    // 2. Try horizontal slide
    if (!this.checkStudyCollision(targetX, curZ)) {
      return { x: targetX, z: curZ };
    }

    // 3. Try vertical slide
    if (!this.checkStudyCollision(curX, targetZ)) {
      return { x: curX, z: targetZ };
    }

    // 4. Blocked
    return { x: curX, z: curZ };
  }

  updatePlayerMovement(delta) {
    if (!this.myPlayer) return;

    let moveX = 0;
    let moveZ = 0;
    let isMoving = false;

    const curX = this.myPlayer.group.position.x;
    const curZ = this.myPlayer.group.position.z;

    const pDistToPond = (this.currentRoom === 'island')
      ? Math.hypot(curX - (-9.5), curZ - 7.5)
      : 999;

    let onDock = false;
    let inPondWater = false;
    if (this.currentRoom === 'island') {
      const dockDx = curX - (-6.5);
      const dockDz = curZ - 7.5;
      const cosD = Math.cos(0.28);
      const sinD = Math.sin(0.28);
      const localDockX = dockDx * cosD + dockDz * sinD;
      const localDockZ = -dockDx * sinD + dockDz * cosD;
      onDock = Math.abs(localDockX) < 0.95 && Math.abs(localDockZ) < 2.3;
      inPondWater = !onDock && pDistToPond < 4.8;
    }

    const effectiveSpeed = inPondWater ? this.moveSpeed * 0.82 : this.moveSpeed;

    // Check pending chair sit arrival
    if (this.pendingSitSpot) {
      const pDist = Math.hypot(curX - this.pendingSitSpot.x, curZ - this.pendingSitSpot.z);
      if (pDist < 1.35) {
        const spot = this.pendingSitSpot;
        this.pendingSitSpot = null;
        this.clickTarget = null;
        this.myPlayer.isMoving = false;
        this.myPlayer.isSitting = true;
        this.myPlayer.isAtDesk = (spot.room === 'study');
        if (this.pomoState === 'RUNNING' && this.pomoMode === 'WORK') {
          this.myPlayer.isTyping = true;
        }
        this.myPlayer.sitY = spot.y !== undefined ? spot.y : 0.46;
        this.myPlayer.group.position.set(spot.x, this.myPlayer.sitY, spot.z);
        if (spot.rot !== undefined) {
          this.myPlayer.group.rotation.y = spot.rot;
        } else if (spot.lookX !== undefined) {
          const dx = spot.lookX - spot.x;
          const dz = spot.lookZ - spot.z;
          this.myPlayer.group.rotation.y = Math.atan2(dx, dz);
        }
        this.showToast(`Đã ngồi vào ${spot.label || 'ghế'}! 🪑`);
        this.sendNetworkMove();
        this.updateHUDControlsText();
        return;
      }
    }

    // 1. Keyboard Input
    if (this.keys.forward || this.keys.backward || this.keys.left || this.keys.right) {
      this.pendingSitSpot = null;
      if (this.myPlayer.isSitting) {
        this.myPlayer.isSitting = false;
        this.myPlayer.sitY = 0;
      }
      if (this.isFishing) this.stopFishing();

      const camDir = new THREE.Vector3();
      this.camera.getWorldDirection(camDir);
      camDir.y = 0;
      camDir.normalize();

      const camSide = new THREE.Vector3(-camDir.z, 0, camDir.x);

      if (this.keys.forward) {
        moveX += camDir.x;
        moveZ += camDir.z;
      }
      if (this.keys.backward) {
        moveX -= camDir.x;
        moveZ -= camDir.z;
      }
      if (this.keys.left) {
        moveX -= camSide.x;
        moveZ -= camSide.z;
      }
      if (this.keys.right) {
        moveX += camSide.x;
        moveZ += camSide.z;
      }

      const inputLen = Math.hypot(moveX, moveZ);
      if (inputLen > 0.001) {
        moveX = (moveX / inputLen) * effectiveSpeed * delta;
        moveZ = (moveZ / inputLen) * effectiveSpeed * delta;
        isMoving = true;
      }
    } 
    // 2. Click to Move Input
    else if (this.clickTarget) {
      const curPos = this.myPlayer.group.position;
      const dx = this.clickTarget.x - curPos.x;
      const dz = this.clickTarget.z - curPos.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.15) {
        const step = Math.min(dist, effectiveSpeed * delta);
        moveX = (dx / dist) * step;
        moveZ = (dz / dist) * step;
        isMoving = true;
      } else {
        this.clickTarget = null;
      }
    }

    if (isMoving) {
      let moved = false;
      if (this.currentRoom === 'study') {
        const res = this.resolveStudyMovement(curX, curZ, moveX, moveZ);
        if (res.x !== curX || res.z !== curZ) {
          this.myPlayer.group.position.x = res.x;
          this.myPlayer.group.position.z = res.z;
          moved = true;
        } else if (this.clickTarget) {
          const distToTarget = Math.hypot(this.clickTarget.x - curX, this.clickTarget.z - curZ);
          if (distToTarget < 0.6) {
            this.clickTarget = null;
          }
        }
      } else {
        const newX = curX + moveX;
        const newZ = curZ + moveZ;
        let canMove = false;
        if (this.currentRoom === 'island') {
          canMove = Math.hypot(newX, newZ) < 23.6;
        } else if (this.currentRoom === 'lounge') {
          canMove = Math.abs(newX) < 8.2 && Math.abs(newZ) < 6.2;
        }
        if (canMove) {
          this.myPlayer.group.position.x = newX;
          this.myPlayer.group.position.z = newZ;
          moved = true;
        }
      }

      if (moved) {
        const targetAngle = Math.atan2(moveX, moveZ);
        let diff = targetAngle - this.myPlayer.group.rotation.y;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        this.myPlayer.group.rotation.y += diff * 0.25;

        if (inPondWater) {
          cozyAudio.playWaterStep();
        } else {
          cozyAudio.playStep();
        }

        if (this.myPlayer.caughtFishGroup) {
          this.myPlayer.caughtFishTimer = Math.min(this.myPlayer.caughtFishTimer, 0.35);
        }
      } else {
        isMoving = false;
      }
    }

    this.myPlayer.isMoving = isMoving;

    // 3. Dynamic Floor & Physics
    let currentFloor = 0;
    let onBouncer = null;

    if (this.currentRoom === 'island') {
      this.world.bouncers.forEach(b => {
        const pDist = Math.hypot(curX - b.x, curZ - b.z);
        if (pDist < b.radius) {
          currentFloor = b.height;
          onBouncer = b;
        }
      });

      if (!onBouncer) {
        if (onDock) {
          currentFloor = 0.18;
        } else if (pDistToPond < 4.8) {
          const depthRatio = Math.min(1.0, (4.8 - pDistToPond) / 1.4);
          currentFloor = -0.15 - depthRatio * 0.27;
        } else if (pDistToPond < 5.4) {
          const shoreRatio = (5.4 - pDistToPond) / 0.6;
          currentFloor = -shoreRatio * 0.14;
        }
      }
    }

    this.myPlayer.floorY = currentFloor;
    this.myPlayer.isInWater = inPondWater;

    if (onBouncer && this.currentRoom === 'island') {
      if (this.myPlayer.isJumping && this.myPlayer.jumpVelocity < 0 && this.myPlayer.group.position.y <= onBouncer.height + 0.35) {
        this.myPlayer.jump(onBouncer.bouncePower);
        this.world.squashMushroom(onBouncer);
        cozyAudio.playBounce();
        this.showToast('BOING! 🍄 Nấm nhún lò xo!');
        if (this.socket) this.socket.emit('player-jump');
      } 
      else if (!this.wasOnMushroom && !this.myPlayer.isJumping) {
        this.myPlayer.jump(onBouncer.bouncePower);
        this.world.squashMushroom(onBouncer);
        cozyAudio.playBounce();
        this.showToast('BOING! 🍄 Nấm nhún lò xo!');
        if (this.socket) this.socket.emit('player-jump');
      }
      this.wasOnMushroom = true;
    } else {
      this.wasOnMushroom = false;
    }

    // 4. Proximity to Pond (Island only)
    const nearPond = (this.currentRoom === 'island') && (pDistToPond < 6.8);
    if (nearPond !== this.nearPond) {
      this.nearPond = nearPond;
      const fishBtn = document.getElementById('fish-btn');
      if (fishBtn) {
        fishBtn.style.display = nearPond ? 'flex' : 'none';
      }
      if (!nearPond && this.isFishing) {
        this.stopFishing();
      }
    }

    // 5. Proximity to NPCs in Current Room
    let foundNPC = null;
    if (this.world && this.world.npcs) {
      for (const npc of this.world.npcs) {
        if (npc.room !== this.currentRoom) continue;
        const dist = Math.hypot(curX - npc.x, curZ - npc.z);
        if (dist < 3.6) {
          foundNPC = npc;
          break;
        }
      }
    }

    if (this.pendingNPCTalk && foundNPC) {
      this.pendingNPCTalk = false;
      this.clickTarget = null;
      if (this.myPlayer) this.myPlayer.isMoving = false;
      this.nearNPC = foundNPC;
      this.openNPCModal();
    }

    if (foundNPC !== this.nearNPC) {
      this.nearNPC = foundNPC;
      const npcBtn = document.getElementById('npc-btn');
      if (npcBtn) {
        if (foundNPC) {
          npcBtn.style.display = 'flex';
          npcBtn.innerHTML = `💬 ${foundNPC.name} [E]`;
        } else {
          npcBtn.style.display = 'none';
        }
      }
    }

    // 5.5 Proximity to 3D Smart TV Remote & Study Room Chairs
    if (this.currentRoom === 'study') {
      const remotePos = this.world?.studyTVRemotePos || { x: -2.7, y: 0.825, z: 0.5 };
      const distToRemote = Math.hypot(curX - remotePos.x, curZ - remotePos.z);
      this.nearRemote = (distToRemote < 2.2);

      const tvActionBtn = document.getElementById('tv-action-btn');
      if (tvActionBtn) {
        tvActionBtn.style.display = this.nearRemote ? 'flex' : 'none';
      }

      // Check nearest chair spot in study room
      let nearestChair = null;
      let minChairDist = 2.0;
      if (this.world && this.world.sitSpots) {
        for (const spot of this.world.sitSpots) {
          if (spot.room !== 'study') continue;
          const d = Math.hypot(curX - spot.x, curZ - spot.z);
          if (d < minChairDist) {
            minChairDist = d;
            nearestChair = spot;
          }
        }
      }
      this.nearChair = nearestChair;

      // Proximity to Corkboard (x = 7.2, z = -7.78)
      const distToCork = Math.hypot(curX - 7.2, curZ - (-7.0));
      this.nearCorkboard = (distToCork < 3.2);

      // Proximity to Leaderboard (x = -7.2, z = -7.78)
      const distToLB = Math.hypot(curX - (-7.2), curZ - (-7.0));
      this.nearLeaderboard = (distToLB < 3.2);

      // Proximity to Bookshelves (x = -10.2 or x = 10.2)
      this.nearBookshelf = ((curX < -8.0 || curX > 8.0) && Math.abs(curZ) < 6.5);

      this.updateHUDControlsText();
    } else {
      this.nearRemote = false;
      this.nearChair = null;
      this.nearCorkboard = false;
      this.nearLeaderboard = false;
      this.nearBookshelf = false;
      const tvActionBtn = document.getElementById('tv-action-btn');
      if (tvActionBtn) tvActionBtn.style.display = 'none';
    }

    // 6. Camera Tracking
    this.cameraFollowPlayer();

    // 7. Send Network updates
    this.sendInterval += delta;
    if (this.sendInterval > 0.05) {
      this.sendInterval = 0;
      this.sendNetworkMove();
    }
  }

  sendNetworkMove() {
    if (!this.myPlayer || !this.socket) return;
    const pos = this.myPlayer.group.position;
    const rot = this.myPlayer.group.rotation.y;

    if (pos.distanceTo(this.lastSentPos) > 0.02 || Math.abs(rot - this.lastSentRot) > 0.02 || this.myPlayer.isMoving) {
      this.lastSentPos.copy(pos);
      this.lastSentRot = rot;

      this.socket.emit('player-move', {
        x: pos.x,
        y: pos.y,
        z: pos.z,
        rotation: rot,
        isMoving: this.myPlayer.isMoving,
        isSitting: this.myPlayer.isSitting,
        room: this.currentRoom
      });
    }
  }

  cameraFollowPlayer(snap = false) {
    if (!this.myPlayer) return;
    if (this.isCinemaMode) {
      if (this.myPlayer.isMoving) {
        this.exitCinemaCamera();
      } else {
        return;
      }
    }
    const target = this.myPlayer.group.position;
    if (snap) {
      if (this.currentRoom === 'island') {
        this.controls.target.copy(target);
        this.camera.position.set(target.x, target.y + 8, target.z + 12);
      } else if (this.currentRoom === 'study') {
        this.controls.target.set(target.x, target.y + 1.8, target.z);
        this.camera.position.set(target.x, target.y + 2.8, target.z + 7.5);
      } else {
        this.controls.target.copy(target);
        this.camera.position.set(target.x, target.y + 5.5, target.z + 8.5);
      }
    } else {
      const lookY = (this.currentRoom === 'study') ? target.y + 1.8 : target.y + 0.6;
      this.controls.target.lerp(new THREE.Vector3(target.x, lookY, target.z), 0.08);
    }
  }

  onWindowResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.updateTVScreenProjection();
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const delta = Math.min(this.clock.getDelta(), 0.1);

    if (this.world) this.world.update(delta);

    if (this.myPlayer) {
      this.updatePlayerMovement(delta);
      this.myPlayer.update(delta);
    }

    this.remotePlayers.forEach((p) => p.update(delta));

    // Update real-time voice detection from microphone
    this.updateVoiceDetection(delta);

    // Update Fishing Bobber animation
    if (this.activeBobber) {
      const t = this.clock.getElapsedTime();
      if (this.bobberDip > 0) {
        this.bobberDip = Math.max(0, this.bobberDip - delta * 0.45);
      }
      this.activeBobber.group.position.y = this.bobberBaseY - this.bobberDip + Math.sin(t * 3.2) * 0.015;

      if (this.activeBobber.ring) {
        const ring = this.activeBobber.ring;
        ring.scale.x += delta * 0.7;
        ring.scale.y += delta * 0.7;
        ring.material.opacity = Math.max(0, ring.material.opacity - delta * 0.5);
        if (ring.scale.x > 2.6 || ring.material.opacity <= 0.04) {
          ring.scale.set(1.0, 1.0, 1.0);
          ring.material.opacity = 0.55;
        }
      }
    }

    // Update Flying Bobber (Casting Throw Arc)
    if (this.activeFlyingBobber) {
      const fb = this.activeFlyingBobber;
      fb.time += delta;
      const t = Math.min(1.0, fb.time / fb.duration);
      const curX = THREE.MathUtils.lerp(fb.start.x, fb.end.x, t);
      const curZ = THREE.MathUtils.lerp(fb.start.z, fb.end.z, t);
      const curY = THREE.MathUtils.lerp(fb.start.y, fb.end.y, t) + Math.sin(t * Math.PI) * 1.35;
      fb.mesh.position.set(curX, curY, curZ);

      if (t >= 1.0) {
        this.scene.remove(fb.mesh);
        this.activeFlyingBobber = null;

        cozyAudio.playCastRod();
        this.activeBobber = this.world.createFishingBobber(fb.targetX, fb.targetZ);
        this.bobberBaseY = 0.02;
        this.bobberDip = 0.12;
        this.fishingState = 'WAITING';

        const fishBtn = document.getElementById('fish-btn');
        if (fishBtn) {
          fishBtn.classList.remove('biting');
          fishBtn.innerHTML = '🎣 Đang đợi cá... [F]';
        }

        this.scheduleFishingBite();
      }
    }

    // Update 3D Leaping Fish Arc
    if (this.activeLeapingFish) {
      const lf = this.activeLeapingFish;
      lf.time += delta;
      const t = Math.min(1.0, lf.time / lf.duration);

      const curX = THREE.MathUtils.lerp(lf.start.x, lf.end.x, t);
      const curZ = THREE.MathUtils.lerp(lf.start.z, lf.end.z, t);
      const baseY = THREE.MathUtils.lerp(lf.start.y, lf.end.y, t);
      const arcHeight = Math.sin(t * Math.PI) * 2.6;
      lf.group.position.set(curX, baseY + arcHeight, curZ);

      if (lf.tail) {
        lf.tail.rotation.y = Math.sin(lf.time * 36) * 0.6;
      }

      const dx = lf.end.x - lf.start.x;
      const dz = lf.end.z - lf.start.z;
      lf.group.rotation.y = Math.atan2(dx, dz) + Math.PI / 2;
      lf.group.rotation.z = Math.sin(t * Math.PI) * 0.5 - (t - 0.5) * 1.5;

      if (lf.splash) {
        lf.splashTimer -= delta;
        if (lf.splashTimer <= 0) {
          this.scene.remove(lf.splash);
          lf.splash = null;
        } else {
          lf.splash.material.opacity = lf.splashTimer / 0.5;
          lf.splash.scale.setScalar(1 + (1 - lf.splashTimer / 0.5) * 1.5);
        }
      }

      if (t >= 1.0) {
        this.scene.remove(lf.group);
        if (lf.splash) this.scene.remove(lf.splash);
        const cb = lf.onComplete;
        this.activeLeapingFish = null;
        if (cb) cb();
      }
    }

    // Update Dynamic 3D Fishing Line
    if (this.isFishing && this.activeBobber && this.myPlayer) {
      this.updateFishingLine();
    } else {
      this.removeFishingLine();
    }

    // Update Screen Shake
    if (this.screenShakeTimer > 0) {
      this.screenShakeTimer -= delta;
      const progress = Math.max(0, this.screenShakeTimer / this.screenShakeDuration);
      const curIntensity = this.screenShakeIntensity * progress;
      const shakeX = (Math.random() - 0.5) * 2 * curIntensity;
      const shakeY = (Math.random() - 0.5) * 2 * curIntensity;
      const shakeZ = (Math.random() - 0.5) * 2 * curIntensity;
      this.camera.position.x += shakeX;
      this.camera.position.y += shakeY;
      this.camera.position.z += shakeZ;
    }

    // Update Mini-Map Radar on HUD (Island only)
    if (this.currentRoom === 'island') {
      this.drawMiniMap();
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    // Update In-Scene 3D TV Screen (True 3D Homogeneous Matrix Projection Pinned on the Wall)
    this.updateTVScreenProjection();
  }

  drawMiniMap() {
    const canvas = document.getElementById('minimap-canvas');
    if (!canvas || !this.myPlayer) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = (w * 0.44) / 25.0;

    ctx.clearRect(0, 0, w, h);

    // Island circular grass
    ctx.beginPath();
    ctx.arc(cx, cy, 25.0 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#80b918';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#558b05';
    ctx.stroke();

    // Pond: (-9.5, 7.5) radius 4.8
    const px = cx + (-9.5) * scale;
    const py = cy + 7.5 * scale;
    ctx.beginPath();
    ctx.arc(px, py, 4.8 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#48cae4';
    ctx.fill();

    // Landmark Icons
    ctx.font = `${Math.round(w * 0.09)}px "Segoe UI Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillText('🔥', cx, cy);
    ctx.fillText('💧', px, py);
    ctx.fillText('🍄', cx + 8.5 * scale, cy + (-6.0) * scale);
    ctx.fillText('🧺', cx + 13.5 * scale, cy + (-12.5) * scale);
    ctx.fillText('🔭', cx + 15.5 * scale, cy + 13.5 * scale);

    // Remote Players dots (in island)
    this.remotePlayers.forEach((p) => {
      if (p.room && p.room !== 'island') return;
      const rx = cx + p.group.position.x * scale;
      const ry = cy + p.group.position.z * scale;
      ctx.beginPath();
      ctx.arc(rx, ry, Math.max(3, w * 0.028), 0, Math.PI * 2);
      ctx.fillStyle = p.color || '#ff70a6';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    });

    // Self Player dot + Direction pointer
    const sx = cx + this.myPlayer.group.position.x * scale;
    const sy = cy + this.myPlayer.group.position.z * scale;
    const rot = this.myPlayer.group.rotation.y;

    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.sin(rot) * (w * 0.08), sy + Math.cos(rot) * (w * 0.08));
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(4, w * 0.035), 0, Math.PI * 2);
    ctx.fillStyle = this.myPlayer.color || '#ffaaa5';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // ==========================================
  // STUDY ROOM INTERACTIVE FEATURES (1, 3, 5, 6)
  // ==========================================
  initStudyFeatures() {
    this.loadStudyStats();
    this.setupStudyTodo();
    this.setupStudyFlashcards();
    this.setupStudyLeaderboard();
  }

  loadStudyStats() {
    this.studyTomatoes = parseInt(localStorage.getItem('cozy_study_tomatoes') || '0', 10);
    this.studyPoints = parseInt(localStorage.getItem('cozy_study_points') || '0', 10);
    this.studyStreak = parseInt(localStorage.getItem('cozy_study_streak') || '1', 10);
    this.studyUnlocked = JSON.parse(localStorage.getItem('cozy_study_unlocked') || '[]');

    // Streak check
    const today = new Date().toISOString().slice(0, 10);
    const lastDate = localStorage.getItem('cozy_study_last_date');
    if (lastDate && lastDate !== today) {
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      if (lastDate === yesterday) {
        this.studyStreak += 1;
      } else {
        this.studyStreak = 1;
      }
    }
    localStorage.setItem('cozy_study_last_date', today);
    this.saveStudyStats();
  }

  saveStudyStats() {
    localStorage.setItem('cozy_study_tomatoes', this.studyTomatoes);
    localStorage.setItem('cozy_study_points', this.studyPoints);
    localStorage.setItem('cozy_study_streak', this.studyStreak);
    localStorage.setItem('cozy_study_unlocked', JSON.stringify(this.studyUnlocked));
  }

  addStudyPoints(pts, reason = '') {
    this.studyPoints += pts;
    this.saveStudyStats();
    this.updateLeaderboardModalUI();
    this.showToast(`+${pts} 🌟 Điểm Tri Thức (${reason})!`);
  }

  addPomodoroTomato() {
    this.studyTomatoes += 1;
    this.addStudyPoints(25, 'Phiên Pomodoro 25p');
    this.saveStudyStats();
    this.updateLeaderboardModalUI();
  }

  // --- Feature 1: Shared Corkboard Todo List ---
  setupStudyTodo() {
    this.roomTodos = [];
    const closeBtn = document.getElementById('close-todo-modal-btn');
    const modal = document.getElementById('todo-board-modal');
    if (closeBtn && modal) {
      closeBtn.addEventListener('click', () => this.closeTodoModal());
      modal.addEventListener('click', (e) => {
        if (e.target === modal) this.closeTodoModal();
      });
    }

    const form = document.getElementById('todo-add-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = document.getElementById('todo-input-text');
        const text = input ? input.value.trim() : '';
        if (!text) return;
        const colorRadio = form.querySelector('input[name="todo-color"]:checked');
        const color = colorRadio ? colorRadio.value : '#fff3b0';
        if (this.socket) {
          this.socket.emit('todo-add', { text, color });
        }
        if (input) input.value = '';
        cozyAudio.playEmote();
      });
    }
  }

  toggleTodoModal() {
    const modal = document.getElementById('todo-board-modal');
    if (!modal) return;
    if (modal.style.display === 'none' || modal.style.display === '') {
      modal.style.display = 'flex';
      if (this.socket) this.socket.emit('todo-get');
      this.renderTodoNotes();
      cozyAudio.playEmote();
    } else {
      this.closeTodoModal();
    }
    this.updateTVScreenProjection();
  }

  closeTodoModal() {
    const modal = document.getElementById('todo-board-modal');
    if (modal) modal.style.display = 'none';
    this.updateTVScreenProjection();
  }

  renderTodoNotes() {
    const grid = document.getElementById('todo-notes-grid');
    if (!grid) return;
    grid.innerHTML = '';

    if (!this.roomTodos || this.roomTodos.length === 0) {
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 40px 10px; color: #5a3d28; font-weight: 700;">
          📌 Chưa có mục tiêu nào trên bảng. Hãy là người đầu tiên dán ghi chú lên nhé!
        </div>
      `;
      return;
    }

    this.roomTodos.forEach(item => {
      const card = document.createElement('div');
      card.className = `sticky-note-card ${item.done ? 'done' : ''}`;
      card.style.background = item.color || '#fff3b0';

      card.innerHTML = `
        <div class="sticky-note-pin"></div>
        <div class="sticky-note-text">${item.done ? '✓ ' : '○ '}${this.escapeHTML(item.text)}</div>
        <div class="sticky-note-meta">
          <span>👤 ${this.escapeHTML(item.author || 'Bạn')}</span>
          <button type="button" class="btn-delete-note" title="Gỡ ghi chú">✕</button>
        </div>
      `;

      card.addEventListener('click', (e) => {
        if (e.target.closest('.btn-delete-note')) return;
        if (this.socket) {
          this.socket.emit('todo-toggle', { id: item.id });
          cozyAudio.playEmote();
        }
      });

      const delBtn = card.querySelector('.btn-delete-note');
      if (delBtn) {
        delBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this.socket) {
            this.socket.emit('todo-delete', { id: item.id });
            this.showToast('Đã gỡ ghi chú khỏi bảng!');
          }
        });
      }

      grid.appendChild(card);
    });
  }

  // --- Feature 6: Interactive Bookshelves & Flashcards ---
  setupStudyFlashcards() {
    this.currentFCCategory = 'toeic';
    this.currentFCIndex = 0;
    this.roomCustomCards = [];

    this.flashcardsData = {
      toeic: [
        { q: 'Accomplish (v)', a: 'Hoàn thành, đạt được mục tiêu xuất sắc.<br><em>Ví dụ: She accomplished all her study goals today!</em>', badge: '🇬🇧 TOEIC' },
        { q: 'Collaborate (v)', a: 'Hợp tác, cùng làm việc trong nhóm để đạt mục đích.<br><em>Ví dụ: We collaborate smoothly on the research assignment.</em>', badge: '🇬🇧 TOEIC' },
        { q: 'Dedicate (v)', a: 'Cống hiến, tận tâm dành thời gian cho điều gì.<br><em>Ví dụ: Dedicate 25 minutes to uninterrupted deep focus.</em>', badge: '🇬🇧 TOEIC' },
        { q: 'Innovative (adj)', a: 'Đổi mới, sáng tạo và mang tính đột phá.<br><em>Ví dụ: Duy Tan University encourages innovative study methods.</em>', badge: '🇬🇧 TOEIC' },
        { q: 'Comprehensive (adj)', a: 'Toàn diện, bao quát và đầy đủ chi tiết.<br><em>Ví dụ: A comprehensive guide to final exam preparation.</em>', badge: '🇬🇧 TOEIC' },
        { q: 'Persist (v)', a: 'Kiên trì, bền bỉ không bỏ cuộc trước khó khăn.<br><em>Ví dụ: If you persist with flashcard reviews, high scores will follow!</em>', badge: '🇬🇧 TOEIC' }
      ],
      it: [
        { q: 'REST API hoạt động theo nguyên lý nào?', a: 'Kiến trúc không trạng thái (Stateless), sử dụng chuẩn HTTP (GET, POST, PUT, DELETE) để trao đổi dữ liệu dạng JSON giữa Client và Server.', badge: '💻 LẬP TRÌNH & WEB' },
        { q: 'Độ phức tạp O(log n) thường xuất hiện trong thuật toán nào?', a: 'Tìm kiếm nhị phân (Binary Search) trên mảng đã sắp xếp hoặc thao tác trên Cây tìm kiếm nhị phân cân bằng (AVL, Red-Black Tree).', badge: '💻 CẤU TRÚC DỮ LIỆU' },
        { q: '4 Tính chất cốt lõi của Lập trình Hướng đối tượng (OOP)?', a: '1. Đóng gói (Encapsulation)<br>2. Kế thừa (Inheritance)<br>3. Đa hình (Polymorphism)<br>4. Trừu tượng (Abstraction)', badge: '💻 KIẾN TRÚC PHẦN MỀM' },
        { q: 'Git rebase khác Git merge ở điểm nào?', a: 'Git merge tạo commit gộp bảo toàn lịch sử phân nhánh, trong khi Git rebase viết lại lịch sử commit thành một đường thẳng gọn gàng.', badge: '💻 KỸ NĂNG DEV' },
        { q: 'Mô hình Transformer trong AI hoạt động dựa trên cơ chế gì?', a: 'Cơ chế Tự chú ý (Self-Attention Mechanism), cho phép mô hình xử lý song song toàn bộ chuỗi văn bản và hiểu ngữ cảnh sâu rộng.', badge: '💻 TRÍ TUỆ NHÂN TẠO' }
      ],
      science: [
        { q: 'Ý nghĩa hình học của Đạo hàm cấp 1 tại một điểm?', a: 'Hệ số góc của tiếp tuyến với đồ thị hàm số tại điểm đó (cho biết tốc độ và chiều biến thiên của hàm số).', badge: '📐 TOÁN GIẢI TÍCH' },
        { q: 'Định lý Bayes trong Xác suất thống kê?', a: 'Công thức tính xác suất hậu nghiệm P(A|B) = [P(B|A) * P(A)] / P(B), nền tảng của Machine Learning và phân tích rủi ro.', badge: '📐 XÁC SUẤT THỐNG KÊ' },
        { q: 'Định luật II Newton phát biểu như thế nào?', a: 'Gia tốc của một vật tỉ lệ thuận với hợp lực tác dụng và tỉ lệ nghịch với khối lượng của vật: F = m * a.', badge: '📐 VẬT LÝ ĐẠI CƯƠNG' },
        { q: 'Định thức ma trận vuông (Determinant) bằng 0 nói lên điều gì?', a: 'Ma trận đó suy biến (không khả nghịch), các hàng hoặc cột phụ thuộc tuyến tính, hệ phương trình không có nghiệm duy nhất.', badge: '📐 ĐẠI SỐ TUYẾN TÍNH' }
      ],
      dtu: [
        { q: 'Triết lý giáo dục & Sứ mệnh cốt lõi của ĐH Duy Tân?', a: 'Triết lý: "Nhân văn - Dân tộc - Dân chủ - Đổi mới - Sáng tạo".<br>Sứ mệnh: Đào tạo nhân lực chất lượng cao, hội nhập quốc tế.', badge: '🎓 DTU KNOWLEDGE' },
        { q: 'Ngày thành lập Đại học Duy Tân là ngày nào?', a: 'Ngày 11 tháng 11 năm 1994, sáng lập bởi NGƯT. Lê Công Cơ.', badge: '🎓 DTU KNOWLEDGE' },
        { q: 'Quy tắc 30/70 trong ôn thi Đại học là gì?', a: '30% thời gian củng cố lý thuyết trọng tâm, 70% luyện đề thực tế và làm Flashcards ghi nhớ.', badge: '🎓 BÍ KÍP THI CỬ' },
        { q: 'Khuôn viên Hòa Khánh Nam của DTU quy tụ các ngành nào?', a: 'Khối ngành Công nghệ Thông tin, Kỹ thuật - Xây dựng, Viện Nghiên cứu Đào tạo Việt - Anh.', badge: '🎓 CƠ SỞ DTU' },
        { q: 'Cổng thông tin MyDTU dùng để làm gì?', a: 'Xem thời khóa biểu, tra cứu điểm thi, đăng ký tín chỉ và theo dõi học bổng sinh viên.', badge: '🎓 HỆ THỐNG DTU' }
      ]
    };

    const closeBtn = document.getElementById('close-flashcard-modal-btn');
    const modal = document.getElementById('flashcard-modal');
    if (closeBtn && modal) {
      closeBtn.addEventListener('click', () => this.closeFlashcardModal());
      modal.addEventListener('click', (e) => {
        if (e.target === modal) this.closeFlashcardModal();
      });
    }

    // Category Tabs
    const tabBtns = document.querySelectorAll('.fc-tab-btn');
    tabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentFCCategory = btn.getAttribute('data-cat') || 'toeic';
        this.currentFCIndex = 0;
        this.renderFlashcard();
      });
    });

    // 3D Flip Card Toggle
    const cardEl = document.getElementById('flashcard-3d-card');
    const flipBtn = document.getElementById('fc-flip-btn');
    const doFlip = () => {
      if (cardEl) {
        cardEl.classList.toggle('flipped');
        cozyAudio.playEmote();
      }
    };
    if (cardEl) cardEl.addEventListener('click', doFlip);
    if (flipBtn) flipBtn.addEventListener('click', doFlip);

    // Prev / Next Navigation
    const prevBtn = document.getElementById('fc-prev-btn');
    const nextBtn = document.getElementById('fc-next-btn');
    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        const list = this.getFlashcardList();
        if (list.length === 0) return;
        this.currentFCIndex = (this.currentFCIndex - 1 + list.length) % list.length;
        this.renderFlashcard();
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        const list = this.getFlashcardList();
        if (list.length === 0) return;
        this.currentFCIndex = (this.currentFCIndex + 1) % list.length;
        this.renderFlashcard();
      });
    }

    // Mastered Card Button
    const masteredBtn = document.getElementById('fc-mastered-btn');
    if (masteredBtn) {
      masteredBtn.addEventListener('click', () => {
        this.addStudyPoints(5, 'Thuộc thẻ Flashcard');
        const list = this.getFlashcardList();
        if (list.length > 0) {
          this.currentFCIndex = (this.currentFCIndex + 1) % list.length;
          this.renderFlashcard();
        }
      });
    }

    // Custom Card Form Toggle & Submit
    const toggleAddBtn = document.getElementById('toggle-add-flashcard-btn');
    const addForm = document.getElementById('fc-add-form');
    const cancelAddBtn = document.getElementById('cancel-add-fc-btn');
    if (toggleAddBtn && addForm) {
      toggleAddBtn.addEventListener('click', () => {
        addForm.style.display = (addForm.style.display === 'none') ? 'flex' : 'none';
      });
    }
    if (cancelAddBtn && addForm) {
      cancelAddBtn.addEventListener('click', () => {
        addForm.style.display = 'none';
      });
    }
    if (addForm) {
      addForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const qInput = document.getElementById('fc-new-q');
        const aInput = document.getElementById('fc-new-a');
        const question = qInput ? qInput.value.trim() : '';
        const answer = aInput ? aInput.value.trim() : '';
        if (!question || !answer) return;
        if (this.socket) {
          this.socket.emit('flashcard-add', { question, answer });
          this.showToast('Đã đóng góp Flashcard mới vào phòng! 📚');
        }
        if (qInput) qInput.value = '';
        if (aInput) aInput.value = '';
        addForm.style.display = 'none';
      });
    }
  }

  getFlashcardList() {
    if (this.currentFCCategory === 'custom') {
      return (this.roomCustomCards && this.roomCustomCards.length > 0)
        ? this.roomCustomCards.map(c => ({ q: c.question, a: c.answer, badge: '✏️ PHÒNG HỌC', author: c.author }))
        : [];
    }
    return this.flashcardsData[this.currentFCCategory] || [];
  }

  toggleFlashcardModal() {
    const modal = document.getElementById('flashcard-modal');
    if (!modal) return;
    if (modal.style.display === 'none' || modal.style.display === '') {
      modal.style.display = 'flex';
      this.renderFlashcard();
      cozyAudio.playEmote();
    } else {
      this.closeFlashcardModal();
    }
    this.updateTVScreenProjection();
  }

  closeFlashcardModal() {
    const modal = document.getElementById('flashcard-modal');
    if (modal) modal.style.display = 'none';
    this.updateTVScreenProjection();
  }

  renderFlashcard() {
    const cardEl = document.getElementById('flashcard-3d-card');
    if (cardEl) cardEl.classList.remove('flipped');

    const list = this.getFlashcardList();
    const qEl = document.getElementById('fc-question-text');
    const aEl = document.getElementById('fc-answer-text');
    const badgeEl = document.getElementById('fc-category-badge');
    const authorEl = document.getElementById('fc-author-tag');
    const counterEl = document.getElementById('fc-counter-display');

    if (list.length === 0) {
      if (qEl) qEl.innerHTML = 'Chưa có thẻ tự thêm trong phòng này.';
      if (aEl) aEl.innerHTML = 'Bấm nút "+ Thêm Thẻ Mới Vào Phòng" ở bên dưới để cùng nhau đóng góp câu hỏi & lời giải nhé!';
      if (badgeEl) badgeEl.textContent = '✏️ TRỐNG';
      if (authorEl) authorEl.textContent = 'Đóng góp cùng nhóm bạn';
      if (counterEl) counterEl.textContent = '0 / 0';
      return;
    }

    if (this.currentFCIndex >= list.length) this.currentFCIndex = 0;
    const item = list[this.currentFCIndex];

    if (qEl) qEl.innerHTML = item.q;
    if (aEl) aEl.innerHTML = item.a;
    if (badgeEl) badgeEl.textContent = item.badge || '📚 FLASHCARD';
    if (authorEl) authorEl.textContent = item.author ? `Người tạo: ${item.author}` : 'Biên soạn: Thầy Cú Mèo';
    if (counterEl) counterEl.textContent = `Thẻ ${this.currentFCIndex + 1} / ${list.length}`;
  }

  // --- Feature 5: Study Leaderboard & Rewards ---
  setupStudyLeaderboard() {
    const closeBtn = document.getElementById('close-leaderboard-modal-btn');
    const modal = document.getElementById('study-leaderboard-modal');
    if (closeBtn && modal) {
      closeBtn.addEventListener('click', () => this.closeLeaderboardModal());
      modal.addEventListener('click', (e) => {
        if (e.target === modal) this.closeLeaderboardModal();
      });
    }

    // Unlock / Equip buttons
    const items = [
      { id: 'btn-equip-glasses', acc: 'glasses', cost: 30 },
      { id: 'btn-equip-gradcap', acc: 'gradcap', cost: 60 },
      { id: 'btn-equip-lightbulb', acc: 'lightbulb', cost: 100 }
    ];
    items.forEach(item => {
      const btn = document.getElementById(item.id);
      if (btn) {
        btn.addEventListener('click', () => {
          this.unlockOrEquipAccessory(item.acc, item.cost);
        });
      }
    });
  }

  toggleLeaderboardModal() {
    const modal = document.getElementById('study-leaderboard-modal');
    if (!modal) return;
    if (modal.style.display === 'none' || modal.style.display === '') {
      modal.style.display = 'flex';
      this.updateLeaderboardModalUI();
      cozyAudio.playEmote();
    } else {
      this.closeLeaderboardModal();
    }
    this.updateTVScreenProjection();
  }

  closeLeaderboardModal() {
    const modal = document.getElementById('study-leaderboard-modal');
    if (modal) modal.style.display = 'none';
    this.updateTVScreenProjection();
  }

  updateLeaderboardModalUI() {
    const tomoEl = document.getElementById('my-tomatoes-count');
    const ptsEl = document.getElementById('my-study-points');
    const streakEl = document.getElementById('my-study-streak');
    const myNameEl = document.getElementById('fame-my-name');
    const myPtsEl = document.getElementById('fame-my-pts');

    if (tomoEl) tomoEl.textContent = this.studyTomatoes;
    if (ptsEl) ptsEl.textContent = this.studyPoints;
    if (streakEl) streakEl.textContent = this.studyStreak;

    const myName = (this.myPlayer ? this.myPlayer.name : 'Bạn nhỏ');
    if (myNameEl) myNameEl.textContent = myName;
    if (myPtsEl) myPtsEl.textContent = `${this.studyPoints} 🌟 (${this.studyTomatoes} 🍅)`;

    // Dynamic Top 1-3 Leaderboard from database
    const fameList = document.querySelector('.hall-of-fame-list');
    if (fameList && this.studyLeaderboardData && this.studyLeaderboardData.length > 0) {
      const top3 = this.studyLeaderboardData.slice(0, 3);
      fameList.innerHTML = '';
      const medals = ['🥇 1', '🥈 2', '🥉 3'];
      top3.forEach((item, idx) => {
        const row = document.createElement('div');
        row.className = `fame-row rank-${idx + 1}`;
        row.innerHTML = `
          <span class="fame-rank">${medals[idx] || (idx + 1)}</span>
          <span class="fame-name">${this.escapeHTML(item.displayName)}</span>
          <span class="fame-pts">${item.studyTimeMinutes || 0} phút ⏱️</span>
        `;
        fameList.appendChild(row);
      });

      // Self row
      const myUsername = (this.currentUser ? this.currentUser.username : '');
      const myEntry = this.studyLeaderboardData.find(u => u.username === myUsername);
      const myMinutes = myEntry ? (myEntry.studyTimeMinutes || 0) : (this.myStudyMinutes || 0);
      const selfRow = document.createElement('div');
      selfRow.className = 'fame-row rank-me';
      selfRow.innerHTML = `
        <span class="fame-rank">⭐ Bạn</span>
        <span class="fame-name">${this.escapeHTML(myName)}</span>
        <span class="fame-pts">${myMinutes} phút ⏱️ (${this.studyTomatoes} 🍅)</span>
      `;
      fameList.appendChild(selfRow);
    }

    const configs = [
      { id: 'btn-equip-glasses', acc: 'glasses', cost: 30, name: 'Kính Cận Tri Thức' },
      { id: 'btn-equip-gradcap', acc: 'gradcap', cost: 60, name: 'Mũ Cử Nhân DTU' },
      { id: 'btn-equip-lightbulb', acc: 'lightbulb', cost: 100, name: 'Hào Quang Thông Thái' }
    ];

    const curAcc = (this.myPlayer ? this.myPlayer.accessory : '');
    configs.forEach(cfg => {
      const btn = document.getElementById(cfg.id);
      if (!btn) return;
      const isUnlocked = this.studyUnlocked.includes(cfg.acc) || this.studyPoints >= cfg.cost;
      const isEquipped = (curAcc === cfg.acc);

      if (isEquipped) {
        btn.textContent = 'Đang đeo ✓';
        btn.className = 'unlock-btn equipped';
        btn.disabled = false;
      } else if (isUnlocked) {
        btn.textContent = 'Trang bị ✨';
        btn.className = 'unlock-btn';
        btn.disabled = false;
      } else {
        btn.textContent = `Khóa (${cfg.cost} 🌟)`;
        btn.className = 'unlock-btn';
        btn.disabled = true;
      }
    });
  }

  unlockOrEquipAccessory(acc, cost) {
    if (!this.studyUnlocked.includes(acc)) {
      if (this.studyPoints < cost) {
        this.showToast(`Bạn cần tích lũy đủ ${cost} 🌟 Điểm Tri Thức để mở khóa!`);
        return;
      }
      this.studyUnlocked.push(acc);
      this.saveStudyStats();
      this.showToast(`🎉 Mở khóa thành công phụ kiện ${getAccessoryEmoji(acc)}!`);
    }

    if (this.myPlayer) {
      this.myPlayer.updateAppearance(null, acc, null);
      if (this.socket) {
        this.socket.emit('player-update-appearance', {
          name: this.myPlayer.name,
          color: this.myPlayer.color,
          accessory: acc
        });
      }
      this.showToast(`Đã trang bị phụ kiện ${getAccessoryEmoji(acc)}! ✨`);
    }
    this.updateLeaderboardModalUI();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.game = new CozyGame();
});
