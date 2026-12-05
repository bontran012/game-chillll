import * as THREE from '/three/build/three.module.js';
window.THREE = THREE;
import { OrbitControls } from '/three/examples/jsm/controls/OrbitControls.js';
import { CozyCharacter, SPECIES_COLOR_PALETTES, resolveSpeciesColor } from './character.js?v=7.1';
import { CozyWorld } from './world.js?v=7.8';
import { cozyAudio } from './audio.js?v=2.0';
import { POETRY_DATABASE, getRandomPoetry } from './poetry_data.js';
import { RaftRaceGame, RAFT_TEAMS, RAFT_MAPS } from './raft_race.js?v=3.3';
import { SkyParkourGame } from './parkour_game.js?v=2.1';
import { FishingTournamentGame, calculateFishPoints } from './fishing_tournament.js?v=2.0';
import { BombArenaGame, BOMB_MAPS } from './bomb_arena.js?v=3.1';
import { renderFishSVG } from './fish_art.js?v=1.1';
import { createDioramaEnvironment } from './diorama_fx.js?v=1.0';

function getAccessoryEmoji(acc) {
  switch (acc) {
    case 'sprout': return '🌿';
    case 'cat':
    case 'cat_ears': return '🐱';
    case 'mushroom': return '🍄';
    case 'flower': return '🌼';
    case 'frog': return '🐸';
    case 'crown': return '👑';
    case 'glasses': return '👓';
    case 'gradcap': return '🎓';
    case 'lightbulb': return '💡';
    case 'none':
    default: return '✨';
  }
}

function getSpeciesEmoji(species) {
  switch (species) {
    case 'cat': return '🐱';
    case 'dog':
    case 'shiba': return '🐶';
    case 'bear': return '🐻';
    case 'panda': return '🐼';
    case 'bunny': return '🐰';
    case 'frog': return '🐸';
    case 'penguin': return '🐧';
    case 'fox': return '🦊';
    case 'dragon': return '🐉';
    case 'unicorn': return '🦄';
    case 'astronaut': return '👨‍🚀';
    case 'ninja': return '🥷';
    case 'wizard': return '🧙';
    case 'shark': return '🦈';
    case 'ghost': return '👻';
    case 'chibi_boy': return '👦';
    case 'chibi_girl': return '👧';
    case 'bean':
    default: return '🌰';
  }
}

function renderSpeciesColorGrid(formEl, inputName, species, activeColor, onChange) {
  if (!formEl) return;
  const grid = formEl.querySelector('.color-picker-grid');
  if (!grid) return;
  const palette = SPECIES_COLOR_PALETTES[species] || SPECIES_COLOR_PALETTES.bean;
  const chosenHex = resolveSpeciesColor(species, activeColor);
  grid.innerHTML = palette.map((c) => {
    const isChecked = c.hex.toLowerCase() === chosenHex.toLowerCase() ? 'checked' : '';
    return `
      <label class="color-option" title="${c.label}">
        <input type="radio" name="${inputName}" value="${c.hex}" ${isChecked}>
        <span class="color-swatch" style="background: ${c.hex};"></span>
      </label>`;
  }).join('');
  grid.querySelectorAll(`input[name="${inputName}"]`).forEach((r) => {
    r.addEventListener('change', () => { if (typeof onChange === 'function') onChange(); });
  });
}

const FISH_LOOT = [
  // 1. Common (Phổ biến) - Cá nhỏ & vừa, bóng cá bé xinh, giằng co 6s - 10s
  {
    id: 'goby',
    name: 'Cá Bống Cát Biển',
    emoji: '🐟',
    desc: 'Bé cá bống hiền lành nép dưới bờ cát hồ! (+8 Thư thái)',
    rarity: 'common',
    rarityLabel: 'Phổ biến',
    weight: 22,
    minKg: 0.2,
    maxKg: 0.5,
    modelType: 'streamlined',
    shadowSize: 'tiny',
    shadowScale: 0.45,
    fightDist: 14,
    color: 0x94a3b8,
    secondaryColor: 0x64748b,
    bellyColor: 0xf1f5f9
  },
  {
    id: 'neon_tetra',
    name: 'Cá Bảy Màu Neon Dạ Quang',
    emoji: '✨',
    desc: 'Lấp lánh dải màu neon xanh đỏ bồng bềnh dưới làn nước trong! (+12 Mê mẩn)',
    rarity: 'common',
    rarityLabel: 'Phổ biến',
    weight: 18,
    minKg: 0.1,
    maxKg: 0.3,
    modelType: 'ornamental',
    shadowSize: 'tiny',
    shadowScale: 0.40,
    fightDist: 12,
    color: 0x06b6d4,
    secondaryColor: 0xf43f5e,
    bellyColor: 0xe0f2fe,
    finColor: 0x38bdf8
  },
  {
    id: 'clownfish',
    name: 'Cá Hề Nemo Sọc Cam',
    emoji: '🐠',
    desc: 'Chú cá nhỏ xinh với sọc cam trắng tung tăng nghịch ngợm! (+14 Vui vẻ)',
    rarity: 'common',
    rarityLabel: 'Phổ biến',
    weight: 18,
    minKg: 0.2,
    maxKg: 0.4,
    modelType: 'ornamental',
    shadowSize: 'tiny',
    shadowScale: 0.48,
    fightDist: 15,
    color: 0xf97316,
    secondaryColor: 0xffffff,
    bellyColor: 0xffedd5,
    finColor: 0xfb923c
  },
  {
    id: 'seahorse',
    name: 'Cá Ngựa Thần Tiên Vàng Hồng',
    emoji: '🦄',
    desc: 'Bé cá ngựa uốn đuôi bơi thẳng đứng siêu dễ thương! (+15 May mắn)',
    rarity: 'common',
    rarityLabel: 'Phổ biến',
    weight: 14,
    minKg: 0.2,
    maxKg: 0.6,
    modelType: 'ornamental',
    shadowSize: 'tiny',
    shadowScale: 0.52,
    fightDist: 16,
    color: 0xec4899,
    secondaryColor: 0xfacc15,
    bellyColor: 0xfce7f3
  },
  {
    id: 'tilapia',
    name: 'Cá Rô Phi Hồ Xanh',
    emoji: '🐟',
    desc: 'Quẫy nước lấp lánh dưới bóng râm cầu gỗ! (+10 Năng động)',
    rarity: 'common',
    rarityLabel: 'Phổ biến',
    weight: 20,
    minKg: 0.6,
    maxKg: 1.8,
    modelType: 'streamlined',
    shadowSize: 'small',
    shadowScale: 0.75,
    fightDist: 20,
    color: 0x0d9488,
    secondaryColor: 0x14b8a6,
    bellyColor: 0xccfbf1
  },

  // 2. Uncommon (Đặc biệt) - Cá kích cỡ vừa, bóng bơi lượn rõ nét, giằng co 10s - 14s
  {
    id: 'pufferfish',
    name: 'Cá Nóc Phúng Phính Gai Vàng',
    emoji: '🐡',
    desc: 'Tròn vo phúng phính như quả bóng nước gai vàng siêu cưng! (+18 Đáng yêu)',
    rarity: 'uncommon',
    rarityLabel: 'Đặc biệt',
    weight: 12,
    minKg: 0.8,
    maxKg: 2.5,
    modelType: 'puffer',
    shadowSize: 'small',
    shadowScale: 0.82,
    fightDist: 24,
    color: 0xfacc15,
    secondaryColor: 0xeab308,
    bellyColor: 0xfef9c3
  },
  {
    id: 'betta',
    name: 'Cá Betta Ánh Trăng Vây Lụa',
    emoji: '✨',
    desc: 'Vây dài bồng bềnh như dải lụa phát sáng huyền ảo dưới trăng! (+22 Lãng mạn)',
    rarity: 'uncommon',
    rarityLabel: 'Đặc biệt',
    weight: 10,
    minKg: 0.3,
    maxKg: 0.8,
    modelType: 'ornamental',
    shadowSize: 'small',
    shadowScale: 0.85,
    fightDist: 22,
    color: 0x6366f1,
    secondaryColor: 0xa855f7,
    bellyColor: 0xe0e7ff,
    finColor: 0x818cf8
  },
  {
    id: 'trout',
    name: 'Cá Hồi Suối Bạc Đốm Đỏ',
    emoji: '🐟',
    desc: 'Vảy ánh bạc nhảy ngược dòng thác bọt nước róc rách! (+20 Tỉnh táo)',
    rarity: 'uncommon',
    rarityLabel: 'Đặc biệt',
    weight: 10,
    minKg: 1.8,
    maxKg: 4.8,
    modelType: 'streamlined',
    shadowSize: 'medium',
    shadowScale: 1.15,
    fightDist: 30,
    color: 0x94a3b8,
    secondaryColor: 0xef4444,
    bellyColor: 0xf8fafc
  },
  {
    id: 'octopus',
    name: 'Bạch Tuộc Đốm Tí Hon',
    emoji: '🐙',
    desc: 'Ngọ nguậy 8 xúc tu bé xíu nghịch ngợm dưới chân cầu! (+24 Khám phá)',
    rarity: 'uncommon',
    rarityLabel: 'Đặc biệt',
    weight: 9,
    minKg: 0.6,
    maxKg: 1.8,
    modelType: 'cephalopod',
    shadowSize: 'medium',
    shadowScale: 1.10,
    fightDist: 28,
    color: 0xf43f5e,
    secondaryColor: 0xfb7185,
    bellyColor: 0xffe4e6
  },
  {
    id: 'goldcarp',
    name: 'Cá Chép Vàng May Mắn',
    emoji: '🐟',
    desc: 'Vảy vàng óng ánh mang lại tài lộc và an nhiên cho đảo! (+25 May mắn)',
    rarity: 'uncommon',
    rarityLabel: 'Đặc biệt',
    weight: 10,
    minKg: 1.5,
    maxKg: 4.2,
    modelType: 'streamlined',
    shadowSize: 'medium',
    shadowScale: 1.20,
    fightDist: 32,
    color: 0xf59e0b,
    secondaryColor: 0xd97706,
    bellyColor: 0xfef3c7
  },
  {
    id: 'message_bottle',
    name: 'Bức Thư Cổ Trong Chai',
    emoji: '📜',
    desc: '"Chúc bạn luôn an yên, mỉm cười và hạnh phúc mỗi ngày!"',
    rarity: 'uncommon',
    rarityLabel: 'Kỷ niệm',
    weight: 4,
    minKg: 0.4,
    maxKg: 0.4,
    modelType: 'misc',
    shadowSize: 'small',
    shadowScale: 0.70,
    fightDist: 18,
    color: 0x0d9488,
    secondaryColor: 0xccfbf1
  },
  {
    id: 'old_boot',
    name: 'Chiếc Ủng Da Cũ Kỹ',
    emoji: '👢',
    desc: 'Một chiếc ủng da đã cũ chìm dưới đáy hồ lâu ngày... Nhưng sạch sẽ hồ nước!',
    rarity: 'common',
    rarityLabel: 'Rác đáy hồ',
    weight: 6,
    minKg: 0.8,
    maxKg: 1.2,
    modelType: 'misc',
    shadowSize: 'small',
    shadowScale: 0.75,
    fightDist: 18,
    color: 0x78350f,
    secondaryColor: 0x451a03
  },

  // 3. Rare (Quý hiếm) - Cá lớn bóng bơi sừng sững, quẫy sóng mạnh, giằng co 14s - 18s
  {
    id: 'koifish',
    name: 'Cá Koi Ngũ Sắc Hoàng Gia',
    emoji: '🎏',
    desc: 'Biểu tượng thiền định thanh nhã mang linh khí của hồ tiên! (+35 Bình an)',
    rarity: 'rare',
    rarityLabel: 'Quý hiếm',
    weight: 6,
    minKg: 3.5,
    maxKg: 8.5,
    modelType: 'ornamental',
    shadowSize: 'large',
    shadowScale: 1.65,
    fightDist: 40,
    color: 0xdc2626,
    secondaryColor: 0xffffff,
    bellyColor: 0xfef2f2,
    finColor: 0xef4444
  },
  {
    id: 'golden_turtle',
    name: 'Rùa Nước Thần Kim Quy',
    emoji: '🐢',
    desc: 'Bơi lội thong thả trăm năm ngắm mây trời đảo thiêng! (+40 Trường thọ)',
    rarity: 'rare',
    rarityLabel: 'Quý hiếm',
    weight: 5,
    minKg: 4.0,
    maxKg: 10.0,
    modelType: 'turtle',
    shadowSize: 'large',
    shadowScale: 1.60,
    fightDist: 38,
    color: 0x15803d,
    secondaryColor: 0xeab308,
    bellyColor: 0x86efac
  },
  {
    id: 'biolum_squid',
    name: 'Mực Đom Đóm Phát Sáng',
    emoji: '🦑',
    desc: 'Thân trong suốt phát ra ánh lân tinh xanh biếc kỳ ảo! (+42 Kỳ bí)',
    rarity: 'rare',
    rarityLabel: 'Quý hiếm',
    weight: 5,
    minKg: 1.8,
    maxKg: 4.2,
    modelType: 'cephalopod',
    shadowSize: 'medium',
    shadowScale: 1.30,
    fightDist: 34,
    color: 0x0284c7,
    secondaryColor: 0x38bdf8,
    bellyColor: 0xe0f2fe
  },
  {
    id: 'blackcarp',
    name: 'Cá Trắm Đen Khổng Lồ',
    emoji: '🐋',
    desc: 'Lực kéo cực kỳ dũng mãnh khiến mặt nước chao đảo dữ dội! (+45 Thỏa mãn)',
    rarity: 'rare',
    rarityLabel: 'Quý hiếm',
    weight: 5,
    minKg: 5.5,
    maxKg: 14.0,
    modelType: 'streamlined',
    shadowSize: 'large',
    shadowScale: 1.75,
    fightDist: 44,
    color: 0x1e293b,
    secondaryColor: 0x0f172a,
    bellyColor: 0x334155
  },
  {
    id: 'sturgeon',
    name: 'Cá Tầm Trắng Cổ Đại',
    emoji: '🐟',
    desc: 'Hóa thạch sống với giáp lưng gai góc bơi uy nghi đáy hồ! (+50 Cổ kính)',
    rarity: 'rare',
    rarityLabel: 'Quý hiếm',
    weight: 4,
    minKg: 7.0,
    maxKg: 18.0,
    modelType: 'streamlined',
    shadowSize: 'large',
    shadowScale: 1.85,
    fightDist: 46,
    color: 0xcbd5e1,
    secondaryColor: 0x475569,
    bellyColor: 0xf1f5f9
  },

  // 4. Epic & Legendary (Cực phẩm & Huyền thoại) - Bóng khổng lồ đen thẫm, đại chiến 18s - 24s!
  {
    id: 'arowana',
    name: 'Cá Rồng Hoàng Gia Kim Long',
    emoji: '🐉',
    desc: 'Vảy vàng rực rỡ uy nghiêm, vương giả giữa lòng hồ sâu! (+65 Phú quý)',
    rarity: 'epic',
    rarityLabel: 'Cực phẩm',
    weight: 3,
    minKg: 8.0,
    maxKg: 20.0,
    modelType: 'dragon',
    shadowSize: 'huge',
    shadowScale: 2.40,
    fightDist: 54,
    color: 0xeab308,
    secondaryColor: 0xca8a04,
    bellyColor: 0xfef08a,
    finColor: 0xfacc15
  },
  {
    id: 'legend_dragon',
    name: 'Cá Ngân Long Bạch Tạng Thần Hồ',
    emoji: '👑',
    desc: 'Linh thú huyền thoại ngàn năm hiển linh tại đảo bình yên! (+90 Phù hộ)',
    rarity: 'legendary',
    rarityLabel: 'Huyền thoại',
    weight: 1,
    minKg: 12.0,
    maxKg: 28.0,
    modelType: 'dragon',
    shadowSize: 'huge',
    shadowScale: 2.70,
    fightDist: 60,
    color: 0xf8fafc,
    secondaryColor: 0xe2e8f0,
    bellyColor: 0xffffff,
    finColor: 0x93c5fd
  },
  {
    id: 'lake_leviathan',
    name: 'Thủy Quái Hồ Ngọc Tí Hon',
    emoji: '🐲',
    desc: 'Thần thú bảo hộ hồ nước, tỏa ánh sáng ngọc bích lộng lẫy! (+100 Tối thượng)',
    rarity: 'legendary',
    rarityLabel: 'Huyền thoại',
    weight: 1,
    minKg: 16.0,
    maxKg: 35.0,
    modelType: 'dragon',
    shadowSize: 'huge',
    shadowScale: 2.60,
    fightDist: 58,
    color: 0x059669,
    secondaryColor: 0x34d399,
    bellyColor: 0xa7f3d0,
    finColor: 0x10b981
  },
  {
    id: 'treasure_chest',
    name: 'Rương Báu Đáy Hồ Cổ',
    emoji: '💎',
    desc: 'Chứa đầy tiền vàng cổ và ngọc thạch chìm sâu đáy nước! (+80 Đại phú)',
    rarity: 'epic',
    rarityLabel: 'Bảo vật',
    weight: 2,
    minKg: 20.0,
    maxKg: 40.0,
    modelType: 'chest',
    shadowSize: 'huge',
    shadowScale: 1.80,
    fightDist: 50,
    color: 0xb45309,
    secondaryColor: 0xf59e0b,
    bellyColor: 0xd97706
  }
];

function getRandomLoot(inHotspot = false, isTournament = false) {
  const pool = isTournament
    ? FISH_LOOT.filter(i => i.id !== 'old_boot' && i.id !== 'message_bottle')
    : FISH_LOOT;
  const weighted = pool.map(item => {
    let w = item.weight;
    if (inHotspot) {
      if (item.rarity === 'rare') w *= 1.45;
      else if (item.rarity === 'epic') w *= 1.75;
      else if (item.rarity === 'legendary') w *= 2.1;
    }
    return { item, w };
  });
  const total = weighted.reduce((s, e) => s + e.w, 0);
  let r = Math.random() * total;
  let picked = pool[0];
  for (const entry of weighted) {
    if (r < entry.w) {
      picked = entry.item;
      break;
    }
    r -= entry.w;
  }
  const cloned = { ...picked };
  const weightRange = cloned.maxKg - cloned.minKg;
  const rawKg = cloned.minKg + Math.random() * weightRange;
  const boostedKg = inHotspot ? rawKg * 1.25 : rawKg;
  cloned.weightKg = parseFloat(boostedKg.toFixed(1));
  return cloned;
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
    this.keys = { forward: false, backward: false, left: false, right: false, shift: false };
    this.clickTarget = null;
    this.moveSpeed = 2.4;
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
    this.bobberBaseY = -0.14; // Floating realistically on lake water surface
    this.activeLeapingFish = null;
    this.nearPond = false;

    // Tug of War & Realistic Underwater Dynamics
    this.activeFishShadow = null;
    this.fightMaxDistance = 20;
    this.fightCurrentDistance = 20;
    this.fightEscapeDistance = 26;
    this.lineTension = 20; // 0..100% — reaching 100% snaps the line!
    this._baitSearchDelay = 0;
    this.fishMood = 'TIRED'; // 'TIRED', 'FRENZY'
    this.fishMoodTimer = 2.5;
    this.bobberAnchorX = 0;
    this.bobberAnchorZ = 0;

    // Screen shake state for impactful fishing jerks
    this.screenShakeIntensity = 0;
    this.screenShakeDuration = 0;
    this.screenShakeTimer = 0;
    this.fishingLineMesh = null;

    // Load persistent fishing rod skin & fish inventory
    this.activeRodSkin = 'bamboo';
    try {
      const savedRod = localStorage.getItem('cozy_rod_skin');
      if (savedRod) this.activeRodSkin = savedRod;
    } catch (e) {}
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

    // Library Seated Focus Timer State (Counts UP from 00:00, Library chairs only)
    this.pomoState = 'PAUSED'; // 'RUNNING', 'PAUSED'
    this.pomoMode = 'WORK';
    this.pomoElapsedSec = 0;
    this.pomoSecondsFocused = 0;
    this.myStudySeconds = 0;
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
    this.restoreSavedSession();
    window.addEventListener('beforeunload', () => this.flushFocusSeconds());
  }

  initThree() {
    // 1. Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xd7ede2);

    // 2. Camera (Extended far plane to render scenic sky domes & distant alpine peaks)
    this.camera = new THREE.PerspectiveCamera(
      45,
      window.innerWidth / window.innerHeight,
      0.1,
      700
    );
    this.camera.position.set(0, 11, 18);

    // 3. Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.container.appendChild(this.renderer.domElement);

    // Pre-baked studio IBL used exclusively for Ski Race (Trượt Tuyết Cực Quang)
    this._dioramaEnvMap = createDioramaEnvironment(this.renderer);

    // 4. Orbit Controls (Immersive Parkour-style 3rd-person follow!)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.06;
    this.controls.minDistance = 3.5;
    this.controls.maxDistance = 68;
    this.controls.target.set(0, 1.0, 0);
    this._userCamDragCooldown = 0;
    this._prevCamPlayerPos = null;
    this.clickPath = [];
    this._clickStuckTimer = 0;

    // 5. Build Cozy World (Multi-Room)
    this.world = new CozyWorld(this.scene);

    // 6. Build Raft Racing Mini-Game (4 Teams x 2 Paddlers)
    this.raftGame = new RaftRaceGame(this);
    this.setupRaftRaceUI();

    // 7. Build Sky Tower Parkour Obby Mini-Game
    this.parkourGame = new SkyParkourGame(this.scene, this.camera, this.renderer);
    this.setupParkourUI();

    // 8. Build Dedicated 3D Fishing Tournament Arena (Vịnh Ngọc Bích)
    this.fishingTourney = new FishingTournamentGame(
      this.scene,
      this.camera,
      () => getRandomLoot(false, true),
      this.world
    );
    this.setupFishingTournamentUI();

    // 9. Build Dedicated 3D Cozy Bomb Arena (3 Distinct Scenic Maps!)
    this.bombGame = new BombArenaGame(this.scene, this.camera);
    this.setupBombArenaUI();

    // 10. Setup Party Random 3-Game Tournament UI & Stage Orchestrator
    this._partyActiveStageGame = null;
    this._partyTourneyState = null;
    this.setupPartyRandomUI();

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
      const species = registerForm.querySelector('input[name="reg-species"]:checked')?.value || 'cat';
      const rawColor = registerForm.querySelector('input[name="reg-color"]:checked')?.value;
      const color = resolveSpeciesColor(species, rawColor);
      const name = regNameInput?.value.trim() || 'Bạn nhỏ';
      if (regCircle) regCircle.style.backgroundColor = color;
      if (regEmoji) regEmoji.textContent = getSpeciesEmoji(species);
      if (regNamePreview) regNamePreview.textContent = name;
    };

    const refreshRegColors = () => {
      const species = registerForm.querySelector('input[name="reg-species"]:checked')?.value || 'cat';
      const curColor = registerForm.querySelector('input[name="reg-color"]:checked')?.value;
      renderSpeciesColorGrid(registerForm, 'reg-color', species, curColor, updateRegPreview);
      updateRegPreview();
    };

    registerForm.querySelectorAll('input[name="reg-species"]').forEach(r => r.addEventListener('change', refreshRegColors));
    registerForm.querySelectorAll('input[name="reg-accessory"]').forEach(r => r.addEventListener('change', updateRegPreview));
    if (regNameInput) regNameInput.addEventListener('input', updateRegPreview);
    refreshRegColors();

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

    const savedUserStr = localStorage.getItem('cozy_user');
    if (savedUserStr) {
      try {
        const savedUser = JSON.parse(savedUserStr);
        if (savedUser && savedUser.username) {
          document.getElementById('login-username').value = savedUser.username;
          // Ẩn ngay auth-modal tránh nhấp nháy trong lúc khôi phục phiên đăng nhập
          const authModalEl = document.getElementById('auth-modal');
          if (authModalEl) authModalEl.style.display = 'none';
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
        this._hydratedForUsername = null;
        this.resetStudyIntroForNewLogin();
        localStorage.setItem('cozy_user', JSON.stringify(data.user));

        const inviteRoomParam = (urlParams.get('room') || '').trim().toLowerCase();
        const hasInviteLink = Boolean(inviteRoomParam && inviteRoomParam !== 'public' && inviteRoomParam !== 'chill-hub');

        // If user already has an owned room AND did NOT arrive via a friend's invite link, enter directly!
        const userCfg = this.buildUserGameConfig(data.user);
        const savedRooms = data.user.rooms || {};
        const lastSpace = data.user.lastSpace || 'study';
        const targetRoomCode = savedRooms[lastSpace] || savedRooms.study || savedRooms.island || savedRooms.lounge;
        if (targetRoomCode && !hasInviteLink) {
          const targetSpace = savedRooms[lastSpace] ? lastSpace : (savedRooms.study ? 'study' : (savedRooms.island ? 'island' : 'lounge'));
          this.enterGame({
            ...userCfg,
            roomCode: targetRoomCode,
            space: targetSpace
          });
          return;
        }

        this.openRoomLobby(userCfg);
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
      const species = registerForm.querySelector('input[name="reg-species"]:checked')?.value || 'cat';
      const color = resolveSpeciesColor(species, registerForm.querySelector('input[name="reg-color"]:checked')?.value);
      const accessory = registerForm.querySelector('input[name="reg-accessory"]:checked')?.value || 'sprout';
      const gender = (species === 'chibi_girl' ? 'female' : 'male');

      try {
        const res = await fetch('/api/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username, password, displayName, color, accessory,
            species, outfitType: species, avatarModel: species, gender
          })
        });
        const data = await res.json();
        if (!data.success) {
          showAlert(data.message || 'Đăng ký không thành công', 'error');
          return;
        }

        this.currentUser = data.user;
        this._hydratedForUsername = null;
        this.resetStudyIntroForNewLogin();
        localStorage.setItem('cozy_user', JSON.stringify(data.user));
        this.openRoomLobby(this.buildUserGameConfig(data.user));
      } catch (err) {
        showAlert('Lỗi kết nối máy chủ: ' + err.message, 'error');
      }
    });

    const guestBtn = document.getElementById('guest-play-btn');
    if (guestBtn) {
      guestBtn.addEventListener('click', () => {
        const cuteNames = ['Mai Anh', 'Phương Thảo', 'Khánh Linh', 'Bảo Ngọc', 'Minh Châu', 'Hà My', 'Quỳnh Anh'];
        const randomName = cuteNames[Math.floor(Math.random() * cuteNames.length)];

        this.clearLocalUserSessionStorage();
        this.currentUser = null;
        this._hydratedForUsername = null;
        this.fishInventory = {};
        this.fishCount = 0;
        this.studyPoints = 0;
        this.studyTomatoes = 0;
        this.wisdomScore = 0;
        this.activeRodSkin = 'bamboo';
        this.customDecks = [];
        this.activeCustomDeckId = null;
        this.studyUnlocked = [];
        this.studyStreak = 1;
        this.myStudySeconds = 0;
        this.resetStudyIntroForNewLogin();
        this.openRoomLobby({
          username: null,
          name: randomName,
          color: '#ff758c',
          accessory: 'none',
          gender: 'female',
          hairStyle: 'long_wavy',
          hairColor: '#2c2420',
          outfitType: 'female_uniform',
          outfitColor: '#ff758c',
          pantsColor: '#1e272e',
          skinColor: '#ffeedd'
        });
      });
    }

    this.setupProfileModal();
  }

  buildUserGameConfig(user) {
    return {
      username: user.username,
      authToken: user.authToken || null,
      name: user.displayName || user.username,
      color: user.color,
      accessory: user.accessory,
      gender: user.gender,
      species: user.species || user.outfitType,
      avatarModel: user.avatarModel,
      hairStyle: user.hairStyle,
      hairColor: user.hairColor,
      outfitType: user.outfitType,
      outfitColor: user.outfitColor,
      pantsColor: user.pantsColor,
      skinColor: user.skinColor
    };
  }

  async restoreSavedSession() {
    const authModal = document.getElementById('auth-modal');
    let savedUser = null;
    let activeSession = null;

    try {
      const rawUser = localStorage.getItem('cozy_user');
      if (rawUser) savedUser = JSON.parse(rawUser);
      const rawSession = localStorage.getItem('cozy_active_session');
      if (rawSession) activeSession = JSON.parse(rawSession);
    } catch (e) {}

    if (!savedUser || !savedUser.username) {
      if (authModal) authModal.style.display = 'flex';
      return;
    }

    // Đồng bộ lại thông tin mới nhất từ máy chủ (không bắt đăng nhập lại khi tải lại trang)
    let resolvedUser = savedUser;
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);
      const res = await fetch('/api/me/' + encodeURIComponent(savedUser.username), {
        cache: 'no-store',
        headers: savedUser.authToken ? { Authorization: 'Bearer ' + savedUser.authToken } : {},
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (res.status === 401 || res.status === 404) {
        localStorage.removeItem('cozy_user');
        localStorage.removeItem('cozy_active_session');
        if (authModal) authModal.style.display = 'flex';
        return;
      }

      if (res.ok) {
        const data = await res.json();
        if (data && data.success && data.user) {
          resolvedUser = {
            ...savedUser,
            ...data.user,
            rooms: data.user.rooms || savedUser.rooms || {}
          };
          localStorage.setItem('cozy_user', JSON.stringify(resolvedUser));
        }
      }
    } catch (e) {
      // Mạng chậm hoặc tạm thời gián đoạn -> dùng phiên đã lưu cục bộ để vào lại mượt mà
    }

    this.currentUser = resolvedUser;
    const userCfg = this.buildUserGameConfig(resolvedUser);

    const urlParams = new URLSearchParams(window.location.search);
    const inviteRoomParam = (urlParams.get('room') || '').trim().toLowerCase();
    const hasInviteLink = Boolean(inviteRoomParam && inviteRoomParam !== 'public' && inviteRoomParam !== 'chill-hub');

    if (hasInviteLink) {
      this.openRoomLobby(userCfg);
      return;
    }

    const mainSpaces = ['island', 'study'];
    const savedRooms = resolvedUser.rooms || {};
    const fallbackSpace = mainSpaces.includes(resolvedUser.lastSpace) ? resolvedUser.lastSpace : 'study';

    if (activeSession && activeSession.username === resolvedUser.username && activeSession.roomCode) {
      const restoreSpace = mainSpaces.includes(activeSession.space) ? activeSession.space : fallbackSpace;
      this.enterGame({
        ...userCfg,
        roomCode: activeSession.roomCode,
        space: restoreSpace,
        isGuestJoin: !!activeSession.isGuestJoin
      });
      return;
    }

    const ownedRoomCode = savedRooms[fallbackSpace] || savedRooms.study || savedRooms.island;
    if (ownedRoomCode) {
      const ownedSpace = savedRooms[fallbackSpace] ? fallbackSpace : (savedRooms.study ? 'study' : 'island');
      this.enterGame({
        ...userCfg,
        roomCode: ownedRoomCode,
        space: ownedSpace
      });
      return;
    }

    this.openRoomLobby(userCfg);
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
      study: '📚 Thư Viện 3D',
      lounge: '🎮 Game Lounge',
      raft_race: '🛶 Đua Thuyền Vượt Thác',
      ski_race: '🏂 Trượt Tuyết Cực Quang',
      tower_parkour: '⛩️ Thiên Đỉnh Parkour',
      fishing_tournament: '🎣 Cuộc Thi Câu Cá 3D',
      bomb_arena: '💣 Đại Chiến Đặt Bom 3D',
      party_random: '🎲 Giải 3 Game Ngẫu Nhiên'
    };

    if (roomParam && roomParam !== 'public' && roomParam !== 'chill-hub') {
      if (inviteBanner) inviteBanner.style.display = 'block';
      if (inviteCodeBadge) inviteCodeBadge.textContent = roomParam;
      if (inviteSpaceBadge) inviteSpaceBadge.textContent = spaceNames[spaceParam] || spaceNames.island;

      if (acceptInviteBtn) {
        acceptInviteBtn.onclick = () => {
          this._pendingUrlInviteSpace = null;
          try {
            if (window.location.search) window.history.replaceState({}, document.title, window.location.pathname);
          } catch {}
          this.enterGame({ ...this.pendingUserConfig, roomCode: roomParam, space: spaceParam, isGuestJoin: true });
        };
      }

      // Pre-fill join room input & remember invited spaceParam so #lobby-join-room-btn preserves ?space=study
      this._pendingUrlInviteRoom = roomParam;
      this._pendingUrlInviteSpace = spaceParam;
      const joinInput = document.getElementById('join-room-code-input');
      if (joinInput) joinInput.value = roomParam;

      // Switch to Join tab by default if invited
      this.switchLobbyPrivateTab('join');
    } else {
      if (inviteBanner) inviteBanner.style.display = 'none';
      this.switchLobbyPrivateTab('create');
    }

    const createCodeInput = document.getElementById('create-room-code-input');
    const isRegisteredUser = Boolean(this.currentUser && this.currentUser.username);
    const userRooms = this.currentUser?.rooms || {};

    const syncLobbyCreateSpaceUI = () => {
      const selectedSpace = document.querySelector('input[name="create-space"]:checked')?.value || 'study';
      const existingCode = isRegisteredUser ? (userRooms[selectedSpace] || null) : null;
      const refreshBtn = document.getElementById('lobby-refresh-code-btn');
      const createBtn = document.getElementById('lobby-create-room-btn');
      const hintEl = document.getElementById('create-room-hint');
      const tabCreate = document.getElementById('tab-btn-create');

      if (tabCreate) {
        tabCreate.textContent = isRegisteredUser ? '✨ 1. Tạo / Vào Phòng Riêng' : '✨ 1. Tạo Phòng Tạm (Khách)';
      }

      if (existingCode) {
        if (createCodeInput) {
          createCodeInput.value = existingCode;
          createCodeInput.readOnly = true;
          createCodeInput.style.background = '#f1f5f9';
          createCodeInput.style.color = '#475569';
        }
        if (refreshBtn) refreshBtn.style.display = 'none';
        if (hintEl) {
          hintEl.textContent = `🔒 Bạn đã tạo phòng [${existingCode}] cho không gian này rồi (mỗi không gian chỉ tạo 1 lần).`;
        }
        if (createBtn) {
          createBtn.textContent = `🚀 Vào Phòng Đã Tạo (${existingCode}) ❯`;
        }
      } else {
        if (createCodeInput) {
          if (createCodeInput.readOnly || !createCodeInput.value) {
            createCodeInput.value = 'chill-' + Math.floor(1000 + Math.random() * 9000);
          }
          createCodeInput.readOnly = false;
          createCodeInput.style.background = '';
          createCodeInput.style.color = '';
        }
        if (refreshBtn) refreshBtn.style.display = 'inline-block';
        if (hintEl) {
          hintEl.textContent = isRegisteredUser
            ? '💡 Mỗi không gian chỉ tạo phòng 1 lần. Bạn bè có thể nhập mã này hoặc click link chia sẻ để vào cùng!'
            : '💡 Phòng Khách chỉ dùng tạm trong phiên này — bạn vẫn có thể chia sẻ mã cho bạn bè cùng vào!';
        }
        if (createBtn) {
          createBtn.textContent = isRegisteredUser
            ? '✨ Tạo Phòng & Bước Vào Ngay ❯'
            : '✨ Tạo Phòng Tạm & Vào Ngay ❯';
        }
      }
    };
    this._syncLobbyCreateSpaceUI = syncLobbyCreateSpaceUI;

    // Render Guest notice vs Registered user's saved personal rooms (max 1 per space: study, island)
    const guestNotice = document.getElementById('lobby-guest-notice');
    const savedRoomsBox = document.getElementById('user-saved-rooms-box');
    if (guestNotice) {
      guestNotice.style.display = isRegisteredUser ? 'none' : 'block';
    }
    if (savedRoomsBox) {
      savedRoomsBox.style.display = isRegisteredUser ? 'block' : 'none';
      if (isRegisteredUser) {
        const ownedCount = [userRooms.study, userRooms.island].filter(Boolean).length;
        const headerTitle = document.getElementById('saved-rooms-header-title');
        const countBadge = document.getElementById('saved-rooms-count');
        if (headerTitle) headerTitle.textContent = `🏠 PHÒNG RIÊNG CỦA BẠN (${ownedCount}/2 phòng)`;
        if (countBadge) countBadge.textContent = `${ownedCount}/2 phòng`;

        const slotStudy = document.getElementById('slot-code-study');
        const slotIsland = document.getElementById('slot-code-island');
        const btnStudy = document.getElementById('btn-enter-study');
        const btnIsland = document.getElementById('btn-enter-island');

        if (slotStudy) slotStudy.textContent = userRooms.study ? `Mã: ${userRooms.study}` : '(Chưa khởi tạo)';
        if (slotIsland) slotIsland.textContent = userRooms.island ? `Mã: ${userRooms.island}` : '(Chưa khởi tạo)';

        if (btnStudy) {
          btnStudy.textContent = userRooms.study ? 'Vào ngay ❯' : '+ Tạo phòng';
          btnStudy.onclick = () => {
            if (userRooms.study) {
              this.enterGame({ ...this.pendingUserConfig, roomCode: userRooms.study, space: 'study' });
            } else {
              const r = document.querySelector('input[name="create-space"][value="study"]');
              if (r) r.checked = true;
              this.switchLobbyPrivateTab('create');
              syncLobbyCreateSpaceUI();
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
              syncLobbyCreateSpaceUI();
            }
          };
        }
      }
    }

    syncLobbyCreateSpaceUI();

    // Attach Lobby events once
    if (!this._lobbyEventsBound) {
      this._lobbyEventsBound = true;

      document.querySelectorAll('input[name="create-space"]').forEach((radio) => {
        radio.addEventListener('change', () => {
          if (this._syncLobbyCreateSpaceUI) this._syncLobbyCreateSpaceUI();
        });
      });

      // 2. Tab switching in Private Room section
      const tabCreate = document.getElementById('tab-btn-create');
      const tabJoin = document.getElementById('tab-btn-join');
      if (tabCreate) tabCreate.addEventListener('click', () => this.switchLobbyPrivateTab('create'));
      if (tabJoin) tabJoin.addEventListener('click', () => this.switchLobbyPrivateTab('join'));

      // 3. Random room code generator button
      const refreshCodeBtn = document.getElementById('lobby-refresh-code-btn');
      if (refreshCodeBtn) {
        refreshCodeBtn.addEventListener('click', () => {
          if (createCodeInput && !createCodeInput.readOnly) {
            createCodeInput.value = 'chill-' + Math.floor(1000 + Math.random() * 9000);
            createCodeInput.focus();
            createCodeInput.select();
          }
        });
      }

      // 4. Create Room button (Enforces 1-time creation per space for registered users!)
      const createRoomBtn = document.getElementById('lobby-create-room-btn');
      if (createRoomBtn) {
        createRoomBtn.addEventListener('click', async () => {
          const selectedSpace = document.querySelector('input[name="create-space"]:checked')?.value || 'study';
          const existingCode = (this.currentUser && this.currentUser.rooms)
            ? (this.currentUser.rooms[selectedSpace] || null)
            : null;

          if (existingCode) {
            this.enterGame({ ...this.pendingUserConfig, roomCode: existingCode, space: selectedSpace });
            return;
          }

          let code = (createCodeInput?.value || '').trim().toLowerCase();
          if (!code) {
            code = 'chill-' + Math.floor(1000 + Math.random() * 9000);
          }
          code = code.replace(/[^a-z0-9_-]/g, '') || ('chill-' + Math.floor(1000 + Math.random() * 9000));

          if (this.currentUser && this.currentUser.username && this.currentUser.authToken) {
            createRoomBtn.disabled = true;
            try {
              const res = await fetch('/api/user-rooms/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  username: this.currentUser.username,
                  space: selectedSpace,
                  roomCode: code,
                  authToken: this.currentUser.authToken
                })
              });
              const data = await res.json();
              if (!res.ok || !data.success) {
                this.showToast('❌ ' + (data?.message || 'Không thể tạo phòng, vui lòng thử mã khác!'), 3500);
                return;
              }
              this.currentUser.rooms = data.rooms || { ...(this.currentUser.rooms || {}), [selectedSpace]: data.roomCode || code };
              code = data.roomCode || code;
              localStorage.setItem('cozy_user', JSON.stringify(this.currentUser));
            } catch (err) {
              this.showToast('❌ Lỗi kết nối khi tạo phòng: ' + err.message, 3200);
              return;
            } finally {
              createRoomBtn.disabled = false;
            }
          }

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
          const hasExplicitSpaceInRaw = /[?&]space=/i.test(raw);
          const resolvedSpace = (!hasExplicitSpaceInRaw && this._pendingUrlInviteRoom && parsed.roomCode === this._pendingUrlInviteRoom && this._pendingUrlInviteSpace)
            ? this._pendingUrlInviteSpace
            : parsed.space;
          this._pendingUrlInviteRoom = null;
          this._pendingUrlInviteSpace = null;
          try {
            if (window.location.search) window.history.replaceState({}, document.title, window.location.pathname);
          } catch {}
          this.enterGame({ ...this.pendingUserConfig, roomCode: parsed.roomCode, space: resolvedSpace, isGuestJoin: true });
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
          this.clearLocalUserSessionStorage();
          this.currentUser = null;
          this._hydratedForUsername = null;
          this.pendingUserConfig = null;
          // Reset all in-memory user progress so next login/register NEVER migrates/overwrites previous user's data!
          this.fishInventory = {};
          this.fishCount = 0;
          this.studyPoints = 0;
          this.studyTomatoes = 0;
          this.wisdomScore = 0;
          this.activeRodSkin = 'bamboo';
          this.customDecks = [];
          this.activeCustomDeckId = null;
          this.studyUnlocked = [];
          this.studyStreak = 1;
          this.myStudySeconds = 0;
          this.mentorChatHistory = [];
          this.nearPond = false;
          const fishBtnEl = document.getElementById('fish-btn');
          if (fishBtnEl) fishBtnEl.style.display = 'none';
          const tvIframeEl = document.getElementById('tv-world-iframe');
          if (tvIframeEl) tvIframeEl.src = '';
          const tvContainerEl = document.getElementById('tv-world-container');
          if (tvContainerEl) tvContainerEl.style.display = 'none';
          // Stop microphone hardware, WebRTC peers, fishing, pomodoro, audio & active 3D avatars
          this.isMicOn = false;
          const voiceBtnEl = document.getElementById('voice-toggle-btn');
          if (voiceBtnEl) voiceBtnEl.classList.remove('active');
          const voiceLabelEl = document.getElementById('voice-btn-label');
          if (voiceLabelEl) voiceLabelEl.textContent = 'Tắt';
          if (this.mediaStream) {
            this.mediaStream.getTracks().forEach((t) => { try { t.stop(); } catch {} });
            this.mediaStream = null;
          }
          if (this.audioContext) {
            this.audioContext.close().catch(() => {});
            this.audioContext = null;
          }
          this.closeAllVoicePeers?.();
          if (this.isFishing || this.activeBobber || this.activeLeapingFish || this.activeFlyingBobber) {
            this.stopFishing?.();
          }
          this.resetPomodoro?.(true);
          window.cozyAudio?.stopRadio?.();
          window.cozyAudio?.stopMinigameBGM?.();
          window.cozyAudio?.stopIslandDefaultBGM?.();
          this.isRadioPlaying = false;
          const radioPlayBtnEl = document.getElementById('radio-play-btn');
          if (radioPlayBtnEl) radioPlayBtnEl.textContent = '▶️ Phát Nhạc';
          const radioToggleBtnEl = document.getElementById('radio-toggle-btn');
          if (radioToggleBtnEl) radioToggleBtnEl.classList.remove('active');
          if (this._pingInterval) {
            clearInterval(this._pingInterval);
            this._pingInterval = null;
          }
          if (this.socket) {
            try { this.socket.disconnect(); } catch (e) {}
            this.socket = null;
          }
          if (this.myPlayer) {
            this.myPlayer.destroy();
            this.myPlayer = null;
          }
          this.remotePlayers?.forEach((rp) => {
            this.clearRemoteFishingGear?.(rp);
            rp.destroy();
          });
          this.remotePlayers?.clear?.();
          const gameUi = document.getElementById('game-ui');
          if (gameUi) gameUi.style.display = 'none';
          const adminBtn = document.getElementById('admin-hud-btn');
          if (adminBtn) adminBtn.style.display = 'none';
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
    if (['island', 'study'].includes(roomCode)) {
      space = roomCode;
      roomCode = 'public';
    }

    if (!['island', 'study', 'raft_race', 'ski_race', 'tower_parkour', 'fishing_tournament', 'bomb_arena', 'party_random'].includes(space)) {
      space = 'island';
    }

    return { roomCode, space };
  }

  getActiveGameSpace() {
    if (this.currentRoom === 'party_random' && this._partyActiveStageGame) {
      return this._partyActiveStageGame;
    }
    return this.currentRoom;
  }

  isRaftOrSkiSpace(space = this.getActiveGameSpace()) {
    return space === 'raft_race' || space === 'ski_race';
  }

  getDefaultTrackMap(space = this.getActiveGameSpace()) {
    return space === 'ski_race' ? 'aurora' : 'canyon';
  }

  getAllowedTrackMaps(space = this.getActiveGameSpace()) {
    return space === 'ski_race' ? ['aurora'] : ['canyon', 'lantern'];
  }

  clearLocalUserSessionStorage() {
    [
      'cozy_user', 'cozy_active_session', 'cozy_storage_owner',
      'cozy_fish_inv', 'cozy_rod_skin', 'cozy_wisdom_score',
      'cozy_study_tomatoes', 'cozy_study_points', 'cozy_study_streak',
      'cozy_study_last_date', 'cozy_study_unlocked', 'cozy_custom_decks'
    ].forEach((k) => {
      try { localStorage.removeItem(k); } catch (e) {}
    });
    this.resetStudyIntroForNewLogin();
  }

  resetStudyIntroForNewLogin() {
    this._studyIntroShownThisLogin = false;
    try { sessionStorage.removeItem('cozy_study_intro_seen'); } catch (e) {}
  }

  openCozyGuideModal() {
    const modal = document.getElementById('cozy-guide-modal');
    if (modal) modal.style.display = 'flex';
  }

  maybeShowStudyIntroOnce() {
    let alreadySeen = !!this._studyIntroShownThisLogin;
    try {
      if (sessionStorage.getItem('cozy_study_intro_seen') === '1') alreadySeen = true;
    } catch (e) {}
    if (alreadySeen) return false;
    this._studyIntroShownThisLogin = true;
    try { sessionStorage.setItem('cozy_study_intro_seen', '1'); } catch (e) {}
    this.openCozyGuideModal();
    return true;
  }

  syncCloudUserData(fields = {}) {
    if (this._isHydratingCloud) return;
    if (!this.currentUser || !this.currentUser.username || !this.currentUser.authToken) return;
    Object.assign(this.currentUser, fields);
    try {
      localStorage.setItem('cozy_user', JSON.stringify(this.currentUser));
      localStorage.setItem('cozy_storage_owner', this.currentUser.username);
    } catch (e) {}

    this._pendingCloudFields = { ...(this._pendingCloudFields || {}), ...fields };
    if (this._cloudSyncInFlight) return;

    this._cloudSyncInFlight = (async () => {
      try {
        while (this._pendingCloudFields && Object.keys(this._pendingCloudFields).length > 0) {
          const batch = this._pendingCloudFields;
          this._pendingCloudFields = null;
          if (!this.currentUser || !this.currentUser.username || !this.currentUser.authToken) break;
          try {
            await fetch('/api/update-profile', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                username: this.currentUser.username,
                authToken: this.currentUser.authToken,
                ...batch
              })
            });
          } catch (e) {}
        }
      } finally {
        this._cloudSyncInFlight = null;
      }
    })();
  }

  hydrateUserProgressFromCloud(user) {
    if (!user || !user.username) return;
    if (this._hydratedForUsername === user.username) return;
    this._hydratedForUsername = user.username;
    this._isHydratingCloud = true;
    try {
      let prevOwner = null;
      try { prevOwner = localStorage.getItem('cozy_storage_owner'); } catch (e) {}
      const sameOwner = (prevOwner === user.username);
      const isLegacyMigration = (!prevOwner && (
        Object.keys(this.fishInventory || {}).length > 0 ||
        (this.studyPoints || 0) > 0 ||
        (this.customDecks || []).length > 0 ||
        (this.wisdomScore || 0) > 0 ||
        (this.activeRodSkin && this.activeRodSkin !== 'bamboo')
      ));

      const cloudInvCount = Object.keys(user.fishInventory || {}).length;
      const cloudHasProgress = Boolean(
        cloudInvCount > 0 ||
        (user.fishCount || 0) > 0 ||
        (user.studyPoints || 0) > 0 ||
        (user.studyTomatoes || 0) > 0 ||
        (user.quizScore || 0) > 0 ||
        (user.studyUnlocked || []).length > 0 ||
        (user.customDecks || []).length > 0 ||
        (user.activeRodSkin && user.activeRodSkin !== 'bamboo')
      );

      if (!sameOwner && !isLegacyMigration || cloudHasProgress) {
        this.activeRodSkin = user.activeRodSkin || 'bamboo';
        this.fishInventory = (user.fishInventory && typeof user.fishInventory === 'object') ? user.fishInventory : {};
        this.fishCount = Math.max(
          user.fishCount || 0,
          Object.values(this.fishInventory).reduce((s, item) => s + (item?.count || 0), 0)
        );
        this.wisdomScore = user.quizScore || 0;
        this.studyPoints = user.studyPoints || 0;
        this.studyTomatoes = user.studyTomatoes || 0;
        this.studyStreak = user.studyStreak || 1;
        this.studyUnlocked = Array.isArray(user.studyUnlocked) ? [...user.studyUnlocked] : [];
        this.customDecks = Array.isArray(user.customDecks) ? [...user.customDecks] : [];
        this.activeCustomDeckId = this.customDecks.length > 0 ? this.customDecks[0].id : null;

        try {
          localStorage.setItem('cozy_rod_skin', this.activeRodSkin);
          localStorage.setItem('cozy_fish_inv', JSON.stringify(this.fishInventory));
          localStorage.setItem('cozy_wisdom_score', String(this.wisdomScore));
          if (user.studyLastDate) localStorage.setItem('cozy_study_last_date', user.studyLastDate);
          this.saveStudyStats();
          this.saveCustomDecks();
          localStorage.setItem('cozy_storage_owner', user.username);
        } catch (e) {}
      } else {
        try { localStorage.setItem('cozy_storage_owner', user.username); } catch (e) {}
      }
    } finally {
      this._isHydratingCloud = false;
    }

    // Push legacy local progress up to cloud if cloud was still empty for this user
    const cloudStillEmpty = !((user.fishCount || 0) > 0 || (user.studyPoints || 0) > 0 || (user.customDecks || []).length > 0 || (user.quizScore || 0) > 0);
    const localHasData = (this.fishCount > 0 || this.studyPoints > 0 || (this.customDecks || []).length > 0 || this.wisdomScore > 0 || this.activeRodSkin !== 'bamboo');
    if (cloudStillEmpty && localHasData) {
      let lastDate = null;
      try { lastDate = localStorage.getItem('cozy_study_last_date'); } catch (e) {}
      this.syncCloudUserData({
        activeRodSkin: this.activeRodSkin,
        fishInventory: this.fishInventory,
        fishCount: this.fishCount,
        quizScore: this.wisdomScore,
        studyPoints: this.studyPoints,
        studyTomatoes: this.studyTomatoes,
        studyStreak: this.studyStreak,
        studyLastDate: lastDate,
        studyUnlocked: this.studyUnlocked,
        customDecks: this.customDecks
      });
    }
  }

  enterGame(config) {
    if (this.currentUser) {
      this.hydrateUserProgressFromCloud(this.currentUser);
    }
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

    if (roomCode === 'island' || roomCode === 'study' || roomCode === 'lounge' || roomCode === 'raft_race' || roomCode === 'ski_race' || roomCode === 'bomb_arena' || roomCode === 'fishing_tournament' || roomCode === 'party_random' || roomCode === 'public' || roomCode === 'chill-hub') {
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

    if (!['island', 'study', 'raft_race', 'ski_race', 'tower_parkour', 'fishing_tournament', 'bomb_arena', 'party_random'].includes(space)) {
      space = 'island';
    }

    this.currentRoom = space;
    this.currentRoomCode = roomCode;
    this.isPrivateRoom = true;
    this._activeSessionIsGuestJoin = !!config.isGuestJoin;

    // Lưu phiên phòng hiện tại để F5 tải lại trang vào thẳng đúng phòng & không gian đang chơi
    if (this.currentUser) {
      try {
        localStorage.setItem('cozy_active_session', JSON.stringify({
          username: this.currentUser.username,
          roomCode,
          space,
          isGuestJoin: !!config.isGuestJoin
        }));
      } catch (e) {}
    }

    // Only save room ownership when creating a space room the FIRST time (never overwrite an already-created personal room!)
    if (this.currentUser && !config.isGuestJoin && ['island', 'study', 'lounge'].includes(space)) {
      this.currentUser.rooms = this.currentUser.rooms || { island: null, study: null, lounge: null };
      const alreadyOwned = this.currentUser.rooms[space];
      if (!alreadyOwned) {
        this.currentUser.rooms[space] = roomCode;
        fetch('/api/user-rooms/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: this.currentUser.username,
            space,
            roomCode,
            authToken: this.currentUser.authToken
          })
        }).catch(() => {});
      } else {
        roomCode = alreadyOwned;
      }
      this.currentRoomCode = roomCode;
      this.currentUser.lastRoom = roomCode;
      this.currentUser.lastSpace = space;
      localStorage.setItem('cozy_user', JSON.stringify(this.currentUser));
    }

    this.updateUserBadgeUI(config.name, config.color, config.accessory);
    this.connectSocket({
      ...config,
      roomCode,
      space,
      gender: config.gender || this.currentUser?.gender || 'female',
      species: config.species || this.currentUser?.species || config.outfitType || this.currentUser?.outfitType,
      avatarModel: config.avatarModel || this.currentUser?.avatarModel || config.species || this.currentUser?.species,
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
      const species = this.myPlayer?.species || this.currentUser?.species || 'bean';
      avatarBadge.style.backgroundColor = resolveSpeciesColor(species, color);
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
      const species = form.querySelector('input[name="profile-species"]:checked')?.value || 'cat';
      const rawColor = form.querySelector('input[name="profile-color"]:checked')?.value;
      const color = resolveSpeciesColor(species, rawColor);
      const name = profNameInput?.value.trim() || 'Bạn nhỏ';

      if (profCircle) profCircle.style.backgroundColor = color;
      if (profEmoji) profEmoji.textContent = getSpeciesEmoji(species);
      if (profNamePreview) profNamePreview.textContent = name;
    };

    const refreshProfColors = (preferredColor = null) => {
      const species = form.querySelector('input[name="profile-species"]:checked')?.value || 'cat';
      const curColor = preferredColor || form.querySelector('input[name="profile-color"]:checked')?.value;
      renderSpeciesColorGrid(form, 'profile-color', species, curColor, updateProfPreview);
      updateProfPreview();
    };

    form.querySelectorAll('input[name="profile-species"]').forEach(r => r.addEventListener('change', () => refreshProfColors()));
    form.querySelectorAll('input[name="profile-accessory"]').forEach(r => r.addEventListener('change', updateProfPreview));
    if (profNameInput) profNameInput.addEventListener('input', updateProfPreview);

    if (editBtn && modal) {
      editBtn.addEventListener('click', () => {
        if (!this.myPlayer) return;
        if (['raft_race', 'ski_race', 'tower_parkour', 'fishing_tournament', 'bomb_arena', 'party_random'].includes(this.currentRoom)) return;
        if (profNameInput) profNameInput.value = this.myPlayer.name;

        const currentSpecies = this.myPlayer.species || 'cat';
        const speciesRadio = form.querySelector(`input[name="profile-species"][value="${currentSpecies}"]`);
        if (speciesRadio) speciesRadio.checked = true;

        const accRadio = form.querySelector(`input[name="profile-accessory"][value="${this.myPlayer.accessory || 'none'}"]`);
        if (accRadio) accRadio.checked = true;

        refreshProfColors(this.myPlayer.color);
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
        const newName = profNameInput ? profNameInput.value.trim() : (this.myPlayer?.name || 'Bạn nhỏ');
        const newSpecies = form.querySelector('input[name="profile-species"]:checked')?.value || 'cat';
        const newColor = resolveSpeciesColor(newSpecies, form.querySelector('input[name="profile-color"]:checked')?.value);
        const newAcc = form.querySelector('input[name="profile-accessory"]:checked')?.value || 'none';
        const newGender = (newSpecies === 'chibi_girl' ? 'female' : 'male');

        if (this.myPlayer) {
          this.myPlayer.updateAppearance(newColor, newAcc, newName, {
            species: newSpecies,
            outfitType: newSpecies,
            avatarModel: newSpecies,
            gender: newGender
          });
          this.updateUserBadgeUI(newName, newColor, newAcc);

          if (this.socket) {
            this.socket.emit('player-update-appearance', {
              name: newName,
              color: newColor,
              accessory: newAcc,
              species: newSpecies,
              outfitType: newSpecies,
              avatarModel: newSpecies,
              gender: newGender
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
                authToken: this.currentUser.authToken,
                displayName: newName,
                color: newColor,
                accessory: newAcc,
                species: newSpecies,
                outfitType: newSpecies,
                avatarModel: newSpecies,
                gender: newGender
              })
            });
            const data = await res.json();
            if (data.success) {
              this.currentUser = { ...(this.currentUser || {}), ...data.user };
              localStorage.setItem('cozy_user', JSON.stringify(this.currentUser));
              this.showToast('Đã lưu diện mạo nhân vật mới thành công! ✨');
            }
          } catch (err) {
            console.error('Lỗi lưu profile:', err);
          }
        } else {
          this.showToast('Đã đổi diện mạo nhân vật mới! ✨');
        }

        modal.style.display = 'none';
      });
    }

    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        this.clearLocalUserSessionStorage();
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

    // Direct WebSocket-first connection for minimal latency (falls back to polling only if blocked)
    this.socket = io({
      transports: ['websocket', 'polling'],
      upgrade: true
    });

    // Live WebSocket RTT Ping Monitor (updates #net-ping-badge every 3s & feeds Bomb fuse lag compensation)
    this.currentPingMs = 20;
    if (this._pingInterval) clearInterval(this._pingInterval);
    const measurePing = () => {
      if (!this.socket || !this.socket.connected) return;
      const t0 = performance.now();
      this.socket.emit('ping-check', t0, () => {
        const rtt = Math.max(1, Math.round(performance.now() - t0));
        this.currentPingMs = rtt;
        const badge = document.getElementById('net-ping-badge');
        if (badge) {
          const dot = rtt < 80 ? '🟢' : (rtt < 160 ? '🟡' : '🔴');
          badge.textContent = `${dot} ${rtt}ms`;
        }
        const countEl = document.getElementById('player-count-text');
        if (countEl) {
          countEl.title = `Đang online • Độ trễ mạng: ${rtt}ms`;
        }
      });
    };
    this._pingInterval = setInterval(measurePing, 3000);

    this.socket.on('connect', () => {
      console.log('Connected to server with ID:', this.socket.id);
      this.socket.emit('join', {
        ...playerConfig,
        authToken: playerConfig.authToken || this.currentUser?.authToken || null,
        roomCode: this.currentRoomCode || playerConfig.roomCode,
        space: this.currentRoom || playerConfig.space,
        isGuestJoin: !!this._activeSessionIsGuestJoin,
        clientId
      });
      if (this.isMicOn) {
        this.closeAllVoicePeers();
        this.socket.emit('webrtc-voice-join');
      }
      setTimeout(measurePing, 250);
    });

    this.socket.on('disconnect', () => {
      this.remotePlayers.forEach((p) => {
        this.clearRemoteFishingGear?.(p);
        p.destroy();
      });
      this.remotePlayers.clear();
      this.closeAllVoicePeers?.();
      this.updatePlayerCount();
    });

    this.socket.on('session-replaced', (data) => {
      this.showToast(`⚠️ ${data?.message || 'Tài khoản đã đăng nhập ở thiết bị/tab khác.'}`, 6000);
    });

    this.socket.on('current-players', (data) => {
      const selfData = data.self;
      if (typeof data.serverNowMs === 'number') {
        this.serverClockOffsetMs = data.serverNowMs - Date.now();
      }

      // Sync room configuration from server (clear any stale Party subgame state on reconnect before space branching)
      this._partyActiveStageGame = null;
      this.currentRoomCode = data.roomCode || this.currentRoomCode || 'public';
      this.isPrivateRoom = !!data.isPrivate;
      this.currentRoom = data.space || this.currentRoom || 'island';

      // Clean up active fishing gear before destroying player models on reconnect
      if (this.isFishing || this.activeBobber || this.activeLeapingFish) {
        this.stopFishing();
      }

      // 1. Destroy old self model if already existed
      if (this.myPlayer) {
        this.myPlayer.destroy();
        this.myPlayer = null;
      }

      // 2. Clear out all existing remote models & their fishing gear to avoid leaks/ghost clones
      this.remotePlayers.forEach((p) => {
        this.clearRemoteFishingGear?.(p);
        p.destroy();
      });
      this.remotePlayers.clear();

      // 3. Create fresh self player
      const selfIsFemale = (selfData.gender || this.currentUser?.gender || 'female') === 'female';
      this.myPlayer = new CozyCharacter({
        id: selfData.id,
        name: selfData.name,
        color: selfData.color,
        accessory: selfData.accessory,
        gender: selfData.gender || this.currentUser?.gender || 'female',
        species: selfData.species || this.currentUser?.species,
        avatarModel: selfData.avatarModel || this.currentUser?.avatarModel,
        hairStyle: selfData.hairStyle || this.currentUser?.hairStyle || (selfIsFemale ? 'long_wavy' : 'short_part'),
        hairColor: selfData.hairColor || this.currentUser?.hairColor || '#2c2420',
        outfitType: selfData.outfitType || this.currentUser?.outfitType || (selfIsFemale ? 'female_uniform' : 'student_uniform'),
        outfitColor: selfData.outfitColor || selfData.color || this.currentUser?.outfitColor || (selfIsFemale ? '#ff758c' : '#2b5c8f'),
        pantsColor: selfData.pantsColor || this.currentUser?.pantsColor || (selfIsFemale ? '#1e272e' : '#2c3e50'),
        skinColor: selfData.skinColor || this.currentUser?.skinColor || '#ffeedd',
        rodSkin: this.activeRodSkin || 'bamboo',
        x: selfData.x,
        y: selfData.y,
        z: selfData.z,
        rotation: selfData.rotation,
        isSelf: true
      });
      this.scene.add(this.myPlayer.group);
      ['raft-race-hud', 'raft-countdown-modal', 'raft-results-modal', 'fishing-tourney-hud', 'fishing-tourney-result-modal', 'bomb-arena-hud', 'bomb-result-modal', 'parkour-victory-modal'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
      });
      if (this.isRaftOrSkiSpace()) {
        this.myPlayer.group.visible = false;
        if (this.raftGame) {
          this.raftGame.setMap?.(this.getDefaultTrackMap());
          this.raftGame.setVisible(true);
          this.raftGame.snapCameraToStart();
          this.openRaftLobby();
        }
      } else if (this.currentRoom === 'tower_parkour') {
        this.myPlayer.externalPhysics = true;
        this.myPlayer.group.visible = true;
        if (this.parkourGame) {
          this.parkourGame.setVisible(true);
          this.parkourGame.restart(this.myPlayer);
        }
        this.cameraFollowPlayer(true);
      } else if (this.currentRoom === 'fishing_tournament') {
        this.myPlayer.externalPhysics = false;
        this.myPlayer.group.visible = true;
        if (this.fishingTourney) {
          this.fishingTourney.setVisible(true);
          this.fishingTourney.prepareLobby(this.myPlayer);
        }
        if (typeof this._openFTLobby === 'function') this._openFTLobby();
        if (typeof this.updateTourneyCastBtn === 'function') this.updateTourneyCastBtn('IDLE');
        this.cameraFollowPlayer(true);
      } else if (this.currentRoom === 'party_random') {
        this.myPlayer.externalPhysics = false;
        this.myPlayer.group.visible = false;
        if (typeof this._openPartyLobby === 'function') this._openPartyLobby();
      } else if (this.currentRoom === 'bomb_arena') {
        this.myPlayer.externalPhysics = false;
        this.myPlayer.group.visible = true;
        if (this.bombGame) {
          this.bombGame.setVisible(true);
          this.bombGame.prepareSetup(this.myPlayer, this.world, null, {
            mySocketId: this.socket ? this.socket.id : 'player'
          });
          this.bombGame.snapArenaCamera(this.controls);
        }
        if (this.socket && this.socket.connected) {
          const inv = this._pendingGameInvite?.gameType === 'bomb_arena' ? this._pendingGameInvite : null;
          if (inv) this._pendingGameInvite = null;
          this.socket.emit('bomb-lobby-join', inv ? { joinRoomId: inv.roomId } : (this._bombActiveRoomId ? {} : { listOnly: true }));
        }
        const bSetup = document.getElementById('bomb-setup-modal');
        if (bSetup) bSetup.style.display = 'flex';
      } else {
        this.myPlayer.externalPhysics = false;
        this.cameraFollowPlayer(true);
      }

      // 4. Add other players, strictly filtering out self or duplicate username (allow distinct logged-in accounts even on duplicated tabs)
      for (const id in data.players) {
        const other = data.players[id];
        if (other.id === selfData.id) continue;
        if (selfData.username && other.username === selfData.username) continue;
        if (!selfData.username && !other.username && other.clientId && other.clientId === clientId) continue;
        this.addRemotePlayer(other);
      }
      this.roomHostSocketId = data.hostSocketId || selfData.id;
      this.roomHostName = data.hostName || selfData.name;
      this.updatePlayerCount();
      this.updateRoomBadgeUI();
    });

    this.socket.on('player-joined', (data) => {
      if (this.myPlayer && data.id === this.myPlayer.id) return;
      if (this.currentUser && data.username && data.username === this.currentUser.username) return;
      if (!this.currentUser && !data.username && data.clientId && data.clientId === clientId) return;

      this.addRemotePlayer(data);
      this.updatePlayerCount();
      cozyAudio.playEmote();
    });

    this.socket.on('player-moved', (data) => {
      const p = this.remotePlayers.get(data.id);
      if (p) {
        const distChanged = Math.hypot(data.x - p.targetPos.x, data.z - p.targetPos.z) > 0.005 || Math.abs(data.y - p.targetPos.y) > 0.005;
        p.targetPos.set(data.x, data.y, data.z);
        p.targetRot = data.rotation;
        p.isMoving = !!data.isMoving;
        p.isSprinting = !!data.isSprinting;
        p.isJumping = !!data.isJumping;
        p.isSitting = !!data.isSitting;
        p.sitStyle = data.sitStyle || null;
        p.sitSpot = data.sitSpot || null;
        p.isAtDesk = !!data.isAtDesk;
        p.isTyping = !!data.isTyping;
        p.sitY = data.isSitting ? data.y : 0;
        if (distChanged || p.isMoving) {
          p._lastNetMoveAt = performance.now();
        }
        if (!p.isMoving && (p.group.position.distanceTo(p.targetPos) < 0.05 || p.group.position.distanceTo(p.targetPos) > 4.5)) {
          p.group.position.copy(p.targetPos);
        }
      }
    });

    this.socket.on('player-appearance-updated', (data) => {
      const p = this.remotePlayers.get(data.id);
      if (p) {
        p.updateAppearance(data.color, data.accessory, data.name, {
          gender: data.gender,
          species: data.species,
          hairStyle: data.hairStyle,
          hairColor: data.hairColor,
          outfitType: data.outfitType,
          avatarModel: data.avatarModel,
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
      const isMe = (this.myPlayer && this.myPlayer.id === data.id);
      if (isMe && this._lastLocalEmoteAt && (Date.now() - this._lastLocalEmoteAt < 800)) {
        return;
      }
      const p = isMe ? this.myPlayer : this.remotePlayers.get(data.id);
      if (p) {
        p.showBubble(data.emote, true);
        cozyAudio.playEmote();
        if (data.emote === '👋' && p.playWaveAnimation) {
          p.playWaveAnimation();
        }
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

    // Remote Fishing socket listeners (with full rod, bobber & curved fishing line for real humans!)
    this.socket.on('player-fished-start', (data) => {
      const p = this.remotePlayers.get(data.id);
      if (!p) return;
      if (data.rodSkin) p.setRodSkin?.(data.rodSkin);
      p.setFishing(true);
      p.playCastAnimation?.();
      if (typeof data.x === 'number' && typeof data.z === 'number') {
        this.attachRemoteFishingGear(p, data.x, data.z);
      }
    });

    this.socket.on('player-fished-state', (data) => {
      const p = this.remotePlayers.get(data.id);
      if (!p) return;
      if (data.state === 'REELING') {
        p.setStruggling?.(true, data.tension || 'TIRED', (data.tensionPct || 0) >= 65);
        p.setRodTension?.((data.tensionPct || 50) / 100, data.tension === 'TIRED');
      } else {
        p.setStruggling?.(false);
        p.setRodTension?.(data.state === 'BITING' ? 0.55 : 0, false);
        p.bendRod?.(data.state === 'BITING');
      }
      if (p._remoteBobber && typeof data.bobberX === 'number' && typeof data.bobberZ === 'number') {
        p._remoteBobber.group.position.x = data.bobberX;
        p._remoteBobber.group.position.z = data.bobberZ;
      }
    });

    this.socket.on('player-fished-stop', (data) => {
      const p = this.remotePlayers.get(data.id);
      if (p) {
        p.setStruggling?.(false);
        p.setRodTension?.(0, false);
        p.setFishing(false);
        this.clearRemoteFishingGear(p);
      }
    });

    this.socket.on('player-fished-catch', (data) => {
      const p = this.remotePlayers.get(data.id);
      if (p) {
        p.setStruggling?.(false);
        p.setRodTension?.(0, false);
        p.setFishing(false);
        this.clearRemoteFishingGear(p);
        p.showBubble(data.emoji || '🐟', true);
        const matchedLoot = FISH_LOOT.find(f => (data.fishId && f.id === data.fishId) || f.name === data.fishName);
        p.showCaughtFish3D(matchedLoot ? { ...matchedLoot, weightKg: data.weightKg } : { name: data.fishName, rarity: data.rarity });
        this.showToast(`${data.name} vừa câu được: ${data.fishName} ${data.emoji || '🐟'}${data.weightKg ? ` (${data.weightKg}kg)` : ''}! 🎣`);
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
      if (typeof data.serverNowMs === 'number') {
        this.serverClockOffsetMs = data.serverNowMs - Date.now();
      }
      this.currentRoomCode = data.roomCode || this.currentRoomCode || 'public';
      this.isPrivateRoom = !!data.isPrivate;
      this.currentRoom = data.space || 'island';
      if (data.hostSocketId) this.roomHostSocketId = data.hostSocketId;
      if (data.hostName) this.roomHostName = data.hostName;

      // Reset WebRTC peer connections for old room; reconnect cleanly if Mic is ON
      this.closeAllVoicePeers();
      if (this.isMicOn) {
        this.socket.emit('webrtc-voice-join');
      }

      // Clear remote players & their fishing gear of old room (prevents Three.js leaks)
      this.remotePlayers.forEach((p) => {
        this.clearRemoteFishingGear?.(p);
        p.destroy();
      });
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

    // Room Host & Permission Enforcement Sync
    this.socket.on('room-host-sync', (data) => {
      if (!data) return;
      this.roomHostSocketId = data.hostSocketId || this.roomHostSocketId;
      this.roomHostName = data.hostName || this.roomHostName;
      this.updateRoomBadgeUI();
    });
    this.socket.on('library-mood-sync', (data) => {
      if (data?.mood) this.applyLibraryMood?.(data.mood);
    });
    this.socket.on('room-permission-error', (data) => {
      if (data && data.message) this.showToast(data.message, 3400);
    });

    // Real-Time WebRTC Voice Chat Signaling (supports listen-only peers & deterministic tie-break)
    this.socket.on('webrtc-peers-list', async (data) => {
      if (!data || !Array.isArray(data.peers)) return;
      for (const peer of data.peers) {
        if (peer && peer.id && peer.id !== this.socket.id) {
          if (!this.isMicOn && !peer.hasMic) continue;
          const hadEntry = this.getVoicePeersMap().has(peer.id);
          const shouldOffer = this.isMicOn ? (!peer.hasMic || hadEntry || (this.socket.id < peer.id)) : false;
          await this.createVoicePeer(peer.id, shouldOffer);
        }
      }
    });
    this.socket.on('webrtc-peer-joined', async (data) => {
      if (!data || !data.id || data.id === this.socket.id) return;
      if (this.isMicOn) {
        const shouldOffer = !data.hasMic || (this.socket.id < data.id);
        await this.createVoicePeer(data.id, shouldOffer);
      }
    });
    this.socket.on('webrtc-offer', async (data) => {
      if (!data || !data.from || !data.sdp) return;
      await this.handleWebRTCOffer(data.from, data.sdp);
    });
    this.socket.on('webrtc-answer', async (data) => {
      if (!data || !data.from || !data.sdp) return;
      await this.handleWebRTCAnswer(data.from, data.sdp);
    });
    this.socket.on('webrtc-ice', async (data) => {
      if (!data || !data.from || !data.candidate) return;
      await this.handleWebRTCIce(data.from, data.candidate);
    });
    this.socket.on('webrtc-peer-left', (data) => {
      if (data && data.id) this.closeVoicePeer(data.id);
    });

    // Realtime Voice Indicator from remote players
    this.socket.on('player-voice-speaking', (data) => {
      const p = this.remotePlayers.get(data.id);
      if (p) {
        p.setSpeaking(data.isSpeaking);
      }
    });

    // Library Focus Timer is strictly per-player when seated in a Library chair (ignore cross-player sync overrides)
    this.socket.on('pomodoro-sync', () => {});

    // Smart TV Watch Together Video Synchronization & Exclusive Controller Lock
    this.socket.on('tv-video-sync', (data) => {
      this.handleTVSync(data);
    });
    this.socket.on('tv-control-denied', (data) => {
      const name = data?.controllerName || 'Thành viên khác';
      const msg = (data?.reason === 'selecting')
        ? `🔒 ${name} đang mở chọn kênh TV — bạn có thể bấm "Xin quyền điều khiển TV".`
        : `🔒 ${name} đang điều khiển Smart TV — bạn có thể xin cấp quyền để chuyển kênh!`;
      this.showToast(msg, 3400);
      this.updateTVRemoteLockUI();
    });
    this.socket.on('tv-permission-pending', (data) => {
      this.tvPermissionPendingTo = data?.controllerSocketId || null;
      this.updateTVRemoteLockUI();
      this.showToast(`📨 Đã gửi yêu cầu xin quyền điều khiển TV tới ${data?.controllerName || 'người đang điều khiển'}!`, 3200);
    });
    this.socket.on('tv-permission-requested', (data) => {
      if (!data || !data.requesterSocketId) return;
      if (!this.tvIncomingRequests) this.tvIncomingRequests = [];
      const exists = this.tvIncomingRequests.some((r) => r.requesterSocketId === data.requesterSocketId);
      if (!exists) {
        this.tvIncomingRequests.push(data);
      }
      if (window.cozyAudio && window.cozyAudio.playEmote) window.cozyAudio.playEmote();
      this.renderIncomingTVPermissionPrompt();
    });
    this.socket.on('tv-permission-result', (data) => {
      this.tvPermissionPendingTo = null;
      if (this._tvPermTimeout) {
        clearTimeout(this._tvPermTimeout);
        this._tvPermTimeout = null;
      }
      if (data?.autoReleased) {
        const msg = data.controllerLeft
          ? `🔓 ${data.responderName || 'Người điều khiển trước'} đã rời phòng — Bạn có thể chuyển kênh TV ngay!`
          : '🔓 Smart TV hiện đang trống quyền điều khiển — Bạn có thể chọn kênh ngay!';
        this.showToast(msg, 3600);
      } else if (data?.approved) {
        this.showToast(`✅ ${data.responderName || 'Người điều khiển'} đã cấp quyền điều khiển Smart TV cho bạn!`, 3800);
        const tvModal = document.getElementById('tv-modal');
        if (tvModal && this.currentRoom === 'study') {
          tvModal.style.display = 'flex';
        }
      } else if (data?.transferred) {
        this.showToast(`🔄 Quyền TV vừa chuyển cho ${data.responderName || 'thành viên khác'}, bạn có thể xin lại nếu cần.`, 3400);
      } else {
        this.showToast(`❌ ${data?.responderName || 'Người điều khiển'} đã từ chối yêu cầu điều khiển Smart TV.`, 3400);
      }
      this.updateTVRemoteLockUI();
    });
    this.socket.on('tv-permission-request-closed', (data) => {
      if (!this.tvIncomingRequests) this.tvIncomingRequests = [];
      if (data?.all) {
        this.tvIncomingRequests = [];
      } else if (data?.requesterSocketId) {
        this.tvIncomingRequests = this.tvIncomingRequests.filter((r) => r.requesterSocketId !== data.requesterSocketId);
      }
      this.renderIncomingTVPermissionPrompt();
    });

    // Raft & Ski Multiplayer Lobby, Running-Wait, Host Authority & Tandem Duo Sync
    this.socket.on('raft-lobby-sync', (data) => {
      if (this.isRaftOrSkiSpace() && data?.spaceType && data.spaceType !== this.currentRoom) {
        return;
      }
      this.raftLobbyState = data || null;
      this.raftLobbySlots = data?.slots || {};
      if (this.isRaftOrSkiSpace()) {
        if (data?.mode && (data.mode === 'solo' || data.mode === 'duo') && data.mode !== this.raftRaceMode) {
          this.raftRaceMode = data.mode;
          this.syncRaftModeTabsUI?.(data.mode);
        }
        const allowedMaps = this.getAllowedTrackMaps();
        if (data?.mapId && allowedMaps.includes(data.mapId) && data.mapId !== this.selectedRaftMap) {
          this.selectedRaftMap = data.mapId;
          this.syncRaftMapSelectorUI?.(data.mapId);
        } else if (!allowedMaps.includes(this.selectedRaftMap)) {
          this.selectedRaftMap = this.getDefaultTrackMap();
          this.syncRaftMapSelectorUI?.(this.selectedRaftMap);
        }
        const myId = this.socket ? this.socket.id : null;
        const mySlot = myId ? Object.values(this.raftLobbySlots).find(s => s && s.socketId === myId) : null;
        if (mySlot) {
          this.selectedRaftTeam = mySlot.team;
          this.selectedRaftRole = mySlot.role;
        } else if (myId && data?.status === 'WAITING' && Array.isArray(data?.participants) && data.participants.some(p => p.id === myId)) {
          // Auto-assign the first free slot matching the lobby mode so late joiners never clash on Red
          const mode = data.mode === 'duo' ? 'duo' : 'solo';
          let picked = null;
          if (mode === 'solo') {
            for (const t of RAFT_TEAMS) {
              if (!this.raftLobbySlots[`${t.id}:solo`]) {
                picked = { team: t.id, role: 'solo' };
                break;
              }
            }
          } else {
            for (const t of RAFT_TEAMS) {
              for (const role of ['left', 'right']) {
                if (!this.raftLobbySlots[`${t.id}:${role}`]) {
                  picked = { team: t.id, role };
                  break;
                }
              }
              if (picked) break;
            }
          }
          if (picked) {
            this.selectRaftSlot(picked.team, picked.role);
            return;
          }
        }
        this.renderSyncedRaftLobbySlots();
        this.updateRaftLobbyStatus();
      }
    });
    this.socket.on('raft-paddle-sync', (data) => {
      if (this.isRaftOrSkiSpace() && this.raftGame && data && data.team) {
        this.raftGame.applyRemotePaddle(data.team, data.side);
      }
    });
    this.socket.on('raft-boat-synced', (data) => {
      if (this.isRaftOrSkiSpace() && this.raftGame) {
        this.raftGame.applyPartnerBoatSync(data);
      }
    });
    this.socket.on('raft-steer-sync', (data) => {
      if (this.isRaftOrSkiSpace() && this.raftGame) {
        this.raftGame.applyRemoteSteer?.(data);
      }
    });
    this.socket.on('raft-race-started', (data) => {
      if (this.isRaftOrSkiSpace() && this.raftGame) {
        if (data?.slots) this.raftLobbySlots = data.slots;
        const tutModal = document.getElementById('raft-tutorial-modal');
        if (tutModal) tutModal.style.display = 'none';
        const lobbyModal = document.getElementById('raft-lobby-modal');
        if (lobbyModal) lobbyModal.style.display = 'none';
        const myId = this.socket ? this.socket.id : null;
        const slotList = Object.values(this.raftLobbySlots || {});
        const mySlot = myId ? slotList.find(s => s && s.socketId === myId) : null;
        const myTeam = mySlot?.team || this.selectedRaftTeam || 'red';
        const myRole = mySlot?.role || this.selectedRaftRole || (this.raftRaceMode === 'solo' ? 'solo' : 'left');
        this.selectedRaftTeam = myTeam;
        this.selectedRaftRole = myRole;
        const humanTeams = Array.from(new Set(slotList.map(s => s?.team).filter(Boolean)));
        if (!humanTeams.includes(myTeam)) humanTeams.push(myTeam);
        const hasPartner = this.hasHumanRaftPartner(myTeam, myRole);
        const fallbackTeams = data?.fillBots === false ? humanTeams : ['red', 'blue', 'yellow', 'green'];
        const teamSet = new Set(Array.isArray(data?.activeTeamIds) && data.activeTeamIds.length > 0 ? data.activeTeamIds : fallbackTeams);
        humanTeams.forEach(t => teamSet.add(t));
        const teams = Array.from(teamSet);
        const mapId = (data?.mapId && RAFT_MAPS.some(m => m.id === data.mapId)) ? data.mapId : (this.selectedRaftMap || 'canyon');
        this.selectedRaftMap = mapId;
        this.syncRaftMapSelectorUI?.(mapId);
        const isAiAuthority = !data?.raceHostId || data.raceHostId === myId;
        const hasRemoteHumans = slotList.some(s => s && s.socketId && s.socketId !== myId);
        this.raftGame.startRace(myTeam, myRole, teams, {
          hasHumanPartner: hasPartner,
          humanTeams,
          mapId,
          slots: this.raftLobbySlots,
          raceSeed: data?.raceSeed,
          isAiAuthority,
          hasRemoteHumans
        });
      }
    });

    // Wire clickable Snowboard Nitro HUD button once! (Boat maps no longer use Turbo)
    const raftTurboBtn = document.getElementById('raft-turbo-btn');
    if (raftTurboBtn && !raftTurboBtn._bound) {
      raftTurboBtn._bound = true;
      raftTurboBtn.addEventListener('click', () => {
        if (this.raftGame && this.isRaftOrSkiSpace() && this.raftGame.isSlideMap) {
          this.raftGame.triggerTurbo();
        }
      });
    }

    // Fishing Tournament 3D Multiplayer Lobby & Match Sync
    this.socket.on('ft-lobby-sync', (data) => {
      if (this._onFTLobbySync) this._onFTLobbySync(data);
    });
    this.socket.on('ft-lobby-error', (data) => {
      if (data && data.message) this.showToast(data.message, 3200);
    });
    this.socket.on('ft-match-started', (data) => {
      if (this._onFTMatchStarted) this._onFTMatchStarted(data);
    });
    this.socket.on('ft-remote-catch', (data) => {
      if (this.getActiveGameSpace() === 'fishing_tournament' && this.fishingTourney && data?.id) {
        this.fishingTourney.syncRemoteHumanCatch(data.id, data.catches, data.latestFish);
      }
    });
    this.socket.on('ft-ai-catch-sync', (data) => {
      if (this.getActiveGameSpace() === 'fishing_tournament' && this.fishingTourney && data?.botId) {
        this.fishingTourney.syncRemoteAiCatch?.(data.botId, data.catches, data.latestFish);
      }
    });
    this.socket.on('ft-player-left', (data) => {
      if (this.getActiveGameSpace() === 'fishing_tournament' && this.fishingTourney && data?.id) {
        if (data.newMatchHostId && this.socket?.id && data.newMatchHostId === this.socket.id) {
          this.fishingTourney.isAiAuthority = true;
        }
        this.fishingTourney.handleRemotePlayerLeft?.(data.id, data.name);
        this.showToast(`👋 ${data.name || 'Cần thủ'} đã rời cuộc thi Câu Cá!`, 2600);
      }
    });
    this.socket.on('ft-match-ended', (data) => {
      if (this._onFTMatchEnded) this._onFTMatchEnded(data);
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
      this.removeRemotePlayer(data.id, data.name);
    });

    // Bomb Arena 3D Multiplayer Lobby & Live Match Sync
    this.socket.on('bomb-lobby-sync', (data) => {
      if (this._onBombLobbySync) this._onBombLobbySync(data);
    });
    this.socket.on('bomb-lobby-error', (data) => {
      if (data && data.message) this.showToast(data.message, 3200);
    });
    this.socket.on('bomb-match-started', (data) => {
      if (this._onBombMatchStarted) this._onBombMatchStarted(data);
    });
    this.socket.on('bomb-player-state-sync', (data) => {
      if (this.getActiveGameSpace() === 'bomb_arena' && this.bombGame) {
        this.bombGame.syncRemotePlayerState(data);
      }
    });
    this.socket.on('bomb-place-sync', (data) => {
      if (this.getActiveGameSpace() === 'bomb_arena' && this.bombGame) {
        const lagSec = (this.currentPingMs || 20) / 2000;
        this.bombGame.syncRemoteBomb(data, lagSec);
      }
    });
    this.socket.on('bomb-action-sync', (data) => {
      if (this.getActiveGameSpace() === 'bomb_arena' && this.bombGame) {
        this.bombGame.syncRemoteAction(data);
      }
    });
    this.socket.on('bomb-match-force-reset', (data) => {
      if (this._onBombForceReset) this._onBombForceReset(data);
    });

    // Party Random 3-Game Tournament Sync
    this.socket.on('party-lobby-sync', (data) => {
      if (this._onPartyLobbySync) this._onPartyLobbySync(data);
    });
    this.socket.on('party-lobby-error', (data) => {
      if (data && data.message) this.showToast(data.message, 3200);
    });
    this.socket.on('party-tourney-started', (data) => {
      if (this._onPartyTourneyStarted) this._onPartyTourneyStarted(data);
    });
    this.socket.on('party-stage-started', (data) => {
      if (this._onPartyStageStarted) this._onPartyStageStarted(data);
    });
    this.socket.on('party-stage-progress', (data) => {
      if (data && data.message) this.showToast(data.message, 2800);
    });
    this.socket.on('party-stage-ended', (data) => {
      if (this._onPartyStageEnded) this._onPartyStageEnded(data);
    });
    this.socket.on('party-player-left', (data) => {
      if (data?.name) this.showToast(`👋 ${data.name} đã rời Giải 3 Game!`, 2600);
      if (this.currentRoom === 'party_random') {
        const sub = this._partyActiveStageGame;
        const becameHost = Boolean(data?.newGameHostId && this.socket?.id && data.newGameHostId === this.socket.id);
        if (becameHost) {
          if (sub === 'bomb_arena' && this.bombGame) this.bombGame.isAiAuthority = true;
          if (sub === 'fishing_tournament' && this.fishingTourney) {
            this.fishingTourney.isAiAuthority = true;
            const ftEarlyBtn = document.getElementById('party-ft-early-btn');
            if (ftEarlyBtn) ftEarlyBtn.style.display = 'inline-flex';
          }
          if ((sub === 'raft_race' || sub === 'ski_race') && this.raftGame) {
            this.raftGame.isAiAuthority = true;
          }
        }
        if (data?.newGameHostId) {
          this._refreshPartyHostUI?.(data.newGameHostId, data.newGameHostName);
        }
        if (data?.id) {
          if (sub === 'bomb_arena' && this.bombGame) {
            this.bombGame.handleRemotePlayerLeft?.(data.id, data.name);
          } else if (sub === 'fishing_tournament' && this.fishingTourney) {
            this.fishingTourney.handleRemotePlayerLeft?.(data.id, data.name);
          } else if ((sub === 'raft_race' || sub === 'ski_race') && this.raftGame) {
            const leftSlot = Object.values(this.raftLobbySlots || {}).find(s => s && s.socketId === data.id);
            if (leftSlot) this.raftGame.handleRemotePlayerLeft?.({ team: leftSlot.team, role: leftSlot.role, name: data.name });
          }
        }
      }
    });

    // Game Room Invites & Mid-Match Player Left Notifications
    this.socket.on('game-invite-received', (data) => {
      if (!data || !data.roomId) return;
      const popup = document.getElementById('game-invite-popup');
      const iconEl = document.getElementById('game-invite-icon');
      const titleEl = document.getElementById('game-invite-title');
      const subEl = document.getElementById('game-invite-sub');
      const acceptBtn = document.getElementById('game-invite-accept-btn');
      const declineBtn = document.getElementById('game-invite-decline-btn');
      if (!popup || !acceptBtn || !declineBtn) return;

      const isBomb = data.gameType === 'bomb_arena';
      const isFT = data.gameType === 'fishing_tournament';
      const isSki = data.gameType === 'ski_race';
      const isParty = data.gameType === 'party_random';
      if (iconEl) iconEl.textContent = isParty ? '🎲' : isBomb ? '💣' : isFT ? '🎣' : isSki ? '🏂' : '🚣';
      if (titleEl) {
        const gameLabel = isParty
          ? 'Giải 3 Game Ngẫu Nhiên'
          : isBomb
            ? 'Đại Chiến Đặt Bom'
            : isFT
              ? 'Cuộc Thi Câu Cá'
              : isSki
                ? 'Trượt Tuyết Cực Quang'
                : 'Đua Thuyền Vượt Thác';
        titleEl.textContent = `${data.hostName || 'Bạn bè'} mời vào ${gameLabel}`;
      }
      const modeText = isParty
        ? '3 Game Ngẫu Nhiên • Đấu Đơn'
        : isBomb
          ? (data.mode === 'team' ? 'Đấu Đội' : 'Chơi Đơn')
          : isFT
            ? `Thời gian: ${Math.max(1, Math.round((Number(data.durationSec) || 150) / 60 * 10) / 10)} phút`
            : isSki
              ? (data.mode === 'duo' ? 'Trượt Đôi' : 'Trượt Đơn')
              : (data.mode === 'duo' ? 'Chèo Đôi' : 'Chèo Đơn');
      if (subEl) {
        const mapPart = (!isFT && data.mapId) ? ` • Map: ${data.mapId}` : '';
        subEl.textContent = `${data.roomLabel || 'Phòng chơi'}${mapPart} • ${modeText}`;
      }
      popup.style.display = 'flex';
      clearTimeout(this._inviteHideTimer);
      this._inviteHideTimer = setTimeout(() => { popup.style.display = 'none'; }, 18000);

      acceptBtn.onclick = () => {
        clearTimeout(this._inviteHideTimer);
        popup.style.display = 'none';
        this._pendingGameInvite = { gameType: data.gameType, roomId: data.roomId };
        this.switchRoom(data.gameType);
      };
      declineBtn.onclick = () => {
        clearTimeout(this._inviteHideTimer);
        popup.style.display = 'none';
      };
    });

    this.socket.on('game-invite-ack', (data) => {
      if (data?.count > 0) {
        this.showToast(`📩 Đã gửi lời mời tới ${data.targetName || `${data.count} người`} trên Đảo!`, 2600);
      }
    });

    this.socket.on('raft-player-left', (data) => {
      if (this.isRaftOrSkiSpace() && this.raftGame && data) {
        this.raftGame.handleRemotePlayerLeft?.(data);
        this.showToast(`👋 ${data.name || 'Người chơi'} đã thoát trận — AI tự động thay thế!`, 2800);
      }
    });

    this.socket.on('bomb-player-left', (data) => {
      if (this.getActiveGameSpace() === 'bomb_arena' && this.bombGame && data?.id) {
        if (data.newMatchHostId && this.socket?.id && data.newMatchHostId === this.socket.id) {
          this.bombGame.isAiAuthority = true;
        }
        this.bombGame.handleRemotePlayerLeft?.(data.id, data.name);
        this.showToast(`👋 ${data.name || 'Người chơi'} đã rời trận Đặt Bom!`, 2600);
      }
    });
  }

  addRemotePlayer(data) {
    if (this.myPlayer && data.id === this.myPlayer.id) return;
    if (this.currentUser && data.username && data.username === this.currentUser.username) return;

    if (this.remotePlayers.has(data.id)) {
      const existing = this.remotePlayers.get(data.id);
      this.clearRemoteFishingGear?.(existing);
      existing.destroy();
      this.remotePlayers.delete(data.id);
    }

    const remoteIsFemale = (data.gender || 'female') === 'female';
    const player = new CozyCharacter({
      id: data.id,
      name: data.name,
      color: data.color || (remoteIsFemale ? '#ff758c' : '#2b5c8f'),
      accessory: data.accessory || 'none',
      gender: data.gender || 'female',
      species: data.species,
      avatarModel: data.avatarModel,
      hairStyle: data.hairStyle || (remoteIsFemale ? 'long_wavy' : 'short_part'),
      hairColor: data.hairColor || '#2c2420',
      outfitType: data.outfitType || (remoteIsFemale ? 'female_uniform' : 'student_uniform'),
      outfitColor: data.outfitColor || data.color || (remoteIsFemale ? '#ff758c' : '#2b5c8f'),
      pantsColor: data.pantsColor || (remoteIsFemale ? '#1e272e' : '#2c3e50'),
      skinColor: data.skinColor || '#ffeedd',
      x: data.x,
      y: data.y,
      z: data.z,
      rotation: data.rotation,
      isSelf: false
    });
    player.room = data.space || data.room || this.currentRoom;
    player.roomCode = data.roomCode || this.currentRoomCode;
    // Restore late-joiner sitting, studying, focus badge & active fishing state immediately!
    if (data.isSitting) {
      player.isSitting = true;
      player.sitStyle = data.sitStyle || null;
      player.sitSpot = data.sitSpot || null;
    }
    player.isAtDesk = Boolean(data.isAtDesk);
    player.isTyping = Boolean(data.isTyping);
    player.isMoving = Boolean(data.isMoving);
    if (data.focusStatus && player.setFocusStatus) {
      player.setFocusStatus(data.focusStatus);
    }
    // Hide generic room avatars inside minigames that render dedicated arena/boat models
    player.group.visible = (!this.isRaftOrSkiSpace() && this.getActiveGameSpace() !== 'bomb_arena' && this.currentRoom !== 'party_random');
    this.scene.add(player.group);
    this.remotePlayers.set(data.id, player);
    if (data.isFishing && player.group.visible) {
      if (data.fishRodSkin) player.setRodSkin?.(data.fishRodSkin);
      player.setFishing(true);
      if (typeof data.fishBobberX === 'number' && typeof data.fishBobberZ === 'number') {
        this.attachRemoteFishingGear(player, data.fishBobberX, data.fishBobberZ);
      }
      if (data.fishState === 'REELING') {
        player.setStruggling?.(true, data.fishTension || 'TIRED', false);
      }
    }
  }

  updatePlayerCount() {
    const total = 1 + this.remotePlayers.size;
    const el = document.getElementById('player-count-text');
    if (el) el.textContent = `👥 ${total}`;
  }

  // ==========================================
  // MULTI-ROOM VIRTUAL SPACES SWITCHER
  // ==========================================
  switchRoom(roomName, announce = true, syncSocket = true) {
    const prevRoom = this.currentRoom;
    const PORTAL_REALMS = ['raft_race', 'ski_race', 'tower_parkour', 'fishing_tournament', 'bomb_arena', 'party_random'];
    if (PORTAL_REALMS.includes(prevRoom)) {
      this._lastEnteredPortalRealm = true;
    }
    this._partyActiveStageGame = null;
    if (roomName !== 'party_random' && typeof this._cleanupPartyTourneyClient === 'function') {
      this._cleanupPartyTourneyClient(true);
    }
    this.currentRoom = roomName;
    // ALWAYS cleanly stow fishing rod & hide #fish-btn when leaving Island!
    if (roomName !== 'island') {
      this.nearPond = false;
      const fishBtn = document.getElementById('fish-btn');
      if (fishBtn) fishBtn.style.display = 'none';
    }
    if (this.isFishing || this.activeBobber || this.activeFlyingBobber || this.activeLeapingFish || (this.myPlayer && this.myPlayer.rodGroup)) {
      this.stopFishing();
    }
    this.remotePlayers.forEach((rp) => this.clearRemoteFishingGear(rp));
    if (this.myPlayer) {
      this.myPlayer.setFishing(false);
    }

    // 1. Tell 3D World to switch room groups & environment lighting
    if (this.world) {
      this.world.switchRoom(roomName);
    }
    this.applySceneDioramaMode(roomName);

    // 2. Clear pending interactions
    this.pendingSitSpot = null;
    this.nearRemote = false;
    this.nearChair = null;

    // Broadcast room switch to socket server BEFORE minigame lobby join/sync emits!
    if (syncSocket && this.socket) {
      this.closeAllVoicePeers();
      this.socket.emit('switch-room', {
        space: roomName,
        roomCode: this.currentRoomCode || 'public'
      });
    }

    // 2. Toggle Raft / Ski Racing Mini-Game Visibility & Camera
    if (this.isRaftOrSkiSpace(roomName)) {
      this.raftLobbyState = null;
      this.raftLobbySlots = {};
      this.selectedRaftMap = this.getDefaultTrackMap(roomName);
      if (this.raftGame) {
        this.raftGame.setMap?.(this.selectedRaftMap);
        this.raftGame.setVisible(true);
        this.raftGame.snapCameraToStart();
        this.openRaftLobby(roomName);
      }
    } else {
      this.raftLobbyState = null;
      this.raftLobbySlots = {};
      if (this.raftGame) {
        this.raftGame.setVisible(false);
        this.raftGame.state = 'LOBBY';
      }
      const raftLobby = document.getElementById('raft-lobby-modal');
      if (raftLobby) raftLobby.style.display = 'none';
      const tutModal = document.getElementById('raft-tutorial-modal');
      if (tutModal) tutModal.style.display = 'none';
    }

    // Toggle Sky Tower Parkour Mini-Game Visibility & State
    const catchModal = document.getElementById('catch-modal');
    if (catchModal) catchModal.style.display = 'none';

    if (roomName === 'tower_parkour') {
      if (this.myPlayer) {
        this.myPlayer.externalPhysics = true;
        this.myPlayer.group.visible = true;
      }
      if (this.parkourGame) {
        this.parkourGame.setVisible(true);
        if (this.myPlayer) {
          this.parkourGame.restart(this.myPlayer);
        }
      }
      this.cameraFollowPlayer(true);
    } else {
      if (this.myPlayer) {
        this.myPlayer.externalPhysics = false;
      }
      if (this.parkourGame) {
        this.parkourGame.setVisible(false);
      }
      const pkGuide = document.getElementById('parkour-guide-modal');
      if (pkGuide) pkGuide.style.display = 'none';
    }

    if (roomName === 'fishing_tournament') {
      if (this.myPlayer) {
        this.myPlayer.externalPhysics = false;
        this.myPlayer.group.visible = true;
      }
      if (this.fishingTourney) {
        this.fishingTourney.setVisible(true);
        this.fishingTourney.prepareLobby(this.myPlayer);
      }
      if (typeof this._openFTLobby === 'function') {
        this._openFTLobby();
      } else {
        const ftSetup = document.getElementById('ft-setup-modal');
        if (ftSetup) ftSetup.style.display = 'flex';
        const ftHud = document.getElementById('fishing-tourney-hud');
        if (ftHud) ftHud.style.display = 'none';
        const ftLb = document.getElementById('ft-live-board');
        if (ftLb) ftLb.style.display = 'none';
        const ftRes = document.getElementById('fishing-tourney-result-modal');
        if (ftRes) ftRes.style.display = 'none';
        const ftRules = document.getElementById('ft-rules-modal');
        if (ftRules) ftRules.style.display = 'none';
        if (typeof this._syncTourneySetupUI === 'function' && this.fishingTourney) {
          this._syncTourneySetupUI(this.fishingTourney.durationSec);
        }
      }
      this.updateTourneyCastBtn('IDLE');
    } else {
      if (this._resetFTLobbyClient) this._resetFTLobbyClient();
      if (this.fishingTourney) {
        this.fishingTourney.setVisible(false);
      }
      const ftSetup = document.getElementById('ft-setup-modal');
      if (ftSetup) ftSetup.style.display = 'none';
      const ftHud = document.getElementById('fishing-tourney-hud');
      if (ftHud) ftHud.style.display = 'none';
      const ftLb = document.getElementById('ft-live-board');
      if (ftLb) ftLb.style.display = 'none';
      const ftRes = document.getElementById('fishing-tourney-result-modal');
      if (ftRes) ftRes.style.display = 'none';
      const ftRules = document.getElementById('ft-rules-modal');
      if (ftRules) ftRules.style.display = 'none';
    }

    if (roomName === 'bomb_arena') {
      if (this.myPlayer) {
        this.myPlayer.externalPhysics = false;
        this.myPlayer.group.visible = true;
      }
      if (this.bombGame) {
        this.bombGame.setVisible(true);
        this.bombGame.prepareSetup(this.myPlayer, this.world, null, {
          mySocketId: this.socket ? this.socket.id : 'player'
        });
        this.bombGame.snapArenaCamera(this.controls);
      }
      if (this.socket && this.socket.connected) {
        const inv = this._pendingGameInvite?.gameType === 'bomb_arena' ? this._pendingGameInvite : null;
        if (inv) this._pendingGameInvite = null;
        this.socket.emit('bomb-lobby-join', inv ? { joinRoomId: inv.roomId } : (this._bombActiveRoomId ? {} : { listOnly: true }));
      }
      if (this._renderBombLobbyUI) this._renderBombLobbyUI();
      const bSetup = document.getElementById('bomb-setup-modal');
      if (bSetup) bSetup.style.display = 'flex';
      const bHud = document.getElementById('bomb-arena-hud');
      if (bHud) bHud.style.display = 'none';
      const bRes = document.getElementById('bomb-result-modal');
      if (bRes) bRes.style.display = 'none';
      const bGuide = document.getElementById('bomb-quick-guide-modal');
      if (bGuide) bGuide.style.display = 'none';
      const bLive = document.getElementById('bomb-live-board');
      if (bLive) bLive.style.display = 'none';
    } else {
      if (this._resetBombLobbyClient) this._resetBombLobbyClient();
      if (this.bombGame) {
        if (typeof this.bombGame.resetToIdle === 'function') {
          this.bombGame.resetToIdle(this.myPlayer);
        } else {
          this.bombGame.setVisible(false);
        }
      }
      const bSetup = document.getElementById('bomb-setup-modal');
      if (bSetup) bSetup.style.display = 'none';
      const bHud = document.getElementById('bomb-arena-hud');
      if (bHud) bHud.style.display = 'none';
      const bRes = document.getElementById('bomb-result-modal');
      if (bRes) bRes.style.display = 'none';
      const bGuide = document.getElementById('bomb-quick-guide-modal');
      if (bGuide) bGuide.style.display = 'none';
      const bLive = document.getElementById('bomb-live-board');
      if (bLive) bLive.style.display = 'none';
    }

    if (roomName === 'party_random') {
      if (this.myPlayer) {
        this.myPlayer.externalPhysics = false;
        this.myPlayer.group.visible = false;
      }
      if (typeof this._openPartyLobby === 'function') this._openPartyLobby();
    } else {
      if (typeof this._resetPartyLobbyClient === 'function') this._resetPartyLobbyClient();
      ['party-lobby-modal', 'party-roulette-modal', 'party-result-modal', 'party-stage-banner'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
      });
    }

    // Toggle normal Island HUD elements to keep Minigame views 100% clean & unobstructed
    const isMinigame = (this.isRaftOrSkiSpace(roomName) || roomName === 'tower_parkour' || roomName === 'fishing_tournament' || roomName === 'bomb_arena' || roomName === 'party_random');
    const topBarEl = document.querySelector('.top-bar');
    if (topBarEl) topBarEl.style.display = (roomName === 'fishing_tournament' || roomName === 'bomb_arena' || roomName === 'party_random') ? 'none' : '';
    const actControls = document.querySelector('.action-controls');
    if (actControls) actControls.style.display = isMinigame ? 'none' : 'flex';
    const emoteLauncher = document.querySelector('.emote-launcher');
    if (emoteLauncher) emoteLauncher.style.display = isMinigame ? 'none' : 'flex';
    const chatBox = document.getElementById('chat-box');
    if (chatBox) chatBox.style.display = isMinigame ? 'none' : 'flex';

    // Configure OrbitControls zoom limits per space (NO dollhouse zoom-out inside Thư Viện 3D!)
    if (this.controls) {
      this.controls.enablePan = false;
      if (roomName === 'study') {
        this.controls.minDistance = 2.0;
        this.controls.maxDistance = 8.5;
        this.controls.maxPolarAngle = Math.PI / 2 - 0.08;
      } else if (roomName === 'island') {
        this.controls.minDistance = 4.0;
        this.controls.maxDistance = 58.0;
        this.controls.maxPolarAngle = Math.PI / 2 - 0.05;
      } else if (roomName === 'bomb_arena') {
        this.controls.minDistance = 14.0;
        this.controls.maxDistance = 42.0;
        this.controls.maxPolarAngle = Math.PI / 2 - 0.12;
      } else {
        this.controls.minDistance = 4.0;
        this.controls.maxDistance = 24.0;
        this.controls.maxPolarAngle = Math.PI / 2 - 0.05;
      }
    }
    this.clickPath = [];
    this._prevCamPlayerPos = null;

    if (this.world) {
      this.world.isPlayerOnSwing = false;
      this.world.isPlayerOnSwing1 = false;
      this.world.isPlayerOnSwing2 = false;
    }
    if (this.myPlayer) {
      this.clickTarget = null;
      this.pendingSitSpot = null;
      this.myPlayer.isMoving = false;
      this.myPlayer.isSitting = false;
      this.myPlayer.sitY = 0;
      this.myPlayer.sitSpot = null;
      this.myPlayer.sitStyle = null;
      this.myPlayer.sitType = null;
      this.myPlayer.isAtDesk = false;
      this.myPlayer.isTyping = false;
      this.myPlayer.isJumping = false;
      this.myPlayer.jumpVelocity = 0;
      this.myPlayer.isInWater = false;
      this.myPlayer.externalPitchControl = false;
      this.myPlayer._campfireSlot = null;
      if (roomName === 'island') {
        const PORTAL_REALMS = ['raft_race', 'ski_race', 'tower_parkour', 'fishing_tournament', 'bomb_arena'];
        const exitedPortalRealm = PORTAL_REALMS.includes(prevRoom) || this._lastExitedFromRaft || this._lastExitedFromParkour || this._lastEnteredPortalRealm;
        this._lastExitedFromRaft = false;
        this._lastExitedFromParkour = false;
        this._lastEnteredPortalRealm = false;
        if (exitedPortalRealm) {
          const pp = (this.world && this.world.portalPos) || { x: 30.0, z: 0.0 };
          this.myPlayer.group.position.set(pp.x - 5.2, 0, pp.z);
          this.myPlayer.group.rotation.y = Math.PI / 2; // Đứng ngay trước Cổng Bí Cảnh & nhìn về phía cổng
          this.myPlayer.floorY = 0;
          this._portalExitCooldown = Date.now() + 3500;
          this._portalModalDismissCooldown = Date.now() + 1800;
        } else {
          this.myPlayer.group.position.set(0, 0, 3);
          this.myPlayer.group.rotation.y = 0;
          this.myPlayer.floorY = 0;
        }
        this.myPlayer.group.visible = true;
      } else if (roomName === 'study') {
        this.myPlayer.group.position.set(0, 0, 4.0);
        this.myPlayer.group.rotation.y = Math.PI;
        this.myPlayer.group.visible = true;
      } else if (roomName === 'lounge') {
        this.myPlayer.group.position.set(0, 0, 3.5);
        this.myPlayer.group.rotation.y = Math.PI;
        this.myPlayer.group.visible = true;
      } else if (this.isRaftOrSkiSpace(roomName)) {
        this.myPlayer.group.visible = false;
      }
      if (!this.isRaftOrSkiSpace(roomName) && roomName !== 'bomb_arena') {
        this.cameraFollowPlayer(true);
      }
      this.sendNetworkMove();
      this.updateHUDControlsText();
    }

    // 3. Keep remote players visible (hidden in raft/ski race, bomb arena & party_random)
    this.remotePlayers.forEach((p) => {
      if (p.group) p.group.visible = (!this.isRaftOrSkiSpace(roomName) && roomName !== 'bomb_arena' && roomName !== 'party_random');
    });

    // 4. Update UI Header Bar Dropdown text & icon
    this.updateRoomBadgeUI();

    const pomodoroBar = document.getElementById('pomodoro-bar');
    const libraryMoodBtn = document.getElementById('library-mood-btn');

    // Strict Room Isolation: Library Focus Timer & modals NEVER carry over to Island or Minigames
    if (roomName !== 'study') {
      this.resetPomodoro(true);
      this.remotePlayers.forEach((p) => {
        if (p && p.setFocusStatus) p.setFocusStatus(null);
      });
      ['flashcard-modal', 'todo-board-modal', 'study-leaderboard-modal', 'tv-modal', 'npc-modal', 'tv-permission-prompt', 'poetry-reading-modal'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
      });
      if ('speechSynthesis' in window) {
        try { window.speechSynthesis.cancel(); } catch {}
      }
      this.isPoetrySpeaking = false;
      this.tvPermissionPendingTo = null;
      this.tvIncomingRequests = [];
    } else {
      this.updatePomodoroDisplay();
      if (this.socket) {
        this.socket.emit('study-leaderboard-get');
      }
    }

    if (roomName !== 'island') {
      ['fish-basket-modal', 'game-portal-select-modal'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
      });
    }

    // Toggle Focus timer bar & Library Weather/Mood Pill (ONLY visible in Library 3D)
    if (pomodoroBar) {
      pomodoroBar.style.display = (roomName === 'study') ? 'inline-flex' : 'none';
    }
    if (libraryMoodBtn) {
      libraryMoodBtn.style.display = (roomName === 'study' && this.isCurrentRoomHost()) ? 'inline-flex' : 'none';
    }
    const islandWeatherBtn = document.getElementById('island-weather-btn');
    if (islandWeatherBtn) {
      islandWeatherBtn.style.display = (roomName === 'island') ? 'inline-flex' : 'none';
      if (roomName === 'island' && this.world?.getIslandSeasonInfo) {
        const info = this.world.getIslandSeasonInfo();
        islandWeatherBtn.textContent = (info.label || '🌸').split(' ')[0];
        islandWeatherBtn.title = `Thời tiết: ${info.label} (bấm để đổi)`;
      }
    }
    const islandQuickNav = document.getElementById('island-quick-nav');
    if (islandQuickNav) {
      islandQuickNav.style.display = (roomName === 'island') ? 'flex' : 'none';
    }
    const radioWrapper = document.getElementById('radio-player-wrapper');
    const radioPanel = document.getElementById('radio-panel');
    if (radioWrapper) {
      radioWrapper.style.display = (roomName === 'study') ? 'block' : 'none';
    }
    if (roomName !== 'study') {
      if (radioPanel) radioPanel.style.display = 'none';
      if (this.isRadioPlaying) this.toggleRadioPlay();
    }
    const islandBgmBtn = document.getElementById('island-bgm-btn');
    if (islandBgmBtn) {
      islandBgmBtn.style.display = (roomName === 'island') ? 'block' : 'none';
      islandBgmBtn.textContent = cozyAudio.isIslandMuted ? '🔇 Nhạc Đảo: Đang tắt' : '🔊 Nhạc Đảo: Đang bật';
    }
    if (roomName === 'island') {
      cozyAudio.stopMinigameBGM();
      cozyAudio.startIslandDefaultBGM();
    } else {
      cozyAudio.stopIslandDefaultBGM();
      cozyAudio.stopMinigameBGM();
    }
    const cozyGuideBtn = document.getElementById('cozy-guide-btn');
    if (cozyGuideBtn) {
      cozyGuideBtn.style.display = (roomName === 'island' || roomName === 'study') ? 'block' : 'none';
    }
    const editProfileBtn = document.getElementById('edit-profile-btn');
    if (editProfileBtn) {
      editProfileBtn.style.display = isMinigame ? 'none' : '';
    }
    if (isMinigame) {
      const profileModal = document.getElementById('profile-modal');
      if (profileModal) profileModal.style.display = 'none';
    }
    if (roomName !== 'island' && roomName !== 'study') {
      const cozyGuideModal = document.getElementById('cozy-guide-modal');
      if (cozyGuideModal) cozyGuideModal.style.display = 'none';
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
      const muteParam = this.isPlayerInLoftSoundproofZone() ? 1 : 0;
      if (!tvIframe.src || !tvIframe.src.includes(this.currentTVVideoId)) {
        tvIframe.src = `https://www.youtube.com/embed/${this.currentTVVideoId}?autoplay=1&mute=${muteParam}&controls=1&enablejsapi=1&playsinline=1&rel=0`;
      }
      if (tvContainer) {
        this.updateTVScreenProjection();
      }
      if (this.world && this.world.studyTVScreenMesh) {
        this.world.studyTVScreenMesh.visible = false;
      }
    }
    this.updateLoftSoundproofing(true);

    // Highlight active dropdown option
    document.querySelectorAll('.room-option').forEach((opt) => {
      opt.classList.toggle('active', opt.getAttribute('data-room') === roomName);
    });

    // Close dropdown
    const dropdown = document.getElementById('room-dropdown');
    if (dropdown) dropdown.style.display = 'none';

    // Cập nhật không gian hiện tại để tải lại trang vẫn giữ đúng map đang chơi
    if (this.currentUser && ['island', 'study', 'lounge'].includes(roomName)) {
      try {
        this.currentUser.lastSpace = roomName;
        localStorage.setItem('cozy_user', JSON.stringify(this.currentUser));
        localStorage.setItem('cozy_active_session', JSON.stringify({
          username: this.currentUser.username,
          roomCode: this.currentRoomCode || 'public',
          space: roomName,
          isGuestJoin: !!this._activeSessionIsGuestJoin
        }));
      } catch (e) {}
    }

    const roomDetails = {
      island: { icon: '🏝️', title: 'Đảo Sinh Thái' },
      study: { icon: '📚', title: 'Thư Viện 3D' },
      raft_race: { icon: '🛶', title: 'Đua Thuyền Vượt Thác' },
      ski_race: { icon: '🏂', title: 'Trượt Tuyết Cực Quang' },
      tower_parkour: { icon: '⛩️', title: 'Thiên Đỉnh Parkour' },
      fishing_tournament: { icon: '🎣', title: 'Cuộc Thi Câu Cá' },
      bomb_arena: { icon: '💣', title: 'Đại Chiến Đặt Bom 3D' },
      party_random: { icon: '🎲', title: 'Giải 3 Game Ngẫu Nhiên' }
    };
    const details = roomDetails[roomName] || roomDetails.island;

    if (announce) {
      cozyAudio.playWhoosh();
    }
    this.clearToast();

    if (roomName === 'study') {
      this.maybeShowStudyIntroOnce();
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
      study: { icon: '📚', title: 'Thư Viện 3D' },
      raft_race: { icon: '🛶', title: 'Đua Thuyền Vượt Thác' },
      ski_race: { icon: '🏂', title: 'Trượt Tuyết Cực Quang' },
      tower_parkour: { icon: '⛩️', title: 'Thiên Đỉnh Parkour' },
      fishing_tournament: { icon: '🎣', title: 'Cuộc Thi Câu Cá' },
      bomb_arena: { icon: '💣', title: 'Đại Chiến Đặt Bom' },
      party_random: { icon: '🎲', title: 'Giải 3 Game Ngẫu Nhiên' }
    };
    const details = spaceDetails[this.currentRoom] || spaceDetails.island;

    if (this.isPrivateRoom) {
      const isMeHost = this.socket && this.roomHostSocketId === this.socket.id;
      const hostLabel = this.roomHostName
        ? (isMeHost ? ' • 👑 Bạn là Chủ phòng' : ` • 👑 Chủ phòng: ${this.roomHostName}`)
        : '';
      if (roomIcon) roomIcon.textContent = isMeHost ? '👑' : '🔑';
      if (roomTitle) roomTitle.textContent = `${this.currentRoomCode} • ${details.icon} ${details.title}`;
      if (dropdownStatus) dropdownStatus.textContent = `🔑 Phòng: ${this.currentRoomCode.toUpperCase()}${hostLabel}`;
      if (privateActions) privateActions.style.display = 'block';
      if (shareBtnText) shareBtnText.textContent = 'Mời';
    } else {
      if (roomIcon) roomIcon.textContent = details.icon;
      if (roomTitle) roomTitle.textContent = details.title;
      if (dropdownStatus) dropdownStatus.textContent = '🌐 Sảnh Công Cộng';
      if (privateActions) privateActions.style.display = 'none';
      if (shareBtnText) shareBtnText.textContent = 'Mời';
    }
    const libraryMoodBtn = document.getElementById('library-mood-btn');
    if (libraryMoodBtn) {
      libraryMoodBtn.style.display = (this.currentRoom === 'study' && this.isCurrentRoomHost()) ? 'inline-flex' : 'none';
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
      study: '📚 Thư Viện 3D',
      lounge: '🎮 Game Lounge',
      raft_race: '🛶 Đua Thuyền Vượt Thác',
      ski_race: '🏂 Trượt Tuyết Cực Quang',
      tower_parkour: '⛩️ Thiên Đỉnh Parkour',
      fishing_tournament: '🎣 Cuộc Thi Câu Cá 3D',
      bomb_arena: '💣 Đại Chiến Đặt Bom 3D',
      party_random: '🎲 Giải 3 Game Ngẫu Nhiên'
    };

    const code = this.isPrivateRoom ? this.currentRoomCode : 'public';
    const space = this.currentRoom || 'island';
    const inviteUrl = `${window.location.origin}/?room=${encodeURIComponent(code)}&space=${encodeURIComponent(space)}`;

    if (codeEl) codeEl.textContent = this.isPrivateRoom ? this.currentRoomCode.toUpperCase() : 'CÔNG CỘNG (PUBLIC)';
    if (spaceEl) spaceEl.textContent = spaceDetails[space] || spaceDetails.island;
    if (urlInput) urlInput.value = inviteUrl;

    modal.style.display = 'flex';
  }

  copyTextSafe(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text);
    }
    return new Promise((resolve, reject) => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) resolve();
        else reject(new Error('execCommand copy failed'));
      } catch (e) {
        reject(e);
      }
    });
  }

  copyInviteLink() {
    const code = this.isPrivateRoom ? this.currentRoomCode : 'public';
    const space = this.currentRoom || 'island';
    const inviteUrl = `${window.location.origin}/?room=${encodeURIComponent(code)}&space=${encodeURIComponent(space)}`;

    this.copyTextSafe(inviteUrl).then(() => {
      this.showToast(this.isPrivateRoom 
        ? `Đã sao chép link mời phòng [${code}]! Gửi cho bạn bè ngay nhé ✨`
        : 'Đã sao chép link mời vào Đảo Chill! ✨');
    }).catch(() => {
      // Fallback: share modal still opens below so user can copy manually
    });

    this.openShareModal();
  }

  // ==========================================
  // REAL-TIME VOICE CHAT (WEBRTC MESH AUDIO + VOLUME INDICATOR)
  // ==========================================
  getVoicePeersMap() {
    if (!this.voicePeers) this.voicePeers = new Map();
    return this.voicePeers;
  }

  getPendingVoiceIceMap() {
    if (!this._pendingVoiceIce) this._pendingVoiceIce = new Map();
    return this._pendingVoiceIce;
  }

  closeVoicePeer(peerId) {
    const peers = this.getVoicePeersMap();
    this.getPendingVoiceIceMap().delete(peerId);
    const entry = peers.get(peerId);
    if (!entry) return;
    try { entry.pc.close(); } catch (e) {}
    if (entry.audioEl && entry.audioEl.parentNode) {
      entry.audioEl.srcObject = null;
      entry.audioEl.parentNode.removeChild(entry.audioEl);
    }
    peers.delete(peerId);
  }

  closeAllVoicePeers() {
    const peers = this.getVoicePeersMap();
    for (const peerId of Array.from(peers.keys())) {
      this.closeVoicePeer(peerId);
    }
    this.getPendingVoiceIceMap().clear();
  }

  tuneOpusSDPForLowLatency(sdp) {
    if (!sdp || typeof sdp !== 'string') return sdp;
    // Detect Opus payload type dynamically across Chrome/Firefox/Edge (fallback 111) and prefer 10ms frames + FEC
    const rtpmapMatch = sdp.match(/a=rtpmap:(\d+)\s+opus\/48000/i);
    const opusPt = rtpmapMatch ? rtpmapMatch[1] : '111';
    const fmtpRe = new RegExp(`a=fmtp:${opusPt} ([^\\r\\n]+)`, 'g');
    return sdp.replace(fmtpRe, (match, params) => {
      let next = params;
      if (!/(?:^|;)minptime=/.test(next)) next += ';minptime=10';
      if (!/(?:^|;)ptime=/.test(next)) next += ';ptime=10';
      if (!/(?:^|;)useinbandfec=/.test(next)) next += ';useinbandfec=1';
      return `a=fmtp:${opusPt} ${next}`;
    });
  }

  applyLowLatencyAudioHints(pc) {
    if (!pc || typeof pc.getReceivers !== 'function') return;
    for (const recv of pc.getReceivers()) {
      if (recv.track && recv.track.kind === 'audio') {
        try {
          if ('playoutDelayHint' in recv) recv.playoutDelayHint = 0.02;
          if ('jitterBufferTarget' in recv) recv.jitterBufferTarget = 20;
        } catch (e) {}
      }
    }
  }

  async flushPendingVoiceIce(peerId, pc) {
    const pendingMap = this.getPendingVoiceIceMap();
    const list = pendingMap.get(peerId);
    if (!list || list.length === 0 || !pc || !pc.remoteDescription) return;
    pendingMap.delete(peerId);
    for (const candidate of list) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        // Ignore stale ICE candidates
      }
    }
  }

  async createVoicePeer(peerId, shouldCreateOffer = false) {
    if (!this.socket || !peerId || peerId === this.socket.id) return null;
    const peers = this.getVoicePeersMap();
    let entry = peers.get(peerId);

    if (!entry) {
      const pc = new RTCPeerConnection({
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
          { urls: 'stun:stun2.l.google.com:19302' },
          { urls: 'stun:stun.cloudflare.com:3478' }
        ],
        iceCandidatePoolSize: 6
      });

      const audioEl = document.createElement('audio');
      audioEl.autoplay = true;
      audioEl.playsInline = true;
      audioEl.volume = 1.0;
      audioEl.style.display = 'none';
      document.body.appendChild(audioEl);

      pc.ontrack = (event) => {
        this.applyLowLatencyAudioHints(pc);
        const stream = (event.streams && event.streams[0])
          ? event.streams[0]
          : (event.track ? new MediaStream([event.track]) : null);
        if (stream) {
          audioEl.srcObject = stream;
          audioEl.play().catch(() => {});
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate && this.socket) {
          this.socket.emit('webrtc-ice', { to: peerId, candidate: event.candidate });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          this.applyLowLatencyAudioHints(pc);
        } else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          this.closeVoicePeer(peerId);
        }
      };

      entry = { pc, audioEl, makingOffer: false, audioSender: null };
      peers.set(peerId, entry);
    }

    // Attach or hot-swap local mic track on existing RTCPeerConnection sender (avoids full ICE renegotiation on mute/unmute)
    let needsOfferForNewTrack = false;
    if (this.mediaStream) {
      const track = this.mediaStream.getAudioTracks()[0] || null;
      if (track) {
        const audioTransceiver = entry.pc.getTransceivers().find(
          t => t.sender === entry.audioSender || t.receiver?.track?.kind === 'audio' || t.sender?.track?.kind === 'audio'
        ) || null;
        if (audioTransceiver) {
          entry.audioSender = audioTransceiver.sender;
          if (audioTransceiver.direction === 'recvonly' || audioTransceiver.direction === 'inactive') {
            audioTransceiver.direction = 'sendrecv';
            needsOfferForNewTrack = true;
          }
        } else if (!entry.audioSender) {
          entry.audioSender = entry.pc.getSenders().find(s => !s.track || s.track.kind === 'audio') || null;
        }
        if (entry.audioSender) {
          try {
            await entry.audioSender.replaceTrack(track);
            if (typeof entry.audioSender.setStreams === 'function') {
              entry.audioSender.setStreams(this.mediaStream);
            }
          } catch (e) {
            entry.audioSender = entry.pc.addTrack(track, this.mediaStream);
            needsOfferForNewTrack = true;
          }
        } else {
          entry.audioSender = entry.pc.addTrack(track, this.mediaStream);
          needsOfferForNewTrack = true;
        }
      }
    }

    const alreadyConnected = entry.pc.connectionState === 'connected' && entry.pc.signalingState === 'stable';
    if ((shouldCreateOffer && !alreadyConnected) || (alreadyConnected && needsOfferForNewTrack)) {
      try {
        entry.makingOffer = true;
        const offer = await entry.pc.createOffer({ offerToReceiveAudio: true });
        offer.sdp = this.tuneOpusSDPForLowLatency(offer.sdp);
        await entry.pc.setLocalDescription(offer);
        this.socket.emit('webrtc-offer', { to: peerId, sdp: entry.pc.localDescription });
      } catch (err) {
        console.warn('[WebRTC Offer Error]', err);
      } finally {
        entry.makingOffer = false;
      }
    }

    return entry;
  }

  async handleWebRTCOffer(fromId, sdp) {
    try {
      const entry = await this.createVoicePeer(fromId, false);
      if (!entry) return;
      const polite = this.socket && (this.socket.id > fromId);
      const offerCollision = entry.makingOffer || entry.pc.signalingState !== 'stable';
      if (offerCollision && !polite) {
        return; // Glare guard: impolite peer keeps its outgoing offer
      }
      if (offerCollision && polite) {
        try { await entry.pc.setLocalDescription({ type: 'rollback' }); } catch (e) {}
      }
      await entry.pc.setRemoteDescription(new RTCSessionDescription(sdp));
      await this.flushPendingVoiceIce(fromId, entry.pc);
      const answer = await entry.pc.createAnswer();
      answer.sdp = this.tuneOpusSDPForLowLatency(answer.sdp);
      await entry.pc.setLocalDescription(answer);
      this.applyLowLatencyAudioHints(entry.pc);
      if (this.socket) {
        this.socket.emit('webrtc-answer', { to: fromId, sdp: entry.pc.localDescription });
      }
    } catch (err) {
      console.warn('[WebRTC Answer Error]', err);
    }
  }

  async handleWebRTCAnswer(fromId, sdp) {
    const entry = this.getVoicePeersMap().get(fromId);
    if (!entry) return;
    try {
      await entry.pc.setRemoteDescription(new RTCSessionDescription(sdp));
      await this.flushPendingVoiceIce(fromId, entry.pc);
      this.applyLowLatencyAudioHints(entry.pc);
    } catch (err) {
      console.warn('[WebRTC SetAnswer Error]', err);
    }
  }

  async handleWebRTCIce(fromId, candidate) {
    const entry = this.getVoicePeersMap().get(fromId);
    if (!entry || !entry.pc.remoteDescription) {
      const pendingMap = this.getPendingVoiceIceMap();
      if (!pendingMap.has(fromId)) pendingMap.set(fromId, []);
      pendingMap.get(fromId).push(candidate);
      return;
    }
    try {
      await entry.pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (err) {
      // Ignore stale ICE candidates
    }
  }

  async toggleVoiceChat() {
    if (this._voiceTogglePending) return;
    this._voiceTogglePending = true;
    const btn = document.getElementById('voice-toggle-btn');
    const label = document.getElementById('voice-btn-label');

    try {
    if (this.isMicOn) {
      // Mute & release mic hardware via replaceTrack(null) while keeping warm WebRTC peer pipes alive
      this.isMicOn = false;
      for (const entry of this.getVoicePeersMap().values()) {
        if (entry?.audioSender) {
          try { await entry.audioSender.replaceTrack(null); } catch (e) {}
        }
        if (entry?.pc) {
          for (const sender of entry.pc.getSenders()) {
            if (sender.track && sender.track.kind === 'audio') {
              try { await sender.replaceTrack(null); } catch (e) {}
            }
          }
        }
      }
      if (this.mediaStream) {
        this.mediaStream.getTracks().forEach((track) => track.stop());
        this.mediaStream = null;
      }
      if (this.audioContext) {
        this.audioContext.close().catch(() => {});
        this.audioContext = null;
      }
      this.isSpeakingLocally = false;
      if (this.myPlayer) this.myPlayer.setSpeaking(false);
      if (this.socket) {
        this.socket.emit('voice-speaking', { isSpeaking: false });
        this.socket.emit('webrtc-voice-leave');
      }

      if (btn) btn.classList.remove('active');
      if (label) label.textContent = 'Tắt';
      ['ft-voice-toggle-btn', 'bomb-voice-toggle-btn'].forEach(id => {
        const mb = document.getElementById(id);
        if (mb) { mb.classList.remove('active'); mb.textContent = '🎙️'; mb.style.background = ''; mb.style.color = ''; }
      });
      this.showToast('🔇 Đã tắt Micro.');
    } else {
      // Check secure context (HTTPS or localhost required by browsers for getUserMedia!)
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        this.showToast('⚠️ Trình duyệt chặn Micro qua HTTP mạng LAN! Hãy truy cập bằng localhost hoặc HTTPS để dùng Voice Chat.', 4500);
        return;
      }
      // Turn On Mic & start Low-Latency Real-Time WebRTC Voice Mesh!
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1,
            sampleRate: 48000,
            latency: 0.01
          },
          video: false
        });
        this.mediaStream = stream;

        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.audioContext = new AudioCtx();
        this.audioContext.resume?.().catch(() => {});
        const source = this.audioContext.createMediaStreamSource(stream);
        this.audioAnalyser = this.audioContext.createAnalyser();
        this.audioAnalyser.fftSize = 256;
        source.connect(this.audioAnalyser);

        this.analyserDataArray = new Uint8Array(this.audioAnalyser.frequencyBinCount);
        this.isMicOn = true;

        if (btn) btn.classList.add('active');
        if (label) label.textContent = 'Mic: BẬT';
        ['ft-voice-toggle-btn', 'bomb-voice-toggle-btn'].forEach(id => {
          const mb = document.getElementById(id);
          if (mb) { mb.classList.add('active'); mb.textContent = '🎙️ BẬT'; mb.style.background = '#10b981'; mb.style.color = '#ffffff'; }
        });
        this.showToast('🎙️ Micro Real-Time đã BẬT! Mọi người trong cùng phòng sẽ nghe trực tiếp giọng bạn.');

        // Connect WebRTC audio mesh to all peers in current room
        if (this.socket) {
          this.socket.emit('webrtc-voice-join');
        }
      } catch (err) {
        console.warn('Microphone permission denied or unavailable:', err);
        this.showToast('⚠️ Không thể truy cập Micro. Hãy bấm cho phép quyền Micro trên thanh địa chỉ trình duyệt!', 3800);
      }
    }
    } finally {
      this._voiceTogglePending = false;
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
  // LIBRARY FOCUS TIMER (Counts UP from 00:00 — ONLY active when seated on a Library chair)
  // ==========================================
  isCurrentRoomHost() {
    if (!this.socket || !this.roomHostSocketId) return true;
    return this.roomHostSocketId === this.socket.id;
  }

  isSeatedInLibraryChair() {
    return (
      this.currentRoom === 'study' &&
      !!this.myPlayer &&
      !!this.myPlayer.isSitting &&
      this.myPlayer.sitType === 'chair'
    );
  }

  flushFocusSeconds() {
    const secs = this.pomoSecondsFocused || 0;
    if (secs <= 0) return;
    this.pomoSecondsFocused = 0;
    this.myStudySeconds = (this.myStudySeconds || 0) + secs;
    this.myStudyMinutes = Math.floor(this.myStudySeconds / 60);
    if (this.socket && this.currentRoom === 'study') {
      this.socket.emit('study-focus-tick', { seconds: secs });
    }
  }

  togglePomodoro() {
    if (this.currentRoom !== 'study') return;

    if (this.pomoState === 'RUNNING') {
      this.pomoState = 'PAUSED';
      this.flushFocusSeconds();
      this.clearPomodoroInterval();
    } else {
      if (!this.isSeatedInLibraryChair()) {
        this.showToast('🪑 Hãy ngồi vào một chiếc ghế trong Thư Viện 3D để bắt đầu chế độ tập trung!', 3200);
        return;
      }
      this.pomoState = 'RUNNING';
      this.startLocalPomodoroInterval();
    }
    this.updatePomodoroDisplay();
  }

  resetPomodoro(silent = false) {
    const hadSession = (this.pomoState === 'RUNNING' || this.pomoElapsedSec > 0);
    this.flushFocusSeconds();
    this.pomoState = 'PAUSED';
    this.pomoElapsedSec = 0;
    this.pomoSecondsFocused = 0;
    this.pomoMode = 'WORK';
    this.clearPomodoroInterval();
    this.updatePomodoroDisplay();
    if (!silent && hadSession) {
      this.showToast('⏱️ Đã đặt lại đồng hồ tập trung về 00:00!', 2200);
    }
  }

  startLocalPomodoroInterval() {
    this.clearPomodoroInterval();
    this.pomoTimer = setInterval(() => {
      if (this.pomoState !== 'RUNNING') return;

      // Enforce strict rule: must stay seated in a Library chair!
      if (!this.isSeatedInLibraryChair()) {
        this.resetPomodoro(true);
        return;
      }

      this.pomoElapsedSec = (this.pomoElapsedSec || 0) + 1;
      this.pomoSecondsFocused = (this.pomoSecondsFocused || 0) + 1;

      // Celebrate every 25-minute milestone while continuing to count up cleanly
      // Note: Global Library leaderboard updates ONLY when the player exits focus mode (pause, stand up, reset, leave room/tab)
      if (this.pomoElapsedSec > 0 && this.pomoElapsedSec % (25 * 60) === 0) {
        cozyAudio.playPomodoroBell();
        this.addPomodoroTomato();
        this.showToast('🎉 Đạt mốc 25 phút tập trung liên tục! (+1 🍅 Cà Chua, +25 🌟 Điểm Tri Thức)');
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
      if (!this.myPlayer.isAtDesk || !this.myPlayer.isSitting) {
        this.myPlayer.isTyping = false;
      }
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

    const totalSec = Math.max(0, this.pomoElapsedSec || 0);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    const str = h > 0
      ? `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
      : `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;

    if (timeDisplay) timeDisplay.textContent = str;
    if (modeLabel) {
      modeLabel.textContent = 'Tập trung:';
    }
    if (toggleBtn) {
      toggleBtn.textContent = (this.pomoState === 'RUNNING') ? 'Tạm dừng ⏸️' : 'Bắt đầu ⏱️';
    }

    // Deep Focus Visuals: strictly inside Library & seated on a chair
    const isWorking = (this.pomoState === 'RUNNING' && this.isSeatedInLibraryChair());
    if (isWorking) {
      if (this.myPlayer) {
        this.myPlayer.setFocusStatus(`🍅 Tập trung (${str})`);
        if (this.myPlayer.isSitting && this.myPlayer.isAtDesk) {
          this.myPlayer.isTyping = true;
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
      btn.innerHTML = `<span class="opt-prefix" style="color: #2b7a78; font-weight: 800; margin-right: 6px;">${String.fromCharCode(65 + idx)}.</span> <span>${this.escapeHTML(cleanOpt)}</span>`;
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
      this.syncCloudUserData({ quizScore: this.wisdomScore });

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
        feedbackBox.innerHTML = `<strong>${bonusMsg}</strong><p style="margin: 4px 0 0 0;">${this.escapeHTML(this.currentQuiz.explanation || '')}</p>`;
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
        feedbackBox.innerHTML = `<strong>Chưa chính xác rồi!</strong><p style="margin: 4px 0 0 0;">${this.escapeHTML(this.currentQuiz.explanation || '')}</p>`;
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
    // Blockquote: > text (already escaped to &gt; by escapeHTML)
    html = html.replace(/^&gt;\s*(.*?)$/gm, '<blockquote style="border-left: 3px solid #2b7a78; margin: 4px 0; padding-left: 8px; color: #4a5568;">$1</blockquote>');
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
    const cleanMsg = (userMsg || '').trim();
    const chatList = document.getElementById('mentor-chat-list');
    const input = document.getElementById('mentor-msg-input');
    const sendBtn = document.getElementById('mentor-send-btn');
    if (!cleanMsg || !chatList) return;
    if (this._isMentorSending) return;
    this._isMentorSending = true;

    if (input) input.value = '';
    if (sendBtn) sendBtn.disabled = true;

    if (!this.mentorChatHistory) this.mentorChatHistory = [];
    // Snapshot prior history BEFORE pushing current message so server never receives a duplicate turn!
    const priorHistory = this.mentorChatHistory.slice(-8);

    // Append student message once
    const userDiv = document.createElement('div');
    userDiv.className = 'mentor-msg-item student';
    userDiv.innerHTML = `<strong>Bạn:</strong><p>${this.escapeHTML(cleanMsg)}</p>`;
    chatList.appendChild(userDiv);
    chatList.scrollTop = chatList.scrollHeight;

    // Record student turn in history
    this.mentorChatHistory.push({ role: 'user', text: cleanMsg });

    // Typing indicator with animated dots
    const typingDiv = document.createElement('div');
    typingDiv.className = 'mentor-msg-item ai typing';
    typingDiv.innerHTML = `
      <div class="mentor-msg-header">
        <span class="mentor-msg-avatar">🦉</span>
        <strong class="mentor-msg-author">Thầy Cú Mèo (Cố Vấn Học Đường)</strong>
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
          message: cleanMsg,
          username: this.currentUser?.username || this.myPlayer?.name || 'Sinh viên Duy Tân',
          history: priorHistory
        })
      });
      const data = await res.json();
      if (typingDiv.parentNode) chatList.removeChild(typingDiv);

      const rawReply = (data.reply || 'Thầy luôn ở đây đồng hành cùng các bạn sinh viên Duy Tân!')
        .replace(/^\s*🦉\s*\*\*Thầy Cú Mèo[:：]?\*\*\s*/i, '')
        .trim();

      const aiDiv = document.createElement('div');
      aiDiv.className = 'mentor-msg-item ai';
      const formattedReply = this.formatMentorMarkdown(rawReply);

      const aiTagHtml = data.isAI
        ? `<span class="mentor-ai-tag" style="margin-left: auto;">${this.escapeHTML(data.model || 'Gemini 3.5 Flash')}</span>`
        : `<span class="mentor-ai-tag" style="margin-left: auto; background: #d97706;">Ngoại tuyến (${this.escapeHTML(data.fallbackReason || 'Offline')})</span>`;

      aiDiv.innerHTML = `
        <div class="mentor-msg-header">
          <span class="mentor-msg-avatar">🦉</span>
          <strong class="mentor-msg-author">Thầy Cú Mèo (Cố Vấn Học Đường)</strong>
          ${aiTagHtml}
        </div>
        <div class="mentor-msg-body">${formattedReply}</div>
      `;
      chatList.appendChild(aiDiv);
      chatList.scrollTop = chatList.scrollHeight;

      // Record AI turn in history
      this.mentorChatHistory.push({ role: 'model', text: rawReply });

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
          <strong class="mentor-msg-author">Thầy Cú Mèo (Cố Vấn Học Đường)</strong>
        </div>
        <div class="mentor-msg-body">Kết nối đến máy chủ cố vấn đang chập chờn một chút. Em thử gửi lại câu hỏi sau vài giây nhé!</div>
      `;
      chatList.appendChild(errDiv);
      chatList.scrollTop = chatList.scrollHeight;
    } finally {
      this._isMentorSending = false;
      if (sendBtn) sendBtn.disabled = false;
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
            <div class="dtu-stat-val">#=482</div>
            <div class="dtu-stat-lbl">QS World 2026</div>
          </div>
          <div class="dtu-stat-item">
            <div class="dtu-stat-val">11/11/94</div>
            <div class="dtu-stat-lbl">Ngày Thành Lập</div>
          </div>
          <div class="dtu-stat-item">
            <div class="dtu-stat-val">07/10/24</div>
            <div class="dtu-stat-lbl">QĐ 1115/QĐ-TTg</div>
          </div>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">🌟 Bước Ngoặt Lịch Sử Thành "Đại Học Duy Tân"</span>
            <span class="dtu-card-badge">07/10/2024</span>
          </div>
          <p class="dtu-card-desc">Ngày 07/10/2024, Thủ tướng Chính phủ ban hành <strong>Quyết định số 1115/QĐ-TTg</strong> chuyển đổi mô hình từ <em>"Trường Đại học Duy Tân"</em> thành <strong>"Đại học Duy Tân"</strong> — trở thành cơ sở giáo dục đại học ngoài công lập <strong>ĐẦU TIÊN</strong> tại Việt Nam hoạt động theo mô hình Đại học đa ngành, đa trường thành viên.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">🏛️ Cội Nguồn & Người Sáng Lập</span>
            <span class="dtu-card-badge">11/11/1994</span>
          </div>
          <p class="dtu-card-desc">Thành lập ngày <strong>11/11/1994</strong> theo <strong>Quyết định số 666/TTg</strong> của Thủ tướng Chính phủ (chuyển loại hình tư thục năm 2015), do <strong>NGƯT. Lê Công Cơ</strong> — Chủ tịch Hội đồng Quản trị kiêm Hiệu trưởng đầu tiên — sáng lập và dẫn dắt, là đại học tư thục đầu tiên tại miền Trung.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">🎯 Triết Lý Giáo Dục & Khẩu Hiệu Hành Động</span>
            <span class="dtu-card-badge">Chính Thức</span>
          </div>
          <p class="dtu-card-desc"><strong>Triết lý giáo dục:</strong> <em>"Nhân văn - Dân tộc - Dân chủ - Đổi mới - Sáng tạo"</em>.<br><strong>Khẩu hiệu cốt lõi:</strong> <em>"Tất cả vì quyền lợi học tập và việc làm của sinh viên"</em>.<br><strong>Phương châm:</strong> <em>"Bản lĩnh Việt Nam - Đổi mới, Sáng tạo, Vươn tới những tầm cao!"</em></p>
        </div>
      `;
    } else if (subTab === 'co_so') {
      box.innerHTML = `
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">📍 Trụ Sở Chính</span>
            <span class="dtu-card-badge">254 Nguyễn Văn Linh</span>
          </div>
          <p class="dtu-card-desc">Tọa lạc tại <strong>254 Nguyễn Văn Linh, Q. Thanh Khê, TP. Đà Nẵng</strong> — trục đường trung tâm nối Sân bay Quốc tế Đà Nẵng tới Cầu Rồng. Nơi đặt khối điều hành, thư viện, giảng đường và hội trường hội nghị khoa học quốc tế.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">💻 Cơ Sở Công Nghệ Cao & CNTT</span>
            <span class="dtu-card-badge">03 Quang Trung</span>
          </div>
          <p class="dtu-card-desc">Tại <strong>Số 03 Quang Trung, Q. Hải Châu, TP. Đà Nẵng</strong> — trung tâm học tập và nghiên cứu của khối Công nghệ Thông tin, Trí tuệ Nhân tạo (AI), An toàn Thông tin và các chương trình tiên tiến chuẩn quốc tế.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">🏢 Cơ Sở Trung Tâm Hải Châu & Thanh Khê</span>
            <span class="dtu-card-badge">137 NVL & 209 Phan Thanh</span>
          </div>
          <p class="dtu-card-desc">Gồm cơ sở <strong>137 Nguyễn Văn Linh (Q. Hải Châu)</strong> và <strong>209 Phan Thanh (Q. Thanh Khê)</strong> — không gian đào tạo truyền thống năng động của khối Kinh tế, Ngoại ngữ và Khoa học Xã hội & Nhân văn.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">🌿 Cơ Sở Hòa Khánh Nam & MedSIM</span>
            <span class="dtu-card-badge">Q. Liên Chiểu</span>
          </div>
          <p class="dtu-card-desc">Khuôn viên quy mô lớn tại <strong>Hòa Khánh Nam, Q. Liên Chiểu, TP. Đà Nẵng</strong> — phục vụ đào tạo thực hành kỹ thuật, kiến trúc, thể thao và đặc biệt là <strong>Trung tâm Mô phỏng Y khoa MedSIM</strong> hiện đại.</p>
        </div>
      `;
    } else if (subTab === 'bang_vang') {
      box.innerHTML = `
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">🏆 QS World University Rankings 2026</span>
            <span class="dtu-card-badge">Hạng #=482 Thế Giới</span>
          </div>
          <p class="dtu-card-desc">Đại học Duy Tân xuất sắc tăng 13 bậc từ hạng <strong>#=495 (QS 2025)</strong> lên vị trí <strong>#=482 thế giới (QS 2026)</strong>, vững vàng trong <strong>Top 500 đại học hàng đầu thế giới</strong> và ghi dấu ấn mạnh ở nhiều lĩnh vực trên bảng xếp hạng THE & QS theo ngành.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">🇺🇸 7 Chương Trình Đạt Kiểm Định ABET (Hoa Kỳ)</span>
            <span class="dtu-card-badge">Tiêu Chuẩn Vàng Mỹ</span>
          </div>
          <p class="dtu-card-desc">Đại học Duy Tân sở hữu <strong>7 chương trình</strong> đạt kiểm định ABET uy tín của Mỹ: <strong>Kỹ thuật Phần mềm</strong>, <strong>Kỹ thuật Điện – Điện tử</strong>, <strong>Kỹ thuật Mạng</strong>, <strong>Hệ thống Thông tin Quản lý</strong>, <strong>Công nghệ Thực phẩm</strong>, <strong>Công nghệ Kỹ thuật Xây dựng</strong> và <strong>Kỹ thuật Điều khiển & Tự động hóa</strong>.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">🌐 Kiểm Định Quốc Tế UNWTO.TedQual</span>
            <span class="dtu-card-badge">Liên Hợp Quốc</span>
          </div>
          <p class="dtu-card-desc">Các chương trình đào tạo Du lịch – Khách sạn quốc tế của DTU được Tổ chức Du lịch Thế giới thuộc Liên Hợp Quốc (UNWTO) cấp chứng nhận kiểm định chất lượng <strong>UNWTO.TedQual</strong>.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">🤝 Hợp Tác Chuyển Giao Giáo Trình Mỹ</span>
            <span class="dtu-card-badge">CMU • PSU • CSU</span>
          </div>
          <p class="dtu-card-desc">Chiến lược <em>"Đứng trên vai người khổng lồ"</em>: hợp tác chuyển giao chương trình chuẩn Mỹ cùng <strong>Carnegie Mellon (CMU)</strong> về CNTT, <strong>Penn State (PSU)</strong> về Kinh tế & Du lịch, và <strong>CSU / Cal Poly</strong> về Xây dựng & Kiến trúc.</p>
        </div>
      `;
    } else if (subTab === 'sau_truong') {
      box.innerHTML = `
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">1. Trường Khoa học Máy tính & Trí tuệ Nhân tạo</span>
            <span class="dtu-card-badge">SCA</span>
          </div>
          <p class="dtu-card-desc">Đào tạo Kỹ thuật Phần mềm, Khoa học Máy tính, Trí tuệ Nhân tạo (AI), An toàn Thông tin & Mạng máy tính. Hợp tác chuyển giao chương trình chuẩn Mỹ với <strong>Carnegie Mellon University (CMU)</strong>.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">2. Trường Công nghệ & Kỹ thuật</span>
            <span class="dtu-card-badge">SET</span>
          </div>
          <p class="dtu-card-desc">Đào tạo Kỹ thuật Xây dựng, Kiến trúc, Điện – Điện tử, Điều khiển & Tự động hóa, Cơ điện tử, Kỹ thuật Ô tô và Công nghệ Thực phẩm. Hợp tác học thuật cùng <strong>CSU / Cal Poly & Purdue University</strong>.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">3. Trường Kinh tế & Kinh doanh</span>
            <span class="dtu-card-badge">CBE / SBE</span>
          </div>
          <p class="dtu-card-desc">Đào tạo Quản trị Kinh doanh, Tài chính – Ngân hàng, Kế toán, Marketing, Thương mại Điện tử và Logistics – Chuỗi cung ứng. Hợp tác chương trình tiên tiến với <strong>Pennsylvania State University (PSU)</strong>.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">4. Trường Du lịch</span>
            <span class="dtu-card-badge">HTi / HTTS</span>
          </div>
          <p class="dtu-card-desc">Đào tạo Quản trị Khách sạn, Quản trị Nhà hàng & Dịch vụ Ăn uống, Quản trị Dịch vụ Du lịch & Lữ hành với chuẩn kiểm định quốc tế <strong>UNWTO.TedQual</strong> của Liên Hợp Quốc.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">5. Trường Y Dược</span>
            <span class="dtu-card-badge">CMP / UMP</span>
          </div>
          <p class="dtu-card-desc">Đào tạo Bác sĩ Đa khoa, Bác sĩ Răng – Hàm – Mặt, Dược học và Điều dưỡng; thực hành tiền lâm sàng tại <strong>Trung tâm Mô phỏng Y khoa MedSIM</strong> gắn với hệ thống bệnh viện thực hành.</p>
        </div>
        <div class="dtu-card">
          <div class="dtu-card-header">
            <span class="dtu-card-title">6. Trường Ngôn ngữ - Xã hội Nhân văn</span>
            <span class="dtu-card-badge">SLH / FLSH</span>
          </div>
          <p class="dtu-card-desc">Đào tạo Ngôn ngữ Anh, Trung, Nhật, Hàn, Quan hệ Quốc tế, Luật Kinh tế và Truyền thông Đa phương tiện — kết hợp <strong>Khoa Đào tạo Quốc tế</strong> mở rộng lộ trình du học tại chỗ & chuyển tiếp 2+2.</p>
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
      if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) return;

      if (this.isRaftOrSkiSpace() && this.raftGame) {
        const role = this.raftGame.myRole || this.selectedRaftRole || 'solo';
        if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
          if (role === 'right') {
            if (!e.repeat) this.showToast('👉 Bạn giữ MÁI CHÈO PHẢI — chỉ ấn phím [D] hoặc [→]!', 2000);
            return;
          }
          this._paddleKeyHeldRight = false;
          this.raftGame.setInput('left', true);
          if (!e.repeat && !this._paddleKeyHeldLeft) {
            this._paddleKeyHeldLeft = true;
            this.raftGame.paddle('left');
          }
          return;
        }
        if (e.code === 'KeyD' || e.code === 'ArrowRight') {
          if (role === 'left') {
            if (!e.repeat) this.showToast('👈 Bạn giữ MÁI CHÈO TRÁI — chỉ ấn phím [A] hoặc [←]!', 2000);
            return;
          }
          this._paddleKeyHeldLeft = false;
          this.raftGame.setInput('right', true);
          if (!e.repeat && !this._paddleKeyHeldRight) {
            this._paddleKeyHeldRight = true;
            this.raftGame.paddle('right');
          }
          return;
        }
        // Wave Hop / Snowboard Jump ([W] / [ArrowUp]) on ALL Raft & Ski maps!
        if (e.code === 'KeyW' || e.code === 'ArrowUp') {
          e.preventDefault();
          if (!e.repeat) this.raftGame.jump();
          return;
        }
        // Manual Nitro activation ([Space]) on Snowboard map only (Boat maps have no Turbo)
        if (e.code === 'Space') {
          e.preventDefault();
          if (!e.repeat && this.raftGame.isSlideMap) this.raftGame.triggerTurbo();
          return;
        }
        // Snowboard Crouch ([S] / [ArrowDown])
        if (this.raftGame.isSlideMap && (e.code === 'KeyS' || e.code === 'ArrowDown')) {
          e.preventDefault();
          this.raftGame.setInput('crouch', true);
          return;
        }
        // Ignore unused keys in Raft/Ski Race
        if (['KeyS', 'ArrowDown', 'KeyQ', 'KeyE', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
          return;
        }
      }

      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          this.keys.forward = true;
          this.clickTarget = null;
          this.clickPath = [];
          this.pendingSitSpot = null;
          if (this.isFishing || (this.myPlayer && this.myPlayer.rodGroup)) this.stopFishing();
          break;
        case 'KeyS':
        case 'ArrowDown':
          this.keys.backward = true;
          this.clickTarget = null;
          this.clickPath = [];
          this.pendingSitSpot = null;
          if (this.isFishing || (this.myPlayer && this.myPlayer.rodGroup)) this.stopFishing();
          break;
        case 'KeyA':
        case 'ArrowLeft':
          this.keys.left = true;
          this.clickTarget = null;
          this.clickPath = [];
          this.pendingSitSpot = null;
          if (this.isFishing || (this.myPlayer && this.myPlayer.rodGroup)) this.stopFishing();
          break;
        case 'KeyD':
        case 'ArrowRight':
          this.keys.right = true;
          this.clickTarget = null;
          this.clickPath = [];
          this.pendingSitSpot = null;
          if (this.isFishing || (this.myPlayer && this.myPlayer.rodGroup)) this.stopFishing();
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          this.keys.shift = true;
          break;
        case 'Space':
          // Bomb Arena: Place Bomb cleanly on Space press!
          if (this.getActiveGameSpace() === 'bomb_arena' && this.bombGame) {
            e.preventDefault();
            if (!e.repeat) {
              this.bombGame.placeBomb(this.bombGame.playerState);
            }
            return;
          }
          // Sky Parkour: Pro Jump Buffer + Double Jump!
          if (this.getActiveGameSpace() === 'tower_parkour' && this.parkourGame) {
            e.preventDefault();
            if (!e.repeat && !this._spaceKeyHeld) {
              this._spaceKeyHeld = true;
              this.parkourGame.onJumpPressed();
            }
            return;
          }
          // Khi câu cá: chỉ nhận từng lần nhấn mới (!e.repeat = ấn ấn Space), bỏ qua auto-repeat khi giữ lì, không phạt thua oan!
          if ((this.currentRoom === 'island' && (this.isFishing || this.nearPond)) ||
              (this.getActiveGameSpace() === 'fishing_tournament' && (this.isFishing || (this.fishingTourney && this.myPlayer && this.fishingTourney.canPlayerFishAt(this.myPlayer.group.position))))) {
            e.preventDefault();
            if (!e.repeat) {
              this._spaceKeyHeld = true;
              this._spacePressTime = performance.now();
              this.handleFishingAction();
            }
            break;
          }

          if (e.repeat || this._spaceKeyHeld) {
            e.preventDefault();
            return;
          }
          this._spaceKeyHeld = true;
          this._spacePressTime = performance.now();

          e.preventDefault();
          this.triggerJump();
          break;
        case 'Enter':
          if (this.currentRoom === 'island') {
            if (this.nearRaftPortal) {
              this.enterRaftRealm();
              break;
            } else if (this.nearParkourPortal) {
              this.enterParkourRealm();
              break;
            }
          }
          break;
        case 'KeyE':
          if (this.getActiveGameSpace() === 'bomb_arena' && this.bombGame && !e.repeat) {
            e.preventDefault();
            this.bombGame.triggerTeleport(this.bombGame.playerState);
          }
          break;
        case 'KeyT':
          if (this.currentRoom === 'study' && !e.repeat) {
            this.toggleSmartTV();
          }
          break;
        case 'Escape': {
          const pm = document.getElementById('game-portal-select-modal');
          if (pm && pm.style.display === 'flex') {
            pm.style.display = 'none';
            this._portalModalDismissCooldown = Date.now() + 5000;
            break;
          }
          break;
        }
        // Keyboard sit shortcut (F): sit on nearby chair/sofa/bench/swing or cross-legged on the ground, or stand up.
        // Bookshelves, boards, TV & NPC remain pure click-to-interact on 3D objects (no KeyE).
        case 'KeyF':
          if (e.repeat) break;
          if (this.currentRoom !== 'island' && this.currentRoom !== 'study') break;
          if (this.myPlayer && this.myPlayer.isSitting) {
            this.toggleSit();
          } else if (this.nearChair) {
            this.sitAtSpot(this.nearChair);
          } else {
            this.toggleSit();
          }
          break;
        case 'KeyR':
          if (this.getActiveGameSpace() === 'tower_parkour' && this.parkourGame) {
            if (this.parkourGame.isFinished && this.currentRoom !== 'party_random') {
              this.parkourGame.restart(this.myPlayer);
              this.cameraFollowPlayer(true);
              this.sendNetworkMove(true);
            } else if (!this.parkourGame.isFinished && !this.parkourGame.isTimedOut) {
              this.parkourGame.quickReset(this.myPlayer);
            }
          }
          break;
        case 'Digit1': case 'Numpad1': if (!e.repeat) this.sendEmote('❤️'); break;
        case 'Digit2': case 'Numpad2': if (!e.repeat) this.sendEmote('👋'); break;
        case 'Digit3': case 'Numpad3': if (!e.repeat) this.sendEmote('☕'); break;
        case 'Digit4': case 'Numpad4': if (!e.repeat) this.sendEmote('💤'); break;
        case 'Digit5': case 'Numpad5': if (!e.repeat) this.sendEmote('🎵'); break;
        case 'Digit6': case 'Numpad6': if (!e.repeat) this.sendEmote('🌸'); break;
      }
    });

    window.addEventListener('keyup', (e) => {
      // Reset raft paddle & continuous steer flags
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        this._paddleKeyHeldLeft = false;
        if (this.raftGame) this.raftGame.setInput('left', false);
      }
      if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        this._paddleKeyHeldRight = false;
        if (this.raftGame) this.raftGame.setInput('right', false);
      }
      if (this.isRaftOrSkiSpace() && this.raftGame && this.raftGame.isSlideMap && (e.code === 'KeyS' || e.code === 'ArrowDown')) {
        this.raftGame.setInput('crouch', false);
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this._paddleKeyHeldSpace = false;
      }
      if (e.code === 'Space') {
        this._paddleKeyHeldSpace = false;
        this._spaceKeyHeld = false;

        if (this.getActiveGameSpace() === 'tower_parkour' && this.parkourGame) {
          this.parkourGame.onJumpReleased();
        }
      }

      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp': this.keys.forward = false; break;
        case 'KeyS':
        case 'ArrowDown': this.keys.backward = false; break;
        case 'KeyA':
        case 'ArrowLeft': this.keys.left = false; break;
        case 'KeyD':
        case 'ArrowRight': this.keys.right = false; break;
        case 'ShiftLeft':
        case 'ShiftRight': this.keys.shift = false; break;
      }
    });

    window.addEventListener('blur', () => {
      this._spaceKeyHeld = false;
      this._paddleKeyHeldLeft = false;
      this._paddleKeyHeldRight = false;
      this._paddleKeyHeldSpace = false;
      this.keys.forward = false;
      this.keys.backward = false;
      this.keys.left = false;
      this.keys.right = false;
      this.keys.shift = false;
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
        if (e.buttons & 1 || e.buttons & 2) {
          this._userCamDragCooldown = 2.4;
          if (this.getActiveGameSpace() === 'tower_parkour' && this.parkourGame) {
            this.parkourGame.onUserCameraDrag();
          }
        }
      }
      if (this.world && this.myPlayer && (this.currentRoom === 'study' || this.currentRoom === 'island')) {
        const mouseX = (e.clientX / window.innerWidth) * 2 - 1;
        const mouseY = -(e.clientY / window.innerHeight) * 2 + 1;
        this.raycaster.setFromCamera({ x: mouseX, y: mouseY }, this.camera);
        let canInteract = false;

        if (this.currentRoom === 'study') {
          // Smart TV & Remote: ALWAYS hoverable/clickable from ANY distance!
          const tvAlways = [
            ...(this.world.studyTVGroup ? this.world.studyTVGroup.children : [this.world.studyTVScreenMesh]),
            ...(this.world.studyTVRemoteGroup ? this.world.studyTVRemoteGroup.children : [this.world.studyTVRemoteMesh])
          ].filter(Boolean);
          if (tvAlways.length > 0 && this.raycaster.intersectObjects(tvAlways, true).length > 0) {
            canInteract = true;
          }

          // Bookshelves, Boards, NPC, Chairs: ONLY hoverable/clickable within comfortable range!
          if (!canInteract) {
            const rangeChecks = [
              { objs: this.world.studyChairs, maxH: 4.8, maxV: 2.2 },
              { objs: this.world.studyNPCMeshes, maxH: 5.5, maxV: 2.6 },
              { objs: this.world.studyBookshelves, maxH: 5.5, maxV: 2.6 },
              { objs: this.world.studyCorkboardMeshes, maxH: 6.0, maxV: 3.4 },
              { objs: this.world.studyLeaderboardMeshes, maxH: 6.0, maxV: 3.4 }
            ];
            for (const chk of rangeChecks) {
              if (!chk.objs || chk.objs.length === 0) continue;
              const hits = this.raycaster.intersectObjects(chk.objs, true);
              if (hits.length > 0 && this.isWithinInteractRange(hits[0].point, chk.maxH, chk.maxV)) {
                canInteract = true;
                break;
              }
            }
          }
        } else if (this.currentRoom === 'island') {
          const portalObjs = this.world.raftPortalGroup ? this.world.raftPortalGroup.children : [];
          if (portalObjs.length > 0) {
            const pHits = this.raycaster.intersectObjects(portalObjs, true);
            if (pHits.length > 0 && this.isWithinInteractRange(pHits[0].point, 9.0, 6.0)) {
              canInteract = true;
            }
          }
          if (!canInteract && this.world.islandSitMeshes && this.world.islandSitMeshes.length > 0) {
            const sHits = this.raycaster.intersectObjects(this.world.islandSitMeshes, true);
            if (sHits.length > 0 && this.isWithinInteractRange(sHits[0].point, 5.5, 3.0)) {
              canInteract = true;
            }
          }
        }
        this.renderer.domElement.style.cursor = canInteract ? 'pointer' : 'default';
      }
    });

    this.renderer.domElement.addEventListener('pointerup', (e) => {
      if (isDragging || e.button !== 0) return;
      this.handleClickToMove(e.clientX, e.clientY);
    });

    this.setupHUDControls();
  }

  isWithinInteractRange(worldPoint, maxHoriz = 5.5, maxVert = 2.8) {
    if (!this.myPlayer || !worldPoint) return false;
    const p = this.myPlayer.group.position;
    const horiz = Math.hypot(p.x - worldPoint.x, p.z - worldPoint.z);
    const vert = Math.abs((p.y + 0.9) - worldPoint.y);
    return horiz <= maxHoriz && vert <= maxVert;
  }

  handleClickToMove(clientX, clientY) {
    if (!this.myPlayer) return;
    if (this.isFishing) this.stopFishing();

    this.mouse.x = (clientX / window.innerWidth) * 2 - 1;
    this.mouse.y = -(clientY / window.innerHeight) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);

    // 0. In Island Room: Check clicking directly onto Portals (within 9m) -> Mở bảng chọn game!
    if (this.currentRoom === 'island' && this.world) {
      let hitPortal = null;
      if (this.world.raftPortalGroup) {
        const raftHits = this.raycaster.intersectObjects(this.world.raftPortalGroup.children, true);
        if (raftHits.length > 0 && this.isWithinInteractRange(raftHits[0].point, 9.0, 6.0)) hitPortal = 'raft';
      }
      if (this.world.parkourPortalGroup) {
        const parkourHits = this.raycaster.intersectObjects(this.world.parkourPortalGroup.children, true);
        if (parkourHits.length > 0 && this.isWithinInteractRange(parkourHits[0].point, 9.0, 6.0)) hitPortal = 'parkour';
      }
      if (hitPortal) {
        const portalModal = document.getElementById('game-portal-select-modal');
        if (portalModal) {
          portalModal.style.display = 'flex';
          this._portalModalDismissCooldown = 0;
          const raftCard = document.getElementById('card-choice-raft');
          const parkourCard = document.getElementById('card-choice-parkour');
          if (raftCard && parkourCard) {
            if (hitPortal === 'raft') {
              raftCard.classList.add('portal-card-active');
              parkourCard.classList.remove('portal-card-active');
            } else {
              parkourCard.classList.add('portal-card-active');
              raftCard.classList.remove('portal-card-active');
            }
          }
        }
        return;
      }
    }

    // 1. In Island Room: Check interactive sit meshes (Campfire logs, Swing) within comfortable 5.5m range!
    if (this.currentRoom === 'island' && this.world && this.world.islandSitMeshes && this.world.islandSitMeshes.length > 0) {
      const sitHits = this.raycaster.intersectObjects(this.world.islandSitMeshes, true);
      if (sitHits.length > 0 && this.isWithinInteractRange(sitHits[0].point, 5.5, 3.0)) {
        let hitObj = sitHits[0].object;
        while (hitObj && (!hitObj.userData || !hitObj.userData.spot) && hitObj.parent) {
          hitObj = hitObj.parent;
        }
        if (hitObj && hitObj.userData && hitObj.userData.spot) {
          this.sitAtSpot(hitObj.userData.spot);
          return;
        }
      }
    }

    // In Study Room: TV & Remote work from ANY distance; bookshelves, boards, NPC & chairs require comfortable range!
    if (this.currentRoom === 'study' && this.world) {
      // 1. Click 3D Remote on Table A (ANY distance)
      const remoteTargets = (this.world.studyTVRemoteGroup ? this.world.studyTVRemoteGroup.children : [this.world.studyTVRemoteMesh]).filter(Boolean);
      if (remoteTargets.length > 0) {
        const remoteHits = this.raycaster.intersectObjects(remoteTargets, true);
        if (remoteHits.length > 0) {
          this.toggleSmartTV();
          return;
        }
      }

      // 2. Click directly on 3D Smart TV on wall (ANY distance!)
      const tvTargets = (this.world.studyTVGroup ? this.world.studyTVGroup.children : [this.world.studyTVScreenMesh]).filter(Boolean);
      const tvHits = this.raycaster.intersectObjects(tvTargets, true);
      if (tvHits.length > 0) {
        this.toggleSmartTV();
        return;
      }

      // 3. Click chair in study room to sit down (only within 4.8m!)
      if (this.world.studyChairs && this.world.studyChairs.length > 0) {
        const chairHits = this.raycaster.intersectObjects(this.world.studyChairs, true);
        if (chairHits.length > 0 && this.isWithinInteractRange(chairHits[0].point, 4.8, 2.2)) {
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

      // 4. Click Teacher NPC (Thầy Cú Mèo) -> within 5.5m!
      if (this.world.studyNPCMeshes && this.world.studyNPCMeshes.length > 0) {
        const npcHits = this.raycaster.intersectObjects(this.world.studyNPCMeshes, true);
        if (npcHits.length > 0 && this.isWithinInteractRange(npcHits[0].point, 5.5, 2.6)) {
          this.nearNPC = {
            name: 'Thầy Cú Mèo',
            role: 'Cố vấn học tập AI, Đố vui dân gian & Đố mẹo thông thái',
            emoji: '🦉'
          };
          this.openNPCModal();
          return;
        }
      }

      // 5. Click Corkboard on back wall (Shared Todo List) -> within 6.0m!
      if (this.world.studyCorkboardMeshes && this.world.studyCorkboardMeshes.length > 0) {
        const corkHits = this.raycaster.intersectObjects(this.world.studyCorkboardMeshes, true);
        if (corkHits.length > 0 && this.isWithinInteractRange(corkHits[0].point, 6.0, 3.4)) {
          this.toggleTodoModal();
          return;
        }
      }

      // 6. Click Leaderboard Plaque on back wall (Study Points & Streaks) -> within 6.0m!
      if (this.world.studyLeaderboardMeshes && this.world.studyLeaderboardMeshes.length > 0) {
        const lbHits = this.raycaster.intersectObjects(this.world.studyLeaderboardMeshes, true);
        if (lbHits.length > 0 && this.isWithinInteractRange(lbHits[0].point, 6.0, 3.4)) {
          this.toggleLeaderboardModal();
          return;
        }
      }

      // 7. Click Library Bookshelves (downstairs or upstairs loft) -> within 5.5m & matching floor!
      if (this.world.studyBookshelves && this.world.studyBookshelves.length > 0) {
        const bsHits = this.raycaster.intersectObjects(this.world.studyBookshelves, true);
        if (bsHits.length > 0 && this.isWithinInteractRange(bsHits[0].point, 5.5, 2.6)) {
          let obj = bsHits[0].object;
          while (obj && (!obj.userData || !obj.userData.shelfId) && obj.parent) {
            obj = obj.parent;
          }
          const uData = (obj && obj.userData) || {};
          if (uData.shelfId === 'flashcard') {
            this.toggleFlashcardModal();
          } else {
            this.openPoetryModal(uData.category || 'all');
          }
          return;
        }
      }
    }

    let targets = [];
    if (this.currentRoom === 'island') {
      targets = [
        this.world.grassMesh,
        this.world.shoreMesh,
        this.world.dockMesh,
        this.world.pierPlatformMesh
      ].filter(Boolean);
    } else if (this.currentRoom === 'study' && this.world.studyFloor) {
      targets = [this.world.studyFloor, ...(this.world.studyWalkableExtras || [])].filter(Boolean);
    } else if (this.getActiveGameSpace() === 'fishing_tournament' && this.fishingTourney) {
      targets = [...(this.fishingTourney.pierWalkables || [])].filter(Boolean);
    } else if (this.currentRoom === 'lounge' && this.world.loungeFloor) {
      targets = [this.world.loungeFloor];
    }

    const intersects = this.raycaster.intersectObjects(targets);

    if (intersects.length > 0) {
      this.pendingSitSpot = null;
      const point = intersects[0].point;
      if (this.currentRoom === 'island') {
        const maxR = (this.world && this.world.islandRadius ? this.world.islandRadius - 1.5 : 48.5);
        const dist = Math.hypot(point.x, point.z);
        if (dist < maxR + 4.0) {
          this.setClickDestination(point.x, point.z);
        }
      } else {
        this.setClickDestination(point.x, point.z);
      }
    }
  }

  // =========================================================================
  // SMART A* OBSTACLE-AVOIDING CLICK-TO-MOVE PATHFINDER (Island & Library!)
  // Automatically routes around tables, pond, campfire, fireplace, sofa, etc.
  // =========================================================================
  setClickDestination(goalX, goalZ) {
    if (!this.myPlayer) return;
    if (this.myPlayer.isSitting) {
      this.standUp();
    }
    const curPos = this.myPlayer.group.position;
    const path = this.computeClickPath(curPos.x, curPos.z, goalX, goalZ);
    if (!path || path.length === 0) return;

    this.clickPath = path;
    const finalPt = path[path.length - 1];
    this.clickTarget = new THREE.Vector3(finalPt.x, 0, finalPt.z);
    this._clickStuckTimer = 0;
    if (this.world) {
      let targetFloorY = 0;
      if (this.currentRoom === 'study') {
        targetFloorY = this.getStudyFloorHeight(finalPt.x, finalPt.z, curPos.y);
      } else if (this.currentRoom === 'island') {
        targetFloorY = this.getIslandFloorHeight(finalPt.x, finalPt.z);
      }
      this.world.showClickTarget(finalPt.x, finalPt.z, targetFloorY);
    }
  }

  computeClickPath(startX, startZ, goalX, goalZ) {
    const room = this.currentRoom;
    const isBlocked = (x, z) => {
      if (room === 'island') return this.checkIslandCollision(x, z, 0.34);
      if (room === 'study') return this.checkStudyCollision(x, z, 0.28);
      return false;
    };

    // Fast line-of-sight helper
    const hasClearLine = (x1, z1, x2, z2) => {
      const d = Math.hypot(x2 - x1, z2 - z1);
      const steps = Math.max(2, Math.ceil(d / 0.42));
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        if (isBlocked(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t)) return false;
      }
      return true;
    };

    // Snap goal to nearest walkable spot if user clicked inside an obstacle (e.g. pond/table/sofa)
    let tx = goalX, tz = goalZ;
    if (isBlocked(tx, tz)) {
      let found = false;
      for (let r = 0.6; r <= 7.5 && !found; r += 0.6) {
        for (let a = 0; a < 16; a++) {
          const ang = (a / 16) * Math.PI * 2;
          const cx = goalX + Math.cos(ang) * r;
          const cz = goalZ + Math.sin(ang) * r;
          if (!isBlocked(cx, cz)) {
            tx = cx; tz = cz; found = true; break;
          }
        }
      }
      if (!found) return [];
    }

    // If direct straight line is completely clear, go straight!
    if (hasClearLine(startX, startZ, tx, tz)) {
      return [{ x: tx, z: tz }];
    }

    // 8-direction Grid A* Search
    const cell = (room === 'study') ? 0.68 : 1.40;
    const halfW = (room === 'study') ? 15.6 : 64.5;
    const halfH = (room === 'study') ? 11.6 : 64.5;
    const cols = Math.ceil((halfW * 2) / cell);
    const rows = Math.ceil((halfH * 2) / cell);

    const toGrid = (x, z) => ({
      gx: Math.max(0, Math.min(cols - 1, Math.floor((x + halfW) / cell))),
      gz: Math.max(0, Math.min(rows - 1, Math.floor((z + halfH) / cell)))
    });
    const toWorld = (gx, gz) => ({
      x: -halfW + (gx + 0.5) * cell,
      z: -halfH + (gz + 0.5) * cell
    });
    const key = (gx, gz) => gz * cols + gx;

    const s = toGrid(startX, startZ);
    const g = toGrid(tx, tz);
    if (s.gx === g.gx && s.gz === g.gz) return [{ x: tx, z: tz }];

    const open = [{ gx: s.gx, gz: s.gz, gCost: 0, fCost: Math.hypot(g.gx - s.gx, g.gz - s.gz) }];
    const gScore = new Map([[key(s.gx, s.gz), 0]]);
    const cameFrom = new Map();
    const closed = new Set();
    const blockedCache = new Map();

    const cellBlocked = (gx, gz) => {
      if (gx < 0 || gx >= cols || gz < 0 || gz >= rows) return true;
      if (gx === s.gx && gz === s.gz) return false;
      if (gx === g.gx && gz === g.gz) return false;
      const k = key(gx, gz);
      if (blockedCache.has(k)) return blockedCache.get(k);
      const wp = toWorld(gx, gz);
      const b = isBlocked(wp.x, wp.z);
      blockedCache.set(k, b);
      return b;
    };

    const dirs = [
      [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
      [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]
    ];

    let iter = 0;
    let bestNode = open[0];
    let bestH = bestNode.fCost;
    let reached = false;

    while (open.length > 0 && iter < 1800) {
      iter++;
      let minIdx = 0;
      for (let i = 1; i < open.length; i++) {
        if (open[i].fCost < open[minIdx].fCost) minIdx = i;
      }
      const cur = open.splice(minIdx, 1)[0];
      const ck = key(cur.gx, cur.gz);
      if (closed.has(ck)) continue;
      closed.add(ck);

      const hCur = Math.hypot(g.gx - cur.gx, g.gz - cur.gz);
      if (hCur < bestH) { bestH = hCur; bestNode = cur; }
      if (cur.gx === g.gx && cur.gz === g.gz) {
        bestNode = cur;
        reached = true;
        break;
      }

      for (const [dx, dz, stepCost] of dirs) {
        const nx = cur.gx + dx;
        const nz = cur.gz + dz;
        const nk = key(nx, nz);
        if (closed.has(nk) || cellBlocked(nx, nz)) continue;
        // Prevent corner cutting on diagonal moves
        if (dx !== 0 && dz !== 0 && (cellBlocked(cur.gx + dx, cur.gz) || cellBlocked(cur.gx, cur.gz + dz))) continue;

        const ng = cur.gCost + stepCost;
        if (!gScore.has(nk) || ng < gScore.get(nk)) {
          gScore.set(nk, ng);
          cameFrom.set(nk, { gx: cur.gx, gz: cur.gz });
          open.push({ gx: nx, gz: nz, gCost: ng, fCost: ng + Math.hypot(g.gx - nx, g.gz - nz) });
        }
      }
    }

    // Reconstruct raw grid path
    const rawPts = [];
    let trace = bestNode;
    while (trace && !(trace.gx === s.gx && trace.gz === s.gz)) {
      rawPts.push(toWorld(trace.gx, trace.gz));
      trace = cameFrom.get(key(trace.gx, trace.gz));
    }
    rawPts.reverse();
    if (reached && rawPts.length > 0) {
      rawPts[rawPts.length - 1] = { x: tx, z: tz };
    }
    if (rawPts.length === 0) return [{ x: tx, z: tz }];

    // String-Pulling / Line-of-Sight Path Smoothing!
    const smoothed = [];
    let anchorX = startX, anchorZ = startZ;
    let idx = 0;
    while (idx < rawPts.length) {
      let furthest = idx;
      for (let j = rawPts.length - 1; j > idx; j--) {
        if (hasClearLine(anchorX, anchorZ, rawPts[j].x, rawPts[j].z)) {
          furthest = j;
          break;
        }
      }
      smoothed.push(rawPts[furthest]);
      anchorX = rawPts[furthest].x;
      anchorZ = rawPts[furthest].z;
      idx = furthest + 1;
    }
    return smoothed;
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
      } else {
        cozyAudio.playJump();
      }
      if (this.socket) {
        this.socket.emit('player-jump');
      }
      if (this.myPlayer.isSitting) {
        this.standUp();
      }
    }
  }

  toggleSit() {
    if (!this.myPlayer) return;
    if (this.currentRoom !== 'island' && this.currentRoom !== 'study') return;
    if (this.isFishing) this.stopFishing();
    this.myPlayer.isSitting = !this.myPlayer.isSitting;
    if (this.myPlayer.isSitting) {
      this.clickTarget = null;
      this.myPlayer.isMoving = false;

      // Find nearest sit spot in current room (checking BOTH horizontal distance AND floor level!)
      let nearestSpot = null;
      let minDist = (this.currentRoom === 'island') ? 3.2 : 2.4;
      const myCurY = this.myPlayer.group.position.y || 0;
      if (this.world && this.world.sitSpots) {
        for (const spot of this.world.sitSpots) {
          if (spot.room && spot.room !== this.currentRoom) continue;
          if (!spot.room && this.currentRoom !== 'island') continue;
          const spotFloor = spot.floorY !== undefined ? spot.floorY : (spot.y > 2.0 ? 3.6 : 0);
          if (Math.abs(myCurY - spotFloor) > 1.4) continue;
          const dist = Math.hypot(this.myPlayer.group.position.x - spot.x, this.myPlayer.group.position.z - spot.z);
          if (dist < minDist) {
            minDist = dist;
            nearestSpot = spot;
          }
        }
      }

      if (nearestSpot) {
        this.sitAtSpot(nearestSpot);
        return;
      } else {
        const curFloorY = (this.currentRoom === 'island')
          ? this.getIslandFloorHeight(this.myPlayer.group.position.x, this.myPlayer.group.position.z)
          : (this.myPlayer.floorY || 0);
        this.myPlayer.floorY = curFloorY;
        this.myPlayer.sitY = curFloorY;
        this.myPlayer.group.position.y = curFloorY;
        this.myPlayer.isAtDesk = false;
        this.myPlayer.isTyping = false;
        this.myPlayer.sitStyle = 'cross_legged';
        this.myPlayer.sitType = 'ground';
      }
    } else {
      const prevSpot = this.myPlayer.sitSpot;
      const wasOnChair = (this.myPlayer.sitStyle === 'chair' || this.myPlayer.sitStyle === 'sofa' || this.myPlayer.sitStyle === 'barstool' || this.myPlayer.sitStyle === 'bench' || this.myPlayer.sitStyle === 'dock' || this.myPlayer.sitStyle === 'swing' || (this.myPlayer.sitY && this.myPlayer.sitY > 0.25));
      const wasAtDesk = this.myPlayer.isAtDesk;
      const wasBackStep = !!(prevSpot && prevSpot.stepBackOnStand);
      const wasSwing = prevSpot && prevSpot.isSwing;
      const wasCampfire = prevSpot && (prevSpot.isCampfireBench || (prevSpot.id && prevSpot.id.startsWith('fire-bench')));
      const standFloorY = (prevSpot && prevSpot.floorY !== undefined)
        ? prevSpot.floorY
        : (this.myPlayer.floorY || 0);

      this.myPlayer.sitY = 0;
      this.myPlayer.floorY = standFloorY;
      this.myPlayer.isAtDesk = false;
      this.myPlayer.isTyping = false;
      this.myPlayer.sitStyle = null;
      this.myPlayer.sitType = null;
      this.myPlayer.swingAngle = 0;
      this.myPlayer._campfireSlot = undefined;
      if (this.world) {
        this.world.isPlayerOnSwing = false;
        this.world.isPlayerOnSwing1 = false;
        this.world.isPlayerOnSwing2 = false;
      }
      this.myPlayer.sitSpot = null;
      this.myPlayer.group.position.y = standFloorY;
      if (wasOnChair) {
        const rot = this.myPlayer.group.rotation.y;
        // Desk chairs & Cafe Barstools face inward toward table/counter -> step BACKWARD into open aisle!
        // Sofa & Swing face outward -> step FORWARD into open rug/ground!
        const stepDist = (prevSpot && prevSpot.standStepDist !== undefined)
          ? prevSpot.standStepDist
          : ((wasAtDesk || wasBackStep) ? -0.54 : (wasCampfire ? -0.65 : (wasSwing ? 0.70 : 0.52)));
        const candX = this.myPlayer.group.position.x + Math.sin(rot) * stepDist;
        const candZ = this.myPlayer.group.position.z + Math.cos(rot) * stepDist;
        if (this.currentRoom !== 'study' || !this.checkStudyCollision(candX, candZ)) {
          this.myPlayer.group.position.x = candX;
          this.myPlayer.group.position.z = candZ;
        }
      }
      // Leaving chair resets Library Focus Timer back to 00:00 (after saving accumulated focus time)
      if (this.pomoState === 'RUNNING' || this.pomoElapsedSec > 0) {
        this.resetPomodoro(true);
      }
    }
    this.sendNetworkMove();
    this.updateHUDControlsText();
  }

  standUp() {
    this.pendingSitSpot = null;
    this.clickTarget = null;
    if (!this.myPlayer || !this.myPlayer.isSitting) return;
    this.toggleSit();
  }

  removeRemotePlayer(id, name) {
    const p = this.remotePlayers.get(id);
    if (p) {
      p.destroy();
      this.clearRemoteFishingGear(p);
      this.remotePlayers.delete(id);
      this.updatePlayerCount();
      if (name) {
        const leaveMsg = this.currentRoom === 'tower_parkour'
          ? `${name} đã rời khỏi Tháp Parkour.`
          : this.currentRoom === 'island'
            ? `${name} đã rời đảo.`
            : `${name} đã rời khỏi khu vực.`;
        this.showToast(leaveMsg);
      }
    }
  }

  sitAtSpot(spot) {
    if (!this.myPlayer || !spot) return;
    if (this.currentRoom !== 'island' && this.currentRoom !== 'study') return;
    if (this.isFishing) this.stopFishing();

    let spotToUse = spot;
    const isCampfire = spot.isCampfireBench || (spot.id && spot.id.startsWith('fire-bench'));
    if (isCampfire) {
      const benchIdx = spot.benchIdx !== undefined ? spot.benchIdx : parseInt(spot.id.replace('fire-bench-', ''), 10);
      const otherOccupants = this.getCampfireBenchOccupants(benchIdx).filter(o => !o.isMe);
      if (otherOccupants.length >= 2) {
        this.showToast('Khúc gỗ này đã đủ 2 người ngồi rồi! 🔥');
        return;
      }
      const mySlot = (otherOccupants.length === 0) ? 0 : (otherOccupants[0].player._campfireSlot === 0 ? 1 : 0);
      const totalOccupants = otherOccupants.length + 1;
      const targetPos = this.getCampfireBenchSittingPosition(benchIdx, mySlot, totalOccupants);
      this.myPlayer._campfireSlot = mySlot;
      spotToUse = {
        ...spot,
        benchIdx,
        isCampfireBench: true,
        slot: mySlot,
        x: targetPos.x,
        y: targetPos.y,
        z: targetPos.z,
        rot: targetPos.rot
      };
    }

    const curPos = this.myPlayer.group.position;
    const spotFloorY = spotToUse.floorY !== undefined ? spotToUse.floorY : (spotToUse.y > 2.0 ? 3.6 : 0);
    if (this.currentRoom === 'study' && Math.abs((curPos.y || 0) - spotFloorY) > 1.5) {
      this.showToast(spotFloorY > 1.5
        ? '🪜 Hãy đi lên cầu thang gỗ gác lửng tầng 2 để ngồi ghế này nhé!'
        : '🪜 Hãy đi xuống cầu thang tầng 1 để ngồi ghế này nhé!', 2800);
      return;
    }
    const dist = Math.hypot(curPos.x - spotToUse.x, curPos.z - spotToUse.z);

    // If close enough (within 2.2m), snap and sit down immediately (clear prior swing/campfire seat first)
    if (dist <= 2.2) {
      if (this.world) {
        this.world.isPlayerOnSwing = false;
        this.world.isPlayerOnSwing1 = false;
        this.world.isPlayerOnSwing2 = false;
      }
      if (this.myPlayer) this.myPlayer._campfireSlot = null;
      this.applySitAtSpot(spotToUse);
    } else {
      // Stand up BEFORE setting pendingSitSpot so standUp() doesn't clear our new target!
      if (this.myPlayer.isSitting) this.standUp();
      this.pendingSitSpot = spotToUse;
      this.setClickDestination(spotToUse.x, spotToUse.z);
    }
  }

  applySitAtSpot(spotToUse) {
    if (!this.myPlayer || !spotToUse) return;
    this.clickTarget = null;
    this.pendingSitSpot = null;
    this.myPlayer.isMoving = false;
    this.myPlayer.isSitting = true;
    this.myPlayer.sitSpot = spotToUse;
    if (spotToUse.isSwing && this.world) {
      this.world.isPlayerOnSwing = true;
      if (spotToUse.slot === 2 || spotToUse.id === 'island-swing-2') {
        this.world.isPlayerOnSwing2 = true;
      } else {
        this.world.isPlayerOnSwing1 = true;
      }
    }
    this.myPlayer.isAtDesk = !!spotToUse.isDesk;
    this.myPlayer.isTyping = !!spotToUse.isDesk;
    this.myPlayer.sitStyle = spotToUse.sitStyle || (spotToUse.isGround ? 'cross_legged' : (spotToUse.y < 0.25 ? 'cross_legged' : 'chair'));
    this.myPlayer.sitType = (spotToUse.isGround || this.myPlayer.sitStyle === 'cross_legged') ? 'ground' : 'chair';
    this.myPlayer.sitY = spotToUse.y !== undefined ? spotToUse.y : 0.44;
    this.myPlayer.group.position.set(spotToUse.x, this.myPlayer.sitY, spotToUse.z);
    if (spotToUse.rot !== undefined) {
      this.myPlayer.group.rotation.y = spotToUse.rot;
    } else if (spotToUse.lookX !== undefined) {
      const dx = spotToUse.lookX - spotToUse.x;
      const dz = spotToUse.lookZ - spotToUse.z;
      this.myPlayer.group.rotation.y = Math.atan2(dx, dz);
    }
    this.sendNetworkMove();
    this.updateHUDControlsText();
  }

  getCampfireBenchSittingPosition(benchIdx, slotIndex = 0, totalOccupants = 1) {
    const configs = [
      { x: 0, z: -2.6, isAlongX: true },
      { x: 2.6, z: 0, isAlongX: false },
      { x: 0, z: 2.6, isAlongX: true },
      { x: -2.6, z: 0, isAlongX: false }
    ];
    const cfg = configs[benchIdx] || configs[0];
    const y = 0.44;

    if (totalOccupants <= 1) {
      // 1 person: exact center, exactly as existing
      const x = cfg.x;
      const z = cfg.z;
      const rot = Math.atan2(0 - x, 0 - z);
      return { x, y, z, rot };
    }

    // 2 people: evenly distributed on both sides of the 2.0m log
    // Slot 0: -0.48m offset, Slot 1: +0.48m offset
    const offset = (slotIndex === 0) ? -0.48 : 0.48;
    const x = cfg.isAlongX ? (cfg.x + offset) : cfg.x;
    const z = cfg.isAlongX ? cfg.z : (cfg.z + offset);
    const rot = Math.atan2(0 - x, 0 - z);
    return { x, y, z, rot };
  }

  getCampfireBenchOccupants(benchIdx) {
    const occupants = [];
    const configs = [
      { x: 0, z: -2.6 },
      { x: 2.6, z: 0 },
      { x: 0, z: 2.6 },
      { x: -2.6, z: 0 }
    ];
    const cfg = configs[benchIdx];
    if (!cfg) return occupants;

    const checkPlayerOnBench = (p) => {
      if (!p || !p.isSitting) return false;
      if (p.sitStyle === 'cross_legged' || p.sitType === 'ground') return false;
      const s = p.sitSpot;
      if (s) {
        if (s.isCampfireBench && s.benchIdx === benchIdx) return true;
        if (s.id && (s.id === `fire-bench-${benchIdx}` || s.id.startsWith(`fire-bench-${benchIdx}`))) return true;
      }
      const px = p.group ? p.group.position.x : (p.targetPos ? p.targetPos.x : 0);
      const pz = p.group ? p.group.position.z : (p.targetPos ? p.targetPos.z : 0);
      if (Math.hypot(px - cfg.x, pz - cfg.z) < 1.35) return true;
      return false;
    };

    if (this.myPlayer && checkPlayerOnBench(this.myPlayer)) {
      occupants.push({ player: this.myPlayer, isMe: true, id: this.myPlayer.id || 'me' });
    }

    if (this.remotePlayers) {
      this.remotePlayers.forEach((rp, id) => {
        if (checkPlayerOnBench(rp)) {
          occupants.push({ player: rp, isMe: false, id: id });
        }
      });
    }

    return occupants;
  }

  updateCampfireBenchArrangement(delta) {
    for (let benchIdx = 0; benchIdx < 4; benchIdx++) {
      const occupants = this.getCampfireBenchOccupants(benchIdx);
      if (occupants.length === 0) continue;

      if (occupants.length === 1) {
        const occ = occupants[0];
        occ.player._campfireSlot = 0;
        const target = this.getCampfireBenchSittingPosition(benchIdx, 0, 1);
        const p = occ.player;
        p.group.position.x = THREE.MathUtils.lerp(p.group.position.x, target.x, 0.15);
        p.group.position.y = target.y;
        p.group.position.z = THREE.MathUtils.lerp(p.group.position.z, target.z, 0.15);
        p.group.rotation.y = target.rot;
        if (p.targetPos) p.targetPos.set(p.group.position.x, target.y, p.group.position.z);
      } else {
        // 2 or more occupants: maintain stable slots
        if (occupants[0].player._campfireSlot === 1 && occupants[1].player._campfireSlot !== 1) {
          occupants.reverse();
        } else if (occupants[0].player._campfireSlot === undefined && occupants[1].player._campfireSlot === 0) {
          occupants.reverse();
        }
        occupants[0].player._campfireSlot = 0;
        occupants[1].player._campfireSlot = 1;

        for (let i = 0; i < Math.min(2, occupants.length); i++) {
          const occ = occupants[i];
          const target = this.getCampfireBenchSittingPosition(benchIdx, i, 2);
          const p = occ.player;
          p.group.position.x = THREE.MathUtils.lerp(p.group.position.x, target.x, 0.15);
          p.group.position.y = target.y;
          p.group.position.z = THREE.MathUtils.lerp(p.group.position.z, target.z, 0.15);
          p.group.rotation.y = target.rot;
          if (p.targetPos) p.targetPos.set(p.group.position.x, target.y, p.group.position.z);
        }
      }
    }
  }

  updateHUDControlsText() {
    const sitBtn = document.getElementById('sit-btn');
    if (sitBtn) {
      if (this.myPlayer && this.myPlayer.isSitting) {
        sitBtn.innerHTML = '🚶 Đứng dậy';
      } else if (this.nearChair) {
        if (this.nearChair.isSwing) {
          sitBtn.innerHTML = '🌸 Ngồi Xích Đu';
        } else if (this.nearChair.id && this.nearChair.id.startsWith('fire-bench')) {
          sitBtn.innerHTML = '🔥 Ngồi Khúc Gỗ';
        } else {
          sitBtn.innerHTML = '🪑 Ngồi ghế';
        }
      } else {
        sitBtn.innerHTML = '🍃 Ngồi nghỉ';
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
    const SEGMENTS = 14;
    const lineGeo = new THREE.BufferGeometry();
    const pos = new Float32Array((SEGMENTS + 1) * 3);
    lineGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.90,
      linewidth: 1.5
    });
    this.fishingLineMesh = new THREE.Line(lineGeo, lineMat);
    this.fishingLineMesh.renderOrder = 30;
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
    const SEGMENTS = 14;
    const isStruggling = (this.fishingState === 'REELING' || this.fishingState === 'BITING');
    const isFrenzy = (this.fishingState === 'REELING' && this.fishMood === 'FRENZY');
    const tTime = this.clock ? this.clock.getElapsedTime() : Date.now() * 0.001;

    // Dynamic line color: fiery red during frenzy/high tension, amber at medium tension, aqua during tired reel, white during wait
    if (isFrenzy || (this.fishingState === 'REELING' && (this.lineTension || 0) >= 75)) {
      this.fishingLineMesh.material.color.setHex(0xff3b30);
    } else if (this.fishingState === 'REELING' && (this.lineTension || 0) >= 50) {
      this.fishingLineMesh.material.color.setHex(0xf59e0b);
    } else if (isStruggling) {
      this.fishingLineMesh.material.color.setHex(0x38bdf8);
    } else {
      this.fishingLineMesh.material.color.setHex(0xffffff);
    }

    const dx = bobberPos.x - tipPos.x;
    const dz = bobberPos.z - tipPos.z;
    const normalX = -dz;
    const normalZ = dx;
    const len = Math.sqrt(normalX * normalX + normalZ * normalZ) || 1;
    const nx = normalX / len;
    const nz = normalZ / len;

    for (let i = 0; i <= SEGMENTS; i++) {
      const p = i / SEGMENTS;
      const baseCurX = THREE.MathUtils.lerp(tipPos.x, bobberPos.x, p);
      const baseCurZ = THREE.MathUtils.lerp(tipPos.z, bobberPos.z, p);
      const baseCurY = THREE.MathUtils.lerp(tipPos.y, bobberPos.y + 0.06, p);

      let offsetX = 0;
      let offsetZ = 0;
      let offsetY = 0;

      if (isFrenzy) {
        // Cá càng to/khó rung dây càng dữ dội như dây đàn căng tột độ!
        const vibMult = this.fightIsHeavy ? 1.85 : 1.0;
        const vibAmp = Math.sin(p * Math.PI) * Math.sin(tTime * 68 + i * 0.5) * 0.08 * vibMult;
        offsetX = nx * vibAmp;
        offsetZ = nz * vibAmp;
        offsetY = Math.sin(p * Math.PI) * Math.cos(tTime * 52) * 0.045 * vibMult;
      } else if (isStruggling) {
        // Dây căng có vi rung
        const vibAmp = Math.sin(p * Math.PI) * Math.sin(tTime * 28) * (this.fightIsHeavy ? 0.04 : 0.025);
        offsetX = nx * vibAmp;
        offsetZ = nz * vibAmp;
      } else {
        // Natural gravitational catenary sag in calm air
        offsetY = -Math.sin(p * Math.PI) * 0.12;
      }

      pos[i * 3 + 0] = baseCurX + offsetX;
      pos[i * 3 + 1] = baseCurY + offsetY;
      pos[i * 3 + 2] = baseCurZ + offsetZ;
    }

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
  // COZY REALISTIC FISHING SYSTEM (FIXED!)
  // ==========================================
  getPondCenter() {
    if (this.getActiveGameSpace() === 'fishing_tournament') {
      return { x: 0, z: 0, radius: 13.8 };
    }
    return (this.world && this.world.pondCenter) || { x: -19.5, z: 14.5, radius: 8.4 };
  }

  attachRemoteFishingGear(p, x, z) {
    if (!p || !this.world) return;
    this.clearRemoteFishingGear(p);
    p._remoteBobber = this.world.createFishingBobber(x, z);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(13 * 3), 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    this.scene.add(line);
    p._remoteLineMesh = line;
  }

  clearRemoteFishingGear(p) {
    if (!p) return;
    if (p._remoteBobber) {
      if (p._remoteBobber.group) {
        p._remoteBobber.group.traverse?.((ch) => {
          ch.geometry?.dispose?.();
          if (ch.material) {
            (Array.isArray(ch.material) ? ch.material : [ch.material]).forEach((m) => m?.dispose?.());
          }
        });
        this.scene.remove(p._remoteBobber.group);
      }
      p._remoteBobber = null;
    }
    if (p._remoteLineMesh) {
      this.scene.remove(p._remoteLineMesh);
      p._remoteLineMesh.geometry?.dispose?.();
      p._remoteLineMesh.material?.dispose?.();
      p._remoteLineMesh = null;
    }
  }

  updateRemotePlayersFishingLines() {
    if (!this.remotePlayers) return;
    const tip = new THREE.Vector3();
    const now = this.clock ? this.clock.getElapsedTime() : Date.now() * 0.001;
    this.remotePlayers.forEach((p) => {
      if (!p._remoteBobber || !p._remoteLineMesh || !p.isFishing || !p.group?.visible) {
        if (p._remoteBobber && (!p.isFishing || !p.group?.visible)) {
          this.clearRemoteFishingGear(p);
        }
        return;
      }
      p.getRodTipWorldPosition?.(tip);
      const bp = p._remoteBobber.group.position;
      bp.y = -0.14 + Math.sin(now * 2.8 + bp.x) * 0.018;
      const posAttr = p._remoteLineMesh.geometry.attributes.position;
      const arr = posAttr.array;
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        arr[i * 3 + 0] = THREE.MathUtils.lerp(tip.x, bp.x, t);
        arr[i * 3 + 1] = THREE.MathUtils.lerp(tip.y, bp.y + 0.05, t) - (p.isFishingStruggling ? 0.01 : Math.sin(t * Math.PI) * 0.12);
        arr[i * 3 + 2] = THREE.MathUtils.lerp(tip.z, bp.z, t);
      }
      p._remoteLineMesh.material.color.setHex(p.isFishingStruggling ? 0x38bdf8 : 0xffffff);
      posAttr.needsUpdate = true;
    });
  }

  isWaterPoint(tx, tz) {
    if (this.getActiveGameSpace() === 'fishing_tournament' && this.fishingTourney) {
      return this.fishingTourney.isWaterPoint(tx, tz);
    }
    const pc = this.getPondCenter();
    const pondCX = pc.x;
    const pondCZ = pc.z;
    const pr = pc.radius || 8.4;
    const maxWaterR = pr - 0.55;
    const minWaterR = 0.5;
    const d = Math.hypot(tx - pondCX, tz - pondCZ);
    if (d > maxWaterR || d < minWaterR) return false;
    // Must NOT be on the expanded 10m wooden pier platform or walkway (local offset from pond center)
    const lx = tx - pondCX;
    const lz = tz - pondCZ;
    const onPierPlatform = (lx >= -2.7 && lx <= 0.45 && Math.abs(lz) <= 2.35);
    const onPierWalkway = (lx >= -0.2 && lx <= pr + 1.0 && Math.abs(lz) <= 1.55);
    if (onPierPlatform || onPierWalkway) return false;
    // Must NOT be inside the scaled 1.55x waterfall cliff rock formation on West rim
    if (lx <= -(pr - 3.2) && Math.abs(lz) <= 4.3) return false;
    return true;
  }

  handleFishingAction() {
    const activeSpace = this.getActiveGameSpace();
    if (activeSpace !== 'island' && activeSpace !== 'fishing_tournament') return;
    if (!this.myPlayer) return;

    if (activeSpace === 'fishing_tournament') {
      if (!this.fishingTourney || this.fishingTourney.phase !== 'RUNNING') return;
      if (!this.isFishing && !this.fishingTourney.canPlayerFishAt(this.myPlayer.group.position)) {
        this.showToast('Hãy bước ra cầu gỗ hoặc sát bờ hồ Vịnh Ngọc Bích để quăng cần nhé! 🎣');
        return;
      }
    } else {
      const pc = this.getPondCenter();
      const pr = pc.radius || 8.4;
      const pPos = this.myPlayer.group.position;
      const lx = pPos.x - pc.x;
      const lz = pPos.z - pc.z;
      const pDistToPond = Math.hypot(lx, lz);
      const onPierZone = (lx >= -2.8 && lx <= pr + 1.5 && Math.abs(lz) <= 2.6);
      const canFishHere = pDistToPond < pr + 3.2 || onPierZone || this.nearPond;

      if (!canFishHere) return;
    }

    const catchModal = document.getElementById('catch-modal');
    if (catchModal && catchModal.style.display === 'flex') return;

    if (this.fishingState === 'IDLE') {
      // Tránh người chơi đang theo đà ấn Space lúc kéo cá -> vừa đứt dây/thoát đã tự quăng cần & dính giật sớm!
      if (this._fishingRestartCooldownUntil && performance.now() < this._fishingRestartCooldownUntil) {
        return;
      }
      this.startFishing();
    } else if (this.fishingState === 'BITING') {
      // Đóng lưỡi câu đúng thời điểm -> chuyển sang giai đoạn kéo co giằng co thực tế!
      this.startFishingFight();
    } else if (this.fishingState === 'REELING') {
      this.onReelTap();
    } else if (this.fishingState === 'NIBBLING') {
      this.onEarlyJerk();
    } else if (this.fishingState === 'WAITING') {
      this.onCancelWaiting();
    }
    // Khi đang CASTING (phao đang bay trên không): bỏ qua để không báo lỗi giật sớm oan!
  }

  spawnCurrentFishingSplash(x, z, count = 16, power = 1.0) {
    if (this.getActiveGameSpace() === 'fishing_tournament' && this.fishingTourney) {
      this.fishingTourney.spawnSplash(x, z, count, power);
    } else if (this.world) {
      this.world.spawnFishingSplash(x, z, count, power);
    }
  }

  onHoldSpaceFail() {
    clearTimeout(this.biteTimer);
    clearTimeout(this._strikeHoldTimer);
    this._strikeKeyDownTime = null;

    if (this.activeFishShadow) {
      this.activeFishShadow.state = 'FLED';
    }
    cozyAudio.playNibble();
    this.myPlayer.showBubble('💦', true);
    this.showToast('Hụt cá rồi! Bạn đã đè phím Space! Chỉ được nhấp nhả (tap) dứt khoát 1 lần khi thấy [❗] thôi nhé! 🍃');
    this.stopFishing();
  }

  startFishingFight() {
    clearTimeout(this.biteTimer);
    clearTimeout(this._strikeHoldTimer);
    this._strikeKeyDownTime = null;

    const caught = this.pendingCatch || getRandomLoot(!!this._pendingInHotspot, this.getActiveGameSpace() === 'fishing_tournament');
    this.pendingCatch = caught;

    // 1. Reaction-based Timing Strike! Fast hook-set (< 600ms) rewards a thrilling Perfect Strike!
    const reactionMs = this._biteTime ? (performance.now() - this._biteTime) : 900;
    const isPerfectStrike = reactionMs <= 620;
    this._perfectStrikeActive = isPerfectStrike;

    // 2. Xác định độ khó giằng co thực tế
    let diff = 1;
    if (caught.rarity === 'legendary' || caught.rarity === 'epic') {
      diff = 4;
    } else if (caught.rarity === 'rare') {
      diff = (caught.weightKg >= 10 && Math.random() < 0.35) ? 4 : 3;
    } else if (caught.rarity === 'uncommon') {
      diff = (Math.random() < 0.25) ? 3 : 2;
    } else if (caught.id !== 'old_boot') {
      diff = (Math.random() < 0.22) ? 2 : 1;
    }

    const FIGHT_PROFILES = {
      1: { dist: [14, 18], pull: [2.15, 2.65], holdPullRate: 6.2, tapCdMs: 165, pullBack: 1.2, tensionTired: 7,  tensionFrenzy: 19, tensionHoldTired: 15, tensionHoldFrenzy: 52, tensionPassive: 5.5,  tired: [1.6, 2.2], frenzy: [1.1, 1.6], startFrenzy: 0.25 },
      2: { dist: [22, 28], pull: [1.95, 2.40], holdPullRate: 5.6, tapCdMs: 175, pullBack: 1.5, tensionTired: 8,  tensionFrenzy: 23, tensionHoldTired: 17, tensionHoldFrenzy: 58, tensionPassive: 8.0,  tired: [1.6, 2.2], frenzy: [1.3, 1.9], startFrenzy: 0.42 },
      3: { dist: [32, 38], pull: [1.75, 2.20], holdPullRate: 5.1, tapCdMs: 185, pullBack: 1.9, tensionTired: 9,  tensionFrenzy: 27, tensionHoldTired: 20, tensionHoldFrenzy: 66, tensionPassive: 10.0, tired: [1.6, 2.1], frenzy: [1.6, 2.2], startFrenzy: 0.70 },
      4: { dist: [40, 48], pull: [1.65, 2.08], holdPullRate: 4.8, tapCdMs: 190, pullBack: 2.2, tensionTired: 10, tensionFrenzy: 31, tensionHoldTired: 22, tensionHoldFrenzy: 74, tensionPassive: 12.0, tired: [1.6, 2.1], frenzy: [1.7, 2.3], startFrenzy: 0.82 }
    };
    const prof = FIGHT_PROFILES[diff];

    this.fishingState = 'REELING';
    this.fightDifficulty = diff;
    this.fightProfile = prof;
    this.fightIsHeavy = (diff >= 3);
    this._lastReelTapAt = 0;
    this._frenzySplashTimer = 0;
    this._reelCrankSfxTimer = 0;
    this._strainSfxTimer = 0;
    this._fishBreachTimer = 0;
    this._fishBreachArc = 0;
    this._fishDartPhase = Math.random() * Math.PI * 2;
    this._fightCameraBlend = 0;

    const rawDist = prof.dist[0] + Math.random() * (prof.dist[1] - prof.dist[0]);
    const modeScale = (this.getActiveGameSpace() === 'fishing_tournament') ? 0.72 : 1.0;
    this.fightMaxDistance = Math.max(12, Math.round(rawDist * modeScale));
    this.fightCurrentDistance = isPerfectStrike
      ? Math.max(4, Number((this.fightMaxDistance * 0.75).toFixed(1)))
      : this.fightMaxDistance;
    this.fightEscapeDistance = Number((this.fightMaxDistance * 1.35).toFixed(1));
    this.lineTension = this.fightIsHeavy ? 28 : 20;

    const startFrenzy = Math.random() < prof.startFrenzy;
    this.fishMood = startFrenzy ? 'FRENZY' : 'TIRED';
    const range = startFrenzy ? prof.frenzy : prof.tired;
    this.fishMoodTimer = range[0] + Math.random() * (range[1] - range[0]);

    this.myPlayer.playJerkAnimation(false);
    if (this.myPlayer && this.myPlayer.setStruggling) {
      this.myPlayer.setStruggling(true, this.fishMood, this.fightIsHeavy);
      this.myPlayer.setRodTension?.(this.lineTension / 100, false);
    }

    if (this.socket && this.socket.connected) {
      this.socket.emit('player-fish-state', {
        state: 'REELING',
        tension: this.fishMood,
        tensionPct: Math.round(this.lineTension),
        bobberX: this.bobberAnchorX,
        bobberZ: this.bobberAnchorZ
      });
    }

    if (isPerfectStrike) {
      cozyAudio.playPerfectStrike?.();
    }
    if (this.fightIsHeavy) {
      cozyAudio.playHeavySplash();
      cozyAudio.playRodJerk();
      this.triggerScreenShake(0.62, 0.48);
    } else {
      cozyAudio.playRodJerk();
      this.triggerScreenShake(0.32, 0.26);
    }

    if (this.activeBobber) {
      const spCount = this.fightIsHeavy ? 38 : 22;
      const spPower = this.fightIsHeavy ? 2.6 : 1.6;
      this.spawnCurrentFishingSplash(this.activeBobber.group.position.x, this.activeBobber.group.position.z, spCount, spPower);
    }

    // Spawn the ACTUAL hooked 3D fish right at the water surface so you SEE it thrash & breach on the line!
    this.clearActiveFightFish();
    if (this.world && this.world.create3DFishModel && this.activeBobber) {
      const built = this.world.create3DFishModel(caught);
      if (built && built.group) {
        const fightWrap = new THREE.Group();
        fightWrap.add(built.group);
        fightWrap.position.set(
          this.activeBobber.group.position.x,
          -0.22,
          this.activeBobber.group.position.z
        );
        this.scene.add(fightWrap);
        this.activeFightFish = {
          wrap: fightWrap,
          model: built.group,
          tail: built.tailMesh,
          breachTimer: startFrenzy ? 0.35 : 0.9,
          breachDur: 0,
          breachElapsed: 0
        };
      }
    }

    const startMsg = isPerfectStrike
      ? '⚡ GIẬT CỰC CHUẨN! (-25%)'
      : (this.fightIsHeavy
        ? (startFrenzy ? '🐉 CÁ KHỦNG GIÃY MẠNH! NHẢ TAY!' : '🔥 CÁ LỚN DÍNH CÂU! KÉO CHẮC!')
        : (startFrenzy ? '⚠️ CÁ GIÃY! NHẢ TAY!' : '💪 GIỮ/NHẤN [Space] KÉO!'));
    this.myPlayer.showBubble(startMsg, true);
    this.updateFightHUD();
  }

  clearActiveFightFish() {
    if (this.activeFightFish && this.activeFightFish.wrap) {
      this.scene.remove(this.activeFightFish.wrap);
      this.activeFightFish.wrap.traverse((ch) => {
        if (ch.geometry && typeof ch.geometry.dispose === 'function') ch.geometry.dispose();
        if (ch.material) {
          const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
          mats.forEach(m => m && typeof m.dispose === 'function' && m.dispose());
        }
      });
    }
    this.activeFightFish = null;
  }

  hideFightHUD() {
    const hud = document.getElementById('fishing-fight-hud');
    if (hud) hud.style.display = 'none';
    const vig = document.getElementById('fishing-tension-vignette');
    if (vig) {
      vig.style.display = 'none';
      vig.style.opacity = '0';
      vig.classList.remove('is-critical');
    }
  }

  onHookSlipped() {
    clearTimeout(this.biteTimer);
    this._fishingRestartCooldownUntil = performance.now() + 950;
    if (this.activeFishShadow) {
      this.activeFishShadow.state = 'FLED';
    }
    if (this.activeBobber) {
      this.spawnCurrentFishingSplash(this.activeBobber.group.position.x, this.activeBobber.group.position.z, 16, 1.1);
    }
    this.myPlayer.playJerkAnimation(false);
    cozyAudio.playNibble();
    this.triggerScreenShake(0.22, 0.22);
    this.myPlayer.showBubble('💦', true);
    const msgs = [
      'Úi! Cá cắn hờ nên lúc giật bị trượt lưỡi mất rồi! 🍃',
      'Cá quẫy mạnh tuột khỏi lưỡi ngay khi vừa đóng cần! Thử lại nhé! 🍃'
    ];
    this.showToast(msgs[Math.floor(Math.random() * msgs.length)], 3000);
    this.stopFishing();
  }

  onFishingLineSnapped() {
    clearTimeout(this.biteTimer);
    this._fishingRestartCooldownUntil = performance.now() + 950;
    if (this.activeFishShadow) {
      this.activeFishShadow.state = 'FLED';
    }
    if (this.activeBobber) {
      this.spawnCurrentFishingSplash(this.activeBobber.group.position.x, this.activeBobber.group.position.z, 22, 1.4);
    }
    cozyAudio.playNibble();
    this.triggerScreenShake(0.40, 0.35);
    this.myPlayer.showBubble('💥', true);
    this.showToast('💥 Đứt dây câu! Cá đang giãy mạnh mà bạn kéo dồn dập nên dây không chịu nổi!', 3600);
    this.stopFishing();
  }

  onFishEscapedFar() {
    clearTimeout(this.biteTimer);
    this._fishingRestartCooldownUntil = performance.now() + 950;
    if (this.activeFishShadow) {
      this.activeFishShadow.state = 'FLED';
    }
    if (this.activeBobber) {
      this.spawnCurrentFishingSplash(this.activeBobber.group.position.x, this.activeBobber.group.position.z, 18, 1.2);
    }
    cozyAudio.playNibble();
    this.myPlayer.showBubble('💨', true);
    this.showToast('💨 Cá đã kéo tuột hết dây bơi thoát ra xa! Nhớ bấm kéo nhanh khi cá đuối sức nhé!', 3600);
    this.stopFishing();
  }

  onSuccessfulStrike() {
    this.startFishingFight();
  }

  onCancelWaiting() {
    clearTimeout(this.biteTimer);
    this._fishingRestartCooldownUntil = performance.now() + 500;
    if (this.activeFishShadow) {
      this.activeFishShadow.state = 'FLED';
    }
    cozyAudio.playWhoosh();
    this.showToast('🎣 Đã thu cần lại! (Chờ cá tới rỉa mồi rồi mới giật nhé)', 2200);
    this.stopFishing();
  }

  onEarlyJerk() {
    clearTimeout(this.biteTimer);
    this._fishingRestartCooldownUntil = performance.now() + 750;

    // Fish shadow gets startled and darts away
    if (this.activeFishShadow) {
      this.activeFishShadow.state = 'FLED';
    }
    cozyAudio.playNibble();
    this.myPlayer.showBubble('💦', true);
    this.showToast('Úi! Bạn đã giật cần quá sớm khi cá đang rỉa mồi! Hãy đợi cá cắn câu [❗] rồi mới bấm Space nhé! 🍃');
    this.stopFishing();
  }

  onMissedBite() {
    clearTimeout(this.biteTimer);
    this._fishingRestartCooldownUntil = performance.now() + 950;

    if (this.activeFishShadow) {
      this.activeFishShadow.state = 'FLED';
    }
    cozyAudio.playNibble();
    this.myPlayer.showBubble('💦', true);
    this.showToast('Hụt rồi! Bạn đã giật cần quá muộn, cá đã nhả mồi bơi đi mất! 🍃');
    this.stopFishing();
  }

  getValidWaterCastTarget(pPos, currentAngle) {
    if (this.getActiveGameSpace() === 'fishing_tournament' && this.fishingTourney) {
      return this.fishingTourney.getValidWaterCastTarget(pPos, currentAngle);
    }
    const pc = this.getPondCenter();
    const pondCX = pc.x;
    const pondCZ = pc.z;
    const pr = pc.radius || 8.4;
    const lx = pPos.x - pondCX;
    const lz = pPos.z - pondCZ;

    // 1. If player is standing on the expanded 10m wooden pier, cast into open deep water (NEVER onto the deck!)
    const onPier = (lx >= -2.8 && lx <= pr + 1.2 && Math.abs(lz) <= 2.5);
    if (onPier) {
      if (lx <= -0.8) {
        const tx = pondCX - 3.6 - Math.random() * 1.1;
        const tz = pondCZ + (Math.random() - 0.5) * 3.0;
        if (this.isWaterPoint(tx, tz)) {
          return { x: tx, z: tz, angle: Math.atan2(tx - pPos.x, tz - pPos.z) };
        }
      }
      const forwardZ = Math.cos(currentAngle);
      const chooseSouth = forwardZ > 0 || (Math.abs(forwardZ) < 0.1 && lz >= 0);
      const sideZ1 = pondCZ + (chooseSouth ? (3.2 + Math.random() * 1.4) : -(3.2 + Math.random() * 1.4));
      const sideX = pondCX + Math.min(pr - 3.0, Math.max(-1.8, lx + (Math.random() - 0.5) * 0.8));
      if (this.isWaterPoint(sideX, sideZ1)) {
        return { x: sideX, z: sideZ1, angle: Math.atan2(sideX - pPos.x, sideZ1 - pPos.z) };
      }
      const sideZ2 = pondCZ + (!chooseSouth ? (3.2 + Math.random() * 1.4) : -(3.2 + Math.random() * 1.4));
      if (this.isWaterPoint(sideX, sideZ2)) {
        return { x: sideX, z: sideZ2, angle: Math.atan2(sideX - pPos.x, sideZ2 - pPos.z) };
      }
    }

    // 2. Try casting directly in player's current facing direction (from shore)
    const forwardX = Math.sin(currentAngle);
    const forwardZ = Math.cos(currentAngle);

    for (let dist = 2.2; dist <= 5.2; dist += 0.4) {
      const tx = pPos.x + forwardX * dist;
      const tz = pPos.z + forwardZ * dist;
      if (this.isWaterPoint(tx, tz)) {
        return { x: tx, z: tz, angle: currentAngle };
      }
    }

    // 3. From shore: scan inward towards pond center
    const toCenterAngle = Math.atan2(pondCX - pPos.x, pondCZ - pPos.z);
    for (let offset = 0; offset <= Math.PI; offset += 0.25) {
      for (const sign of [1, -1]) {
        const testAngle = toCenterAngle + offset * sign;
        const testDist = 2.8 + Math.random() * (pr * 0.45);
        const tx = pondCX + Math.sin(testAngle) * testDist;
        const tz = pondCZ + Math.cos(testAngle) * testDist;
        if (this.isWaterPoint(tx, tz)) {
          return { x: tx, z: tz, angle: Math.atan2(tx - pPos.x, tz - pPos.z) };
        }
      }
    }

    // Safe fallback spot in open water
    return { x: pondCX + 2.0, z: pondCZ + 4.0, angle: Math.atan2(pondCX + 2.0 - pPos.x, pondCZ + 4.0 - pPos.z) };
  }

  startFishing() {
    if (!this.myPlayer) return;
    // Allow staying seated on the fishing pier bench ('dock-sit')! For any other seat, stand up BEFORE setting isFishing = true
    // (otherwise standUp() -> toggleSit() sees isFishing === true and immediately calls stopFishing()!).
    const onFishingBench = Boolean(
      this.myPlayer.isSitting &&
      (this.myPlayer.sitStyle === 'dock' || this.myPlayer.sitSpot?.id === 'dock-sit')
    );
    if (this.myPlayer.isSitting && !onFishingBench) {
      this.standUp();
    }
    this.isFishing = true;
    this.fishingState = 'CASTING';
    this.clickTarget = null;
    this.myPlayer.isMoving = false;
    if (this.myPlayer) {
      this.myPlayer.setRodSkin(this.activeRodSkin || 'bamboo');
    }
    this.myPlayer.setFishing(true);
    if (this.myPlayer.setStruggling) this.myPlayer.setStruggling(false);
    this.currentPulls = 0;
    this.bobberDip = 0;

    // Clean up previous fish shadow if any
    if (this.activeFishShadow && this.activeFishShadow.state !== 'FREE_SWIM') {
      this.activeFishShadow.state = 'FREE_SWIM';
      this.activeFishShadow = null;
    }

    // Guaranteed landing in real lake water (keep seated angler facing forward toward the lake!)
    const pPos = this.myPlayer.group.position;
    const benchForwardAngle = onFishingBench ? this.myPlayer.group.rotation.y : null;
    const currentAngle = this.myPlayer.group.rotation.y;
    const waterTarget = this.getValidWaterCastTarget(pPos, currentAngle);

    const castAngle = waterTarget.angle;
    if (!onFishingBench) {
      this.myPlayer.group.rotation.y = castAngle;
    } else if (benchForwardAngle !== null) {
      // Gently turn toward bobber within ±45° so seated legs never twist through the bench
      let diff = castAngle - benchForwardAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.myPlayer.group.rotation.y = benchForwardAngle + THREE.MathUtils.clamp(diff, -0.78, 0.78);
    }
    const targetBobberX = waterTarget.x;
    const targetBobberZ = waterTarget.z;
    const targetBobberY = -0.14;

    this.bobberAnchorX = targetBobberX;
    this.bobberAnchorZ = targetBobberZ;

    const fishBtn = document.getElementById('fish-btn');
    if (fishBtn) {
      fishBtn.classList.remove('biting');
      fishBtn.style.background = '';
      fishBtn.innerHTML = '🎣 Đang quăng cần...';
    }
    this.updateTourneyCastBtn('CASTING');

    if (this.socket) {
      this.socket.emit('player-fish-start', {
        x: targetBobberX,
        z: targetBobberZ,
        rodSkin: this.activeRodSkin || 'bamboo'
      });
    }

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
          end: new THREE.Vector3(targetBobberX, targetBobberY, targetBobberZ),
          targetX: targetBobberX,
          targetY: targetBobberY,
          targetZ: targetBobberZ,
          time: 0,
          duration: 0.40
        };
      },
      () => {}
    );
  }

  triggerNibble(num) {
    cozyAudio.playNibble();
    if (this.activeBobber) {
      this.bobberDip = 0.16; // Phao nhún xuống nhẹ
      if (this.activeBobber.ring) {
        this.activeBobber.ring.scale.set(2.4, 2.4, 2.4);
        this.activeBobber.ring.material.opacity = 0.95;
      }
      this.spawnCurrentFishingSplash(this.activeBobber.group.position.x, this.activeBobber.group.position.z, 6, 0.45);
    }
  }

  triggerBite() {
    this.fishingState = 'BITING';
    this._biteTime = performance.now();
    this._strikeKeyDownTime = null;
    clearTimeout(this._strikeHoldTimer);

    if (!this.pendingCatch) {
      this.pendingCatch = getRandomLoot();
    }

    if (this.activeFishShadow) {
      this.activeFishShadow.state = 'FIGHTING';
    }

    cozyAudio.playFishBite();
    this.myPlayer.showBubble('❗', true);
    this.myPlayer.bendRod(true);
    this.myPlayer.setRodTension?.(0.55, false);
    if (this.socket && this.socket.connected) {
      this.socket.emit('player-fish-state', {
        state: 'BITING',
        tension: 'FRENZY',
        tensionPct: 55,
        bobberX: this.bobberAnchorX,
        bobberZ: this.bobberAnchorZ
      });
    }

    if (this.activeBobber) {
      this.bobberDip = 0.48; // Phao chìm hẳn sâu xuống nước tạo bọt
      this.spawnCurrentFishingSplash(this.activeBobber.group.position.x, this.activeBobber.group.position.z, 28, 1.9);
      if (this.activeBobber.ring) {
        this.activeBobber.ring.scale.set(4.2, 4.2, 4.2);
        this.activeBobber.ring.material.opacity = 1.0;
      }
    }

    this.triggerScreenShake(0.35, 0.32);

    const fishBtn = document.getElementById('fish-btn');
    if (fishBtn) {
      fishBtn.classList.add('biting');
      fishBtn.style.background = '#e74c3c';
      fishBtn.innerHTML = '❗ GIẬT CẦN NGAY! [Space]';
    }
    this.updateTourneyCastBtn('BITING');

    // Cá hiếm nhạy hơn (1.55s), cá thường 1.95s để đóng lưỡi!
    const caughtRarity = this.pendingCatch ? this.pendingCatch.rarity : 'common';
    const biteWindowMs = (caughtRarity === 'rare' || caughtRarity === 'epic' || caughtRarity === 'legendary') ? 1550 : 1950;
    clearTimeout(this.biteTimer);
    this.biteTimer = setTimeout(() => {
      if (this.fishingState === 'BITING') {
        this.onMissedBite();
      }
    }, biteWindowMs);
  }

  onReelTap() {
    if (!this.isFishing || this.fishingState !== 'REELING') return;

    const prof = this.fightProfile || { pull: [1.4, 1.8], tapCdMs: 180, tensionTired: 10, tensionFrenzy: 24 };
    const now = performance.now();
    // Giới hạn nhịp kéo thực tế -> tránh bấm quá nhanh kiểu macro làm cá nhỏ/to lên trong 1 giây!
    if (this._lastReelTapAt && (now - this._lastReelTapAt) < prof.tapCdMs) {
      return;
    }
    this._lastReelTapAt = now;

    // Nhịp kéo mượt trên nhân vật + âm thanh cuộn máy câu có cao độ tăng dần khi cá gần bờ!
    this.myPlayer?.triggerReelPull?.();
    const prog01 = 1 - Math.max(0, Math.min(1, (this.fightCurrentDistance || 0) / (this.fightMaxDistance || 20)));
    if (!this._lastReelSoundAt || now - this._lastReelSoundAt > 140) {
      cozyAudio.playReelCrank?.(prog01);
      this._lastReelSoundAt = now;
    }

    if (this.activeBobber) {
      this.spawnCurrentFishingSplash(
        this.activeBobber.group.position.x,
        this.activeBobber.group.position.z,
        this.fightIsHeavy ? 18 : 11,
        this.fightIsHeavy ? 1.35 : 0.9
      );
      this.bobberDip = Math.max(this.bobberDip || 0, 0.30);
    }

    const pPos = this.myPlayer.group.position;

    if (this.fishMood === 'TIRED') {
      const pullDist = prof.pull[0] + Math.random() * (prof.pull[1] - prof.pull[0]);
      this.fightCurrentDistance -= pullDist;
      this.lineTension = Math.min(100, (this.lineTension || 20) + prof.tensionTired);

      // Kéo phao nhích dần vào gần bờ (luôn nằm trong vùng nước hợp lệ)
      const nextX = THREE.MathUtils.lerp(this.bobberAnchorX, pPos.x, 0.065);
      const nextZ = THREE.MathUtils.lerp(this.bobberAnchorZ, pPos.z, 0.065);
      const distToPlayer = Math.hypot(nextX - pPos.x, nextZ - pPos.z);
      if (distToPlayer > 1.85 && this.isWaterPoint(nextX, nextZ)) {
        this.bobberAnchorX = nextX;
        this.bobberAnchorZ = nextZ;
      }
    } else {
      // Cá đang giãy điên cuồng -> kéo nghịch làm dây căng vọt lên + rung mạnh!
      this.fightCurrentDistance -= 0.25;
      this.lineTension = Math.min(100, (this.lineTension || 20) + prof.tensionFrenzy);
      cozyAudio.playLineStrain?.(Math.min(1, this.lineTension / 100));
      this.triggerScreenShake(0.24, 0.16);
      this.myPlayer.showBubble('⚠️ CĂNG QUÁ! NHẢ TAY!', true);
    }

    this.updateFightHUD();

    if (this.lineTension >= 100) {
      this.onFishingLineSnapped();
      return;
    }

    if (this.fightCurrentDistance <= 0) {
      this.triggerCatchSuccess(this.pendingCatch);
    }
  }

  updateFightHUD() {
    if (this.fishingState !== 'REELING' && this.fishingState !== 'BITING') {
      this.hideFightHUD();
      return;
    }

    const distVal = Math.max(0, this.fightCurrentDistance || 0);
    const maxDist = Math.max(1, this.fightMaxDistance || 20);
    const distText = distVal.toFixed(1);
    const tension = Math.min(100, Math.max(0, Math.round(this.lineTension || 0)));
    const progressPct = Math.max(0, Math.min(100, Math.round((1 - distVal / maxDist) * 100)));
    const markerLeft = Math.max(4, Math.min(96, 100 - progressPct));
    const fishBtn = document.getElementById('fish-btn');

    // Keep fight HUD clean (no extra popup box); keep subtle red tension vignette only
    const hud = document.getElementById('fishing-fight-hud');
    if (hud) hud.style.display = 'none';
    const vig = document.getElementById('fishing-tension-vignette');
    if (this.fishingState === 'REELING' && vig) {
      if (tension >= 62) {
        vig.style.display = 'block';
        vig.style.opacity = String(Math.min(0.85, (tension - 58) / 45));
        vig.classList.toggle('is-critical', tension >= 80);
      } else {
        vig.style.display = 'none';
        vig.style.opacity = '0';
        vig.classList.remove('is-critical');
      }
    }

    if (this.fishMood === 'TIRED') {
      if (fishBtn) {
        fishBtn.className = 'action-btn action-fish-btn floating-island-fish-btn biting';
        fishBtn.style.background = tension >= 75 ? '#f59e0b' : '#06d6a0';
        fishBtn.innerHTML = tension >= 75
          ? `⚠️ Dây căng (${tension}%) • ${distText}m`
          : `🎣 Kéo [Space] • ${distText}m`;
      }
      this.updateTourneyCastBtn('REELING_TIRED', `${distText}m`);
    } else {
      if (fishBtn) {
        fishBtn.className = 'action-btn action-fish-btn floating-island-fish-btn biting';
        fishBtn.style.background = '#e63946';
        fishBtn.innerHTML = `🔥 Cá giãy — Nhả tay • ${distText}m`;
      }
      this.updateTourneyCastBtn('REELING_FRENZY', `${distText}m`);
    }
  }

  triggerCatchSuccess(caught = null) {
    this.fishingState = 'CELEBRATING';
    this._fishingRestartCooldownUntil = performance.now() + 950;
    this._reelPointerHeld = false;
    this.clearFishingTimers();
    this.clearActiveFightFish();
    this.hideFightHUD();

    if (this.myPlayer && this.myPlayer.setStruggling) {
      this.myPlayer.setStruggling(false);
      this.myPlayer.setRodTension?.(0, false);
    }

    // Release shadow back to free swim
    if (this.activeFishShadow) {
      this.activeFishShadow.state = 'FREE_SWIM';
      this.activeFishShadow.orbitAngle = Math.random() * Math.PI * 2;
      this.activeFishShadow = null;
    }

    if (!caught) {
      caught = this.pendingCatch || getRandomLoot();
    }
    this.pendingCatch = null;
    this.fishCount++;

    let isNewRecord = false;
    const prevEntry = this.fishInventory[caught.name];
    const wKg = Number(caught.weightKg) || 0;
    if (!prevEntry) {
      this.fishInventory[caught.name] = {
        id: caught.id,
        name: caught.name,
        emoji: caught.emoji,
        desc: caught.desc,
        weight: caught.weight,
        rarity: caught.rarity,
        rarityLabel: caught.rarityLabel,
        weightKg: wKg,
        maxWeightKg: wKg,
        count: 0
      };
      isNewRecord = true;
    } else if (wKg > (Number(prevEntry.maxWeightKg || prevEntry.weightKg) || 0)) {
      prevEntry.maxWeightKg = wKg;
      isNewRecord = true;
    }
    this.fishInventory[caught.name].id = caught.id;
    this.fishInventory[caught.name].count++;
    if (wKg) {
      this.fishInventory[caught.name].lastWeightKg = wKg;
    }

    try {
      localStorage.setItem('cozy_fish_inv', JSON.stringify(this.fishInventory));
    } catch (e) {}
    this.syncCloudUserData({
      fishCount: this.fishCount,
      fishInventory: this.fishInventory
    });

    const fishCountEl = document.getElementById('fish-count-text');
    if (fishCountEl) fishCountEl.textContent = this.fishCount;

    const fishBtn = document.getElementById('fish-btn');
    if (fishBtn) {
      fishBtn.classList.remove('biting');
      fishBtn.style.background = '';
      fishBtn.innerHTML = '🎣 Buông cần [Space]';
    }
    this.updateTourneyCastBtn('IDLE');

    this.myPlayer.playJerkAnimation('land');
    this.triggerScreenShake(0.45, 0.38);

    const pcFallback = this.getActiveGameSpace() === 'fishing_tournament' ? { x: 0, z: 0 } : this.getPondCenter();
    const startPos = this.activeBobber ? this.activeBobber.group.position.clone() : new THREE.Vector3(pcFallback.x, 0, pcFallback.z);
    const pPos = this.myPlayer.group.position;
    const endPos = new THREE.Vector3(pPos.x, pPos.y + 1.48, pPos.z);
    this.spawnCurrentFishingSplash(startPos.x, startPos.z, 34, 2.5);

    cozyAudio.playHeavySplash();
    cozyAudio.playFishCatch(caught.rarity || 'common');

    if (this.activeBobber) {
      this.scene.remove(this.activeBobber.group);
      this.activeBobber = null;
    }
    this.removeFishingLine();

    this.myPlayer.bendRod(false);
    this.myPlayer.setFishing(false);
    this.isFishing = false;

    const isInTourney = (this.getActiveGameSpace() === 'fishing_tournament' && this.fishingTourney);
    let tourneyPts = null;
    if (isInTourney) {
      tourneyPts = this.fishingTourney.recordPlayerCatch(caught, !!this._pendingInHotspot);
      this.updateTourneyCastBtn('IDLE');
      if (tourneyPts && this.socket && this.socket.connected) {
        this.socket.emit('ft-player-catch', {
          catches: [...(this.fishingTourney.playerCatches || [])],
          latestFish: { id: caught.id, emoji: caught.emoji, name: caught.name, weightKg: caught.weightKg, rarity: caught.rarity, pts: tourneyPts.total }
        });
      }
    }

    this.launchLeapingFish(startPos, endPos, caught, () => {
      if (this.getActiveGameSpace() !== 'island' && this.getActiveGameSpace() !== 'fishing_tournament') {
        this.fishingState = 'IDLE';
        return;
      }
      this.myPlayer.showCaughtFish3D(caught);

      if (isInTourney && tourneyPts) {
        this.myPlayer.showBubble(`${caught.emoji} +${tourneyPts.total}đ!`, true);
        this.showToast(
          `🎉 +${tourneyPts.total}đ — ${caught.emoji} ${caught.name} (${caught.weightKg}kg) | Hiếm +${tourneyPts.rarityPts}đ • Nặng +${tourneyPts.weightPts}đ • SL +${tourneyPts.qtyPts}đ`,
          4200
        );
      } else {
        const catchTitle = document.getElementById('catch-title');
        if (catchTitle) {
          catchTitle.textContent = (caught.rarity === 'legendary' || caught.rarity === 'epic')
            ? '🌟 CỰC PHẨM HUYỀN THOẠI! BẠN VỪA KÉO LÊN:'
            : '🎉 TUYỆT VỜI! BẠN VỪA CÂU ĐƯỢC:';
        }
        const catchArt = document.getElementById('catch-art');
        if (catchArt) {
          catchArt.className = `catch-svg-stage rarity-${caught.rarity || 'common'}`;
          catchArt.innerHTML = renderFishSVG(caught, { size: 136, animated: true });
        }
        const catchEmoji = document.getElementById('catch-emoji');
        if (catchEmoji) catchEmoji.textContent = caught.emoji;
        const catchName = document.getElementById('catch-name');
        if (catchName) catchName.textContent = caught.name;

        const rarityBadge = document.getElementById('catch-rarity-badge');
        if (rarityBadge) {
          rarityBadge.className = 'fish-card-rarity rarity-' + (caught.rarity || 'common');
          rarityBadge.textContent = caught.rarityLabel || 'Phổ biến';
        }
        const recBadge = document.getElementById('catch-record-badge');
        if (recBadge) {
          recBadge.style.display = isNewRecord ? 'inline-block' : 'none';
        }

        const weightEl = document.getElementById('catch-weight');
        if (weightEl) {
          const recKg = this.fishInventory[caught.name]?.maxWeightKg || caught.weightKg;
          weightEl.textContent = `⚖️ Cân nặng: ${caught.weightKg || '1.0'} kg` + (recKg ? `  •  🏆 Kỷ lục: ${recKg} kg` : '');
        }

        const catchDesc = document.getElementById('catch-desc');
        if (catchDesc) catchDesc.textContent = caught.desc;

        const modal = document.getElementById('catch-modal');
        if (modal) modal.style.display = 'flex';

        this.myPlayer.showBubble(caught.emoji, true);
      }

      if (this.socket) {
        this.socket.emit('player-fish-catch', {
          fishId: caught.id,
          fishName: caught.name,
          emoji: caught.emoji,
          weightKg: caught.weightKg,
          rarity: caught.rarity
        });
      }

      this.fishingState = 'IDLE';
    });
  }

  launchLeapingFish(startPos, endPos, fishData, onComplete) {
    const leapGroup = new THREE.Group();
    leapGroup.position.copy(startPos);

    // Build actual procedural 3D fish model corresponding to species!
    const fishObj = this.world.create3DFishModel(fishData);
    const fishModel = (fishObj && fishObj.group) ? fishObj.group : fishObj;
    if (fishModel && fishModel.isObject3D) {
      leapGroup.add(fishModel);
    }

    const splashCount = 20;
    const splashGeo = new THREE.BufferGeometry();
    const splashPos = new Float32Array(splashCount * 3);
    for (let i = 0; i < splashCount; i++) {
      const a = (i / splashCount) * Math.PI * 2;
      splashPos[i * 3 + 0] = Math.cos(a) * 0.48;
      splashPos[i * 3 + 1] = Math.random() * 0.58;
      splashPos[i * 3 + 2] = Math.sin(a) * 0.48;
    }
    splashGeo.setAttribute('position', new THREE.BufferAttribute(splashPos, 3));
    const splashMat = new THREE.PointsMaterial({
      color: 0xcae9ff,
      size: 0.16,
      transparent: true,
      opacity: 0.95
    });
    const splashPoints = new THREE.Points(splashGeo, splashMat);
    splashPoints.position.copy(startPos);
    this.scene.add(splashPoints);

    this.scene.add(leapGroup);

    this.activeLeapingFish = {
      group: leapGroup,
      fishModel: fishModel,
      splash: splashPoints,
      splashTimer: 0.6,
      start: startPos.clone(),
      end: endPos.clone(),
      time: 0,
      duration: 0.85,
      onComplete: onComplete
    };
  }

  stopFishing() {
    this.clearFishingTimers();
    this.clearActiveFightFish();
    this.hideFightHUD();
    this._reelPointerHeld = false;

    if (this.activeLeapingFish) {
      if (this.activeLeapingFish.group) this.scene.remove(this.activeLeapingFish.group);
      if (this.activeLeapingFish.splash) this.scene.remove(this.activeLeapingFish.splash);
      this.activeLeapingFish = null;
    }

    if (this.myPlayer) {
      this.myPlayer.setStruggling?.(false);
      this.myPlayer.setRodTension?.(0, false);
      this.myPlayer.onReleaseBobber = null;
      this.myPlayer.onCastComplete = null;
      this.myPlayer.onJerkComplete = null;
    }

    if (this.activeFishShadow) {
      this.activeFishShadow.state = 'FREE_SWIM';
      this.activeFishShadow = null;
    }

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
    this._baitSearchDelay = 0;
    this.lineTension = 20;

    if (this.myPlayer) {
      this.myPlayer.setFishing(false);
      this.myPlayer.bendRod(false);
    }

    const fishBtn = document.getElementById('fish-btn');
    if (fishBtn) {
      fishBtn.classList.remove('biting');
      fishBtn.style.background = '';
      fishBtn.innerHTML = '🎣 Buông cần [Space]';
    }
    this.updateTourneyCastBtn('IDLE');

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
    const gotoPortalBtn = document.getElementById('goto-raft-portal-option');
    if (gotoPortalBtn) {
      gotoPortalBtn.addEventListener('click', () => {
        if (this.currentRoom !== 'island') {
          this.switchRoom('island');
        }
        if (this.isFishing || this.activeBobber || this.activeFlyingBobber || this.activeLeapingFish) {
          this.stopFishing();
        }
        if (this.myPlayer?.isSitting) {
          this.standUp();
        }
        this.clickTarget = null;
        this.clickPath = [];
        this.pendingSitSpot = null;
        if (this.myPlayer && this.myPlayer.group) {
          const pp = this.world?.portalPos || { x: 30.0, z: 0.0 };
          this.myPlayer.group.position.set(pp.x - 5.2, 0, pp.z);
          this.myPlayer.group.rotation.y = Math.PI / 2;
          this.myPlayer.floorY = 0;
          this.cameraFollowPlayer(true);
          this.sendNetworkMove(true);
        }
        const rd = document.getElementById('room-dropdown');
        if (rd) rd.style.display = 'none';
      });
    }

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

      // Switch / Manage Room button (opens Room Lobby cleanly instead of broken public room!)
      const leaveRoomBtn = document.getElementById('dropdown-leave-room-btn');
      if (leaveRoomBtn) {
        leaveRoomBtn.addEventListener('click', () => {
          roomDropdown.style.display = 'none';
          const cfg = this.currentUser
            ? this.buildUserGameConfig(this.currentUser)
            : (this.pendingUserConfig || {
              username: null,
              name: (this.myPlayer && this.myPlayer.name) || 'Bạn nhỏ',
              color: (this.myPlayer && this.myPlayer.color) || '#ff758c',
              accessory: (this.myPlayer && this.myPlayer.accessory) || 'none',
              gender: 'female'
            });
          this.openRoomLobby(cfg);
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

    // 2.4 Compact User Menu Dropdown (contains BGM mute, Guide, Profile, Logout)
    const userBadgeBtn = document.getElementById('user-badge');
    const userMenuDropdown = document.getElementById('user-menu-dropdown');
    if (userBadgeBtn && userMenuDropdown) {
      userBadgeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = userMenuDropdown.style.display === 'flex';
        userMenuDropdown.style.display = isOpen ? 'none' : 'flex';
      });
      document.addEventListener('click', (e) => {
        if (!userMenuDropdown.contains(e.target) && !userBadgeBtn.contains(e.target)) {
          userMenuDropdown.style.display = 'none';
        }
      });
      userMenuDropdown.addEventListener('click', (e) => {
        if (e.target.closest('button')) userMenuDropdown.style.display = 'none';
      });
    }

    // 2.5 Island Default BGM Mute Toggle (no channel switcher on island!)
    const islandBgmBtn = document.getElementById('island-bgm-btn');
    if (islandBgmBtn) {
      islandBgmBtn.addEventListener('click', () => {
        const muted = cozyAudio.toggleIslandMute();
        islandBgmBtn.textContent = muted ? '🔇 Nhạc Đảo: Đang tắt' : '🔊 Nhạc Đảo: Đang bật';
        this.showToast(muted ? '🔇 Đã tắt nhạc nền Đảo' : '🔊 Đã bật nhạc nền Đảo (Somewhere Sunny)');
      });
    }

    // 3. Cozy Lofi Radio Controls (Library 3D only)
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

    // =========================================================================
    // GAME PORTAL SELECT MODAL (TỰ ĐỘNG HIỆN LÊN KHI ĐI TỚI CỔNG)
    // =========================================================================
    const portalModal = document.getElementById('game-portal-select-modal');
    const closePortalBtn = document.getElementById('close-game-portal-btn');
    const dismissPortalBtn = document.getElementById('portal-dismiss-btn');
    const btnSelectRaft = document.getElementById('btn-select-raft-game');
    const btnSelectParkour = document.getElementById('btn-select-parkour-game');
    const cardChoiceRaft = document.getElementById('card-choice-raft');
    const cardChoiceParkour = document.getElementById('card-choice-parkour');

    const closePortalModal = () => {
      if (portalModal) portalModal.style.display = 'none';
      this._portalModalDismissCooldown = Date.now() + 5000;
    };

    if (closePortalBtn) closePortalBtn.addEventListener('click', closePortalModal);
    if (dismissPortalBtn) dismissPortalBtn.addEventListener('click', closePortalModal);

    if (btnSelectRaft) {
      btnSelectRaft.addEventListener('click', () => {
        if (portalModal) portalModal.style.display = 'none';
        this.enterRaftRealm();
      });
    }
    if (cardChoiceRaft) {
      cardChoiceRaft.addEventListener('click', (e) => {
        if (!e.target.closest('button')) {
          if (portalModal) portalModal.style.display = 'none';
          this.enterRaftRealm();
        }
      });
    }

    const btnSelectSki = document.getElementById('btn-select-ski-game');
    const cardChoiceSki = document.getElementById('card-choice-ski');
    if (btnSelectSki) {
      btnSelectSki.addEventListener('click', () => {
        if (portalModal) portalModal.style.display = 'none';
        this.enterSkiRealm();
      });
    }
    if (cardChoiceSki) {
      cardChoiceSki.addEventListener('click', (e) => {
        if (!e.target.closest('button')) {
          if (portalModal) portalModal.style.display = 'none';
          this.enterSkiRealm();
        }
      });
    }

    if (btnSelectParkour) {
      btnSelectParkour.addEventListener('click', () => {
        if (portalModal) portalModal.style.display = 'none';
        this.enterParkourRealm();
      });
    }
    if (cardChoiceParkour) {
      cardChoiceParkour.addEventListener('click', (e) => {
        if (!e.target.closest('button')) {
          if (portalModal) portalModal.style.display = 'none';
          this.enterParkourRealm();
        }
      });
    }

    const btnSelectFishing = document.getElementById('btn-select-fishing-game');
    const cardChoiceFishing = document.getElementById('card-choice-fishing');
    if (btnSelectFishing) {
      btnSelectFishing.addEventListener('click', () => {
        if (portalModal) portalModal.style.display = 'none';
        this.enterFishingTournament();
      });
    }
    if (cardChoiceFishing) {
      cardChoiceFishing.addEventListener('click', (e) => {
        if (!e.target.closest('button')) {
          if (portalModal) portalModal.style.display = 'none';
          this.enterFishingTournament();
        }
      });
    }

    const btnSelectBomb = document.getElementById('btn-select-bomb-game');
    const cardChoiceBomb = document.getElementById('card-choice-bomb');
    if (btnSelectBomb) {
      btnSelectBomb.addEventListener('click', () => {
        if (portalModal) portalModal.style.display = 'none';
        this.enterBombArena();
      });
    }
    if (cardChoiceBomb) {
      cardChoiceBomb.addEventListener('click', (e) => {
        if (!e.target.closest('button')) {
          if (portalModal) portalModal.style.display = 'none';
          this.enterBombArena();
        }
      });
    }

    // Direct Guide Buttons on the Portal Selection Cards (Pre-Game Guides!)
    const btnGuideRaft = document.getElementById('btn-guide-raft-game');
    if (btnGuideRaft) {
      btnGuideRaft.addEventListener('click', (e) => {
        e.stopPropagation();
        this.openRaftTutorialModal(true, 'raft_race');
      });
    }
    const btnGuideSki = document.getElementById('btn-guide-ski-game');
    if (btnGuideSki) {
      btnGuideSki.addEventListener('click', (e) => {
        e.stopPropagation();
        this.openRaftTutorialModal(true, 'ski_race');
      });
    }
    const btnGuideParkour = document.getElementById('btn-guide-parkour-game');
    if (btnGuideParkour) {
      btnGuideParkour.addEventListener('click', (e) => {
        e.stopPropagation();
        const pkGuide = document.getElementById('parkour-guide-modal');
        if (pkGuide) pkGuide.style.display = 'flex';
      });
    }
    const btnGuideFishing = document.getElementById('btn-guide-fishing-game');
    if (btnGuideFishing) {
      btnGuideFishing.addEventListener('click', (e) => {
        e.stopPropagation();
        const ftRules = document.getElementById('ft-rules-modal');
        if (ftRules) ftRules.style.display = 'flex';
      });
    }
    const btnGuideBomb = document.getElementById('btn-guide-bomb-game');
    if (btnGuideBomb) {
      btnGuideBomb.addEventListener('click', (e) => {
        e.stopPropagation();
        const bGuide = document.getElementById('bomb-quick-guide-modal');
        if (bGuide) bGuide.style.display = 'flex';
      });
    }

    const btnSelectParty = document.getElementById('btn-select-party-game');
    const cardChoiceParty = document.getElementById('card-choice-party');
    const btnGuideParty = document.getElementById('btn-guide-party-game');
    if (btnSelectParty) {
      btnSelectParty.addEventListener('click', () => {
        if (portalModal) portalModal.style.display = 'none';
        this.enterPartyRealm();
      });
    }
    if (cardChoiceParty) {
      cardChoiceParty.addEventListener('click', (e) => {
        if (!e.target.closest('button')) {
          if (portalModal) portalModal.style.display = 'none';
          this.enterPartyRealm();
        }
      });
    }
    if (btnGuideParty) {
      btnGuideParty.addEventListener('click', (e) => {
        e.stopPropagation();
        this.showToast('🎲 Máy quay 3 game ngẫu nhiên! Mỗi game 1 ván Đấu Đơn: Nhất +5đ, Nhì +3đ, Ba +1đ, 2 hạng cuối 0đ!', 4500);
      });
    }

    // 6. Fishing Action Button (Cast / Hook Set / Hold-or-Tap Reel!)
    const fishBtn = document.getElementById('fish-btn');
    if (fishBtn) {
      fishBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this._reelPointerHeld = true;
        this.handleFishingAction();
      });
      const releaseReel = () => { this._reelPointerHeld = false; };
      fishBtn.addEventListener('pointerup', releaseReel);
      fishBtn.addEventListener('pointerleave', releaseReel);
      fishBtn.addEventListener('pointercancel', releaseReel);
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
    const adminTestKeyBtn = document.getElementById('admin-test-key-btn');
    const adminRefreshStatsBtn = document.getElementById('admin-refresh-stats-btn');
    const adminApiKeyInput = document.getElementById('admin-api-key-input');
    const adminKeyStatus = document.getElementById('admin-key-status');
    const adminStatOnline = document.getElementById('admin-stat-online');
    const adminStatRiddles = document.getElementById('admin-stat-riddles');

    const getAdminHeaders = () => {
      const h = { 'Content-Type': 'application/json' };
      if (this.currentUser?.authToken) h.Authorization = `Bearer ${this.currentUser.authToken}`;
      return h;
    };

    const loadAdminStats = async () => {
      try {
        const res = await fetch('/api/admin/stats', {
          method: 'POST',
          headers: getAdminHeaders(),
          body: JSON.stringify({})
        });
        const data = await res.json();
        if (data.success) {
          if (adminStatOnline) adminStatOnline.textContent = data.onlineCount || 1;
          if (adminStatRiddles) adminStatRiddles.textContent = `${data.totalRiddles || 110}`;
          if (adminKeyStatus) {
            adminKeyStatus.style.display = 'block';
            const hintTag = data.keyHint ? ` [${data.keyHint}]` : '';
            const provTag = data.provider ? ` (${data.provider.toUpperCase()})` : '';
            if (data.hasGeminiKey && data.lastAiError) {
              adminKeyStatus.style.color = '#dc2626';
              adminKeyStatus.textContent = `⚠️ Key${hintTag}${provTag} bị từ chối (${data.lastAiError.code}): ${data.lastAiError.message}`;
            } else if (data.hasGeminiKey) {
              adminKeyStatus.style.color = '#16a34a';
              adminKeyStatus.textContent = `✅ AI API Key${hintTag}${provTag} đang hoạt động tốt trên máy chủ!`;
            } else {
              adminKeyStatus.style.color = '#d97706';
              adminKeyStatus.textContent = '⚡ Chưa có AI Key — đang dùng chế độ ngoại tuyến.';
            }
          }
        } else if (adminKeyStatus) {
          adminKeyStatus.style.display = 'block';
          adminKeyStatus.style.color = '#dc2626';
          adminKeyStatus.textContent = `⚠️ ${data.message || 'Không có quyền truy cập quản trị.'}`;
        }
      } catch (e) {}
    };

    if (adminHudBtn && adminModal) {
      adminHudBtn.addEventListener('click', () => {
        const userMenuDropdown = document.getElementById('user-menu-dropdown');
        if (userMenuDropdown) userMenuDropdown.style.display = 'none';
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
            headers: getAdminHeaders(),
            body: JSON.stringify({ message: msg })
          });
          const data = await res.json();
          if (data.success) {
            this.showToast('🚀 Đã phát thông báo toàn máy chủ!');
            adminAnnouncementInput.value = '';
          } else {
            this.showToast(data.message || 'Từ chối quyền admin');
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
            headers: getAdminHeaders(),
            body: JSON.stringify({ apiKey: key })
          });
          const data = await res.json();
          if (data.success) {
            this.showToast(data.verified === false ? '⚠️ Đã lưu Key nhưng Google từ chối! Xem trạng thái bên dưới.' : '🚀 Đã cập nhật & xác thực Gemini Key thành công!');
            adminApiKeyInput.value = '';
            loadAdminStats();
          } else {
            this.showToast(data.message || 'Từ chối quyền admin');
          }
        } catch (e) {
          this.showToast('Lỗi cập nhật Key');
        }
      });
    }

    if (adminTestKeyBtn) {
      adminTestKeyBtn.addEventListener('click', async () => {
        const draftKey = (adminApiKeyInput?.value || '').trim();
        if (adminKeyStatus) {
          adminKeyStatus.style.display = 'block';
          adminKeyStatus.style.color = '#0369a1';
          adminKeyStatus.textContent = '⏳ Đang gửi yêu cầu kiểm tra trực tiếp tới Google Gemini...';
        }
        adminTestKeyBtn.disabled = true;
        try {
          const res = await fetch('/api/admin/ai-test', {
            method: 'POST',
            headers: getAdminHeaders(),
            body: JSON.stringify(draftKey ? { apiKey: draftKey } : {})
          });
          const data = await res.json();
          if (!data.success) {
            if (adminKeyStatus) {
              adminKeyStatus.style.color = '#dc2626';
              adminKeyStatus.textContent = `⚠️ ${data.message || 'Không thể kiểm tra Key.'}`;
            }
            return;
          }
          const hintTag = data.keyHint ? ` [${data.keyHint}]` : '';
          const provTag = data.provider ? ` [${data.provider.toUpperCase()}]` : '';
          if (adminKeyStatus) {
            if (data.verified) {
              adminKeyStatus.style.color = '#16a34a';
              adminKeyStatus.textContent = `✅ Key${hintTag}${provTag} hoạt động TỐT! Model: ${data.model || 'AI'} (${data.latencyMs || 0}ms)`;
            } else if (!data.hasKey) {
              adminKeyStatus.style.color = '#d97706';
              adminKeyStatus.textContent = '⚡ Chưa có Key để kiểm tra (hãy dán key Gemini / Groq / OpenRouter vào ô).';
            } else {
              adminKeyStatus.style.color = '#dc2626';
              const err = data.lastAiError || {};
              adminKeyStatus.textContent = `❌ Key${hintTag}${provTag} lỗi (${err.code || 'ERR'}): ${err.message || 'Từ chối'}`;
            }
          }
        } catch (e) {
          if (adminKeyStatus) {
            adminKeyStatus.style.color = '#dc2626';
            adminKeyStatus.textContent = '⚠️ Lỗi mạng khi kiểm tra Key.';
          }
        } finally {
          adminTestKeyBtn.disabled = false;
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
        this.copyTextSafe(code).then(() => {
          this.showToast(`Đã sao chép mã phòng: ${code.toUpperCase()} 📑`);
        }).catch(() => {
          this.showToast('Không thể sao chép mã phòng.');
        });
      });
    }

    const copyUrlBtn = document.getElementById('copy-url-btn');
    const urlInput = document.getElementById('share-modal-url-input');
    if (copyUrlBtn && urlInput) {
      copyUrlBtn.addEventListener('click', () => {
        this.copyTextSafe(urlInput.value).then(() => {
          this.showToast('Đã sao chép link mời bạn bè! ✨');
        }).catch(() => {
          this.showToast('Không thể sao chép link mời.');
        });
      });
    }

    // 14. Smart TV & Watch Together Controls
    this.setupSmartTV();

    // 15. Grand Library Features (Corkboard, Flashcards, Leaderboard, Deep Focus & Weather Mood Pill)
    this.initStudyFeatures();

    const moodBtn = document.getElementById('library-mood-btn');
    const libraryMoods = [
      { id: 'sunset', label: '🌅 Hoàng hôn' },
      { id: 'rain', label: '🌧️ Đêm mưa' },
      { id: 'snow', label: '❄️ Tuyết rơi' },
      { id: 'morning', label: '☀️ Nắng sáng' }
    ];
    this.currentLibraryMood = 'sunset';
    this.applyLibraryMood = (moodId) => {
      const found = libraryMoods.find(m => m.id === moodId) || libraryMoods[0];
      this.currentLibraryMood = found.id;
      if (moodBtn) moodBtn.textContent = found.label;
      if (this.world && this.world.setLibraryMood) {
        this.world.setLibraryMood(found.id);
      }
    };
    if (moodBtn) {
      moodBtn.addEventListener('click', () => {
        if (!this.isCurrentRoomHost()) {
          this.showToast('👑 Chỉ Chủ phòng mới chỉnh được thời tiết Thư Viện!', 2600);
          return;
        }
        const curIdx = libraryMoods.findIndex(m => m.id === this.currentLibraryMood);
        const next = libraryMoods[(curIdx + 1) % libraryMoods.length];
        this.applyLibraryMood(next.id);
        if (this.socket && this.socket.connected) {
          this.socket.emit('library-mood-change', { mood: next.id });
        }
      });
    }

    // Eco Island Season/Weather Toggle + Quick-Nav Compass
    const islandWeatherBtn = document.getElementById('island-weather-btn');
    const syncIslandWeatherPill = (info) => {
      if (!islandWeatherBtn || !info) return;
      islandWeatherBtn.textContent = (info.label || '🌸').split(' ')[0];
      islandWeatherBtn.title = `Thời tiết: ${info.label} (bấm để đổi)`;
    };
    if (this.world) {
      this.world.onIslandSeasonChange = syncIslandWeatherPill;
      if (this.world.getIslandSeasonInfo) syncIslandWeatherPill(this.world.getIslandSeasonInfo());
    }
    if (islandWeatherBtn) {
      islandWeatherBtn.addEventListener('click', () => {
        if (!this.world?.cycleIslandSeason) return;
        const info = this.world.cycleIslandSeason(true);
        syncIslandWeatherPill(info);
        if (info?.toast) this.showToast(info.toast);
      });
    }

    const islandQuickNav = document.getElementById('island-quick-nav');
    const islandNavToggleBtn = document.getElementById('island-nav-toggle-btn');
    if (islandNavToggleBtn && islandQuickNav) {
      islandNavToggleBtn.addEventListener('click', () => {
        const collapsed = islandQuickNav.classList.toggle('minimized');
        islandNavToggleBtn.textContent = collapsed ? '+' : '−';
      });
    }
    if (islandQuickNav) {
      const spots = {
        campfire: { x: 0.0, z: 4.2, lookZ: 0.0, label: '🔥 Lửa Trại Trung Tâm' },
        portal: { x: 27.5, z: 0.0, lookX: 34.0, lookZ: 0.0, label: '🌀 Cổng Bí Cảnh Trò Chơi' },
        pond: { x: -10.2, z: 14.5, lookX: -19.5, lookZ: 14.5, label: '🎣 Bờ Hồ Câu Cá' },
        mushroom: { x: 31.2, z: -21.5, lookX: 37.5, lookZ: -18.5, label: '🍄 Vườn Nấm Nhún' },
        windmill: { x: 0.0, z: -28.8, lookX: 0.0, lookZ: -34.0, label: '🌬️ Cối Xay Gió Bắc' },
        lighthouse: { x: -29.5, z: -8.5, lookX: -35.0, lookZ: -10.0, label: '🗼 Ngọn Hải Đăng' }
      };
      islandQuickNav.querySelectorAll('.island-nav-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (this.currentRoom !== 'island' || !this.myPlayer) return;
          const sp = spots[btn.dataset.spot];
          if (!sp) return;
          if (this.myPlayer.isSitting) this.standUp?.();
          this.pendingSitSpot = null;
          this.clickPath = [];
          this.clickTarget = null;
          this.myPlayer.group.position.set(sp.x, 0, sp.z);
          if (sp.lookX !== undefined || sp.lookZ !== undefined) {
            this.myPlayer.group.rotation.y = Math.atan2((sp.lookX ?? sp.x) - sp.x, (sp.lookZ ?? sp.z) - sp.z);
          }
          if (this.controls) {
            this.controls.target.set(sp.x, 1.0, sp.z);
            this.controls.update();
          }
          this.sendNetworkMove(true);
          this.showToast(`🧭 Đã tới ${sp.label}`);
        });
      });
    }

    // Library 3D & Eco Island Guide Modal Controls
    const cozyGuideBtn = document.getElementById('cozy-guide-btn');
    const cozyGuideModal = document.getElementById('cozy-guide-modal');
    const closeCozyGuideBtn = document.getElementById('close-cozy-guide-btn');
    const okCozyGuideBtn = document.getElementById('cozy-guide-ok-btn');
    if (cozyGuideBtn) {
      cozyGuideBtn.addEventListener('click', () => this.openCozyGuideModal());
    }
    [closeCozyGuideBtn, okCozyGuideBtn].forEach((btn) => {
      if (btn && cozyGuideModal) {
        btn.addEventListener('click', () => {
          cozyGuideModal.style.display = 'none';
        });
      }
    });
    if (cozyGuideModal) {
      cozyGuideModal.addEventListener('click', (e) => {
        if (e.target === cozyGuideModal) cozyGuideModal.style.display = 'none';
      });
    }
  }

  setCinemaCamera() {
    if (this.controls && this.camera) {
      this.isCinemaMode = true;
      this.controls.target.set(0, 3.4, -11.75);
      this.camera.position.set(0, 3.4, -5.6);
      if (!(this.isRaftOrSkiSpace() && this.raftGame && !this.raftGame.freeCam)) {
      this.controls.update();
    }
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
    const askPermBtn = document.getElementById('tv-ask-permission-btn');
    const permApproveBtn = document.getElementById('tv-perm-approve-btn');
    const permDenyBtn = document.getElementById('tv-perm-deny-btn');

    if (closeTvBtn) {
      closeTvBtn.addEventListener('click', () => this.closeSmartTV());
    }

    if (stopTvBtn) {
      stopTvBtn.addEventListener('click', () => this.stopTVVideo());
    }

    if (askPermBtn) {
      askPermBtn.addEventListener('click', () => this.requestTVPermissionFromHolder());
    }

    if (permApproveBtn) {
      permApproveBtn.addEventListener('click', () => this.respondTVPermission(true));
    }

    if (permDenyBtn) {
      permDenyBtn.addEventListener('click', () => this.respondTVPermission(false));
    }

    if (tvForm && tvInput) {
      tvForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const holder = this.getTVLockHolder();
        if (holder) {
          this.showToast(`🔒 ${holder.name} đang điều khiển Smart TV, bạn không thể chen ngang lúc này!`, 3200);
          this.updateTVRemoteLockUI();
          return;
        }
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
        const holder = this.getTVLockHolder();
        if (holder) {
          this.showToast(`🔒 ${holder.name} đang điều khiển Smart TV, bạn không thể chen ngang lúc này!`, 3200);
          this.updateTVRemoteLockUI();
          return;
        }
        document.querySelectorAll('.tv-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        const videoId = chip.getAttribute('data-vid');
        const title = chip.getAttribute('data-title') || chip.innerText.trim();
        this.changeTVVideo(videoId, title);
        this.closeSmartTV();
      });
    });
  }

  getTVLockHolder() {
    const myId = this.socket ? this.socket.id : null;
    if (this.tvControllerSocketId && this.tvControllerSocketId !== myId) {
      return {
        socketId: this.tvControllerSocketId,
        name: this.tvControllerName || this.currentTVSender || 'Người chơi khác',
        reason: 'playing'
      };
    }
    if (this.tvModalHolderSocketId && this.tvModalHolderSocketId !== myId) {
      return {
        socketId: this.tvModalHolderSocketId,
        name: this.tvModalHolderName || 'Người chơi khác',
        reason: 'selecting'
      };
    }
    return null;
  }

  requestTVPermissionFromHolder() {
    const holder = this.getTVLockHolder();
    if (!holder) {
      this.tvPermissionPendingTo = null;
      if (this.socket && this.currentRoom === 'study') {
        this.socket.emit('tv-request-control');
      }
      this.updateTVRemoteLockUI();
      return;
    }
    if (this.tvPermissionPendingTo === holder.socketId) return;
    if (this.socket && this.currentRoom === 'study') {
      this.tvPermissionPendingTo = holder.socketId;
      this.socket.emit('tv-ask-permission');
      if (this._tvPermTimeout) clearTimeout(this._tvPermTimeout);
      this._tvPermTimeout = setTimeout(() => {
        if (this.tvPermissionPendingTo === holder.socketId) {
          this.tvPermissionPendingTo = null;
          this.updateTVRemoteLockUI();
        }
      }, 20000);
      this.updateTVRemoteLockUI();
    }
  }

  respondTVPermission(approve) {
    if (!this.tvIncomingRequests || this.tvIncomingRequests.length === 0) {
      this.renderIncomingTVPermissionPrompt();
      return;
    }
    const req = this.tvIncomingRequests.shift();
    if (this.socket && req && req.requesterSocketId) {
      this.socket.emit('tv-respond-permission', {
        requesterSocketId: req.requesterSocketId,
        approve: Boolean(approve)
      });
    }
    this.renderIncomingTVPermissionPrompt();
  }

  renderIncomingTVPermissionPrompt() {
    const promptEl = document.getElementById('tv-permission-prompt');
    const textEl = document.getElementById('tv-perm-prompt-text');
    if (!promptEl || !textEl) return;

    const req = (this.tvIncomingRequests && this.tvIncomingRequests.length > 0)
      ? this.tvIncomingRequests[0]
      : null;

    if (!req || this.currentRoom !== 'study') {
      promptEl.style.display = 'none';
      return;
    }

    const queueHint = this.tvIncomingRequests.length > 1
      ? ` (còn ${this.tvIncomingRequests.length - 1} yêu cầu khác)`
      : '';
    textEl.textContent = `${req.requesterName || 'Thành viên khác'} đang xin quyền chuyển kênh / điều khiển Smart TV${queueHint}.`;
    promptEl.style.display = 'flex';
  }

  updateTVRemoteLockUI() {
    const holder = this.getTVLockHolder();
    const locked = Boolean(holder);
    if (!locked || (this.tvPermissionPendingTo && this.tvPermissionPendingTo !== holder.socketId)) {
      this.tvPermissionPendingTo = null;
    }

    const subtitle = document.getElementById('tv-status-subtitle');
    if (subtitle) {
      if (this.currentTVVideoId) {
        if (this.tvControllerSocketId) {
          const ctrlName = this.tvControllerName || this.currentTVSender || 'Thành viên';
          subtitle.innerText = `Đang chiếu trên TV 3D: ${this.currentTVTitle || 'Video YouTube'} • Đang điều khiển: ${ctrlName}`;
        } else {
          subtitle.innerText = `Đang chiếu trên TV 3D: ${this.currentTVTitle || 'Video YouTube'} • TV đang trống quyền điều khiển`;
        }
      } else if (holder) {
        subtitle.innerText = `🔒 ${holder.name} đang mở bảng điều khiển Smart TV`;
      } else {
        subtitle.innerText = 'Đang phát trực tiếp trên màn hình TV 3D trên tường phòng học';
      }
    }

    const banner = document.getElementById('tv-lock-banner');
    const lockText = document.getElementById('tv-lock-text');
    const askPermBtn = document.getElementById('tv-ask-permission-btn');
    if (banner) {
      if (locked) {
        const actionDesc = (holder.reason === 'selecting')
          ? 'mở chọn kênh'
          : 'điều khiển phát video';
        const msg = `🔒 Smart TV đang được ${holder.name} ${actionDesc}. Bạn cần được ${holder.name} cấp quyền mới có thể đổi kênh hoặc tắt TV.`;
        if (lockText) {
          lockText.textContent = msg;
        } else {
          banner.textContent = msg;
        }
        if (askPermBtn) {
          const waiting = (this.tvPermissionPendingTo === holder.socketId);
          askPermBtn.disabled = waiting;
          askPermBtn.textContent = waiting
            ? `⏳ Đang chờ ${holder.name} phản hồi...`
            : '🙋 Xin quyền điều khiển TV';
          askPermBtn.style.display = 'inline-block';
        }
        banner.style.display = 'flex';
      } else {
        banner.style.display = 'none';
      }
    }

    const urlInput = document.getElementById('tv-url-input');
    const playBtn = document.querySelector('#tv-url-form .tv-play-btn');
    const stopBtn = document.getElementById('tv-remote-stop-btn');
    if (urlInput) urlInput.disabled = locked;
    if (playBtn) {
      playBtn.disabled = locked;
      playBtn.style.opacity = locked ? '0.45' : '1';
      playBtn.style.cursor = locked ? 'not-allowed' : 'pointer';
    }
    if (stopBtn) {
      stopBtn.disabled = locked;
      stopBtn.style.opacity = locked ? '0.45' : '1';
      stopBtn.style.cursor = locked ? 'not-allowed' : 'pointer';
    }
    document.querySelectorAll('.tv-chip').forEach((chip) => {
      chip.disabled = locked;
      chip.style.opacity = locked ? '0.45' : '1';
      chip.style.cursor = locked ? 'not-allowed' : 'pointer';
      const vid = chip.getAttribute('data-vid');
      chip.classList.toggle('active', Boolean(this.currentTVVideoId && vid === this.currentTVVideoId));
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
    if (this.currentRoom !== 'study') return;
    const tvModal = document.getElementById('tv-modal');
    if (!tvModal) return;
    if (tvModal.style.display === 'none' || tvModal.style.display === '') {
      tvModal.style.display = 'flex';
      if (this.socket && this.currentRoom === 'study') {
        this.socket.emit('tv-request-control');
      }
      this.updateTVRemoteLockUI();
      cozyAudio.playEmote();
    } else {
      this.closeSmartTV();
    }
  }

  closeSmartTV() {
    const tvModal = document.getElementById('tv-modal');
    if (tvModal && tvModal.style.display !== 'none') {
      tvModal.style.display = 'none';
      if (this.socket && this.currentRoom === 'study') {
        this.socket.emit('tv-release-modal');
      }
    }
  }

  changeTVVideo(videoId, title) {
    if (!videoId) return;
    const holder = this.getTVLockHolder();
    if (holder) {
      this.showToast(`🔒 ${holder.name} đang điều khiển Smart TV, bạn không thể chen ngang lúc này!`, 3200);
      this.updateTVRemoteLockUI();
      return;
    }
    const myName = this.myPlayer ? this.myPlayer.name : 'Bạn';
    if (this.socket) {
      this.tvControllerSocketId = this.socket.id;
      this.tvControllerName = myName;
      this.tvModalHolderSocketId = null;
      this.socket.emit('tv-change-video', { videoId, title });
    }
    this.updateTVPlayer(videoId, title, myName);
    this.showToast(`🚀 Đang chiếu lên TV 3D: ${title}`, 3500);
  }

  handleTVSync(data) {
    this.tvControllerSocketId = data?.controllerSocketId || null;
    this.tvControllerName = data?.controllerName || null;
    this.tvModalHolderSocketId = data?.modalOpenBySocketId || null;
    this.tvModalHolderName = data?.modalOpenByName || null;

    if (!data || !data.videoId) {
      this.currentTVVideoId = null;
      this.currentTVTitle = 'Chế độ chờ';
      this.currentTVSender = null;
      const tvIframe = document.getElementById('tv-world-iframe');
      if (tvIframe) tvIframe.src = '';
      const tvContainer = document.getElementById('tv-world-container');
      if (tvContainer) tvContainer.style.display = 'none';
      if (this.world && this.world.studyTVScreenMesh) {
        this.world.studyTVScreenMesh.visible = (this.currentRoom === 'study');
        if (this.world.setStudyTVChannel) {
          this.world.setStudyTVChannel('lofi', 'Màn hình chờ TV 3D (Đang tắt)', 'Hệ thống', null);
        }
      }
      this.updateTVRemoteLockUI();
      return;
    }
    this.updateTVPlayer(data.videoId, data.title, data.senderName);
  }

  isPlayerInLoftSoundproofZone() {
    if (this.currentRoom !== 'study' || !this.myPlayer || !this.myPlayer.group) return false;
    const p = this.myPlayer.group.position;
    const z = this.world?.loftSoundproofZone || { minY: 2.55, maxX: -10.15, minZ: -11.6, maxZ: 3.3 };
    return p.y >= z.minY && p.x <= z.maxX && p.z >= z.minZ && p.z <= z.maxZ;
  }

  applyYouTubeTVMuteState(muted) {
    this.isLoftTVMuted = !!muted;
    const tvIframe = document.getElementById('tv-world-iframe');
    if (tvIframe && tvIframe.src && tvIframe.contentWindow) {
      try {
        tvIframe.contentWindow.postMessage(JSON.stringify({
          event: 'command',
          func: muted ? 'mute' : 'unMute',
          args: []
        }), '*');
        tvIframe.contentWindow.postMessage(JSON.stringify({
          event: 'command',
          func: 'setVolume',
          args: [muted ? 0 : 100]
        }), '*');
      } catch (e) {}
    }
  }

  updateLoftSoundproofing(_silent = false) {
    const inLoft = this.isPlayerInLoftSoundproofZone();
    if (inLoft !== this._wasInLoftSoundproofZone) {
      this._wasInLoftSoundproofZone = inLoft;
      // Upstairs loft silently mutes TV by default (voice mic remains active); downstairs restores TV audio.
      this.applyYouTubeTVMuteState(inLoft);
    }
  }

  updateTVPlayer(videoId, title, senderName) {
    if (typeof videoId !== 'string' || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return;
    this.currentTVVideoId = videoId;
    this.currentTVTitle = title;
    this.currentTVSender = senderName || 'Hệ thống';

    this.updateTVRemoteLockUI();

    const tvIframe = document.getElementById('tv-world-iframe');
    const tvContainer = document.getElementById('tv-world-container');
    if (tvIframe) {
      const muteParam = this.isPlayerInLoftSoundproofZone() ? 1 : 0;
      const targetSrc = `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=${muteParam}&controls=1&enablejsapi=1&playsinline=1&rel=0`;
      if (!tvIframe.src || !tvIframe.src.includes(videoId)) {
        tvIframe.onload = () => {
          this.applyYouTubeTVMuteState(this.isPlayerInLoftSoundproofZone());
        };
        tvIframe.src = targetSrc;
      } else {
        this.applyYouTubeTVMuteState(this.isPlayerInLoftSoundproofZone());
      }
    }
    if (tvContainer && this.currentRoom === 'study') {
      this.updateTVScreenProjection();
      if (this.world && this.world.studyTVScreenMesh) {
        this.world.studyTVScreenMesh.visible = false;
      }
    }

    // Stop procedural radio & sync Radio UI state so it doesn't clash with the YouTube video audio
    if (window.cozyAudio && window.cozyAudio.stopRadio) {
      window.cozyAudio.stopRadio();
    }
    this.isRadioPlaying = false;
    const radioPlayBtn = document.getElementById('radio-play-btn');
    if (radioPlayBtn) radioPlayBtn.textContent = '▶️ Phát Nhạc';
    const radioDisc = document.getElementById('radio-disc-icon');
    if (radioDisc) radioDisc.classList.remove('spinning');
    const radioStatus = document.getElementById('radio-track-status');
    if (radioStatus) radioStatus.textContent = '⏸️ Đã tạm dừng (Smart TV đang phát)';
    const radioToggleBtn = document.getElementById('radio-toggle-btn');
    if (radioToggleBtn) radioToggleBtn.classList.remove('active');
  }

  stopTVVideo() {
    const holder = this.getTVLockHolder();
    if (holder) {
      this.showToast(`🔒 Chỉ ${holder.name} (người đang điều khiển) mới có thể tắt Smart TV!`, 3200);
      this.updateTVRemoteLockUI();
      return;
    }
    if (this.socket && this.currentRoom === 'study') {
      this.socket.emit('tv-stop-video');
    }
    this.currentTVVideoId = null;
    this.currentTVTitle = 'Chế độ chờ';
    this.currentTVSender = null;
    this.tvControllerSocketId = null;
    this.tvControllerName = null;
    this.tvModalHolderSocketId = null;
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
    this.updateTVRemoteLockUI();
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
    const tvModal = document.getElementById('tv-modal');
    const profileModal = document.getElementById('profile-modal');
    const adminModal = document.getElementById('admin-modal');
    const shareModal = document.getElementById('share-room-modal');
    const lobbyModal = document.getElementById('room-lobby-modal');
    const authModal = document.getElementById('auth-modal');
    const todoModal = document.getElementById('todo-board-modal');
    const flashcardModal = document.getElementById('flashcard-modal');
    const poetryModal = document.getElementById('poetry-reading-modal');
    const lbModal = document.getElementById('study-leaderboard-modal');
    const cozyGuideModal = document.getElementById('cozy-guide-modal');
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
      (poetryModal && poetryModal.style.display !== 'none' && poetryModal.style.display !== '') ||
      (lbModal && lbModal.style.display !== 'none' && lbModal.style.display !== '') ||
      (cozyGuideModal && cozyGuideModal.style.display !== 'none' && cozyGuideModal.style.display !== '')
    ) {
      container.style.display = 'none';
      return;
    }

    const mesh = this.world.studyTVScreenMesh;
    mesh.updateMatrixWorld(true);

    const tvWorldPos = new THREE.Vector3(0, 3.4, -11.63);
    const camPos = this.camera.position;

    // Check if camera is in front of the TV wall
    if (camPos.z <= -11.4) {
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

  getFishingRodSkins() {
    return [
      {
        id: 'bamboo',
        name: 'Cần Trúc Mộc',
        emoji: '🎋',
        desc: 'Cần câu trúc thủ công truyền thống, nhẹ nhàng thư thái.',
        color: '#d97706',
        reqText: 'Mặc định (Miễn phí)',
        checkUnlock: () => true
      },
      {
        id: 'sakura',
        name: 'Cần Hoa Anh Đào',
        emoji: '🌸',
        desc: 'Sơn mài hồng đào đính 5 cánh hoa anh đào lấp lánh.',
        color: '#f472b6',
        reqText: 'Câu đủ 3 con cá bất kỳ',
        checkUnlock: (st) => st.totalCaught >= 3
      },
      {
        id: 'coral',
        name: 'Cần San Hô Đại Dương',
        emoji: '🌊',
        desc: 'Ánh ngọc lam biển sâu, cuốn dây pha lê thanh thoát.',
        color: '#06b6d4',
        reqText: 'Câu được 1 cá Đặc biệt/Hiếm hoặc đủ 6 cá',
        checkUnlock: (st) => st.rareOrAbove >= 1 || st.totalCaught >= 6
      },
      {
        id: 'thunder',
        name: 'Cần Lôi Long Sét',
        emoji: '⚡',
        desc: 'Sợi carbon chàm quấn 3 vòng năng lượng sấm sét xanh.',
        color: '#6366f1',
        reqText: 'Câu được 1 cá Quý hiếm/Sử thi hoặc đủ 12 cá',
        checkUnlock: (st) => st.epicOrAbove >= 1 || st.totalCaught >= 12
      },
      {
        id: 'phoenix',
        name: 'Cần Hỏa Phượng Hoàng',
        emoji: '🔥',
        desc: 'Đỏ rực lửa phượng hoàng kèm chóp lửa vàng rực cháy.',
        color: '#ef4444',
        reqText: 'Câu được 1 cá Huyền Thoại hoặc đủ 20 cá',
        checkUnlock: (st) => st.legendaryCount >= 1 || st.totalCaught >= 20
      },
      {
        id: 'celestial',
        name: 'Cần Thiên Đế Tinh Tú',
        emoji: '👑',
        desc: 'Cần câu ánh sao hoàng kim đỉnh cao kèm tinh thể xoay trên ngọn!',
        color: '#eab308',
        reqText: 'Câu đủ 2 cá Huyền Thoại hoặc tổng ≥ 35 kg cá',
        checkUnlock: (st) => st.legendaryCount >= 2 || st.totalWeightKg >= 35
      }
    ];
  }

  getFishingStats() {
    let totalCaught = 0;
    let rareOrAbove = 0;
    let epicOrAbove = 0;
    let legendaryCount = 0;
    let totalWeightKg = 0;

    FISH_LOOT.forEach((loot) => {
      const entry = this.fishInventory[loot.name];
      if (!entry || !entry.count) return;
      totalCaught += entry.count;
      const avgW = parseFloat(entry.maxWeightKg || entry.lastWeightKg || entry.weightKg || 1.2) || 1.2;
      totalWeightKg += avgW * entry.count;
      const rar = loot.rarity || entry.rarity || 'common';
      if (rar === 'rare' || rar === 'epic' || rar === 'legendary' || rar === 'mythic') rareOrAbove += entry.count;
      if (rar === 'epic' || rar === 'legendary' || rar === 'mythic') epicOrAbove += entry.count;
      if (rar === 'legendary' || rar === 'mythic') legendaryCount += entry.count;
    });

    return { totalCaught, rareOrAbove, epicOrAbove, legendaryCount, totalWeightKg };
  }

  equipRodSkin(skinId) {
    const skins = this.getFishingRodSkins();
    const stats = this.getFishingStats();
    const target = skins.find((s) => s.id === skinId);
    if (!target) return;
    if (!target.checkUnlock(stats)) {
      this.showToast(`🔒 Chưa mở khóa ${target.name}! Điều kiện: ${target.reqText}`);
      return;
    }
    this.activeRodSkin = target.id;
    try { localStorage.setItem('cozy_rod_skin', target.id); } catch (e) {}
    this.syncCloudUserData({ activeRodSkin: target.id });
    if (this.myPlayer && this.myPlayer.setRodSkin) {
      this.myPlayer.setRodSkin(target.id);
    }
    cozyAudio.playQuizSuccess();
    this.showToast(`✨ Đã trang bị ${target.emoji} ${target.name}!`);
    this.renderFishBasketModal();
  }

  renderFishBasketModal() {
    const grid = document.getElementById('fish-grid');
    const rodGrid = document.getElementById('rod-skins-grid');
    const filterBar = document.getElementById('fish-filter-bar');
    const summary = document.getElementById('basket-summary-text');
    if (!grid) return;

    if (!this._fishBasketFilter) this._fishBasketFilter = 'all';

    // Wire basket tabs once
    const tabFish = document.getElementById('basket-tab-fish');
    const tabRods = document.getElementById('basket-tab-rods');
    if (tabFish && tabRods && !tabFish._bound) {
      tabFish._bound = true;
      tabFish.addEventListener('click', () => {
        tabFish.classList.add('active');
        tabRods.classList.remove('active');
        if (grid) grid.style.display = 'grid';
        if (filterBar) filterBar.style.display = 'flex';
        if (rodGrid) rodGrid.style.display = 'none';
      });
      tabRods.addEventListener('click', () => {
        tabRods.classList.add('active');
        tabFish.classList.remove('active');
        if (grid) grid.style.display = 'none';
        if (filterBar) filterBar.style.display = 'none';
        if (rodGrid) rodGrid.style.display = 'grid';
      });
    }

    // Wire rarity filter pills once
    if (filterBar && !filterBar._bound) {
      filterBar._bound = true;
      filterBar.querySelectorAll('.fish-filter-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          this._fishBasketFilter = btn.dataset.rarity || 'all';
          filterBar.querySelectorAll('.fish-filter-pill').forEach(b => b.classList.toggle('active', b === btn));
          this.renderFishBasketModal();
        });
      });
    }

    grid.innerHTML = '';
    let caughtSpecies = 0;
    let totalCaughtCount = 0;

    const rarityLabels = {
      common: 'Phổ biến',
      uncommon: 'Đặc biệt',
      rare: 'Quý hiếm',
      epic: 'Cực phẩm',
      legendary: 'Huyền thoại'
    };

    FISH_LOOT.forEach(loot => {
      const entry = this.fishInventory[loot.name];
      const count = entry ? entry.count : 0;
      if (count > 0) {
        caughtSpecies++;
        totalCaughtCount += count;
      }

      const rar = loot.rarity || 'common';
      if (this._fishBasketFilter !== 'all' && rar !== this._fishBasketFilter) return;

      const rarityClass = `rarity-${rar}`;
      const rarityText = loot.rarityLabel || rarityLabels[rar] || 'Phổ biến';
      const maxKg = entry ? Number(entry.maxWeightKg || entry.lastWeightKg || entry.weightKg || 0) : 0;

      const card = document.createElement('div');
      card.className = `fish-card card-rarity-${rar} ${count > 0 ? '' : 'locked'}`;
      card.innerHTML = `
        <div class="fish-card-art-wrap">
          ${renderFishSVG(loot, { locked: count <= 0, size: 68, animated: count > 0 })}
        </div>
        <div class="fish-card-info">
          <div class="fish-card-title">
            <span>${count > 0 ? loot.name : '??? (Chưa câu được)'}</span>
            ${count > 0 ? `<span class="fish-card-qty">x${count}</span>` : ''}
          </div>
          <div class="fish-card-desc">${count > 0 ? loot.desc : 'Hãy buông cần câu tại hồ nước để khám phá loài này!'}</div>
          <div class="fish-card-meta-row">
            <span class="fish-card-rarity ${rarityClass}">${rarityText}</span>
            ${count > 0 && maxKg > 0 ? `<span class="fish-card-record">🏆 ${maxKg.toFixed(1)} kg</span>` : ''}
          </div>
        </div>
      `;
      grid.appendChild(card);
    });

    // Render 6 Unlockable 3D Fishing Rod Skins!
    const stats = this.getFishingStats();
    if (rodGrid) {
      const skins = this.getFishingRodSkins();
      rodGrid.innerHTML = '';
      skins.forEach((sk) => {
        const unlocked = sk.checkUnlock(stats);
        const equipped = (this.activeRodSkin === sk.id);
        const card = document.createElement('div');
        card.className = `rod-skin-card ${unlocked ? 'unlocked' : 'locked'} ${equipped ? 'equipped' : ''}`;
        card.style.borderLeft = `5px solid ${sk.color}`;
        card.innerHTML = `
          <div class="rod-skin-icon">${sk.emoji}</div>
          <div class="rod-skin-body">
            <div class="rod-skin-title">${sk.name}</div>
            <div class="rod-skin-desc">${sk.desc}</div>
            <div class="rod-skin-req">${unlocked ? '✅ Đã mở khóa' : '🔒 ' + sk.reqText}</div>
          </div>
          <button type="button" class="rod-equip-btn ${equipped ? 'is-equipped' : ''}" ${!unlocked ? 'disabled' : ''}>
            ${equipped ? '✓ Đang dùng' : (unlocked ? 'Trang bị' : 'Khóa')}
          </button>
        `;
        const btn = card.querySelector('.rod-equip-btn');
        if (btn && unlocked && !equipped) {
          btn.addEventListener('click', () => this.equipRodSkin(sk.id));
        }
        rodGrid.appendChild(card);
      });
    }

    if (summary) {
      summary.textContent = `Đã sưu tầm ${caughtSpecies}/${FISH_LOOT.length} loài (${totalCaughtCount} cá • ${stats.totalWeightKg.toFixed(1)} kg) — Mở khóa Skin Cần Câu 3D!`;
    }
  }

  sendEmote(emote) {
    if (!this.myPlayer) return;
    if (this.currentRoom !== 'island' && this.currentRoom !== 'study') return;
    this._lastLocalEmoteAt = Date.now();
    this.myPlayer.showBubble(emote, true);
    cozyAudio.playEmote();
    if (emote === '👋' && this.myPlayer.playWaveAnimation) {
      this.myPlayer.playWaveAnimation();
    }
    if (this.socket && this.socket.connected) {
      this.socket.emit('player-emote', { emote });
    }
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
    li.innerHTML = `<span class="chat-time">${this.escapeHTML(time)}</span> <strong>${this.escapeHTML(name)}:</strong> <span>${this.escapeHTML(message)}</span>`;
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

  clearToast() {
    clearTimeout(this.toastTimer);
    const toast = document.getElementById('toast');
    if (toast) toast.classList.remove('show');
  }

  showToast(msg, duration = 2600) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, duration);
  }

  checkIslandCollision(x, z, pr = 0.28) {
    // 1. Must stay within expanded Island Grass boundary (Radius 36m -> safe walkable 34.4m)
    const maxR = (this.world && this.world.islandRadius ? this.world.islandRadius - 1.6 : 34.4);
    if (Math.hypot(x, z) >= maxR) {
      return true;
    }

    const isTargetingSpot = (spotId) => {
      const matchSpot = (spot) => {
        if (!spot) return false;
        if (spot.id === spotId) return true;
        if (spot.id && spot.id.startsWith(spotId)) return true;
        if (spot.benchIdx !== undefined && `fire-bench-${spot.benchIdx}` === spotId) return true;
        return false;
      };
      if (matchSpot(this.pendingSitSpot)) return true;
      if (this.myPlayer?.isSitting && matchSpot(this.myPlayer?.sitSpot)) return true;
      return false;
    };

    // 2. Campfire Pit (Center at (0, 0), stones radius 1.15m)
    if (Math.hypot(x, z) < 1.15 + pr) {
      return true;
    }

    // 3. Campfire 4 Solid Wooden Logs
    if (!isTargetingSpot('fire-bench-0') && Math.abs(x) < 1.05 + pr && Math.abs(z - (-2.6)) < 0.32 + pr) return true;
    if (!isTargetingSpot('fire-bench-2') && Math.abs(x) < 1.05 + pr && Math.abs(z - 2.6) < 0.32 + pr) return true;
    if (!isTargetingSpot('fire-bench-1') && Math.abs(x - 2.6) < 0.32 + pr && Math.abs(z) < 1.05 + pr) return true;
    if (!isTargetingSpot('fire-bench-3') && Math.abs(x - (-2.6)) < 0.32 + pr && Math.abs(z) < 1.05 + pr) return true;

    // 4. Waterfall Rock Cliff & Grand 8.4m Lake Water Barrier (Bounded strictly to cliff footprint!)
    const pc = this.getPondCenter();
    const pondR = pc.radius || 8.4;
    const plx = x - pc.x;
    const plz = z - pc.z;
    if (plx <= -(pondR - 3.2) && plx >= -(pondR + 4.8) && Math.abs(plz) <= 4.3) {
      return true;
    }

    const distToPond = Math.hypot(plx, plz);
    if (distToPond < pondR + 0.05) {
      const onPierPlatform = (plx >= -2.5 && plx <= 0.35 && Math.abs(plz) <= 2.2);
      const onPierWalkway = (plx >= -0.2 && plx <= pondR + 1.0 && Math.abs(plz) <= 1.32);
      if (!onPierPlatform && !onPierWalkway) {
        return true;
      }
    }

    // 5. Cozy Double Swing at (14.0, 9.0)
    const isTargetingAnySwing = isTargetingSpot('island-swing-1') || isTargetingSpot('island-swing-2') || isTargetingSpot('island-swing');
    if (!isTargetingAnySwing) {
      const sw = (this.world && this.world.swingConfig) || { x: 14.0, z: 9.0, rot: -2.15 };
      const dx = x - sw.x;
      const dz = z - sw.z;
      const cosR = Math.cos(sw.rot);
      const sinR = Math.sin(sw.rot);
      const lx = dx * cosR - dz * sinR;
      const lz = dx * sinR + dz * cosR;
      if (Math.abs(lx) < 1.95 + pr && Math.abs(lz) < 0.65 + pr) {
        return true;
      }
    }

    // 6. North Cozy Windmill Tower at (0, -34.0) & Alpine Cottage Cabin at (8.5, -33.5)
    if (Math.hypot(x - 0, z - (-34.0)) < 2.6 + pr) return true;
    if (Math.hypot(x - 8.5, z - (-33.5)) < 2.65 + pr) return true;

    // 7. Tall Coastal Lighthouse at (-35.0, -10.0) & Marble Fountain Basin at (18.0, 22.0)
    if (Math.hypot(x - (-35.0), z - (-10.0)) < 3.6 + pr) return true;
    if (Math.hypot(x - 18.0, z - 22.0) < 2.85 + pr) return true;

    // 8. All dynamic Island Landmarks, Benches, Trees, Lanterns, Gazebo & Cabana from world.islandColliders
    if (this.world && Array.isArray(this.world.islandColliders)) {
      for (const col of this.world.islandColliders) {
        if (col.spotId && isTargetingSpot(col.spotId)) continue;
        if (col.shape === 'circle') {
          if (Math.hypot(x - col.x, z - col.z) < col.radius + pr) return true;
        } else if (col.shape === 'box') {
          const dx = x - col.x;
          const dz = z - col.z;
          const rot = col.rot || 0;
          const cosR = Math.cos(rot);
          const sinR = Math.sin(rot);
          const lx = dx * cosR - dz * sinR;
          const lz = dx * sinR + dz * cosR;
          if (Math.abs(lx) < col.halfW + pr && Math.abs(lz) < col.halfD + pr) return true;
        }
      }
    }

    return false;
  }

  getIslandFloorHeight(x, z) {
    // 1. South Blossom Gazebo Stone Platform (-1.0, 34.0, r = 3.65, top = 0.28)
    if (Math.hypot(x - (-1.0), z - 34.0) <= 3.65) return 0.28;
    // 2. Cloud Lookout Deck (30.0, 26.0, 4.2 x 3.2, top = 0.17)
    if (Math.abs(x - 30.0) <= 2.15 && Math.abs(z - 26.0) <= 1.65) return 0.17;
    // 3. Beachfront Glamping Deck (-28.0, -22.0, 4.8 x 4.8, top = 0.16)
    if (Math.abs(x - (-28.0)) <= 2.45 && Math.abs(z - (-22.0)) <= 2.45) return 0.16;
    // 4. Marble Botanical Fountain Plaza Tile (18.0, 22.0, r = 5.3, top = 0.14)
    if (Math.hypot(x - 18.0, z - 22.0) <= 5.3) return 0.14;
    // 5. Sakura Picnic Blanket (26.0, -24.0, 3.8 x 3.8, top = 0.04)
    if (Math.abs(x - 26.0) <= 1.9 && Math.abs(z - (-24.0)) <= 1.9) return 0.04;
    // 6. Unified Game Portal Terraces (30.0, 0.0, inner r = 3.6 -> 0.37, outer r = 4.6 -> 0.22)
    const pp = (this.world && this.world.portalPos) || { x: 30.0, z: 0.0 };
    const dPortal = Math.hypot(x - pp.x, z - pp.z);
    if (dPortal <= 3.6) return 0.37;
    if (dPortal <= 4.6) return 0.22;
    return 0;
  }

  resolveIslandMovement(curX, curZ, moveX, moveZ) {
    // Safety Unstuck
    if (this.checkIslandCollision(curX, curZ) && (!this.myPlayer || !this.myPlayer.isSitting) && !this.pendingSitSpot) {
      const pc = this.getPondCenter();
      const pondR = pc.radius || 8.4;
      const distFromPond = Math.hypot(curX - pc.x, curZ - pc.z);
      if (distFromPond < pondR - 0.05) {
        const angle = Math.atan2(curZ - pc.z, curX - pc.x);
        return { x: pc.x + Math.cos(angle) * (pondR + 0.45), z: pc.z + Math.sin(angle) * (pondR + 0.45) };
      }
      const distFromCenter = Math.hypot(curX, curZ) || 1;
      if (distFromCenter < 3.2) {
        return { x: curX + (curX / distFromCenter) * 0.15, z: curZ + (curZ / distFromCenter) * 0.15 };
      }
    }

    const targetX = curX + moveX;
    const targetZ = curZ + moveZ;

    // 1. Try full diagonal move
    if (!this.checkIslandCollision(targetX, targetZ)) {
      return { x: targetX, z: targetZ };
    }

    // 2. Try horizontal slide
    if (!this.checkIslandCollision(targetX, curZ)) {
      return { x: targetX, z: curZ };
    }

    // 3. Try vertical slide
    if (!this.checkIslandCollision(curX, targetZ)) {
      return { x: curX, z: targetZ };
    }

    // 4. Blocked
    return { x: curX, z: curZ };
  }

  getStudyFloorHeight(x, z, curY = 0) {
    // 1. Top Stair Landing Deck (x: -10.5 .. -8.1, z: -1.05 .. +0.58, y = 3.6m)
    if (x >= -10.55 && x <= -8.10 && z >= -1.10 && z <= 0.58 && curY >= 2.0) {
      return 3.6;
    }
    // 2. Stepped Grand Wooden Staircase (x: -10.5 .. -8.1, 15 discrete steps from z=4.60, y=0 up to z=0.55, y=3.6)
    if (x >= -10.55 && x <= -8.10 && z > 0.58 && z <= 4.72) {
      const numSteps = 15;
      const stepDepth = 4.05 / numSteps; // 0.27m
      const stepRise = 3.60 / numSteps;  // 0.24m
      // Sample both center and leading edge (-0.14m toward -Z) so toes NEVER clip into next riser!
      const zLead = Math.max(0.58, z - 0.14);
      const stepIdx = THREE.MathUtils.clamp(Math.floor((4.60 - zLead) / stepDepth), 0, numSteps - 1);
      const stepTopY = (stepIdx + 1) * stepRise;
      if (Math.abs(stepTopY - curY) <= 1.35 || (z >= 3.85 && curY < 0.8)) {
        return stepTopY;
      }
    }
    // 3. 2nd-Floor Timber Mezzanine Loft (x: -15.8 .. -10.2, z: -11.6 .. +3.3)
    if (x <= -10.2 && z >= -11.6 && z <= 3.3 && curY >= 2.1) {
      return 3.6;
    }
    return 0;
  }

  checkStudyCollision(x, z, pr = 0.22) {
    // 1. Expanded Grand Library outer walls (Floor: 32m x 24m)
    if (Math.abs(x) > 15.2 || Math.abs(z) > 11.2) return true;

    // Use actual surface floorY (NOT airborne jump position.y!) so jumping on ground floor NEVER triggers stair/loft mode!
    const curFloorY = this.myPlayer ? (this.myPlayer.floorY || 0) : 0;
    const isUpstairs = (curFloorY >= 2.55);
    const isClimbingStairs = (curFloorY >= 0.20 && curFloorY < 2.55);

    if (isUpstairs) {
      // Top Landing (x: -10.45 .. -8.20, z: -1.05 .. +0.55) + 2nd-Floor Loft (x: -14.7 .. -10.45, z: -11.2 .. +2.95)
      if (z > 2.95) return true;
      if (x < -14.7) return true;
      // Allow walking onto stairs (z > 0.55..4.72 inside x: -10.30..-8.35) AND walking across landing (z: -0.92..+0.58, x <= -8.35)
      if (x > -10.45) {
        const onLanding = (x <= -8.35 && z >= -0.92 && z <= 0.58);
        const descendingStairs = (x >= -10.30 && x <= -8.35 && z > 0.58 && z <= 4.72);
        if (!onLanding && !descendingStairs) return true;
      }
      // Two Solo Focus Desks on Loft (-12.2, -7.8) and (-12.2, -3.4)
      // Exempt chair entry zone on west edge when actively routing to / seated on a loft chair
      const isTargetingLoftSeat = (this.pendingSitSpot && this.pendingSitSpot.id?.startsWith('loft-seat')) ||
        (this.myPlayer?.isSitting && this.myPlayer?.sitSpot?.id?.startsWith('loft-seat'));
      if (!(isTargetingLoftSeat && x < -12.66) && x >= -12.66 - pr && x <= -11.65 + pr && ((z >= -8.85 - pr && z <= -6.75 + pr) || (z >= -4.45 - pr && z <= -2.35 + pr))) {
        return true;
      }
      return false;
    }

    if (isClimbingStairs) {
      // Keep cleanly between left/right stair stringers and allow stepping smoothly onto Landing -> Loft!
      if (x > -8.35 || x < -10.28) return true;
      if (z < -0.90 || z > 4.75) return true;
      return false;
    }

    // --- GROUND FLOOR COLLISIONS (curY < 0.35) ---
    // Balcony support columns along x = -10.6 (aligned with new stair entry gap!) & landing posts
    for (const cz of [-10.8, -5.6, -1.25, 2.95]) {
      if (Math.hypot(x - (-10.6), z - cz) < 0.22 + pr) return true;
    }
    for (const cz of [-0.95, 0.45]) {
      if (Math.hypot(x - (-8.32), z - cz) < 0.16 + pr) return true;
    }
    // Under-stair enclosed space (z <= 3.35) only blocks ground-floor players so they NEVER block mid-climb!
    if (x >= -10.45 - pr && x <= -8.15 + pr && z >= -1.05 - pr && z <= 3.35) return true;

    // 2. Central Study Pods: Table A (-4.8, -1.0) & Table B (4.8, -1.0), size 4.8 x 1.6
    if (x >= -7.25 - pr && x <= -2.35 + pr && z >= -1.80 && z <= -0.20) return true;
    if (x >= 2.35 - pr && x <= 7.25 + pr && z >= -1.80 && z <= -0.20) return true;

    // 3. Tall Bookshelves along West & East walls
    if (x <= -14.5 + pr && ((z >= -8.6 && z <= -5.8) || (z >= -3.2 && z <= -0.4))) return true;
    if (x >= 14.5 - pr && ((z >= -10.0 && z <= -7.2) || (z >= 7.2 && z <= 10.0))) return true;

    // 4. Professor Owl Podium: (-2.6, -6.2)
    if (Math.hypot(x - (-2.6), z - (-6.2)) < 0.72 + pr) return true;

    // 5. Southwest Library Cafe Counter: (-10.8, 9.0), size 5.0 x 1.35
    if (x >= -13.35 - pr && x <= -8.25 + pr && z >= 8.25 - pr && z <= 9.85 + pr) return true;

    // 6. Southeast Brick Fireplace (-0.4 + 10.6 = 10.6, 10.5) & Coffee Table (10.4, 8.05) & Sofa (10.4, 6.4)
    if (x >= 8.8 - pr && x <= 12.4 + pr && z >= 9.7 - pr && z <= 11.4) return true;
    if (x >= 9.6 - pr && x <= 11.2 + pr && z >= 7.55 - pr && z <= 8.55 + pr) return true;
    const isTargetingSofa = (this.pendingSitSpot && this.pendingSitSpot.id?.startsWith('library-sofa')) ||
      (this.myPlayer?.isSitting && this.myPlayer?.sitSpot?.id?.startsWith('library-sofa'));
    if (!isTargetingSofa && x >= 8.8 - pr && x <= 12.0 + pr && z >= 5.8 - pr && z <= 7.0 + pr) return true;

    return false;
  }

  resolveStudyMovement(curX, curZ, moveX, moveZ) {
    // Safety Unstuck: keep upstairs/stair players on their floor instead of pushing them through railings!
    if (this.checkStudyCollision(curX, curZ) && (!this.myPlayer || !this.myPlayer.isSitting)) {
      const curFloorY = this.myPlayer ? (this.myPlayer.floorY || 0) : 0;
      let safeX = 0, safeZ = 4.2;
      if (curFloorY >= 2.55) {
        safeX = -11.6;
        safeZ = THREE.MathUtils.clamp(curZ, -10.5, 2.2);
      } else if (curFloorY >= 0.20) {
        safeX = -9.3;
        safeZ = THREE.MathUtils.clamp(curZ, 0.2, 4.4);
      }
      const dirX = safeX - curX;
      const dirZ = safeZ - curZ;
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
    const activeSpace = this.getActiveGameSpace();
    if (!this.myPlayer || activeSpace === 'bomb_arena' || activeSpace === 'party_random') return;

    // Dedicated Pro-Grade 3D Platformer Physics when inside Sky Sanctuary Parkour
    if (activeSpace === 'tower_parkour' && this.parkourGame) {
      this.parkourGame.updatePlayerPhysics(delta, this.myPlayer, this.keys, this.camera);
      this.cameraFollowPlayer();
      return;
    }

    let moveX = 0;
    let moveZ = 0;
    let isMoving = false;

    const curX = this.myPlayer.group.position.x;
    const curZ = this.myPlayer.group.position.z;

    const pc = this.getPondCenter();
    const plx = curX - pc.x;
    const plz = curZ - pc.z;
    const pDistToPond = (this.currentRoom === 'island')
      ? Math.hypot(plx, plz)
      : 999;

    let onDock = false;
    let inPondWater = false;
    const pondR = pc.radius || 8.4;
    if (this.currentRoom === 'island') {
      // Expanded 10m Grand Fishing Pier relative to pondCenter
      const onPierPlatform = (plx >= -2.6 && plx <= 0.4 && Math.abs(plz) <= 2.3);
      const onPierDeck = (plx >= -0.2 && plx <= pondR + 1.0 && Math.abs(plz) <= 1.4);
      onDock = onPierPlatform || onPierDeck;
      inPondWater = !onDock && pDistToPond < pondR;
    }

    const canCozySprint = (this.currentRoom === 'island' || this.currentRoom === 'study');
    const isSprinting = canCozySprint && !!this.keys.shift;
    const isIsland = (this.currentRoom === 'island');
    const walkSpeed = isIsland ? 3.4 : (activeSpace === 'fishing_tournament' ? 3.0 : this.moveSpeed);
    const sprintSpeed = isIsland ? 5.4 : 4.0;
    const baseSpeed = isSprinting ? sprintSpeed : walkSpeed;
    const effectiveSpeed = inPondWater ? baseSpeed * 0.82 : baseSpeed;
    if (this.myPlayer) this.myPlayer.isSprinting = isSprinting;

    // Check pending chair sit arrival
    if (this.pendingSitSpot) {
      const pDist = Math.hypot(curX - this.pendingSitSpot.x, curZ - this.pendingSitSpot.z);
      if (pDist < 1.35) {
        this.applySitAtSpot(this.pendingSitSpot);
        return;
      }
    }

    // 1. Keyboard Input
    if (this.keys.forward || this.keys.backward || this.keys.left || this.keys.right) {
      this.pendingSitSpot = null;
      if (this.isFishing || (this.myPlayer && this.myPlayer.rodGroup)) this.stopFishing();
      if (this.myPlayer.isSitting) {
        this.standUp();
        // Return on the stand-up frame so cached curX/curZ from inside the chair never overwrites the stepped-out position!
        return;
      }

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
    // 2. Smart A* Waypoint Click-to-Move Input
    else if ((this.clickPath && this.clickPath.length > 0) || this.clickTarget) {
      const curPos = this.myPlayer.group.position;
      const wp = (this.clickPath && this.clickPath.length > 0) ? this.clickPath[0] : this.clickTarget;
      const dx = wp.x - curPos.x;
      const dz = wp.z - curPos.z;
      const dist = Math.hypot(dx, dz);
      const isLastWp = (!this.clickPath || this.clickPath.length <= 1);
      const arrivalTol = isLastWp ? 0.18 : 0.48;

      if (dist > arrivalTol) {
        const step = Math.min(dist, effectiveSpeed * delta);
        moveX = (dx / dist) * step;
        moveZ = (dz / dist) * step;
        isMoving = true;
      } else {
        if (this.clickPath && this.clickPath.length > 1) {
          this.clickPath.shift();
          const nextWp = this.clickPath[0];
          const ndx = nextWp.x - curPos.x;
          const ndz = nextWp.z - curPos.z;
          const nd = Math.hypot(ndx, ndz);
          if (nd > 0.05) {
            const step = Math.min(nd, effectiveSpeed * delta);
            moveX = (ndx / nd) * step;
            moveZ = (ndz / nd) * step;
            isMoving = true;
          }
        } else {
          this.clickPath = [];
          this.clickTarget = null;
        }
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
          this._clickStuckTimer = 0;
        } else if (this.clickTarget || (this.clickPath && this.clickPath.length > 0)) {
          this._clickStuckTimer = (this._clickStuckTimer || 0) + delta;
          if (this._clickStuckTimer > 0.35) {
            this._clickStuckTimer = 0;
            if (this.clickPath && this.clickPath.length > 1) {
              this.clickPath.shift();
            } else {
              this.clickPath = [];
              this.clickTarget = null;
            }
          }
        }
      } else if (this.currentRoom === 'island') {
        const res = this.resolveIslandMovement(curX, curZ, moveX, moveZ);
        if (res.x !== curX || res.z !== curZ) {
          this.myPlayer.group.position.x = res.x;
          this.myPlayer.group.position.z = res.z;
          moved = true;
          this._clickStuckTimer = 0;
        } else if (this.clickTarget || (this.clickPath && this.clickPath.length > 0)) {
          this._clickStuckTimer = (this._clickStuckTimer || 0) + delta;
          if (this._clickStuckTimer > 0.35) {
            this._clickStuckTimer = 0;
            if (this.clickPath && this.clickPath.length > 1) {
              this.clickPath.shift();
            } else {
              this.clickPath = [];
              this.clickTarget = null;
            }
          }
        }
      } else if (activeSpace === 'tower_parkour') {
        // Cho phép di chuyển tự do trong Tháp Mây Parkour!
        this.myPlayer.group.position.x += moveX;
        this.myPlayer.group.position.z += moveZ;
        moved = true;
      } else if (activeSpace === 'fishing_tournament' && this.fishingTourney) {
        const res = this.fishingTourney.resolveMovement(curX, curZ, moveX, moveZ);
        if (res.x !== curX || res.z !== curZ) {
          this.myPlayer.group.position.x = res.x;
          this.myPlayer.group.position.z = res.z;
          moved = true;
        }
      } else {
        const newX = curX + moveX;
        const newZ = curZ + moveZ;
        let canMove = false;
        if (this.currentRoom === 'lounge') {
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

    // 3. Dynamic Floor & Physics (always sample AFTER movement so step height updates same-frame without foot sinking!)
    const postX = this.myPlayer.group.position.x;
    const postZ = this.myPlayer.group.position.z;
    let currentFloor = 0;
    let onBouncer = null;

    if (this.currentRoom === 'island') {
      this.world.bouncers.forEach(b => {
        const pDist = Math.hypot(postX - b.x, postZ - b.z);
        if (pDist < b.radius) {
          currentFloor = b.height;
          onBouncer = b;
        }
      });

      if (!onBouncer) {
        const postPlx = postX - pc.x;
        const postPlz = postZ - pc.z;
        const postPondDist = Math.hypot(postPlx, postPlz);
        const postOnDock = (postPlx >= -2.6 && postPlx <= 0.4 && Math.abs(postPlz) <= 2.3) ||
                           (postPlx >= -0.2 && postPlx <= pondR + 1.0 && Math.abs(postPlz) <= 1.4);
        if (postOnDock) {
          currentFloor = 0.08;
        } else if (postPondDist < pondR) {
          const depthRatio = Math.min(1.0, (pondR - postPondDist) / 1.8);
          currentFloor = -0.15 - depthRatio * 0.27;
        } else if (postPondDist < pondR + 0.7) {
          const shoreRatio = (pondR + 0.7 - postPondDist) / 0.7;
          currentFloor = -shoreRatio * 0.14;
        } else {
          currentFloor = this.getIslandFloorHeight(postX, postZ);
        }
      }
    } else if (this.currentRoom === 'study') {
      currentFloor = this.getStudyFloorHeight(postX, postZ, this.myPlayer.floorY || 0);
    } else if (activeSpace === 'tower_parkour' && this.parkourGame) {
      if (typeof this.parkourGame.getPlayerPlatformHeight === 'function') {
        currentFloor = this.parkourGame.getPlayerPlatformHeight(this.myPlayer);
      } else {
        currentFloor = 0;
      }
    }

    this.myPlayer.floorY = currentFloor;
    this.myPlayer.isInWater = inPondWater;
    if (this.currentRoom === 'study') {
      this.updateLoftSoundproofing();
    }

    if (onBouncer && this.currentRoom === 'island') {
      if (this.myPlayer.isJumping && this.myPlayer.jumpVelocity < 0 && this.myPlayer.group.position.y <= onBouncer.height + 0.35) {
        this.myPlayer.jump(onBouncer.bouncePower);
        this.world.squashMushroom(onBouncer);
        cozyAudio.playBounce();
        if (this.socket) this.socket.emit('player-jump');
      } 
      else if (!this.wasOnMushroom && !this.myPlayer.isJumping) {
        this.myPlayer.jump(onBouncer.bouncePower);
        this.world.squashMushroom(onBouncer);
        cozyAudio.playBounce();
        if (this.socket) this.socket.emit('player-jump');
      }
      this.wasOnMushroom = true;
    } else {
      this.wasOnMushroom = false;
    }

    // 4. Proximity to Grand 8.4m Lake & 10m Fishing Pier (Island only)
    const onPierZone = (plx >= -2.8 && plx <= pondR + 1.6 && Math.abs(plz) <= 2.6);
    const nearPond = (this.currentRoom === 'island') && (pDistToPond < pondR + 3.2 || onPierZone);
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
          npcBtn.innerHTML = `💬 ${foundNPC.name}`;
        } else {
          npcBtn.style.display = 'none';
        }
      }
    }

    // 5.5 Proximity to 3D Smart TV Remote & Grand Library Furniture
    if (this.currentRoom === 'study') {
      const remotePos = this.world?.studyTVRemotePos || { x: -2.6, y: 0.745, z: -1.0 };
      const distToRemote = Math.hypot(curX - remotePos.x, curZ - remotePos.z);
      this.nearRemote = (distToRemote < 2.4 && this.myPlayer.group.position.y < 1.5);

      // Proximity to Corkboard (x = 7.4, z = -11.76)
      const distToCork = Math.hypot(curX - 7.4, curZ - (-10.8));
      this.nearCorkboard = (distToCork < 3.4);

      // Proximity to Leaderboard (x = -7.4, z = -11.76)
      const distToLB = Math.hypot(curX - (-7.4), curZ - (-10.8));
      this.nearLeaderboard = (distToLB < 3.4);

      // Proximity to Bookshelves
      let nearestShelf = null;
      let minShelfDist = 999;
      if (this.world.studyShelfConfigs) {
        for (const cfg of this.world.studyShelfConfigs) {
          const dist = Math.hypot(curX - cfg.x, curZ - cfg.z);
          if (dist < 2.9 && dist < minShelfDist) {
            minShelfDist = dist;
            nearestShelf = cfg;
          }
        }
      }
      this.nearBookshelf = nearestShelf;
    } else {
      this.nearRemote = false;
      this.nearCorkboard = false;
      this.nearLeaderboard = false;
      this.nearBookshelf = false;
    }

    // Check nearest chair / bench / swing spot in current room (Island & Study, respecting floor height!)
    let nearestChair = null;
    let minChairDist = (this.currentRoom === 'island') ? 3.2 : 2.4;
    const curY = this.myPlayer?.group?.position?.y || 0;
    if (this.world && this.world.sitSpots) {
      for (const spot of this.world.sitSpots) {
        if (this.currentRoom === 'study' && spot.room !== 'study') continue;
        if (this.currentRoom === 'island' && spot.room && spot.room !== 'island') continue;
        if (this.currentRoom === 'study' && spot.y !== undefined && Math.abs(curY - spot.y) > 1.8) continue;
        const d = Math.hypot(curX - spot.x, curZ - spot.z);
        if (d < minChairDist) {
          minChairDist = d;
          nearestChair = spot;
        }
      }
    }
    this.nearChair = nearestChair;

    // 5.6 SINGLE UNIFIED MYSTIC GAME PORTAL ON ECO ISLAND
    if (this.currentRoom === 'island') {
      const pp = (this.world && this.world.portalPos) || { x: 30.0, z: 0.0 };
      const dPortal = Math.hypot(curX - pp.x, curZ - pp.z);
      const isNearPortal = (dPortal <= 4.6);

      this.nearRaftPortal = isNearPortal;
      this.nearParkourPortal = false;

      const portalModal = document.getElementById('game-portal-select-modal');
      const canOpenModal = !this._portalModalDismissCooldown || (Date.now() > this._portalModalDismissCooldown);

      if (isNearPortal && canOpenModal && portalModal) {
        if (portalModal.style.display !== 'flex') {
          portalModal.style.display = 'flex';
        }
      } else if (!isNearPortal && dPortal > 6.0) {
        if (portalModal && portalModal.style.display === 'flex') {
          portalModal.style.display = 'none';
        }
        this._portalModalDismissCooldown = 0;
      }
    } else {
      this.nearRaftPortal = false;
      this.nearParkourPortal = false;
      const portalModal = document.getElementById('game-portal-select-modal');
      if (portalModal) portalModal.style.display = 'none';
    }

    this.updateHUDControlsText();

    // 6. Camera Tracking
    this.cameraFollowPlayer();

  }

  sendNetworkMove(force = false) {
    if (!this.myPlayer || !this.socket || !this.socket.connected) return;
    if (this.isRaftOrSkiSpace() || this.getActiveGameSpace() === 'bomb_arena' || (this.currentRoom === 'party_random' && !this._partyActiveStageGame)) return;
    const pos = this.myPlayer.group.position;
    const rot = this.myPlayer.group.rotation.y;

    const moving = !!this.myPlayer.isMoving;
    const sprinting = !!this.myPlayer.isSprinting;
    const jumping = !!this.myPlayer.isJumping;
    const sitting = !!this.myPlayer.isSitting;
    const typing = !!this.myPlayer.isTyping;

    const stateChanged =
      (moving !== this.lastSentMoving) ||
      (sprinting !== this.lastSentSprinting) ||
      (jumping !== this.lastSentJumping) ||
      (sitting !== this.lastSentSitting) ||
      (typing !== this.lastSentTyping);

    const movedOrRotated =
      pos.distanceTo(this.lastSentPos) > 0.015 ||
      Math.abs(rot - this.lastSentRot) > 0.02;

    if (force || stateChanged || movedOrRotated || moving) {
      this.lastSentPos.copy(pos);
      this.lastSentRot = rot;
      this.lastSentMoving = moving;
      this.lastSentSprinting = sprinting;
      this.lastSentJumping = jumping;
      this.lastSentSitting = sitting;
      this.lastSentTyping = typing;

      const payload = {
        x: pos.x,
        y: pos.y,
        z: pos.z,
        rotation: rot,
        isMoving: moving,
        isSprinting: sprinting,
        isJumping: jumping,
        isSitting: sitting,
        sitStyle: this.myPlayer.sitStyle,
        sitSpot: this.myPlayer.sitSpot ? {
          id: this.myPlayer.sitSpot.id,
          benchIdx: this.myPlayer.sitSpot.benchIdx,
          isCampfireBench: !!this.myPlayer.sitSpot.isCampfireBench
        } : null,
        isAtDesk: !!this.myPlayer.isAtDesk,
        isTyping: typing,
        room: this.currentRoom,
        reliable: !!(force || stateChanged)
      };

      // Use reliable emit on stop/sit/jump transitions so remote legs NEVER stay walking in place!
      if (force || stateChanged) {
        this.socket.emit('player-move', payload);
      } else {
        this.socket.volatile.emit('player-move', payload);
      }
    }
  }

  cameraFollowPlayer(snap = false) {
    const activeCamSpace = this.getActiveGameSpace();
    if (this.isRaftOrSkiSpace() || activeCamSpace === 'bomb_arena' || activeCamSpace === 'party_random') return;
    if (!this.myPlayer) return;
    if (this.isCinemaMode) {
      if (this.myPlayer.isMoving) {
        this.exitCinemaCamera();
      } else {
        return;
      }
    }
    const dt = Math.min(this._lastDelta || 0.016, 0.05);
    if (this._userCamDragCooldown > 0 && !snap) {
      this._userCamDragCooldown = Math.max(0, this._userCamDragCooldown - dt);
    }

    const target = this.myPlayer.group.position;
    if (activeCamSpace === 'tower_parkour' && this.parkourGame && typeof this.parkourGame.updateCamera === 'function') {
      this.parkourGame.updateCamera(dt, this.myPlayer, this.controls, snap);
      return;
    }

    const isStudy = (this.currentRoom === 'study');
    const isTourney = (activeCamSpace === 'fishing_tournament');
    const lookY = isStudy ? target.y + 1.25 : (isTourney ? target.y + 1.15 : target.y + 1.05);
    const desiredHoriz = isStudy ? 5.6 : (isTourney ? 6.8 : 8.6);
    const desiredHeight = isStudy ? 2.45 : (isTourney ? 3.35 : 4.2);
    const rot = this.myPlayer.group.rotation.y || 0;

    // Cinematic Dynamic Fishing Fight Camera!
    // Frames BOTH the leaning angler with heavily bent rod AND the thrashing fish in the pond, with FOV punch!
    const isFightCam = this.isFishing && (this.fishingState === 'BITING' || this.fishingState === 'REELING') && this.activeBobber;
    if (isFightCam && !snap && this._userCamDragCooldown <= 0) {
      const bp = this.activeBobber.group.position;
      const toFishX = bp.x - target.x;
      const toFishZ = bp.z - target.z;
      const toFishDist = Math.hypot(toFishX, toFishZ) || 1;
      const fx = toFishX / toFishDist;
      const fz = toFishZ / toFishDist;
      const rx = -fz;
      const rz = fx;

      const tension01 = Math.max(0, Math.min(1, (this.lineTension || 20) / 100));
      const isFrenzy = this.fishMood === 'FRENZY';
      // Look midpoint skewed slightly toward the thrashing fish & bobber
      const midX = THREE.MathUtils.lerp(target.x, bp.x, 0.42);
      const midZ = THREE.MathUtils.lerp(target.z, bp.z, 0.42);
      const midY = target.y + 0.65;

      // Exciting angled over-the-shoulder framing behind & slightly right of the angler
      const camBack = 5.4 - tension01 * 0.55;
      const camSide = 2.65;
      const camH = 2.75 + (isFrenzy ? 0.25 : 0);
      const goalCamX = target.x - fx * camBack + rx * camSide;
      const goalCamZ = target.z - fz * camBack + rz * camSide;
      const goalCamY = target.y + camH;

      const blend = Math.min(1, dt * 4.2);
      this.controls.target.lerp(new THREE.Vector3(midX, midY, midZ), blend);
      this.camera.position.lerp(new THREE.Vector3(goalCamX, goalCamY, goalCamZ), blend);

      // Dynamic FOV punch for intense emotional feel!
      const targetFov = this.fishingState === 'BITING'
        ? 46
        : (isFrenzy ? 49 + tension01 * 3.5 : 47.5 - tension01 * 1.5);
      if (Math.abs((this.camera.fov || 52) - targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 5.0));
        this.camera.updateProjectionMatrix();
      }
      this._prevCamPlayerPos = target.clone();
      return;
    } else if (this.camera && Math.abs((this.camera.fov || 52) - 52) > 0.08 && activeCamSpace !== 'tower_parkour') {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 52, Math.min(1, dt * 4.0));
      this.camera.updateProjectionMatrix();
    }

    if (snap || !this._prevCamPlayerPos) {
      this.controls.target.set(target.x, lookY, target.z);
      const camX = target.x - Math.sin(rot) * desiredHoriz;
      const camZ = target.z - Math.cos(rot) * desiredHoriz;
      this.camera.position.set(camX, target.y + desiredHeight, camZ);
      if (isStudy) {
        this.camera.position.x = THREE.MathUtils.clamp(this.camera.position.x, -14.8, 14.8);
        this.camera.position.z = THREE.MathUtils.clamp(this.camera.position.z, -11.0, 11.2);
        this.camera.position.y = THREE.MathUtils.clamp(this.camera.position.y, 1.5, 7.5);
      }
      this._prevCamPlayerPos = target.clone();
      return;
    }

    // 1. Carry camera smoothly with player displacement so framing stays identical to standing still!
    this._prevCamPlayerPos.copy(target);
    const prevTarget = this.controls.target.clone();
    const goalTarget = new THREE.Vector3(target.x, lookY, target.z);
    this.controls.target.lerp(goalTarget, 0.22);
    const appliedShift = this.controls.target.clone().sub(prevTarget);
    this.camera.position.add(appliedShift);

    // 2. Polar Chase Camera behind the character's facing direction ("theo hướng nhìn của nhân vật"):
    //    Orbits strictly along a constant-radius circular arc in polar coordinates so turning left/right
    //    NEVER cuts across the chord or zooms into the character! Also returns smoothly from panoramic
    //    zoom-out on Đảo Sinh Thái as soon as the player moves again.
    if (this.myPlayer.isMoving && this._userCamDragCooldown <= 0) {
      const dx = this.camera.position.x - this.controls.target.x;
      const dz = this.camera.position.z - this.controls.target.z;
      const curHoriz = Math.hypot(dx, dz) || desiredHoriz;
      const curHeight = this.camera.position.y - target.y;
      const curYaw = Math.atan2(dx, dz);

      // Ideal azimuth directly behind the character's facing direction
      const behindYaw = Math.atan2(-Math.sin(rot), -Math.cos(rot));
      let yawDiff = behindYaw - curYaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

      // Avoid 180° spin loop when purely backing up with S; orbit gently & smoothly behind facing direction otherwise
      const purelyBackingUp = this.keys.backward && !this.keys.forward && !this.keys.left && !this.keys.right && !this.clickTarget && (!this.clickPath || this.clickPath.length === 0);
      let nextYaw = curYaw;
      if (!purelyBackingUp) {
        const isPureTurn = (this.keys.left || this.keys.right) && !this.keys.forward;
        const yawSpeed = isPureTurn ? 0.65 : 0.95;
        const maxAngularStep = (isPureTurn ? 0.75 : 1.1) * dt;
        const stepYaw = THREE.MathUtils.clamp(yawDiff * Math.min(1, dt * yawSpeed), -maxAngularStep, maxAngularStep);
        nextYaw = curYaw + stepYaw;
      }

      const distLerp = Math.min(1, dt * 4.5);
      const nextHoriz = THREE.MathUtils.lerp(curHoriz, desiredHoriz, distLerp);
      const nextHeight = THREE.MathUtils.lerp(curHeight, desiredHeight, distLerp);

      this.camera.position.set(
        this.controls.target.x + Math.sin(nextYaw) * nextHoriz,
        target.y + nextHeight,
        this.controls.target.z + Math.cos(nextYaw) * nextHoriz
      );
    }

    // 3. Strictly clamp camera inside Thư Viện 3D walls so it NEVER clips outside into a box view!
    if (isStudy) {
      this.camera.position.x = THREE.MathUtils.clamp(this.camera.position.x, -14.8, 14.8);
      this.camera.position.z = THREE.MathUtils.clamp(this.camera.position.z, -11.0, 11.2);
      this.camera.position.y = THREE.MathUtils.clamp(this.camera.position.y, 1.5, 7.5);
    }
  }

  resolveStudyCameraOcclusion() {
    if (this.currentRoom !== 'study' || !this.myPlayer || this.isCinemaMode) return;
    const occluders = this.world && this.world.studyCamOccluders;
    if (!occluders || occluders.length === 0) return;

    const target = this.myPlayer.group.position;
    if (!this._camOriginVec) this._camOriginVec = new THREE.Vector3();
    if (!this._camDirVec) this._camDirVec = new THREE.Vector3();
    if (!this._camRaycaster) this._camRaycaster = new THREE.Raycaster();

    // Cast from player torso/head out toward camera position
    this._camOriginVec.set(target.x, target.y + 1.05, target.z);
    this._camDirVec.copy(this.camera.position).sub(this._camOriginVec);
    const camDist = this._camDirVec.length();
    if (camDist <= 0.6) return;
    this._camDirVec.divideScalar(camDist);

    this._camRaycaster.set(this._camOriginVec, this._camDirVec);
    this._camRaycaster.near = 0.25;
    this._camRaycaster.far = camDist;

    const hits = this._camRaycaster.intersectObjects(occluders, false);
    if (hits && hits.length > 0) {
      const hitDist = hits[0].distance;
      if (hitDist < camDist - 0.12) {
        const safeDist = Math.max(1.55, hitDist - 0.35);
        this.camera.position.copy(this._camOriginVec).addScaledVector(this._camDirVec, safeDist);
      }
    }
  }

  onWindowResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.updateTVScreenProjection();
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const delta = Math.min(this.clock.getDelta(), 0.1);
    this._lastDelta = delta;

    const activeLoopSpace = this.getActiveGameSpace();
    if (this.world && (this.currentRoom === 'island' || this.currentRoom === 'study' || this.currentRoom === 'lounge')) {
      this.world.update(delta);
    }
    if (this.isRaftOrSkiSpace(activeLoopSpace) && this.raftGame) this.raftGame.update(delta);
    if (activeLoopSpace === 'tower_parkour' && this.parkourGame) this.parkourGame.update(delta, this.myPlayer);

    if (this.myPlayer) {
      // Synchronize player with pendulum swing if seated on garden swing (Slot 1 or Slot 2)
      if (this.myPlayer.isSitting && this.myPlayer.sitSpot && this.myPlayer.sitSpot.isSwing && this.world) {
        const spot = this.myPlayer.sitSpot;
        const seatGroup = spot.swingSeatGroup ||
          ((spot.slot === 2 || spot.id === 'island-swing-2') ? this.world.swingSeatGroup2 : this.world.swingSeatGroup1) ||
          this.world.swingSeatGroup;
        const pivot = spot.swingPivot ||
          ((spot.slot === 2 || spot.id === 'island-swing-2') ? this.world.swingPivot2 : this.world.swingPivot1) ||
          this.world.swingPivot;

        if (seatGroup) {
          if (!this._swingTmpVec) this._swingTmpVec = new THREE.Vector3();
          seatGroup.getWorldPosition(this._swingTmpVec);

          // Position player cleanly on the swing cushion
          this.myPlayer.group.position.set(
            this._swingTmpVec.x,
            this._swingTmpVec.y + 0.08,
            this._swingTmpVec.z
          );

          // Face forward along swing orientation (-1.745 rad facing campfire)
          this.myPlayer.group.rotation.y = spot.rot !== undefined ? spot.rot : -1.745;

          // Pass pendulum oscillation angle to character model for body tilt & foot dangling
          this.myPlayer.swingAngle = pivot ? pivot.rotation.x : 0;
        }
      }

      this.updatePlayerMovement(delta);
      this.myPlayer.update(delta);
      this.sendInterval += delta;
      if (this.sendInterval >= 0.05) {
        this.sendInterval = 0;
        this.sendNetworkMove();
      }
      if (this.isRaftOrSkiSpace()) {
        this.myPlayer.group.visible = false;
      }
    }

    this.remotePlayers.forEach((p) => p.update(delta));

    // Update 3D Fishing Tournament Arena (water, waterfalls, hotspots, 3 AI rivals, countdown)
    if (activeLoopSpace === 'fishing_tournament' && this.fishingTourney) {
      this.fishingTourney.update(delta);
    }

    // Update 3D Cozy Bomb Arena (3 scenic maps, bombs, explosions, bubbles, powerups, smart AI!)
    if (activeLoopSpace === 'bomb_arena' && this.bombGame) {
      this.bombGame.update(delta, this.keys);
    }

    // Dynamic 2-Slot Campfire Bench Seating Arrangement
    if (this.currentRoom === 'island') {
      this.updateCampfireBenchArrangement(delta);
    }

    // Update real-time voice detection from microphone
    this.updateVoiceDetection(delta);

    // Update Fishing Bobber animation
    if (this.activeBobber) {
      const t = this.clock.getElapsedTime();
      const isStruggling = (this.fishingState === 'BITING' || this.fishingState === 'REELING');
      if (isStruggling) {
        // Phao chìm hẳn sâu xuống dưới mặt nước và rung lắc dữ dội khi cá giằng co!
        this.bobberDip = 0.36 + Math.sin(t * 36) * 0.06;
        this.activeBobber.group.rotation.z = Math.sin(t * 36) * 0.45;
        this.activeBobber.group.rotation.x = Math.cos(t * 28) * 0.45;
        // Bọt nước sủi bọt cuộn trào quanh phao (đã sửa rò rỉ trong giải đấu câu cá!)
        if (Math.random() < 0.32) {
          this.spawnCurrentFishingSplash(this.activeBobber.group.position.x, this.activeBobber.group.position.z, 5, 0.55);
        }
      } else {
        if (this.bobberDip > 0) {
          this.bobberDip = Math.max(0, this.bobberDip - delta * 0.45);
        }
        this.activeBobber.group.rotation.z = 0;
        this.activeBobber.group.rotation.x = 0;
      }
      this.activeBobber.group.position.y = this.bobberBaseY - this.bobberDip + (isStruggling ? 0 : Math.sin(t * 3.2) * 0.015);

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
        const activeFishSpace = this.getActiveGameSpace();
        if (activeFishSpace === 'fishing_tournament' && this.fishingTourney) {
          this.fishingTourney.spawnSplash(fb.targetX, fb.targetZ, 16, 1.0);
        } else {
          this.world.spawnFishingSplash(fb.targetX, fb.targetZ, 14, 0.9);
        }
        this.activeBobber = this.world.createFishingBobber(fb.targetX, fb.targetZ);
        this.bobberBaseY = -0.14;
        this.bobberDip = 0.10;
        this.bobberAnchorX = fb.targetX;
        this.bobberAnchorZ = fb.targetZ;
        if (this.fishingState === 'CASTING') {
          this.fishingState = 'WAITING';
        }

        const fishBtn = document.getElementById('fish-btn');
        if (fishBtn) {
          fishBtn.classList.remove('biting');
          fishBtn.innerHTML = '⏳ Đợi cá cắn [❗]...';
        }
        this.updateTourneyCastBtn('WAITING');

        if (activeFishSpace === 'fishing_tournament' && this.fishingTourney) {
          // Đồng nhất hoàn toàn với câu cá Đảo Sinh Thái: cá bơi từ xa lại rỉa phao rồi cắn câu!
          this._pendingInHotspot = false;
          this.pendingCatch = getRandomLoot(false, true);
          this.activeFishShadow = null;
          this._baitSearchDelay = 1.6 + Math.random() * 1.4;
        } else {
          // Chờ hương mồi lan tỏa 4.2s - 9.0s trên hồ đảo rồi mới thu hút bóng cá bơi từ xa lại!
          this._pendingInHotspot = false;
          this.pendingCatch = getRandomLoot(false, false);
          this.activeFishShadow = null;
          this._baitSearchDelay = 4.2 + Math.random() * 4.8;
        }
      }
    }

    // Giai đoạn chờ cá phát hiện mồi trên Đảo Sinh Thái & Cuộc Thi Câu Cá trước khi bơi tới phao
    const activeBaitSpace = this.getActiveGameSpace();
    if (this.isFishing && (activeBaitSpace === 'island' || activeBaitSpace === 'fishing_tournament') && this.fishingState === 'WAITING' && !this.activeFishShadow && this.activeBobber && this._baitSearchDelay > 0) {
      this._baitSearchDelay -= delta;
      if (this._baitSearchDelay <= 0) {
        this._baitSearchDelay = 0;
        if (activeBaitSpace === 'fishing_tournament' && this.fishingTourney) {
          this.activeFishShadow = this.fishingTourney.attractFishToBobber(this.bobberAnchorX, this.bobberAnchorZ, this.pendingCatch);
        } else {
          this.activeFishShadow = this.world.attractFishToBobber(this.bobberAnchorX, this.bobberAnchorZ, this.pendingCatch);
        }
      }
    }

    // Update Underwater Fish Shadow AI & Dragging Struggle (FIXED pond-local coordinates & authentic fish heading!)
    if (this.activeFishShadow && this.isFishing) {
      const fs = this.activeFishShadow;
      const pc = this.getPondCenter();
      const targetLX = (fs.targetLocalX !== undefined) ? fs.targetLocalX : (this.bobberAnchorX - pc.x);
      const targetLZ = (fs.targetLocalZ !== undefined) ? fs.targetLocalZ : (this.bobberAnchorZ - pc.z);
      fs.swimTime += delta;

      const lerpAngle = (cur, target, factor) => {
        let diff = ((target - cur + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        return cur + diff * factor;
      };

      if (fs.state === 'APPROACHING_BAIT') {
        const dx = targetLX - fs.group.position.x;
        const dz = targetLZ - fs.group.position.z;
        const dist = Math.sqrt(dx * dx + dz * dz);

        // Đầu cá nằm ở +X -> quay theo Math.atan2(-dz, dx)
        const targetAngle = Math.atan2(-dz, dx);
        fs.group.rotation.y = lerpAngle(fs.group.rotation.y, targetAngle, 0.14);

        if (dist > 0.48) {
          // Bơi lắc nhẹ tự nhiên khi tiến lại gần phao
          const speed = (fs.approachSpeed || 0.80) * delta;
          const sway = Math.sin(fs.swimTime * 3.4) * 0.08 * delta;
          const nx = -dz / (dist || 1);
          const nz = dx / (dist || 1);
          fs.group.position.x += (dx / dist) * speed + nx * sway;
          fs.group.position.z += (dz / dist) * speed + nz * sway;
          fs.group.position.y = -0.135 + Math.sin(fs.swimTime * 3) * 0.008;

          if (Math.random() < 0.08) {
            this.spawnCurrentFishingSplash(pc.x + fs.group.position.x, pc.z + fs.group.position.z, 2, 0.22);
          }
        } else {
          fs.state = 'NIBBLING';
          this.fishingState = 'NIBBLING';
          fs.nibbleCount = 0;
          fs.targetNibbles = fs.targetNibbles || (2 + Math.floor(Math.random() * 3));
          fs.nibbleTimer = 0.85 + Math.random() * 0.65;
          fs.nibbleBurst = 0;
          fs.approachHeading = Math.atan2(fs.group.position.z - targetLZ, fs.group.position.x - targetLX);
        }
      } else if (fs.state === 'NIBBLING') {
        fs.nibbleTimer -= delta;
        if (fs.nibbleBurst > 0) fs.nibbleBurst = Math.max(0, fs.nibbleBurst - delta * 2.8);

        // Cá giữ vị trí đối mặt vào phao: khẽ lắc đầu quan sát rồi lao tới rỉa nhẹ và giật lùi lại!
        const baseHeading = (fs.approachHeading !== undefined) ? fs.approachHeading : 0;
        const swayHeading = baseHeading + Math.sin(fs.swimTime * 0.95) * 0.42;
        const restDist = fs.fakeOutPause ? 0.72 : 0.48;
        const curDist = THREE.MathUtils.lerp(restDist, 0.20, fs.nibbleBurst || 0);

        const nextX = targetLX + Math.cos(swayHeading) * curDist;
        const nextZ = targetLZ + Math.sin(swayHeading) * curDist;
        const dxToBait = targetLX - nextX;
        const dzToBait = targetLZ - nextZ;

        fs.group.position.x = THREE.MathUtils.lerp(fs.group.position.x, nextX, 0.16);
        fs.group.position.z = THREE.MathUtils.lerp(fs.group.position.z, nextZ, 0.16);
        // Đầu cá (+X) LUÔN chĩa thẳng về tâm phao như cá thật ngắm mồi!
        const faceBaitAngle = Math.atan2(-dzToBait, dxToBait);
        fs.group.rotation.y = lerpAngle(fs.group.rotation.y, faceBaitAngle, 0.18);

        if (fs.nibbleTimer <= 0) {
          if (fs.fakeOutPause) {
            fs.fakeOutPause = false;
            fs.state = 'PRE_STRIKE';
            fs.nibbleTimer = 0.70 + Math.random() * 0.45;
          } else {
            fs.nibbleCount++;
            fs.nibbleBurst = 1.0; // Chúi mũi vào rỉa mồi rồi lùi lại
            this.triggerNibble(fs.nibbleCount);

            if (fs.nibbleCount < (fs.targetNibbles || 3)) {
              fs.nibbleTimer = 1.25 + Math.random() * 1.15;
            } else if (!fs.didFakeOut && Math.random() < 0.28) {
              // Rỉa thăm dò xong lùi ra quan sát thêm một nhịp rồi mới ngoạm thật
              fs.didFakeOut = true;
              fs.fakeOutPause = true;
              fs.nibbleTimer = 1.0 + Math.random() * 0.8;
            } else {
              fs.state = 'PRE_STRIKE';
              fs.nibbleTimer = 0.65 + Math.random() * 0.45;
            }
          }
        }
      } else if (fs.state === 'PRE_STRIKE') {
        fs.nibbleTimer -= delta;
        // Cá lao nhẹ tới sát phao chuẩn bị ngoạm câu
        const baseHeading = (fs.approachHeading !== undefined) ? fs.approachHeading : 0;
        const preX = targetLX + Math.cos(baseHeading) * 0.26;
        const preZ = targetLZ + Math.sin(baseHeading) * 0.26;
        fs.group.position.x = THREE.MathUtils.lerp(fs.group.position.x, preX, 0.14);
        fs.group.position.z = THREE.MathUtils.lerp(fs.group.position.z, preZ, 0.14);
        fs.group.rotation.y = lerpAngle(fs.group.rotation.y, Math.atan2(-(targetLZ - fs.group.position.z), targetLX - fs.group.position.x), 0.2);

        if (fs.nibbleTimer <= 0) {
          fs.state = 'STRIKE';
          this.triggerBite();
        }
      } else if (fs.state === 'FIGHTING') {
        if (this.activeBobber) {
          const anchorLX = this.bobberAnchorX - pc.x;
          const anchorLZ = this.bobberAnchorZ - pc.z;
          const pPos = this.myPlayer ? this.myPlayer.group.position : { x: pc.x, z: pc.z };
          const outX = (this.bobberAnchorX - pPos.x);
          const outZ = (this.bobberAnchorZ - pPos.z);
          const escapeAngle = Math.atan2(outZ, outX);

          // Vùng vẫy hướng đầu kéo ra xa khỏi người câu, lắc chữ chi trái/phải thực tế (không xoay tít 360 độ!)
          const isFrenzy = (this.fishMood === 'FRENZY');
          const swaySpeed = isFrenzy ? 4.8 : 2.6;
          const swayAmp = isFrenzy ? 0.68 : 0.34;
          const dartRadius = isFrenzy ? 0.58 : 0.32;
          const fishHeading = escapeAngle + Math.sin(fs.swimTime * swaySpeed) * swayAmp;

          const prevX = fs.group.position.x;
          const prevZ = fs.group.position.z;
          const targetFX = anchorLX + Math.cos(fishHeading) * dartRadius;
          const targetFZ = anchorLZ + Math.sin(fishHeading) * dartRadius;

          fs.group.position.x = THREE.MathUtils.lerp(prevX, targetFX, 0.22);
          fs.group.position.z = THREE.MathUtils.lerp(prevZ, targetFZ, 0.22);

          // Đầu cá hướng theo hướng quẫy kéo thực tế
          const visualSwimAngle = Math.atan2(-Math.sin(fishHeading), Math.cos(fishHeading));
          fs.group.rotation.y = lerpAngle(fs.group.rotation.y, visualSwimAngle, 0.25);

          this.activeBobber.group.position.x = pc.x + fs.group.position.x;
          this.activeBobber.group.position.z = pc.z + fs.group.position.z;

          if (Math.random() < (isFrenzy ? 0.55 : 0.25)) {
            this.spawnCurrentFishingSplash(pc.x + fs.group.position.x, pc.z + fs.group.position.z, 6, isFrenzy ? 0.85 : 0.45);
          }
        }
      }
    }

    // Update Real-time Tug of War Reeling Battle, Hold-to-Reel, Line Tension & Visible Breaching 3D Fish!
    if (this.fishingState === 'REELING') {
      const prof = this.fightProfile || {
        pullBack: 2.0, holdPullRate: 5.4, tensionHoldTired: 18, tensionHoldFrenzy: 58,
        tensionPassive: 8.5, tired: [1.6, 2.1], frenzy: [1.4, 2.1]
      };
      const isHoldingReel = Boolean(this._spaceKeyHeld || this._reelPointerHeld);
      const prog01 = 1 - Math.max(0, Math.min(1, (this.fightCurrentDistance || 0) / (this.fightMaxDistance || 20)));

      this.fishMoodTimer -= delta;
      if (this.fishMoodTimer <= 0) {
        if (this.fishMood === 'TIRED') {
          this.fishMood = 'FRENZY';
          this.fishMoodTimer = prof.frenzy[0] + Math.random() * (prof.frenzy[1] - prof.frenzy[0]);
          this._frenzySplashTimer = 0.38;
          // Trigger an exciting visible fish breach jump out of the water when FRENZY starts!
          if (this.activeFightFish) {
            this.activeFightFish.breachDur = this.fightIsHeavy ? 0.62 : 0.48;
            this.activeFightFish.breachElapsed = 0;
          }
          if (this.fightIsHeavy) {
            this.triggerScreenShake(0.45, 0.38);
            cozyAudio.playHeavySplash();
            this.bobberDip = 0.48;
            if (this.activeBobber) {
              this.spawnCurrentFishingSplash(this.activeBobber.group.position.x, this.activeBobber.group.position.z, 28, 2.2);
            }
          } else {
            this.triggerScreenShake(0.24, 0.22);
            cozyAudio.playHeavySplash();
            if (this.activeBobber) {
              this.spawnCurrentFishingSplash(this.activeBobber.group.position.x, this.activeBobber.group.position.z, 16, 1.4);
            }
          }
          if (this.myPlayer) this.myPlayer.showBubble(this.fightIsHeavy ? '🐉 CÁ KHỦNG VÙNG VẪY! NHẢ!' : '🔥 CÁ GIÃY! NHẢ TAY!', true);
        } else {
          this.fishMood = 'TIRED';
          this.fishMoodTimer = prof.tired[0] + Math.random() * (prof.tired[1] - prof.tired[0]);
          if (this.myPlayer) this.myPlayer.showBubble('💪 CÁ MỆT RỒI — KÉO VÀO!', true);
        }
        if (this.myPlayer && this.myPlayer.setStruggling) {
          this.myPlayer.setStruggling(true, this.fishMood, this.fightIsHeavy);
        }
        if (this.socket && this.socket.connected) {
          this.socket.emit('player-fish-state', {
            state: 'REELING',
            tension: this.fishMood,
            tensionPct: Math.round(this.lineTension || 20),
            bobberX: this.bobberAnchorX,
            bobberZ: this.bobberAnchorZ
          });
        }
      }

      if (this.fishMood === 'TIRED') {
        if (isHoldingReel) {
          // Smooth tactile continuous reeling while holding Space or button!
          this.fightCurrentDistance -= (prof.holdPullRate || 5.4) * delta;
          this.lineTension = Math.min(100, (this.lineTension || 20) + (prof.tensionHoldTired || 16) * delta);

          if (this.myPlayer?.group) {
            const pPos = this.myPlayer.group.position;
            const nextX = THREE.MathUtils.lerp(this.bobberAnchorX, pPos.x, Math.min(1, delta * 0.42));
            const nextZ = THREE.MathUtils.lerp(this.bobberAnchorZ, pPos.z, Math.min(1, delta * 0.42));
            if (Math.hypot(nextX - pPos.x, nextZ - pPos.z) > 1.85 && this.isWaterPoint(nextX, nextZ)) {
              this.bobberAnchorX = nextX;
              this.bobberAnchorZ = nextZ;
            }
          }
          this._reelCrankSfxTimer = (this._reelCrankSfxTimer || 0) - delta;
          if (this._reelCrankSfxTimer <= 0) {
            this._reelCrankSfxTimer = 0.13;
            cozyAudio.playReelCrank?.(prog01);
            if (this.activeBobber) {
              this.spawnCurrentFishingSplash(this.activeBobber.group.position.x, this.activeBobber.group.position.z, 7, 0.75);
            }
          }
        } else {
          // Releasing drops line tension rapidly so you recover safely!
          this.lineTension = Math.max(6, (this.lineTension || 20) - 28 * delta);
        }
      } else {
        // FRENZY: fish surges violently! Holding Space spikes tension dangerously; releasing lets it cool!
        if (isHoldingReel) {
          this.lineTension = Math.min(100, (this.lineTension || 20) + (prof.tensionHoldFrenzy || 58) * delta);
          this.fightCurrentDistance += (prof.pullBack * 0.45) * delta;
        } else {
          this.lineTension = Math.max(18, (this.lineTension || 20) - 10 * delta);
          this.fightCurrentDistance += prof.pullBack * delta;
        }

        this._frenzySplashTimer -= delta;
        if (this._frenzySplashTimer <= 0) {
          this._frenzySplashTimer = this.fightIsHeavy ? 0.36 : 0.48;
          this.triggerScreenShake(this.fightIsHeavy ? 0.26 : 0.14, 0.18);
          this.bobberDip = 0.44;
          if (this.activeBobber) {
            this.spawnCurrentFishingSplash(this.activeBobber.group.position.x, this.activeBobber.group.position.z, this.fightIsHeavy ? 22 : 12, this.fightIsHeavy ? 1.9 : 1.2);
          }
        }

        if (this.myPlayer?.group) {
          const pPos = this.myPlayer.group.position;
          const dx = this.bobberAnchorX - pPos.x;
          const dz = this.bobberAnchorZ - pPos.z;
          const dist = Math.sqrt(dx * dx + dz * dz) || 1;
          const pushSpeed = this.fightIsHeavy ? 0.75 : 0.48;
          const pushX = this.bobberAnchorX + (dx / dist) * pushSpeed * delta;
          const pushZ = this.bobberAnchorZ + (dz / dist) * pushSpeed * delta;
          if (this.isWaterPoint(pushX, pushZ)) {
            this.bobberAnchorX = pushX;
            this.bobberAnchorZ = pushZ;
          }
        }
      }

      // High-tension creaking line sound + micro screen tremor!
      if ((this.lineTension || 0) >= 72) {
        this._strainSfxTimer = (this._strainSfxTimer || 0) - delta;
        if (this._strainSfxTimer <= 0) {
          this._strainSfxTimer = Math.max(0.14, 0.34 - ((this.lineTension - 72) / 100));
          cozyAudio.playLineStrain?.(this.lineTension / 100);
          this.triggerScreenShake(0.12 + ((this.lineTension - 70) / 150), 0.12);
        }
      }

      // Drive 3-segment parabolic rod bend & spinning reel crank!
      if (this.myPlayer && this.myPlayer.setRodTension) {
        this.myPlayer.setRodTension((this.lineTension || 20) / 100, isHoldingReel && this.fishMood === 'TIRED');
      }

      // Animate the VISIBLE THRASHING & BREACHING 3D FISH right on the line!
      if (this.activeFightFish && this.activeBobber) {
        const ff = this.activeFightFish;
        const bp = this.activeBobber.group.position;
        const t = this.clock.getElapsedTime();
        const isFrenzy = this.fishMood === 'FRENZY';
        this._fishDartPhase = (this._fishDartPhase || 0) + delta * (isFrenzy ? 9.5 : 4.2);

        // Breach leap arc out of the water!
        let breachY = -0.22;
        let breachPitch = 0;
        if (ff.breachDur > 0) {
          ff.breachElapsed += delta;
          const bt = Math.min(1, ff.breachElapsed / ff.breachDur);
          const arc = Math.sin(bt * Math.PI);
          breachY = -0.22 + arc * (this.fightIsHeavy ? 1.15 : 0.78);
          breachPitch = (0.5 - bt) * 1.4;
          if (bt >= 1) {
            ff.breachDur = 0;
            this.spawnCurrentFishingSplash(bp.x, bp.z, this.fightIsHeavy ? 24 : 14, 1.8);
            cozyAudio.playHeavySplash();
          }
        } else {
          // Near-surface thrashing & dorsal fin breaking the surface!
          breachY = isFrenzy ? (-0.06 + Math.abs(Math.sin(t * 14)) * 0.24) : (-0.14 + Math.sin(t * 6) * 0.06);
          ff.breachTimer -= delta;
          if (ff.breachTimer <= 0 && isFrenzy) {
            ff.breachDur = this.fightIsHeavy ? 0.60 : 0.45;
            ff.breachElapsed = 0;
            ff.breachTimer = 1.6 + Math.random() * 1.4;
          }
        }

        const pPos = this.myPlayer?.group?.position || { x: 0, z: 0 };
        const awayAngle = Math.atan2(bp.z - pPos.z, bp.x - pPos.x);
        const heading = awayAngle + Math.sin(this._fishDartPhase) * (isFrenzy ? 0.95 : 0.45);
        ff.wrap.position.set(bp.x, breachY, bp.z);
        ff.wrap.rotation.y = Math.atan2(-Math.sin(heading), Math.cos(heading));
        ff.wrap.rotation.z = breachPitch;
        ff.wrap.rotation.x = Math.sin(t * (isFrenzy ? 26 : 12)) * (isFrenzy ? 0.42 : 0.16);
        if (ff.tail) {
          ff.tail.rotation.y = Math.sin(t * (isFrenzy ? 38 : 20)) * 0.68;
        }
      }

      this.updateFightHUD();

      if (this.fightCurrentDistance <= 0) {
        this.triggerCatchSuccess(this.pendingCatch);
      } else if (this.lineTension >= 100) {
        this.onFishingLineSnapped();
      } else if (this.fightCurrentDistance >= (this.fightEscapeDistance || (this.fightMaxDistance * 1.35))) {
        this.onFishEscapedFar();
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
      const arcHeight = Math.sin(t * Math.PI) * 2.8;
      lf.group.position.set(curX, baseY + arcHeight, curZ);

      const dx = lf.end.x - lf.start.x;
      const dz = lf.end.z - lf.start.z;
      lf.group.rotation.y = Math.atan2(dx, dz) + Math.PI / 2;
      lf.group.rotation.z = Math.sin(t * Math.PI) * 0.6 - (t - 0.5) * 1.5;

      if (lf.splash) {
        lf.splashTimer -= delta;
        if (lf.splashTimer <= 0) {
          this.scene.remove(lf.splash);
          lf.splash = null;
        } else {
          lf.splash.material.opacity = lf.splashTimer / 0.6;
          lf.splash.scale.setScalar(1 + (1 - lf.splashTimer / 0.6) * 1.6);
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
    // Update Dynamic 3D Fishing Line (local & remote players)
    if (this.isFishing && this.activeBobber && this.myPlayer) {
      this.updateFishingLine();
    } else {
      this.removeFishingLine();
    }
    this.updateRemotePlayersFishingLines();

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

    if (!(this.isRaftOrSkiSpace() && this.raftGame && !this.raftGame.freeCam)) {
      this.controls.update();
    }
    this.resolveStudyCameraOcclusion();
    this.renderer.render(this.scene, this.camera);

    // Update In-Scene 3D TV Screen (True 3D Homogeneous Matrix Projection Pinned on the Wall)
    this.updateTVScreenProjection();
  }

  // ==========================================
  // STUDY ROOM INTERACTIVE FEATURES (1, 3, 5, 6)
  // ==========================================
  initStudyFeatures() {
    this.loadStudyStats();
    this.setupStudyTodo();
    this.setupStudyFlashcards();
    this.setupStudyPoetry();
    this.setupStudyLeaderboard();
  }

  loadStudyStats() {
    this.studyTomatoes = parseInt(localStorage.getItem('cozy_study_tomatoes') || '0', 10);
    this.studyPoints = parseInt(localStorage.getItem('cozy_study_points') || '0', 10);
    this.studyStreak = parseInt(localStorage.getItem('cozy_study_streak') || '1', 10);
    try {
      const parsed = JSON.parse(localStorage.getItem('cozy_study_unlocked') || '[]');
      this.studyUnlocked = Array.isArray(parsed) ? parsed : [];
    } catch {
      this.studyUnlocked = [];
    }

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
    let lastDate = null;
    try { lastDate = localStorage.getItem('cozy_study_last_date'); } catch (e) {}
    this.syncCloudUserData({
      studyPoints: this.studyPoints,
      studyTomatoes: this.studyTomatoes,
      studyStreak: this.studyStreak,
      studyLastDate: lastDate,
      studyUnlocked: this.studyUnlocked
    });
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
      card.style.background = (typeof item.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(item.color.trim()))
        ? item.color.trim()
        : '#fff3b0';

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

  // --- Feature 6: Interactive Bookshelves (1 AI Flashcards, 3 Poetry/Prose/Quotes) ---
  setupStudyFlashcards() {
    this.currentFCIndex = 0;
    this.roomCustomCards = [];
    this.activeCustomDeckId = null;

    // Load custom decks and purge any old sample/dummy decks
    this.loadCustomDecks();

    // Close buttons & modal backdrop
    const closeBtn = document.getElementById('close-flashcard-modal-btn');
    const modal = document.getElementById('flashcard-modal');
    if (closeBtn && modal) {
      closeBtn.addEventListener('click', () => this.closeFlashcardModal());
      modal.addEventListener('click', (e) => {
        if (e.target === modal) this.closeFlashcardModal();
      });
    }

    // Drawer 1: Unified Create New Deck Drawer
    const openCreateBtn = document.getElementById('btn-open-create-deck');
    const emptyCreateBtn = document.getElementById('btn-empty-create-deck');
    const createDrawer = document.getElementById('fc-create-deck-drawer');
    const closeCreateDrawerBtn = document.getElementById('fc-close-create-drawer-btn');
    const titleInput = document.getElementById('fc-new-deck-title');
    const wordsInput = document.getElementById('fc-new-deck-words');
    const fileInput = document.getElementById('fc-deck-file-input');
    const submitCreateBtn = document.getElementById('fc-btn-submit-create-deck');
    const langSelect = document.getElementById('fc-new-deck-lang');

    const openCreateDrawer = () => {
      if (createDrawer) {
        createDrawer.style.display = 'block';
        if (titleInput) {
          titleInput.value = '';
          titleInput.focus();
        }
        if (wordsInput) wordsInput.value = '';
      }
      const addWordsDrawer = document.getElementById('fc-add-words-drawer');
      if (addWordsDrawer) addWordsDrawer.style.display = 'none';
    };

    if (openCreateBtn) openCreateBtn.addEventListener('click', openCreateDrawer);
    if (emptyCreateBtn) emptyCreateBtn.addEventListener('click', openCreateDrawer);

    if (closeCreateDrawerBtn && createDrawer) {
      closeCreateDrawerBtn.addEventListener('click', () => {
        createDrawer.style.display = 'none';
      });
    }

    if (fileInput && wordsInput) {
      fileInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (evt) => {
          wordsInput.value = evt.target.result;
          this.showToast('Đã nạp file từ vựng: ' + file.name + ' 📁');
        };
        reader.readAsText(file);
      });
    }

    if (submitCreateBtn && titleInput && wordsInput) {
      submitCreateBtn.addEventListener('click', () => {
        const name = titleInput.value.trim();
        const rawWords = wordsInput.value.trim();
        const langMode = langSelect ? langSelect.value : 'en-vi';

        if (!name) {
          this.showToast('Vui lòng nhập tên cho bộ thẻ nhé! 📝');
          if (titleInput) titleInput.focus();
          return;
        }

        if (!rawWords) {
          this.showToast('Vui lòng nhập hoặc tải file danh sách từ vựng nhé! 📝');
          if (wordsInput) wordsInput.focus();
          return;
        }

        this.createDeckWithAI(name, rawWords, langMode);
      });
    }

    // Drawer 2: Add Words To Current Deck Drawer
    const openAddWordsBtn = document.getElementById('btn-open-add-words');
    const addWordsDrawer = document.getElementById('fc-add-words-drawer');
    const closeAddWordsBtn = document.getElementById('fc-close-add-words-btn');
    const addWordsTextarea = document.getElementById('fc-add-words-textarea');
    const addWordsFileInput = document.getElementById('fc-add-words-file-input');
    const submitAddWordsBtn = document.getElementById('fc-btn-submit-add-words');
    const addWordsLangSelect = document.getElementById('fc-add-words-lang');

    if (openAddWordsBtn && addWordsDrawer) {
      openAddWordsBtn.addEventListener('click', () => {
        const currentDeck = this.getCurrentCustomDeck();
        if (!currentDeck) return;
        const isHidden = addWordsDrawer.style.display === 'none' || addWordsDrawer.style.display === '';
        addWordsDrawer.style.display = isHidden ? 'block' : 'none';
        const titleLabel = document.getElementById('fc-add-words-deck-title');
        if (titleLabel) titleLabel.textContent = 'Thêm Từ Vào Bộ: "' + currentDeck.name + '"';
        if (isHidden && addWordsTextarea) {
          addWordsTextarea.value = '';
          addWordsTextarea.focus();
        }
        if (createDrawer) createDrawer.style.display = 'none';
      });
    }

    if (closeAddWordsBtn && addWordsDrawer) {
      closeAddWordsBtn.addEventListener('click', () => {
        addWordsDrawer.style.display = 'none';
      });
    }

    if (addWordsFileInput && addWordsTextarea) {
      addWordsFileInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (evt) => {
          addWordsTextarea.value = evt.target.result;
          this.showToast('Đã nạp file từ vựng: ' + file.name + ' 📁');
        };
        reader.readAsText(file);
      });
    }

    if (submitAddWordsBtn && addWordsTextarea) {
      submitAddWordsBtn.addEventListener('click', () => {
        const rawWords = addWordsTextarea.value.trim();
        const langMode = addWordsLangSelect ? addWordsLangSelect.value : 'en-vi';
        if (!rawWords) {
          this.showToast('Vui lòng nhập hoặc tải file danh sách từ vựng bổ sung! 📝');
          return;
        }
        this.addWordsToCurrentDeckWithAI(rawWords, langMode);
      });
    }

    // Deck Banner Action Buttons: Rename & Delete Deck
    const renameDeckBtn = document.getElementById('btn-fc-rename-deck');
    const deleteDeckBtn = document.getElementById('btn-fc-delete-deck');
    const deleteCardBtn = document.getElementById('fc-delete-single-card-btn');

    if (renameDeckBtn) {
      renameDeckBtn.addEventListener('click', () => this.renameCurrentDeck());
    }

    if (deleteDeckBtn) {
      deleteDeckBtn.addEventListener('click', () => this.deleteCurrentDeck());
    }

    if (deleteCardBtn) {
      deleteCardBtn.addEventListener('click', () => this.deleteCurrentCard());
    }

    // Pronunciation Audio
    const speakBtn = document.getElementById('fc-speak-btn');
    if (speakBtn) {
      speakBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const list = this.getFlashcardList();
        if (list.length > 0 && list[this.currentFCIndex]) {
          this.speakFlashcardWord(list[this.currentFCIndex].q);
        }
      });
    }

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

    // Custom Single Card Form Toggle & Submit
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

        const currentDeck = this.getCurrentCustomDeck();
        if (currentDeck) {
          currentDeck.cards.unshift({
            q: question,
            ipa: '',
            a: answer,
            badge: '✏️ THẺ TỰ TẠO',
            author: 'Bạn'
          });
          this.saveCustomDecks();
          this.currentFCIndex = 0;
          this.renderFlashcard();
          this.renderDeckUI();
          this.showToast('Đã thêm thẻ mới vào bộ "' + currentDeck.name + '"! 📝');
        }

        if (this.socket) {
          this.socket.emit('flashcard-add', { question, answer });
        }

        if (qInput) qInput.value = '';
        if (aInput) aInput.value = '';
        addForm.style.display = 'none';
      });
    }

    // Initial render
    this.renderDeckUI();
  }

  // --- 100% User-Created Decks Storage & Methods ---
  loadCustomDecks() {
    try {
      // Purge legacy dummy storage
      localStorage.removeItem('cozy_user_ai_cards');

      const saved = localStorage.getItem('cozy_custom_decks');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          // Filter out any dummy sample decks
          this.customDecks = parsed.filter(d =>
            d.id !== 'deck_default' &&
            !d.name.includes('Mẫu AI') &&
            !d.name.includes('Từ Vựng Mẫu')
          );
        } else {
          this.customDecks = [];
        }
      } else {
        this.customDecks = [];
      }
    } catch (e) {
      this.customDecks = [];
    }

    this.saveCustomDecks();
    this.activeCustomDeckId = this.customDecks.length > 0 ? this.customDecks[0].id : null;
  }

  saveCustomDecks() {
    try {
      localStorage.setItem('cozy_custom_decks', JSON.stringify(this.customDecks));
    } catch (e) {
      console.warn('Cannot save custom decks to localStorage:', e);
    }
    this.syncCloudUserData({ customDecks: this.customDecks });
  }

  getCurrentCustomDeck() {
    if (!this.customDecks || this.customDecks.length === 0) return null;
    return this.customDecks.find(d => d.id === this.activeCustomDeckId) || this.customDecks[0];
  }

  getActiveDeck() {
    const deck = this.getCurrentCustomDeck();
    if (!deck) return null;
    return {
      id: deck.id,
      name: deck.name,
      isCustom: true,
      cards: deck.cards || []
    };
  }

  getFlashcardList() {
    const deck = this.getActiveDeck();
    return deck ? deck.cards : [];
  }

  async createDeckWithAI(name, rawWords, langMode) {
    const words = rawWords
      .split(/[\n,;]+/)
      .map(w => w.trim())
      .filter(w => w.length > 0);

    if (words.length === 0) {
      this.showToast('Không tìm thấy từ vựng hợp lệ! ⚠️');
      return;
    }

    const spinner = document.getElementById('fc-create-spinner');
    const btnText = document.getElementById('fc-create-btn-text');
    const progressMsg = document.getElementById('fc-create-progress-msg');
    const submitBtn = document.getElementById('fc-btn-submit-create-deck');

    if (spinner) spinner.style.display = 'inline-block';
    if (btnText) btnText.textContent = 'Google AI đang dịch & tạo bộ thẻ...';
    if (progressMsg) {
      progressMsg.style.display = 'block';
      progressMsg.textContent = 'Hệ thống đang kết nối Google Gemini AI xử lý ' + words.length + ' từ vựng...';
    }
    if (submitBtn) submitBtn.disabled = true;

    try {
      const res = await fetch('/api/ai-flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ words, langMode })
      });

      const data = await res.json();
      let newCards = [];

      if (data && data.success && Array.isArray(data.cards) && data.cards.length > 0) {
        newCards = data.cards;
      } else {
        newCards = this.fallbackTranslateWords(words, langMode);
      }

      const newDeck = {
        id: 'deck_' + Date.now(),
        name: name,
        cards: newCards
      };

      this.customDecks.unshift(newDeck);
      this.saveCustomDecks();
      this.activeCustomDeckId = newDeck.id;
      this.currentFCIndex = 0;
      this.renderDeckUI();
      this.renderFlashcard();

      const drawer = document.getElementById('fc-create-deck-drawer');
      if (drawer) drawer.style.display = 'none';

      this.showToast('✨ Đã tạo thành công bộ thẻ "' + name + '" gồm ' + newCards.length + ' từ! 🎉');
    } catch (err) {
      console.warn('AI call error, fallback:', err);
      const fallbackCards = this.fallbackTranslateWords(words, langMode);
      const newDeck = {
        id: 'deck_' + Date.now(),
        name: name,
        cards: fallbackCards
      };
      this.customDecks.unshift(newDeck);
      this.saveCustomDecks();
      this.activeCustomDeckId = newDeck.id;
      this.currentFCIndex = 0;
      this.renderDeckUI();
      this.renderFlashcard();

      const drawer = document.getElementById('fc-create-deck-drawer');
      if (drawer) drawer.style.display = 'none';

      this.showToast('✨ Đã tạo thành công bộ thẻ "' + name + '"! 🎉');
    } finally {
      if (spinner) spinner.style.display = 'none';
      if (btnText) btnText.textContent = '✨ Tạo Bộ Thẻ & Google AI Dịch Ngay';
      if (progressMsg) progressMsg.style.display = 'none';
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  async addWordsToCurrentDeckWithAI(rawWords, langMode) {
    const currentDeck = this.getCurrentCustomDeck();
    if (!currentDeck) return;

    const words = rawWords
      .split(/[\n,;]+/)
      .map(w => w.trim())
      .filter(w => w.length > 0);

    if (words.length === 0) {
      this.showToast('Không tìm thấy từ vựng hợp lệ! ⚠️');
      return;
    }

    const spinner = document.getElementById('fc-add-words-spinner');
    const btnText = document.getElementById('fc-add-words-btn-text');
    const progressMsg = document.getElementById('fc-add-words-progress-msg');
    const submitBtn = document.getElementById('fc-btn-submit-add-words');

    if (spinner) spinner.style.display = 'inline-block';
    if (btnText) btnText.textContent = 'Google AI đang dịch & bổ sung...';
    if (progressMsg) {
      progressMsg.style.display = 'block';
      progressMsg.textContent = 'Đang xử lý ' + words.length + ' từ vựng mới...';
    }
    if (submitBtn) submitBtn.disabled = true;

    try {
      const res = await fetch('/api/ai-flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ words, langMode })
      });

      const data = await res.json();
      let addedCards = [];

      if (data && data.success && Array.isArray(data.cards) && data.cards.length > 0) {
        addedCards = data.cards;
      } else {
        addedCards = this.fallbackTranslateWords(words, langMode);
      }

      currentDeck.cards = [...addedCards, ...(currentDeck.cards || [])];
      this.saveCustomDecks();
      this.currentFCIndex = 0;
      this.renderDeckUI();
      this.renderFlashcard();

      const drawer = document.getElementById('fc-add-words-drawer');
      if (drawer) drawer.style.display = 'none';

      this.showToast('✨ Đã bổ sung ' + addedCards.length + ' từ mới vào bộ "' + currentDeck.name + '"!');
    } catch (err) {
      console.warn('AI call error, fallback:', err);
      const fallbackCards = this.fallbackTranslateWords(words, langMode);
      currentDeck.cards = [...fallbackCards, ...(currentDeck.cards || [])];
      this.saveCustomDecks();
      this.currentFCIndex = 0;
      this.renderDeckUI();
      this.renderFlashcard();

      const drawer = document.getElementById('fc-add-words-drawer');
      if (drawer) drawer.style.display = 'none';

      this.showToast('✨ Đã bổ sung ' + fallbackCards.length + ' từ mới vào bộ thẻ!');
    } finally {
      if (spinner) spinner.style.display = 'none';
      if (btnText) btnText.textContent = '✨ Dịch & Bổ Sung Vào Bộ Thẻ';
      if (progressMsg) progressMsg.style.display = 'none';
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  renameCurrentDeck() {
    const deck = this.getCurrentCustomDeck();
    if (!deck) return;
    const newName = prompt('Nhập tên mới cho bộ thẻ:', deck.name);
    if (newName && newName.trim() && newName.trim() !== deck.name) {
      deck.name = newName.trim();
      this.saveCustomDecks();
      this.renderDeckUI();
      this.showToast('Đã đổi tên thành: "' + deck.name + '" ✏️');
    }
  }

  deleteCurrentDeck() {
    const deck = this.getCurrentCustomDeck();
    if (!deck) return;

    const confirmed = confirm('Bạn có chắc chắn muốn xóa bộ thẻ "' + deck.name + '" (' + deck.cards.length + ' thẻ) không?\n\nHành động này sẽ xóa vĩnh viễn bộ thẻ khỏi trình duyệt.');
    if (!confirmed) return;

    this.customDecks = this.customDecks.filter(d => d.id !== deck.id);
    this.saveCustomDecks();
    this.activeCustomDeckId = this.customDecks.length > 0 ? this.customDecks[0].id : null;
    this.currentFCIndex = 0;
    this.renderDeckUI();
    this.renderFlashcard();
    this.showToast('Đã xóa bộ thẻ "' + deck.name + '" thành công! 🗑️');
  }

  deleteCurrentCard() {
    const deck = this.getCurrentCustomDeck();
    if (!deck || !deck.cards || deck.cards.length === 0) return;

    const card = deck.cards[this.currentFCIndex];
    if (!card) return;

    const confirmed = confirm('Bạn có muốn xóa thẻ "' + card.q + '" khỏi bộ thẻ này?');
    if (!confirmed) return;

    deck.cards.splice(this.currentFCIndex, 1);
    if (this.currentFCIndex >= deck.cards.length) {
      this.currentFCIndex = Math.max(0, deck.cards.length - 1);
    }
    this.saveCustomDecks();
    this.renderFlashcard();
    this.renderDeckUI();
    this.showToast('Đã xóa thẻ khỏi bộ! 🗑️');
  }

  selectCustomDeck(deckId) {
    this.activeCustomDeckId = deckId;
    this.currentFCIndex = 0;
    this.renderDeckUI();
    this.renderFlashcard();
  }

  renderDeckUI() {
    const hasDecks = this.customDecks && this.customDecks.length > 0;
    const activeDeck = this.getActiveDeck();

    const emptyState = document.getElementById('fc-empty-state');
    const contentWrap = document.getElementById('fc-deck-content-wrap');
    const banner = document.getElementById('fc-deck-banner');
    const openAddWordsBtn = document.getElementById('btn-open-add-words');

    if (!hasDecks || !activeDeck) {
      // Show empty state, hide deck-specific controls
      if (emptyState) emptyState.style.display = 'flex';
      if (contentWrap) contentWrap.style.display = 'none';
      if (banner) banner.style.display = 'none';
      if (openAddWordsBtn) openAddWordsBtn.style.display = 'none';

      // Render tab bar with just "+ Tạo Bộ Thẻ Mới"
      const tabsContainer = document.getElementById('fc-deck-tabs-container');
      if (tabsContainer) {
        tabsContainer.innerHTML = '<button type="button" class="fc-tab-btn add-deck-tab active" id="fc-tab-add-deck-btn" title="Tạo bộ thẻ mới">+ Tạo Bộ Thẻ Mới</button>';
        const addBtn = document.getElementById('fc-tab-add-deck-btn');
        if (addBtn) {
          addBtn.addEventListener('click', () => {
            const drawer = document.getElementById('fc-create-deck-drawer');
            const titleInp = document.getElementById('fc-new-deck-title');
            if (drawer) {
              drawer.style.display = 'block';
              if (titleInp) { titleInp.value = ''; titleInp.focus(); }
            }
          });
        }
      }
      return;
    }

    // Has decks: show content and banner
    if (emptyState) emptyState.style.display = 'none';
    if (contentWrap) contentWrap.style.display = 'block';
    if (banner) banner.style.display = 'flex';
    if (openAddWordsBtn) openAddWordsBtn.style.display = 'inline-block';

    // Update banner texts
    const nameEl = document.getElementById('fc-current-deck-name');
    const metaEl = document.getElementById('fc-deck-meta-info');
    if (nameEl) nameEl.textContent = activeDeck.name;
    if (metaEl) {
      metaEl.textContent = 'Gồm ' + activeDeck.cards.length + ' thẻ • Tạo bởi bạn • Phân tích bởi Google Gemini AI';
    }

    // Dynamic Tabs for ALL user-created decks
    const tabsContainer = document.getElementById('fc-deck-tabs-container');
    if (tabsContainer) {
      let tabsHtml = '';
      this.customDecks.forEach(d => {
        const isActive = this.activeCustomDeckId === d.id;
        const count = Array.isArray(d.cards) ? d.cards.length : 0;
        tabsHtml += `<button type="button" class="fc-tab-btn ${isActive ? 'active' : ''}" data-custom-deck-id="${this.escapeHTML(d.id)}">📁 ${this.escapeHtml(d.name)} <span class="fc-tab-count">${count}</span></button>`;
      });
      tabsHtml += `<button type="button" class="fc-tab-btn add-deck-tab" id="fc-tab-add-deck-btn" title="Tạo thêm bộ thẻ mới">+ Bộ Thẻ Mới</button>`;
      tabsContainer.innerHTML = tabsHtml;

      tabsContainer.querySelectorAll('[data-custom-deck-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          const deckId = btn.getAttribute('data-custom-deck-id');
          this.selectCustomDeck(deckId);
        });
      });

      const addBtn = document.getElementById('fc-tab-add-deck-btn');
      if (addBtn) {
        addBtn.addEventListener('click', () => {
          const drawer = document.getElementById('fc-create-deck-drawer');
          const titleInp = document.getElementById('fc-new-deck-title');
          if (drawer) {
            drawer.style.display = 'block';
            if (titleInp) { titleInp.value = ''; titleInp.focus(); }
          }
        });
      }
    }
  }

  escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return this.escapeHTML(str);
  }

  sanitizeFlashcardHtml(raw) {
    return this.escapeHTML(raw ?? '')
      .replace(/&lt;br\s*\/?&gt;/gi, '<br>')
      .replace(/&lt;em&gt;/gi, '<em>')
      .replace(/&lt;\/em&gt;/gi, '</em>');
  }

  speakFlashcardWord(text) {
    if (!('speechSynthesis' in window)) {
      this.showToast('Trình duyệt không hỗ trợ phát âm! 🔇');
      return;
    }
    window.speechSynthesis.cancel();
    const cleanWord = String(text || '').split('(')[0].replace(/[^\p{L}\p{N}\s'-]/gu, '').trim();
    if (!cleanWord) return;
    const utterance = new SpeechSynthesisUtterance(cleanWord);
    if (/[\u3040-\u30ff\u4e00-\u9faf]/.test(cleanWord)) {
      utterance.lang = 'ja-JP';
    } else if (/[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(cleanWord)) {
      utterance.lang = 'vi-VN';
    } else {
      utterance.lang = 'en-US';
    }
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
    this.showToast('Phát âm: "' + cleanWord + '" 🔊');
  }

  fallbackTranslateWords(words, langMode) {
    const dictionary = {
      'serendipity': { pos: 'n', ipa: '/ˌser.ənˈdɪp.ə.ti/', meaning: 'Sự may mắn bất ngờ khi tình cờ phát hiện điều tuyệt vời.', ex: 'Finding this peaceful study room was serendipity.', exVi: 'Tìm thấy phòng học bình yên này quả là điều may mắn bất ngờ.' },
      'resilient': { pos: 'adj', ipa: '/rɪˈzɪl.jənt/', meaning: 'Kiên cường, có khả năng phục hồi nhanh chóng sau thất bại.', ex: 'Resilient minds overcome any academic obstacle.', exVi: 'Tinh thần kiên cường sẽ vượt qua mọi rào cản học tập.' },
      'articulate': { pos: 'v / adj', ipa: '/ɑːˈtɪk.jə.lət/', meaning: 'Diễn đạt tư tưởng gãy gọn, mạch lạc và lưu loát.', ex: 'She articulated her thesis arguments convincingly.', exVi: 'Cô ấy diễn đạt các luận điểm luận văn vô cùng thuyết phục.' },
      'contemplate': { pos: 'v', ipa: '/ˈkɒn.təm.pleɪt/', meaning: 'Trầm ngâm chiêm nghiệm, ngắm nghía hoặc suy ngẫm sâu sắc.', ex: 'I paused to contemplate my future aspirations.', exVi: 'Tôi dừng lại để chiêm nghiệm về những ước vọng tương lai.' },
      'persistence': { pos: 'n', ipa: '/pəˈsɪs.təns/', meaning: 'Sự bền bỉ, kiên trì không nao núng đến cùng.', ex: 'Persistence is the secret bridge from effort to triumph.', exVi: 'Kiên trì là nhịp cầu thầm lặng nối liền nỗ lực với vinh quang.' },
      'eloquent': { pos: 'adj', ipa: '/ˈel.ə.kwənt/', meaning: 'Hùng biện hùng hồn, lời văn trau chuốt và lay động lòng người.', ex: 'An eloquent speech that inspired the entire auditorium.', exVi: 'Bài diễn văn lay động đã truyền cảm hứng cho cả hội trường.' },
      'aesthetic': { pos: 'adj / n', ipa: '/esˈθet.ɪk/', meaning: 'Thuộc về thẩm mỹ, nghệ thuật và vẻ đẹp tao nhã.', ex: 'The cozy aesthetic of this island relaxes the mind.', exVi: 'Vẻ đẹp thẩm mỹ ấm cúng của hòn đảo giúp thư giãn tâm hồn.' },
      'innovative': { pos: 'adj', ipa: '/ˈɪn.ə.və.tɪv/', meaning: 'Sáng tạo đổi mới, mang tính bứt phá và tiên phong.', ex: 'Duy Tan University pioneers innovative tech curricula.', exVi: 'ĐH Duy Tân tiên phong áp dụng chương trình công nghệ đổi mới.' },
      'profound': { pos: 'adj', ipa: '/prəˈfaʊnd/', meaning: 'Sâu sắc, thâm thúy và có tầm ảnh hưởng lớn lao.', ex: 'A profound realization about life and mindfulness.', exVi: 'Một nhận thức sâu sắc về cuộc sống và sự chánh niệm.' },
      'empathy': { pos: 'n', ipa: '/ˈem.pə.θi/', meaning: 'Sự thấu cảm, khả năng đặt mình vào vị trí người khác.', ex: 'True friendship is rooted in mutual empathy.', exVi: 'Tình bạn chân chính bắt nguồn từ sự thấu cảm lẫn nhau.' }
    };

    return words.map(w => {
      const lower = w.toLowerCase().replace(/[^a-z0-9]/g, '');
      const match = dictionary[lower];
      const rawWord = String(w || '');
      if (match) {
        return {
          q: rawWord + ' (' + match.pos + ')',
          ipa: match.ipa,
          a: match.meaning + '<br><em>Ví dụ: ' + match.ex + '<br>' + match.exVi + '</em>',
          badge: '✨ TỪ VỰNG THÔNG DỤNG',
          author: 'Từ Điển Tích Hợp'
        };
      }
      return {
        q: rawWord,
        ipa: '',
        a: 'Thuật ngữ / từ vựng cần ghi nhớ trong bài học.<br><em>Ví dụ: ' + rawWord + ' in contextual sentences.</em>',
        badge: '✨ TỪ VỰNG BẠN NHẬP',
        author: 'Google Gemini AI'
      };
    });
  }

  toggleFlashcardModal() {
    const modal = document.getElementById('flashcard-modal');
    if (!modal) return;
    if (modal.style.display === 'none' || modal.style.display === '') {
      modal.style.display = 'flex';
      this.renderDeckUI();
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

    const activeDeck = this.getActiveDeck();
    const list = this.getFlashcardList();
    const qEl = document.getElementById('fc-question-text');
    const aEl = document.getElementById('fc-answer-text');
    const badgeEl = document.getElementById('fc-category-badge');
    const authorEl = document.getElementById('fc-author-tag');
    const counterEl = document.getElementById('fc-counter-display');
    const ipaEl = document.getElementById('fc-ipa-text');
    const deleteCardBtn = document.getElementById('fc-delete-single-card-btn');

    if (!activeDeck || list.length === 0) {
      if (qEl) qEl.innerHTML = 'Bộ thẻ này hiện chưa có từ vựng nào.';
      if (aEl) aEl.innerHTML = 'Bấm nút "+ Thêm Từ Vào Bộ Này" ở phía trên để nạp danh sách từ mới nhé!';
      if (badgeEl) badgeEl.textContent = '✏️ TRỐNG';
      if (authorEl) authorEl.textContent = 'Google Gemini AI';
      if (counterEl) counterEl.textContent = 'Thẻ 0 / 0';
      if (ipaEl) {
        ipaEl.textContent = '';
        ipaEl.style.display = 'none';
      }
      if (deleteCardBtn) deleteCardBtn.style.display = 'none';
      return;
    }

    if (deleteCardBtn) deleteCardBtn.style.display = 'inline-block';
    if (this.currentFCIndex >= list.length) this.currentFCIndex = 0;
    const item = list[this.currentFCIndex];

    if (qEl) qEl.innerHTML = this.sanitizeFlashcardHtml(item.q);
    if (aEl) aEl.innerHTML = this.sanitizeFlashcardHtml(item.a);
    if (badgeEl) badgeEl.textContent = item.badge || '✨ GOOGLE GEMINI AI';
    if (authorEl) authorEl.textContent = item.author ? ('Biên soạn: ' + item.author) : 'Google Gemini AI';
    if (counterEl) counterEl.textContent = 'Thẻ ' + (this.currentFCIndex + 1) + ' / ' + list.length;
    if (ipaEl) {
      ipaEl.textContent = item.ipa || '';
      ipaEl.style.display = item.ipa ? 'block' : 'none';
    }
  }

  // ==========================================
  // POETRY & LITERATURE READING MODAL
  // ==========================================
  setupStudyPoetry() {
    this.currentPoetryCategory = 'all';
    this.currentPoetryList = POETRY_DATABASE;
    this.currentPoetryIndex = 0;
    this.isPoetrySpeaking = false;

    const modal = document.getElementById('poetry-reading-modal');
    const closeBtn = document.getElementById('close-poetry-modal-btn');
    if (closeBtn && modal) {
      closeBtn.addEventListener('click', () => this.closePoetryModal());
      modal.addEventListener('click', (e) => {
        if (e.target === modal) this.closePoetryModal();
      });
    }

    // Category Tabs
    const tabBtns = document.querySelectorAll('.poetry-tab-btn');
    tabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const cat = btn.getAttribute('data-cat') || 'all';
        this.setPoetryCategory(cat);
      });
    });

    // Randomize Button 🎲
    const randomBtn = document.getElementById('poetry-random-btn');
    if (randomBtn) {
      randomBtn.addEventListener('click', () => this.randomizePoem());
    }

    // Text to Speech 🔊
    const ttsBtn = document.getElementById('poetry-tts-btn');
    if (ttsBtn) {
      ttsBtn.addEventListener('click', () => this.togglePoetryTTS());
    }

    // Copy to Clipboard 📋
    const copyBtn = document.getElementById('poetry-copy-btn');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => this.copyPoetryText());
    }

    // Prev / Next Navigation
    const prevBtn = document.getElementById('poetry-prev-btn');
    const nextBtn = document.getElementById('poetry-next-btn');
    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (this.currentPoetryList.length === 0) return;
        this.currentPoetryIndex = (this.currentPoetryIndex - 1 + this.currentPoetryList.length) % this.currentPoetryList.length;
        this.renderPoem();
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (this.currentPoetryList.length === 0) return;
        this.currentPoetryIndex = (this.currentPoetryIndex + 1) % this.currentPoetryList.length;
        this.renderPoem();
      });
    }
  }

  setPoetryCategory(cat) {
    this.currentPoetryCategory = cat;
    if (cat === 'all') {
      this.currentPoetryList = POETRY_DATABASE;
    } else {
      this.currentPoetryList = POETRY_DATABASE.filter(p => p.category === cat);
    }
    this.currentPoetryIndex = 0;
    this.renderPoem();
  }

  openPoetryModal(category = 'all') {
    const modal = document.getElementById('poetry-reading-modal');
    if (!modal) return;

    // Stop previous speech if any
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    this.isPoetrySpeaking = false;
    const ttsBtn = document.getElementById('poetry-tts-btn');
    if (ttsBtn) ttsBtn.textContent = '🔊 Đọc Diễn Cảm';

    modal.style.display = 'flex';
    cozyAudio.playEmote();

    // Set tab
    const tabBtns = document.querySelectorAll('.poetry-tab-btn');
    tabBtns.forEach(b => {
      if (b.getAttribute('data-cat') === category) b.classList.add('active');
      else b.classList.remove('active');
    });

    this.currentPoetryCategory = category;
    if (category === 'all') {
      this.currentPoetryList = POETRY_DATABASE;
    } else {
      this.currentPoetryList = POETRY_DATABASE.filter(p => p.category === category);
    }
    if (this.currentPoetryList.length === 0) {
      this.currentPoetryList = POETRY_DATABASE;
    }

    // Pick random initial poem
    this.currentPoetryIndex = Math.floor(Math.random() * this.currentPoetryList.length);
    this.renderPoem();
    this.updateTVScreenProjection();
  }

  closePoetryModal() {
    const modal = document.getElementById('poetry-reading-modal');
    if (modal) modal.style.display = 'none';
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    this.isPoetrySpeaking = false;
    this.updateTVScreenProjection();
  }

  randomizePoem() {
    if (!this.currentPoetryList || this.currentPoetryList.length <= 1) return;
    let nextIdx = this.currentPoetryIndex;
    while (nextIdx === this.currentPoetryIndex) {
      nextIdx = Math.floor(Math.random() * this.currentPoetryList.length);
    }
    this.currentPoetryIndex = nextIdx;
    this.renderPoem();
    cozyAudio.playEmote();
    this.showToast('🎲 Đã đổi sang một áng thơ / văn ngẫu nhiên!');
  }

  renderPoem() {
    if (!this.currentPoetryList || this.currentPoetryList.length === 0) return;
    if (this.currentPoetryIndex >= this.currentPoetryList.length) this.currentPoetryIndex = 0;

    const item = this.currentPoetryList[this.currentPoetryIndex];
    const badgeEl = document.getElementById('poetry-category-badge');
    const titleEl = document.getElementById('poetry-title');
    const authorEl = document.getElementById('poetry-author');
    const yearEl = document.getElementById('poetry-year');
    const sourceEl = document.getElementById('poetry-source');
    const excerptEl = document.getElementById('poetry-excerpt');
    const contentEl = document.getElementById('poetry-content');
    const counterEl = document.getElementById('poetry-counter');

    if (badgeEl) badgeEl.textContent = item.categoryName || '🌸 VĂN HỌC THƯ GIÃN';
    if (titleEl) titleEl.textContent = item.title;
    if (authorEl) authorEl.textContent = item.author;
    if (yearEl) yearEl.textContent = item.year ? ('(' + item.year + ')') : '';
    if (sourceEl) sourceEl.textContent = item.source ? ('• ' + item.source) : '';
    if (excerptEl) excerptEl.textContent = item.excerpt ? ('"' + item.excerpt + '"') : '';
    if (contentEl) contentEl.textContent = item.content;
    if (counterEl) counterEl.textContent = 'Bài ' + (this.currentPoetryIndex + 1) + ' / ' + this.currentPoetryList.length;

    // Scroll book page to top
    const bookPage = document.querySelector('.poetry-book-page');
    if (bookPage) bookPage.scrollTop = 0;
  }

  togglePoetryTTS() {
    if (!('speechSynthesis' in window)) {
      this.showToast('Trình duyệt không hỗ trợ đọc văn bản! 🔇');
      return;
    }

    const ttsBtn = document.getElementById('poetry-tts-btn');

    if (this.isPoetrySpeaking) {
      window.speechSynthesis.cancel();
      this.isPoetrySpeaking = false;
      if (ttsBtn) ttsBtn.textContent = '🔊 Đọc Diễn Cảm';
      this.showToast('Đã dừng đọc thơ.');
      return;
    }

    const item = this.currentPoetryList[this.currentPoetryIndex];
    if (!item) return;

    window.speechSynthesis.cancel();
    const readText = item.title + '. Tác giả ' + item.author + '. ' + item.content;
    const utterance = new SpeechSynthesisUtterance(readText);
    utterance.lang = 'vi-VN';
    utterance.rate = 0.88;

    utterance.onend = () => {
      this.isPoetrySpeaking = false;
      if (ttsBtn) ttsBtn.textContent = '🔊 Đọc Diễn Cảm';
    };
    utterance.onerror = () => {
      this.isPoetrySpeaking = false;
      if (ttsBtn) ttsBtn.textContent = '🔊 Đọc Diễn Cảm';
    };

    window.speechSynthesis.speak(utterance);
    this.isPoetrySpeaking = true;
    if (ttsBtn) ttsBtn.textContent = '⏹ Dừng Đọc';
    this.showToast('Đang đọc diễn cảm: "' + item.title + '" 🔊');
  }

  copyPoetryText() {
    const item = this.currentPoetryList[this.currentPoetryIndex];
    if (!item) return;
    const textToCopy = item.title + ' - ' + item.author + '\n\n' + item.content;
    this.copyTextSafe(textToCopy)
      .then(() => {
        this.showToast('Đã sao chép tác phẩm vào bộ nhớ tạm! 📋');
      })
      .catch(() => {
        this.showToast('Không thể sao chép văn bản.');
      });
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

    // Dynamic Top Leaderboard sorted by Focus Study Time
    const fameList = document.querySelector('.hall-of-fame-list');
    const formatStudyDur = (totalSec, fallbackMins = 0) => {
      const sec = totalSec !== undefined ? totalSec : (fallbackMins * 60);
      const mins = Math.floor(sec / 60);
      const rem = sec % 60;
      if (mins > 0 && rem > 0) return `${mins} phút ${rem}s ⏱️`;
      if (mins > 0) return `${mins} phút ⏱️`;
      return `${rem} giây ⏱️`;
    };
    if (fameList && this.studyLeaderboardData && this.studyLeaderboardData.length > 0) {
      const sortedLb = [...this.studyLeaderboardData].sort((a, b) => {
        const sa = a.studyTimeSeconds !== undefined ? a.studyTimeSeconds : (a.studyTimeMinutes || 0) * 60;
        const sb = b.studyTimeSeconds !== undefined ? b.studyTimeSeconds : (b.studyTimeMinutes || 0) * 60;
        return sb - sa;
      });
      const top5 = sortedLb.slice(0, 5);
      fameList.innerHTML = '';
      const medals = ['🥇 1', '🥈 2', '🥉 3', '#4', '#5'];
      top5.forEach((item, idx) => {
        const row = document.createElement('div');
        row.className = `fame-row rank-${idx + 1}`;
        row.innerHTML = `
          <span class="fame-rank">${medals[idx] || (idx + 1)}</span>
          <span class="fame-name">${this.escapeHTML(item.displayName)}</span>
          <span class="fame-pts">${formatStudyDur(item.studyTimeSeconds, item.studyTimeMinutes || 0)}</span>
        `;
        fameList.appendChild(row);
      });

      // Self row (match server guest key format `guest:${clientId || socketId}` as well as registered username)
      const guestCid = sessionStorage.getItem('cozy_client_id') || this.socket?.id || '';
      const myUsername = (this.currentUser ? this.currentUser.username : `guest:${guestCid}`).toLowerCase();
      const myEntry = sortedLb.find(u => (u.username || '').toLowerCase() === myUsername);
      const mySec = myEntry
        ? (myEntry.studyTimeSeconds !== undefined ? myEntry.studyTimeSeconds : (myEntry.studyTimeMinutes || 0) * 60)
        : (this.myStudySeconds || ((this.myStudyMinutes || 0) * 60));
      const selfRow = document.createElement('div');
      selfRow.className = 'fame-row rank-me';
      selfRow.innerHTML = `
        <span class="fame-rank">⭐ Bạn</span>
        <span class="fame-name">${this.escapeHTML(myName)}</span>
        <span class="fame-pts">${formatStudyDur(mySec)} (${this.studyTomatoes} 🍅)</span>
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
      this.updateUserBadgeUI(this.myPlayer.name, this.myPlayer.color, acc);
      if (this.socket) {
        this.socket.emit('player-update-appearance', {
          name: this.myPlayer.name,
          color: this.myPlayer.color,
          accessory: acc,
          species: this.myPlayer.species,
          outfitType: this.myPlayer.outfitType,
          avatarModel: this.myPlayer.avatarModel
        });
      }
      if (this.currentUser) {
        this.currentUser.accessory = acc;
        try { localStorage.setItem('cozy_user', JSON.stringify(this.currentUser)); } catch (e) {}
        fetch('/api/update-profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: this.currentUser.username,
            authToken: this.currentUser.authToken,
            accessory: acc
          })
        }).catch(() => {});
      }
      this.showToast(`Đã trang bị phụ kiện ${getAccessoryEmoji(acc)}! ✨`);
    }
    this.updateLeaderboardModalUI();
  }

  // =========================================================================
  // RAFT RACING MINI-GAME CONTROLLERS & UI
  // =========================================================================
  setupRaftRaceUI() {
    this.selectedRaftTeam = 'red';
    this.selectedRaftRole = 'left';
    this.selectedRaftMap = 'canyon';

    document.querySelectorAll('#raft-map-selector .raft-map-card').forEach((card) => {
      card.addEventListener('click', () => {
        const mapId = card.dataset.map;
        if (mapId) this.selectRaftMap(mapId);
      });
    });

    // Paddle button controls (strictly enforce solo vs duo assigned side)
    const paddleLeftBtn = document.getElementById('raft-paddle-left-btn');
    if (paddleLeftBtn) {
      paddleLeftBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (!this.raftGame) return;
        const role = this.raftGame.myRole || this.selectedRaftRole || 'solo';
        if (role === 'right') return;
        this.raftGame.setInput('left', true);
        this.raftGame.paddle('left');
      });
      paddleLeftBtn.addEventListener('pointerup', () => {
        if (this.raftGame) this.raftGame.setInput('left', false);
      });
      paddleLeftBtn.addEventListener('pointerleave', () => {
        if (this.raftGame) this.raftGame.setInput('left', false);
      });
    }

    const paddleRightBtn = document.getElementById('raft-paddle-right-btn');
    if (paddleRightBtn) {
      paddleRightBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (!this.raftGame) return;
        const role = this.raftGame.myRole || this.selectedRaftRole || 'solo';
        if (role === 'left') return;
        this.raftGame.setInput('right', true);
        this.raftGame.paddle('right');
      });
      paddleRightBtn.addEventListener('pointerup', () => {
        if (this.raftGame) this.raftGame.setInput('right', false);
      });
      paddleRightBtn.addEventListener('pointerleave', () => {
        if (this.raftGame) this.raftGame.setInput('right', false);
      });
    }

    // Team slot selection in lobby (Supports both Duo and Solo buttons)
    RAFT_TEAMS.forEach(team => {
      ['left', 'right', 'solo'].forEach(role => {
        const btn = document.getElementById(`slot-${team.id}-${role}`);
        if (btn) {
          btn.addEventListener('click', () => {
            this.selectRaftSlot(team.id, role);
          });
        }
      });
    });

    // Mode Selector buttons (Chèo Đơn vs Chèo Đôi)
    const soloModeBtn = document.getElementById('raft-mode-solo-btn');
    if (soloModeBtn) {
      soloModeBtn.addEventListener('click', () => {
        this.setRaftRaceMode('solo');
      });
    }

    const duoModeBtn = document.getElementById('raft-mode-duo-btn');
    if (duoModeBtn) {
      duoModeBtn.addEventListener('click', () => {
        this.setRaftRaceMode('duo');
      });
    }

    // Create New Room, Leave Room & Ready buttons
    const createRoomBtn = document.getElementById('raft-create-room-btn');
    if (createRoomBtn) {
      createRoomBtn.addEventListener('click', () => {
        if (this.socket && this.socket.connected) {
          this.raftLobbyState = null;
          this.raftLobbySlots = {};
          const allowed = this.getAllowedTrackMaps();
          const reqMap = allowed.includes(this.selectedRaftMap) ? this.selectedRaftMap : this.getDefaultTrackMap();
          this.socket.emit('raft-lobby-get', { createNew: true, mode: this.raftRaceMode || 'solo', mapId: reqMap });
        }
      });
    }
    const leaveRoomBtn = document.getElementById('raft-leave-room-btn');
    if (leaveRoomBtn) {
      leaveRoomBtn.addEventListener('click', () => {
        if (this.socket && this.socket.connected) {
          this.raftLobbyState = { roomId: null, listOnly: true, spaceType: this.currentRoom, roomList: this.raftLobbyState?.roomList || [] };
          this.raftLobbySlots = {};
          this.socket.emit('raft-lobby-leave');
          this.updateRaftLobbyStatus();
        }
      });
    }

    const readyBtn = document.getElementById('raft-ready-btn');
    if (readyBtn) {
      readyBtn.addEventListener('click', () => {
        if (!this.socket || !this.socket.connected || this.isRaftLobbyLockedOrQueued()) return;
        const myId = this.socket.id;
        const me = this.raftLobbyState?.participants?.find(p => p.id === myId);
        this.socket.emit('raft-ready-toggle', { ready: !me?.ready });
      });
    }

    // Fill AI button
    const fillAiBtn = document.getElementById('raft-fill-ai-btn');
    if (fillAiBtn) {
      fillAiBtn.addEventListener('click', () => {
        this.toggleRaftAIPracticeMode();
      });
    }

    // Guide / Tutorial modal controls
    const openGuideBtn = document.getElementById('raft-open-guide-btn');
    if (openGuideBtn) {
      openGuideBtn.addEventListener('click', () => {
        this.openRaftTutorialModal();
      });
    }

    const closeTutBtn = document.getElementById('close-raft-tutorial-btn');
    if (closeTutBtn) {
      closeTutBtn.addEventListener('click', () => {
        const tutModal = document.getElementById('raft-tutorial-modal');
        if (tutModal) tutModal.style.display = 'none';
      });
    }

    const tutStartBtn = document.getElementById('raft-tutorial-start-btn');
    if (tutStartBtn) {
      tutStartBtn.addEventListener('click', () => {
        const tutModal = document.getElementById('raft-tutorial-modal');
        if (this.isRaftOrSkiSpace()) {
          this.launchRaftRace();
        } else {
          if (tutModal) tutModal.style.display = 'none';
          const portalModal = document.getElementById('game-portal-select-modal');
          if (portalModal) portalModal.style.display = 'none';
          if (this._tutorialTargetSpace === 'ski_race') {
            this.enterSkiRealm();
          } else {
            this.enterRaftRealm();
          }
        }
      });
    }
    const tutCloseBtn2 = document.getElementById('raft-tutorial-close-btn-2');
    if (tutCloseBtn2) {
      tutCloseBtn2.addEventListener('click', () => {
        const tutModal = document.getElementById('raft-tutorial-modal');
        if (tutModal) tutModal.style.display = 'none';
      });
    }

    // Start race button in Lobby -> Launches Race Directly (Tutorial stays accessible via Guide button!)
    const startRaceBtn = document.getElementById('raft-start-race-btn');
    if (startRaceBtn) {
      startRaceBtn.addEventListener('click', () => {
        this.launchRaftRace();
      });
    }

    // Exit & Back buttons
    const exitBtns = ['close-raft-lobby-btn', 'raft-back-island-btn', 'exit-raft-race-btn', 'raft-finish-back-island-btn'];
    exitBtns.forEach(id => {
      const b = document.getElementById(id);
      if (b) {
        b.addEventListener('click', () => {
          if (id === 'exit-raft-race-btn' && this.socket && this.socket.connected) {
            this.socket.emit('raft-race-finished', { exitRace: true });
          }
          this.switchRoom('island');
        });
      }
    });

    // Replay button
    const replayBtn = document.getElementById('raft-replay-btn');
    if (replayBtn) {
      replayBtn.addEventListener('click', () => {
        this.openRaftLobby();
      });
    }
  }

  onRaftRaceFinished() {
    if (this.socket && this.socket.connected) {
      this.socket.emit('raft-race-finished');
    }
  }

  isRaftLobbyLockedOrQueued() {
    const st = this.raftLobbyState;
    if (!st) return false;
    const myId = this.socket ? this.socket.id : null;
    if (st.status === 'RUNNING') return true;
    return Boolean(myId && Array.isArray(st.waitQueue) && st.waitQueue.some(w => w.id === myId));
  }

  selectRaftMap(mapId) {
    const allowedMaps = this.getAllowedTrackMaps();
    if (!RAFT_MAPS.some(m => m.id === mapId) || !allowedMaps.includes(mapId)) return;
    if (this.isRaftLobbyLockedOrQueued()) {
      this.showToast('⏳ Cuộc đua đang diễn ra — vui lòng chờ hết trận để đổi đường đua!', 2400);
      return;
    }
    const st = this.raftLobbyState;
    const myId = this.socket ? this.socket.id : null;
    if (st?.gameHostId && myId && st.gameHostId !== myId) {
      this.showToast(`👑 Chỉ ${st.gameHostName || 'Chủ sảnh'} mới đổi được đường đua!`, 2400);
      return;
    }
    this.selectedRaftMap = mapId;
    this.syncRaftMapSelectorUI(mapId);
    if (this.socket && this.socket.connected) {
      this.socket.emit('raft-map-select', { mapId });
    }
  }

  syncRaftMapSelectorUI(mapId = null) {
    const spaceType = this.currentRoom === 'ski_race' ? 'ski_race' : 'raft_race';
    const isSki = spaceType === 'ski_race';
    const allowedMaps = this.getAllowedTrackMaps(spaceType);
    const validId = (mapId && allowedMaps.includes(mapId)) ? mapId : this.getDefaultTrackMap(spaceType);
    this.selectedRaftMap = validId;

    const selectorEl = document.getElementById('raft-map-selector');
    if (selectorEl) {
      selectorEl.classList.toggle('one-map', isSki);
      selectorEl.classList.toggle('two-maps', !isSki);
    }
    document.querySelectorAll('#raft-map-selector .raft-map-card').forEach((card) => {
      const mId = card.dataset.map;
      card.style.display = allowedMaps.includes(mId) ? '' : 'none';
      card.classList.toggle('active', mId === validId);
    });
    if (this.raftGame && this.raftGame.setMap) {
      this.raftGame.setMap(validId);
      if (this.raftGame.state === 'LOBBY') {
        this.raftGame.snapCameraToStart();
      }
    }
    this.syncRaftModeTabsUI(this.raftRaceMode || 'solo');
  }

  syncRaftModeTabsUI(mode = 'solo') {
    const soloTab = document.getElementById('raft-mode-solo-btn');
    const duoTab = document.getElementById('raft-mode-duo-btn');
    const titleEl = document.getElementById('raft-modal-title');
    const descEl = document.getElementById('raft-modal-desc');
    const isSki = this.currentRoom === 'ski_race';
    const mapCfg = RAFT_MAPS.find(m => m.id === (this.selectedRaftMap || this.getDefaultTrackMap())) || RAFT_MAPS[0];
    const isSnowboard = isSki || mapCfg.vehicle === 'snowboard' || mapCfg.autoSlide;
    const mapHeader = `${mapCfg.icon || (isSnowboard ? '🏂' : '🚣')} ${mapCfg.name}`;
    if (soloTab) {
      soloTab.innerHTML = isSnowboard
        ? '<span>🏂</span><span>Trượt Đơn (1 Người / Ván)</span>'
        : '<span>🚣</span><span>Chèo Đơn (1 Người / Thuyền)</span>';
    }
    if (duoTab) {
      duoTab.innerHTML = isSnowboard
        ? '<span>🤝</span><span>Trượt Đôi (2 Người / Ván)</span>'
        : '<span>🤝</span><span>Chèo Đôi (2 Người / Thuyền)</span>';
    }
    document.querySelectorAll('.solo-slot-btn .slot-role').forEach((el) => {
      el.textContent = isSnowboard
        ? '🏂 Vận Động Viên (Lái A/D • Nhảy W • Cúi S)'
        : '🚣 Vận Động Viên (Chèo Cả 2 Mái A & D)';
    });
    document.querySelectorAll('.raft-slot-btn[data-role="left"] .slot-role').forEach((el) => {
      el.textContent = isSnowboard ? '👈 Lái Trái [A/←]' : '👈 Mái Chèo Trái';
    });
    document.querySelectorAll('.raft-slot-btn[data-role="right"] .slot-role').forEach((el) => {
      el.textContent = isSnowboard ? 'Lái Phải [D/→] 👉' : 'Mái Chèo Phải 👉';
    });
    if (mode === 'solo') {
      if (soloTab) { soloTab.style.background = '#0284c7'; soloTab.style.color = '#ffffff'; soloTab.classList.add('active'); }
      if (duoTab) { duoTab.style.background = 'transparent'; duoTab.style.color = '#64748b'; duoTab.classList.remove('active'); }
      if (titleEl) titleEl.textContent = `${mapHeader} (Chế Độ 1 Người)`;
      if (descEl) {
        descEl.textContent = isSnowboard
          ? 'Snowboard tự trượt! [A]/[D] bẻ cua, [W]/[↑] Nhảy qua băng & [S]/[↓] Nhún người chui dưới xà!'
          : 'Mỗi thuyền 1 người chèo! Tự điều khiển cả 2 mái chèo: phím [A] Chèo Trái, phím [D] Chèo Phải. Nhấp luân phiên để tăng tốc!';
      }
      document.querySelectorAll('.team-slots-solo').forEach(el => el.style.display = 'block');
      document.querySelectorAll('.team-slots-duo').forEach(el => el.style.display = 'none');
    } else {
      if (duoTab) { duoTab.style.background = '#0284c7'; duoTab.style.color = '#ffffff'; duoTab.classList.add('active'); }
      if (soloTab) { soloTab.style.background = 'transparent'; soloTab.style.color = '#64748b'; soloTab.classList.remove('active'); }
      if (titleEl) titleEl.textContent = `${mapHeader} (Đồng Đội 2 Người)`;
      if (descEl) {
        descEl.textContent = isSnowboard
          ? '2 người trên 1 ván Snowboard! [A]/[D] bẻ cua • [W]/[↑] Nhảy • [S]/[↓] Nhún né xà băng!'
          : 'Mỗi bè 2 người: 1 người chèo Trái [A] + 1 người chèo Phải [D]! Chèo cùng nhịp để Kích Tốc (Sync Boost)!';
      }
      document.querySelectorAll('.team-slots-solo').forEach(el => el.style.display = 'none');
      document.querySelectorAll('.team-slots-duo').forEach(el => el.style.display = 'flex');
    }
  }

  launchRaftRace() {
    if (!this.raftGame) return;
    if (this.isRaftLobbyLockedOrQueued()) {
      this.showToast('⏳ Cuộc đua đang diễn ra trong phòng — Vui lòng chờ hết trận để vào lượt tiếp theo!', 2800);
      return;
    }
    const st = this.raftLobbyState;
    const myId = this.socket ? this.socket.id : null;
    if (st?.gameHostId && myId && st.gameHostId !== myId) {
      this.showToast(`👑 Đang chờ ${st.gameHostName || 'Chủ phòng'} bấm Bắt Đầu!`, 2600);
      return;
    }
    const unready = (st?.participants || []).filter(pt => pt.id !== st?.gameHostId && !pt.ready);
    if (unready.length > 0) {
      this.showToast(`⏳ Còn ${unready.length} người chưa ấn Sẵn sàng (${unready.map(u => u.name).join(', ')})!`, 2800);
      return;
    }

    const myTeam = this.selectedRaftTeam || 'red';
    const myRole = this.selectedRaftRole || (this.raftRaceMode === 'solo' ? 'solo' : 'left');
    let participatingTeams = [myTeam];
    if (this.raftAiPracticeMode) {
      participatingTeams = ['red', 'blue', 'yellow', 'green'];
    } else {
      const slotTeams = new Set([myTeam]);
      Object.values(this.raftLobbySlots || {}).forEach((s) => {
        if (s && s.team) slotTeams.add(s.team);
      });
      participatingTeams = Array.from(slotTeams);
    }

    const allowedMaps = this.getAllowedTrackMaps();
    const mapId = allowedMaps.includes(this.selectedRaftMap) ? this.selectedRaftMap : this.getDefaultTrackMap();
    if (this.socket && this.socket.connected) {
      this.socket.emit('raft-start-race', {
        mode: this.raftRaceMode,
        mapId,
        fillBots: Boolean(this.raftAiPracticeMode),
        activeTeamIds: participatingTeams
      });
    } else {
      const tutModal = document.getElementById('raft-tutorial-modal');
      if (tutModal) tutModal.style.display = 'none';
      const lobbyModal = document.getElementById('raft-lobby-modal');
      if (lobbyModal) lobbyModal.style.display = 'none';
      const hasPartner = this.hasHumanRaftPartner(myTeam, myRole);
      this.raftGame.startRace(myTeam, myRole, participatingTeams, { hasHumanPartner: hasPartner, mapId });
    }
  }

  hasHumanRaftPartner(teamId, myRole) {
    if (myRole !== 'left' && myRole !== 'right') return false;
    const partnerRole = myRole === 'left' ? 'right' : 'left';
    const entry = this.raftLobbySlots?.[`${teamId}:${partnerRole}`];
    const myId = this.socket ? this.socket.id : null;
    return Boolean(entry && entry.socketId && entry.socketId !== myId);
  }

  renderSyncedRaftLobbySlots() {
    const slots = this.raftLobbySlots || {};
    const myId = this.socket ? this.socket.id : null;
    const locked = this.isRaftLobbyLockedOrQueued();
    if (this.raftAiPracticeMode) {
      this.fillRaftWithAI();
    } else {
      RAFT_TEAMS.forEach((t) => {
        ['left', 'right', 'solo'].forEach((role) => {
          const isMine = (t.id === this.selectedRaftTeam && role === this.selectedRaftRole);
          const nameEl = document.getElementById(`name-${t.id}-${role}`);
          if (nameEl && !isMine) nameEl.textContent = 'Trống (Bấm chọn)';
        });
      });
    }
    const st = this.raftLobbyState;
    const hostId = st?.gameHostId;
    const participantsMap = new Map((st?.participants || []).map(pt => [pt.id, pt]));
    RAFT_TEAMS.forEach((t) => {
      ['left', 'right', 'solo'].forEach((role) => {
        const entry = slots[`${t.id}:${role}`];
        const nameEl = document.getElementById(`name-${t.id}-${role}`);
        const btn = document.getElementById(`slot-${t.id}-${role}`);
        if (!nameEl || !btn) return;
        if (entry && entry.socketId) {
          const pInfo = participantsMap.get(entry.socketId);
          const isHost = hostId && entry.socketId === hostId;
          const badge = isHost ? '👑' : (pInfo?.ready ? '✅' : '⏳');
          if (entry.socketId === myId) {
            nameEl.textContent = `${badge} ${entry.name} (Tôi)`;
            btn.classList.add('active-mine');
            btn.disabled = locked;
          } else {
            nameEl.textContent = `${badge} ${entry.name} ${isHost ? '(Chủ)' : (pInfo?.ready ? '(Sẵn sàng)' : '(Chờ)')}`;
            btn.classList.remove('active-mine');
            btn.disabled = true;
          }
        } else {
          btn.disabled = locked;
        }
      });
    });
  }

  openRaftTutorialModal(previewOnly = false, tutorialSpace = null) {
    const modal = document.getElementById('raft-tutorial-modal');
    if (!modal) return;
    const targetSpace = tutorialSpace || (this.isRaftOrSkiSpace() ? this.currentRoom : 'raft_race');
    const isSki = targetSpace === 'ski_race';
    this._tutorialTargetSpace = targetSpace;
    const tutModalTitle = document.getElementById('raft-tutorial-modal-title');
    if (tutModalTitle) {
      tutModalTitle.textContent = isSki
        ? 'Hướng Dẫn Trượt Tuyết Cực Quang 3D'
        : 'Hướng Dẫn Đua Thuyền Vượt Thác 3D';
    }
    const roleBadge = document.getElementById('tutorial-role-badge');
    const roleDesc = document.getElementById('tutorial-role-desc');
    const startBtn = document.getElementById('raft-tutorial-start-btn');
    const teamObj = RAFT_TEAMS.find(t => t.id === this.selectedRaftTeam) || RAFT_TEAMS[0];

    if (roleBadge) {
      roleBadge.innerHTML = isSki
        ? '🏂 HƯỚNG DẪN TRƯỢT TUYẾT CỰC QUANG (1N &amp; 2N)'
        : '🛶 HƯỚNG DẪN ĐUA THUYỀN: ĐẤU ĐƠN (1N) &amp; ĐẤU ĐÔI (2N)';
      roleBadge.style.background = isSki ? '#0f766e' : '#0284c7';
    }

    let currentSlotNote = '';
    if (!previewOnly && this.isRaftOrSkiSpace()) {
      if (isSki) {
        currentSlotNote = `<div class="raft-current-slot-note">🏂 Đang chọn đội ${teamObj.flagEmoji} <strong>${teamObj.name}</strong> — Dùng <strong>[A / D]</strong> lái, <strong>[W / ↑]</strong> Nhảy &amp; <strong>[S / ↓]</strong> Cúi người né xà băng!</div>`;
      } else if (this.raftRaceMode === 'solo' || this.selectedRaftRole === 'solo') {
        currentSlotNote = `<div class="raft-current-slot-note">🎯 Vị trí đang chọn: ${teamObj.flagEmoji} <strong>${teamObj.name}</strong> — Đấu Đơn (dùng cả <strong>[A / ←]</strong> &amp; <strong>[D / →]</strong>)</div>`;
      } else if (this.selectedRaftRole === 'left') {
        currentSlotNote = `<div class="raft-current-slot-note">🎯 Vị trí đang chọn: ${teamObj.flagEmoji} <strong>${teamObj.name}</strong> — 👈 Mái Chèo Trái (chỉ bấm <strong>[A / ←]</strong>)</div>`;
      } else {
        currentSlotNote = `<div class="raft-current-slot-note">🎯 Vị trí đang chọn: ${teamObj.flagEmoji} <strong>${teamObj.name}</strong> — 👉 Mái Chèo Phải (chỉ bấm <strong>[D / →]</strong>)</div>`;
      }
    }

    if (roleDesc) {
      roleDesc.innerHTML = isSki
        ? `
        <div class="raft-dual-modes-grid">
          <div class="raft-mode-guide-pill">
            <div class="raft-mode-guide-title">🏂 Trượt Đơn &amp; Đồng Đội (1–2 Người/Ván)</div>
            <div>Ván Snowboard tự lướt dốc! Bấm <strong>[A / ←]</strong> hoặc <strong>[D / →]</strong> để bẻ lái mượt, ăn <strong>Sao Vàng</strong> &amp; đi qua <strong>Cổng Tăng Tốc</strong>.</div>
          </div>
          <div class="raft-mode-guide-pill duo">
            <div class="raft-mode-guide-title">❄️ Nhảy Vượt Rào &amp; Cúi Né Xà Băng</div>
            <div>Bấm <strong>[W / ↑]</strong> để nhảy qua thanh chắn băng (bấm thêm nhịp trên không để xoay +Nitro) và giữ <strong>[S / ↓]</strong> để cúi chui dưới xà băng!</div>
          </div>
        </div>
        ${currentSlotNote}
      `
        : `
        <div class="raft-dual-modes-grid">
          <div class="raft-mode-guide-pill">
            <div class="raft-mode-guide-title">🚣 Chế Độ Đấu Đơn (1 Người/Thuyền • Tối đa 4N)</div>
            <div>1 người cầm cả 2 mái: bấm <strong>[A / ←]</strong> chèo Trái (bẻ lái sang <strong>Trái</strong>) &amp; <strong>[D / →]</strong> chèo Phải (bẻ lái sang <strong>Phải</strong>). Nhấp luân phiên đều tay để giữ thẳng &amp; tăng tốc!</div>
          </div>
          <div class="raft-mode-guide-pill duo">
            <div class="raft-mode-guide-title">🤝 Chế Độ Đấu Đôi (2 Người/Thuyền • Tối đa 8N)</div>
            <div>2 đồng đội ngồi chung 1 thuyền: 1 người giữ <strong>Mái Trái</strong> (chỉ bấm <strong>[A / ←]</strong>), 1 người giữ <strong>Mái Phải</strong> (chỉ bấm <strong>[D / →]</strong>). Phối hợp chèo nhịp đều để giữ thẳng hướng &amp; tăng tốc!</div>
          </div>
        </div>
        ${currentSlotNote}
      `;
    }

    if (startBtn) {
      startBtn.textContent = (previewOnly || !this.isRaftOrSkiSpace())
        ? (isSki ? '🏂 VÀO SẢNH TRƯỢT TUYẾT NGAY! 🚀' : '🛶 VÀO SẢNH ĐUA THUYỀN NGAY! 🚀')
        : (isSki ? '🏂 ĐÃ HIỂU LUẬT • TRƯỢT TUYẾT NGAY! 🚀' : '🚣 ĐÃ HIỂU LUẬT • BẮT ĐẦU ĐUA NGAY! 🚀');
    }
    modal.style.display = 'flex';
  }

  enterRaftRealm() {
    this._lastExitedFromRaft = false;
    this.switchRoom('raft_race');
  }

  enterSkiRealm() {
    this._lastExitedFromRaft = false;
    this.switchRoom('ski_race');
  }

  openRaftLobby(forcedSpace = null) {
    const spaceType = forcedSpace || (this.isRaftOrSkiSpace() ? this.currentRoom : 'raft_race');
    const isSki = spaceType === 'ski_race';
    const modal = document.getElementById('raft-lobby-modal');
    if (modal) modal.style.display = 'flex';
    const hud = document.getElementById('raft-race-hud');
    if (hud) hud.style.display = 'none';
    const results = document.getElementById('raft-results-modal');
    if (results) results.style.display = 'none';
    if (this.raftGame && this.raftGame.state === 'FINISHED' && (!this.raftLobbyState || this.raftLobbyState.status !== 'RUNNING')) {
      this.raftGame.state = 'LOBBY';
    }

    const headIcon = document.getElementById('raft-modal-head-icon');
    if (headIcon) headIcon.textContent = isSki ? '🏂' : '🚣';
    const hubCreateTitle = document.getElementById('raft-hub-create-title');
    if (hubCreateTitle) hubCreateTitle.textContent = isSki ? '🏂 Tạo Phòng Trượt Tuyết Mới' : '🚣 Tạo Phòng Đua Thuyền Mới';
    const hubCreateDesc = document.getElementById('raft-hub-create-desc');
    if (hubCreateDesc) {
      hubCreateDesc.textContent = isSki
        ? 'Tạo phòng xong bạn sẽ vào phòng chờ Vịnh Băng Cực Quang để chọn đội, chế độ Đơn/Đôi, mời bạn từ Đảo và xuất phát.'
        : 'Tạo phòng xong bạn sẽ vào phòng chờ để chọn Map sông, Chế độ Đơn/Đôi, mời bạn từ Đảo và đợi mọi người ấn Sẵn sàng.';
    }
    const resTitle = document.getElementById('raft-result-title');
    if (resTitle) {
      resTitle.textContent = isSki
        ? '🏆 KẾT QUẢ TRƯỢT TUYẾT CỰC QUANG 🏆'
        : '🏆 KẾT QUẢ ĐUA THUYỀN VƯỢT THÁC 🏆';
    }

    const st = this.raftLobbyState;
    const syncedMode = (st && (st.mode === 'solo' || st.mode === 'duo')) ? st.mode : 'solo';
    this.raftRaceMode = syncedMode;
    this.raftAiPracticeMode = true;
    const allowedMaps = this.getAllowedTrackMaps(spaceType);
    const targetMap = (st?.mapId && allowedMaps.includes(st.mapId)) ? st.mapId : this.getDefaultTrackMap(spaceType);
    this.selectedRaftMap = targetMap;
    this.syncRaftMapSelectorUI(targetMap);
    this.syncRaftModeTabsUI(syncedMode);
    this.clearRaftSlots();

    if (this.socket && this.socket.connected) {
      const inv = this._pendingGameInvite?.gameType === spaceType ? this._pendingGameInvite : null;
      if (inv) this._pendingGameInvite = null;
      const hasActiveRoom = Boolean(st?.roomId && !st?.listOnly && (!st?.spaceType || st.spaceType === spaceType));
      if (!inv && !hasActiveRoom) {
        this.raftLobbyState = { roomId: null, listOnly: true, spaceType, roomList: [] };
      }
      this.socket.emit('raft-lobby-get', inv ? { joinRoomId: inv.roomId } : (hasActiveRoom ? {} : { listOnly: true }));
      this.renderSyncedRaftLobbySlots();
      this.updateRaftLobbyStatus();
    } else {
      this.raftLobbyState = { roomId: 'offline', listOnly: false, spaceType };
      this.setRaftRaceMode(syncedMode);
    }
  }

  setRaftRaceMode(mode = 'solo') {
    const st = this.raftLobbyState;
    const myId = this.socket ? this.socket.id : null;
    if (this.isRaftLobbyLockedOrQueued()) {
      this.showToast('⏳ Cuộc đua đang diễn ra — Vui lòng chờ hết trận!', 2500);
      return;
    }
    if (st?.gameHostId && myId && st.gameHostId !== myId && mode !== st.mode) {
      this.showToast(`👑 Chỉ ${st.gameHostName || 'Chủ sảnh'} mới đổi được chế độ Solo / Đôi!`, 2500);
      return;
    }

    this.raftRaceMode = mode;
    this.syncRaftModeTabsUI(mode);

    if (mode === 'solo') {
      this.selectedRaftRole = 'solo';
      this.clearRaftSlots();
      this.selectRaftSlot(this.selectedRaftTeam || 'red', 'solo');
      this.renderSyncedRaftLobbySlots();
      this.updateRaftLobbyStatus();
    } else {
      this.selectedRaftRole = 'left';
      const preferredTeam = this.selectedRaftTeam || 'red';
      const leftHolder = this.raftLobbySlots?.[`${preferredTeam}:left`];
      if (leftHolder && leftHolder.socketId !== myId) {
        this.selectedRaftRole = 'right';
      }
      this.clearRaftSlots();
      this.selectRaftSlot(preferredTeam, this.selectedRaftRole);
    }
  }

  clearRaftSlots() {
    RAFT_TEAMS.forEach(t => {
      ['left', 'right', 'solo'].forEach(role => {
        const nameEl = document.getElementById(`name-${t.id}-${role}`);
        if (nameEl) {
          nameEl.textContent = 'Trống (Bấm chọn)';
        }
        const btn = document.getElementById(`slot-${t.id}-${role}`);
        if (btn) {
          btn.classList.remove('active-mine');
        }
      });
    });
  }

  selectRaftSlot(teamId, role) {
    if (this.isRaftLobbyLockedOrQueued()) {
      this.showToast('⏳ Cuộc đua đang diễn ra — Vui lòng chờ hết trận rồi chọn vị trí nhé!', 2500);
      return;
    }
    const myId = this.socket ? this.socket.id : null;
    const occupied = this.raftLobbySlots?.[`${teamId}:${role}`];
    if (occupied && occupied.socketId && occupied.socketId !== myId) {
      this.showToast(`🔒 Vị trí này đã có ${occupied.name} chọn! Hãy chọn bên còn lại hoặc đội khác.`, 2800);
      return;
    }

    this.selectedRaftTeam = teamId;
    this.selectedRaftRole = role;

    if (this.socket && this.socket.connected) {
      this.socket.emit('raft-team-select', {
        mode: this.raftRaceMode || (role === 'solo' ? 'solo' : 'duo'),
        team: teamId,
        role
      });
    }

    // Reset slot styling
    document.querySelectorAll('.raft-slot-btn').forEach(btn => {
      btn.classList.remove('active-mine');
    });

    // Mark active
    const activeBtn = document.getElementById(`slot-${teamId}-${role}`);
    if (activeBtn) {
      activeBtn.classList.add('active-mine');
    }

    const myName = (this.currentUser && (this.currentUser.displayName || this.currentUser.name)) || 'Bạn (Tôi)';
    const nameEl = document.getElementById(`name-${teamId}-${role}`);
    if (nameEl) {
      nameEl.textContent = `⭐ ${myName} (Tôi)`;
    }

    // Refresh bots if practice mode is on, then keep synced human slots visible
    if (this.raftAiPracticeMode) {
      this.fillRaftWithAI();
    }
    this.renderSyncedRaftLobbySlots();
    this.updateRaftLobbyStatus();
  }

  toggleRaftAIPracticeMode() {
    this.raftAiPracticeMode = !this.raftAiPracticeMode;
    if (this.raftAiPracticeMode) {
      this.fillRaftWithAI();
    } else {
      this.clearRaftSlots();
      this.selectRaftSlot(this.selectedRaftTeam || 'red', this.selectedRaftRole || (this.raftRaceMode === 'solo' ? 'solo' : 'left'));
    }
    this.updateRaftLobbyStatus();
  }

  /** Helper dùng chung cho Raft, Bomb & Câu Cá: chuyển đổi 2 bước (Màn Tạo/Chọn Phòng <-> Giao Diện Trong Phòng). */
  renderGameRoomHubView({ gameType, state, onCreateRoom, onJoinRoom }) {
    const prefix = gameType === 'bomb_arena' ? 'bomb' : gameType === 'fishing_tournament' ? 'ft' : 'raft';
    const hubView = document.getElementById(`${prefix}-hub-view`);
    const roomView = document.getElementById(`${prefix}-room-view`);
    const createBtn = document.getElementById(`${prefix}-hub-create-btn`);
    const countEl = document.getElementById(`${prefix}-hub-room-count`);
    const listEl = document.getElementById(`${prefix}-hub-room-list`);

    const inRoom = Boolean(state && state.roomId && !state.listOnly);
    if (hubView) hubView.style.display = inRoom ? 'none' : 'flex';
    if (roomView) roomView.style.display = inRoom ? 'block' : 'none';

    if (gameType === 'raft_race' || gameType === 'ski_race') {
      const fillAiBtn = document.getElementById('raft-fill-ai-btn');
      const startBtn = document.getElementById('raft-start-race-btn');
      const readyBtn = document.getElementById('raft-ready-btn');
      if (fillAiBtn) fillAiBtn.style.display = inRoom ? 'inline-flex' : 'none';
      if (startBtn) startBtn.style.display = inRoom ? 'inline-flex' : 'none';
      if (!inRoom && readyBtn) readyBtn.style.display = 'none';
    } else if (gameType === 'fishing_tournament') {
      const startBtn = document.getElementById('ft-start-match-btn');
      const readyBtn = document.getElementById('ft-ready-btn');
      if (startBtn) startBtn.style.display = inRoom ? 'inline-flex' : 'none';
      if (!inRoom && readyBtn) readyBtn.style.display = 'none';
    } else if (gameType === 'bomb_arena') {
      const startBtn = document.getElementById('bomb-start-btn');
      const readyBtn = document.getElementById('bomb-ready-btn');
      if (startBtn) startBtn.style.display = inRoom ? 'inline-flex' : 'none';
      if (!inRoom && readyBtn) readyBtn.style.display = 'none';
    }

    if (inRoom) return true;

    if (createBtn) {
      createBtn.onclick = () => {
        if (typeof onCreateRoom === 'function') onCreateRoom();
      };
    }

    const rooms = Array.isArray(state?.roomList) ? state.roomList : [];
    if (countEl) countEl.textContent = `${rooms.length} phòng`;

    if (listEl) {
      listEl.innerHTML = '';
      if (rooms.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'game-hub-empty';
        empty.innerHTML = '🌴 Hiện chưa có phòng nào đang mở trên Đảo.<br>Hãy bấm <strong>➕ Tạo Phòng Mới</strong> ở trên rồi mời bạn bè cùng chơi nhé!';
        listEl.appendChild(empty);
      } else {
        const mapNames = {
          canyon: '🏔️ Hẻm Núi',
          lantern: '🏮 Hoa Đăng',
          aurora: '❄️ Vịnh Băng',
          sakura: '🌸 Anh Đào',
          desert: '🏜️ Sa Mạc',
          frost: '❄️ Pháo Đài Băng',
          harbor: '🏘️ Bến Cảng',
          random: '🎲 Ngẫu nhiên'
        };
        rooms.forEach((rm) => {
          const card = document.createElement('div');
          card.className = 'game-hub-room-card';

          const info = document.createElement('div');
          info.className = 'game-hub-room-main';

          const titleRow = document.createElement('div');
          titleRow.className = 'game-hub-room-name';
          const statusTag = rm.status === 'RUNNING'
            ? '<span style="font-size:10.5px;padding:2px 8px;border-radius:999px;background:#fef3c7;color:#b45309;font-weight:800;">⏳ Đang thi đấu</span>'
            : '<span style="font-size:10.5px;padding:2px 8px;border-radius:999px;background:#dcfce7;color:#15803d;font-weight:800;">🟢 Đang chờ</span>';
          titleRow.innerHTML = `<span>🏠 ${this.escapeHTML(rm.label || 'Phòng chơi')}</span>${statusTag}`;

          const details = [];
          details.push(`👑 ${rm.hostName || 'Chủ phòng'}`);
          details.push(`👥 ${rm.playerCount}/${rm.maxPlayers}`);
          if (rm.mapId && mapNames[rm.mapId]) details.push(mapNames[rm.mapId]);
          if (gameType === 'raft_race' && rm.mode) details.push(rm.mode === 'duo' ? '🤝 Chèo Đôi' : '🚣 Chèo Đơn');
          if (gameType === 'ski_race' && rm.mode) details.push(rm.mode === 'duo' ? '🤝 Trượt Đôi' : '🏂 Trượt Đơn');
          if (gameType === 'bomb_arena' && rm.mode) details.push(rm.mode === 'team' ? '🤝 Đấu Đội' : '👤 Chơi Đơn');
          if (gameType === 'fishing_tournament' && rm.durationSec) {
            const m = Math.floor(rm.durationSec / 60);
            const s = rm.durationSec % 60;
            details.push(`⏱️ ${m}p${s > 0 ? s + 's' : ''}`);
          }

          const metaRow = document.createElement('div');
          metaRow.className = 'game-hub-room-meta';
          metaRow.textContent = details.join(' • ');

          info.appendChild(titleRow);
          info.appendChild(metaRow);

          const joinBtn = document.createElement('button');
          joinBtn.type = 'button';
          joinBtn.className = 'game-hub-join-btn';
          const isFull = rm.playerCount >= rm.maxPlayers;
          if (rm.status === 'RUNNING') {
            joinBtn.textContent = '⏳ Đang đấu';
            joinBtn.disabled = true;
          } else if (isFull) {
            joinBtn.textContent = '🔒 Đã đủ';
            joinBtn.disabled = true;
          } else {
            joinBtn.textContent = '🚪 Vào phòng';
            joinBtn.addEventListener('click', () => {
              if (typeof onJoinRoom === 'function') onJoinRoom(rm.id);
            });
          }

          card.appendChild(info);
          card.appendChild(joinBtn);
          listEl.appendChild(card);
        });
      }
    }
    return false;
  }

  /** Helper dùng chung cho Raft, Bomb & Câu Cá: thanh chuyển phòng + ngăn mời bạn gọn nhẹ không che giao diện. */
  renderGameRoomAndInviteBar({ labelId, pillsId, inviteListId, inviteAllBtnId, gameType, state, onSwitchRoom }) {
    const labelEl = document.getElementById(labelId);
    const pillsEl = document.getElementById(pillsId);
    const inviteListEl = document.getElementById(inviteListId);
    const inviteAllBtn = document.getElementById(inviteAllBtnId);
    const myId = this.socket ? this.socket.id : null;

    const prefix = gameType === 'bomb_arena' ? 'bomb' : gameType === 'fishing_tournament' ? 'ft' : 'raft';
    const toggleBtn = document.getElementById(`${prefix}-invite-toggle-btn`);
    const countEl = document.getElementById(`${prefix}-invite-count`);
    const drawerEl = document.getElementById(`${prefix}-invite-drawer`);
    const searchEl = document.getElementById(`${prefix}-invite-search`);

    if (!this._inviteDrawerOpen) this._inviteDrawerOpen = {};
    if (!this._inviteSearchQuery) this._inviteSearchQuery = {};
    if (!this._invitedRecently) this._invitedRecently = {};

    if (labelEl) {
      const defaultRoom = gameType === 'bomb_arena'
        ? 'Phòng Đặt Bom #1'
        : gameType === 'fishing_tournament'
          ? 'Phòng Câu Cá #1'
          : 'Phòng Đua #1';
      labelEl.textContent = `🏠 ${state?.roomLabel || defaultRoom}`;
    }

    if (pillsEl) {
      const rooms = Array.isArray(state?.roomList) ? state.roomList : [];
      pillsEl.innerHTML = '';
      if (rooms.length > 1) {
        rooms.forEach((rm) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          const isCur = rm.id === state?.roomId;
          btn.className = `game-room-pill${isCur ? ' active' : ''}`;
          btn.textContent = `${rm.label} (${rm.playerCount}/${rm.maxPlayers}${rm.status === 'RUNNING' ? ' • Đang đấu' : ''})`;
          btn.disabled = isCur || rm.status === 'RUNNING';
          if (!btn.disabled && typeof onSwitchRoom === 'function') {
            btn.addEventListener('click', () => onSwitchRoom(rm.id));
          }
          pillsEl.appendChild(btn);
        });
      }
    }

    const candidates = (state?.islandCandidates || []).filter(c => c.id !== myId);
    if (countEl) countEl.textContent = String(candidates.length);

    if (this._inviteDrawerOpen[gameType] === undefined) {
      this._inviteDrawerOpen[gameType] = false;
    }

    const renderInviteCards = () => {
      if (!inviteListEl) return;
      inviteListEl.innerHTML = '';
      const q = String(this._inviteSearchQuery[gameType] || '').trim().toLowerCase();
      const filtered = q
        ? candidates.filter(c => String(c.name || '').toLowerCase().includes(q))
        : candidates;

      if (candidates.length === 0) {
        const empty = document.createElement('div');
        empty.textContent = 'Hiện chưa có người chơi nào đang rảnh trên Đảo Sinh Thái.';
        empty.style.cssText = 'grid-column:1/-1;font-size:11.5px;color:#94a3b8;text-align:center;padding:8px 4px;';
        inviteListEl.appendChild(empty);
        return;
      }
      if (filtered.length === 0) {
        const noMatch = document.createElement('div');
        noMatch.textContent = `Không tìm thấy "${this._inviteSearchQuery[gameType]}" trên Đảo.`;
        noMatch.style.cssText = 'grid-column:1/-1;font-size:11.5px;color:#94a3b8;text-align:center;padding:8px 4px;';
        inviteListEl.appendChild(noMatch);
        return;
      }

      filtered.forEach((c) => {
        const card = document.createElement('div');
        card.className = 'game-invite-card';

        const userWrap = document.createElement('div');
        userWrap.className = 'game-inv-user';
        const av = document.createElement('span');
        av.className = 'game-inv-avatar';
        av.textContent = String(c.name || '?').trim().charAt(0).toUpperCase() || '?';
        const nm = document.createElement('span');
        nm.className = 'game-inv-name';
        nm.textContent = c.name || 'Người chơi';
        nm.title = c.name || '';
        userWrap.appendChild(av);
        userWrap.appendChild(nm);

        const key = `${gameType}:${state?.roomId || 'default'}:${c.id}`;
        const sent = (this._invitedRecently[key] || 0) > Date.now();
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `game-inv-send-btn${sent ? ' sent' : ''}`;
        b.textContent = sent ? '✓ Đã mời' : '+ Mời';
        b.addEventListener('click', () => {
          if (this.socket && this.socket.connected) {
            this.socket.emit('game-invite-send', { gameType, roomId: state?.roomId, targetId: c.id });
            this._invitedRecently[key] = Date.now() + 4500;
            b.classList.add('sent');
            b.textContent = '✓ Đã mời';
          }
        });

        card.appendChild(userWrap);
        card.appendChild(b);
        inviteListEl.appendChild(card);
      });
    };

    const syncDrawerVisibility = () => {
      const open = Boolean(this._inviteDrawerOpen[gameType]);
      if (drawerEl) drawerEl.style.display = open ? 'flex' : 'none';
      if (toggleBtn) {
        toggleBtn.classList.toggle('open', open);
        toggleBtn.innerHTML = `📩 Mời từ Đảo <span id="${prefix}-invite-count" class="game-invite-count-pill">${candidates.length}</span> ${open ? '▴' : '▾'}`;
      }
      if (open) renderInviteCards();
    };

    if (searchEl) {
      if (searchEl.value !== (this._inviteSearchQuery[gameType] || '')) {
        searchEl.value = this._inviteSearchQuery[gameType] || '';
      }
      searchEl.oninput = () => {
        this._inviteSearchQuery[gameType] = searchEl.value;
        renderInviteCards();
      };
    }

    if (toggleBtn) {
      toggleBtn.onclick = () => {
        this._inviteDrawerOpen[gameType] = !this._inviteDrawerOpen[gameType];
        syncDrawerVisibility();
      };
    }

    syncDrawerVisibility();

    if (inviteAllBtn) {
      inviteAllBtn.disabled = candidates.length === 0 || state?.status === 'RUNNING';
      inviteAllBtn.style.opacity = inviteAllBtn.disabled ? '0.48' : '1';
      inviteAllBtn.onclick = () => {
        if (this.socket && this.socket.connected) {
          this.socket.emit('game-invite-send', { gameType, roomId: state?.roomId, targetId: 'ALL' });
          const until = Date.now() + 4500;
          candidates.forEach((c) => {
            this._invitedRecently[`${gameType}:${state?.roomId || 'default'}:${c.id}`] = until;
          });
          if (this._inviteDrawerOpen[gameType]) renderInviteCards();
        }
      };
    }
  }

  updateRaftLobbyStatus() {
    const statusText = document.getElementById('raft-lobby-status-text');
    const aiTag = document.getElementById('raft-ai-mode-tag');
    const fillAiBtn = document.getElementById('raft-fill-ai-btn');
    const startBtn = document.getElementById('raft-start-race-btn');
    const readyBtn = document.getElementById('raft-ready-btn');
    const soloTab = document.getElementById('raft-mode-solo-btn');
    const duoTab = document.getElementById('raft-mode-duo-btn');

    const isSki = this.currentRoom === 'ski_race';
    const currentGameType = isSki ? 'ski_race' : 'raft_race';
    const defaultMapId = this.getDefaultTrackMap(currentGameType);
    const st = this.raftLobbyState;
    const myId = this.socket ? this.socket.id : null;
    const inRoom = this.renderGameRoomHubView({
      gameType: currentGameType,
      state: st,
      onCreateRoom: () => {
        if (this.socket && this.socket.connected) {
          this.raftLobbyState = null;
          this.raftLobbySlots = {};
          this.socket.emit('raft-lobby-get', {
            createNew: true,
            mode: this.raftRaceMode || 'solo',
            mapId: this.getAllowedTrackMaps(currentGameType).includes(this.selectedRaftMap) ? this.selectedRaftMap : defaultMapId
          });
        }
      },
      onJoinRoom: (roomId) => {
        if (this.socket && this.socket.connected) {
          this.raftLobbyState = null;
          this.raftLobbySlots = {};
          this.socket.emit('raft-lobby-get', { joinRoomId: roomId });
        }
      }
    });
    if (!inRoom) {
      const titleEl = document.getElementById('raft-modal-title');
      const descEl = document.getElementById('raft-modal-desc');
      if (titleEl) titleEl.textContent = isSki ? '🏂 Bí Cảnh: Trượt Tuyết Cực Quang' : '🛶 Bí Cảnh: Đua Thuyền Vượt Thác';
      if (descEl) descEl.textContent = 'Tạo phòng mới hoặc chọn phòng đang mở để vào phòng chờ cùng bạn bè';
      return;
    }

    const isRunning = st?.status === 'RUNNING';
    const isQueued = Boolean(myId && Array.isArray(st?.waitQueue) && st.waitQueue.some(w => w.id === myId));
    const amHost = !st?.gameHostId || !myId || st.gameHostId === myId;
    const participantCount = Array.isArray(st?.participants) ? st.participants.length : 1;
    const unreadyCount = (st?.participants || []).filter(pt => pt.id !== st?.gameHostId && !pt.ready).length;
    const me = (st?.participants || []).find(pt => pt.id === myId);

    this.renderGameRoomAndInviteBar({
      labelId: 'raft-room-label',
      pillsId: 'raft-room-pills',
      inviteListId: 'raft-invite-list',
      inviteAllBtnId: 'raft-invite-all-btn',
      gameType: currentGameType,
      state: st,
      onSwitchRoom: (targetRoomId) => {
        if (this.socket && this.socket.connected) {
          this.raftLobbyState = null;
          this.raftLobbySlots = {};
          this.socket.emit('raft-lobby-get', { joinRoomId: targetRoomId });
        }
      }
    });

    if (readyBtn) {
      if (!amHost && !isRunning && !isQueued && me) {
        readyBtn.style.display = 'inline-flex';
        const isReady = Boolean(me.ready);
        readyBtn.textContent = isReady ? '❌ Hủy Sẵn Sàng' : '✅ Sẵn Sàng';
        readyBtn.style.background = isReady ? '#fee2e2' : '#dcfce7';
        readyBtn.style.color = isReady ? '#b91c1c' : '#15803d';
        readyBtn.style.borderColor = isReady ? '#ef4444' : '#16a34a';
      } else {
        readyBtn.style.display = 'none';
      }
    }

    let onlineCount = Math.max(participantCount, 1);
    if (this.remotePlayers) {
      onlineCount = Math.max(onlineCount, this.remotePlayers.size + 1);
    }

    if (soloTab) soloTab.disabled = isRunning || isQueued || !amHost;
    if (duoTab) duoTab.disabled = isRunning || isQueued || !amHost;

    if (isRunning || isQueued) {
      const activeCount = Array.isArray(st?.activeRaceIds) ? st.activeRaceIds.length : participantCount;
      if (statusText) {
        statusText.innerHTML = isQueued && !isRunning
          ? `🔒 <b>Phòng đua đã đủ slot!</b> Bạn đang ở hàng chờ lượt kế tiếp.`
          : `⏳ <b>Cuộc đua đang diễn ra (${activeCount} người)!</b> Vui lòng chờ hết trận để bắt đầu ván mới.`;
      }
      if (aiTag) {
        aiTag.textContent = isQueued && !isRunning ? '⏳ Hàng chờ đủ slot' : '⏳ Đang chờ hết trận';
        aiTag.style.background = '#fef3c7';
        aiTag.style.color = '#b45309';
      }
      if (fillAiBtn) fillAiBtn.disabled = true;
      if (startBtn) {
        startBtn.disabled = true;
        startBtn.style.opacity = '0.6';
        startBtn.style.cursor = 'not-allowed';
        startBtn.innerHTML = '⏳ Cuộc đua đang diễn ra — Vui lòng chờ...';
      }
      return;
    }

    if (fillAiBtn) fillAiBtn.disabled = false;
    const hostPrefix = amHost
      ? `👑 <b>Bạn là ${st?.gameHostIsRoomHost ? 'Chủ phòng' : 'Chủ phòng game'}</b>`
      : `👑 Chủ phòng: <b>${this.escapeHTML(st?.gameHostName || 'Chủ phòng')}</b>`;
    const readySuffix = unreadyCount > 0 ? ` • ⏳ Chờ ${unreadyCount} người Sẵn sàng` : (participantCount > 1 ? ' • ✅ Tất cả đã sẵn sàng' : '');
    const canHostStart = amHost && unreadyCount === 0;

    const verb = isSki ? 'Trượt' : 'Chèo';
    const noun = isSki ? 'Ván' : 'Thuyền';
    const startNoun = isSki ? 'TRƯỢT TUYẾT' : 'ĐUA';

    if (this.raftRaceMode === 'solo') {
      if (this.raftAiPracticeMode) {
        if (statusText) statusText.innerHTML = `${hostPrefix}${readySuffix} • 🤖 <b>${verb} Đơn (1 Người/${noun})</b> (${participantCount}/4 người + Bot AI)`;
        if (aiTag) { aiTag.textContent = `${verb} Đơn: ${participantCount}/4 Người + AI`; aiTag.style.background = '#dcfce7'; aiTag.style.color = '#15803d'; }
        if (fillAiBtn) { fillAiBtn.innerHTML = `✕ Tắt Bot (Chạy 1 ${noun})`; fillAiBtn.style.color = '#ef4444'; fillAiBtn.style.borderColor = '#ef4444'; }
        if (startBtn) {
          startBtn.disabled = !canHostStart;
          startBtn.style.opacity = canHostStart ? '1.0' : '0.62';
          startBtn.style.cursor = canHostStart ? 'pointer' : 'not-allowed';
          startBtn.innerHTML = !amHost
            ? `⏳ Chờ ${this.escapeHTML(st?.gameHostName || 'Chủ phòng')} bắt đầu...`
            : (unreadyCount > 0 ? `⏳ Chờ ${unreadyCount} người Sẵn sàng...` : `🚀 BẮT ĐẦU ${startNoun} (Với Bot AI)`);
        }
      } else {
        if (statusText) statusText.innerHTML = `${hostPrefix}${readySuffix} • ${isSki ? '🏂' : '🚣'} <b>${verb} Đơn (1 Người/${noun})</b> • Phím [A]/[D]`;
        if (aiTag) { aiTag.textContent = `${verb} Đơn: Không Bot`; aiTag.style.background = '#e0f2fe'; aiTag.style.color = '#0284c7'; }
        if (fillAiBtn) { fillAiBtn.innerHTML = `🤖 Thêm 3 ${noun} Bot AI`; fillAiBtn.style.color = '#0284c7'; fillAiBtn.style.borderColor = '#0284c7'; }
        if (startBtn) {
          startBtn.disabled = !canHostStart;
          startBtn.style.opacity = canHostStart ? '1.0' : '0.62';
          startBtn.style.cursor = canHostStart ? 'pointer' : 'not-allowed';
          startBtn.innerHTML = !amHost
            ? `⏳ Chờ ${this.escapeHTML(st?.gameHostName || 'Chủ phòng')} bắt đầu...`
            : (unreadyCount > 0 ? `⏳ Chờ ${unreadyCount} người Sẵn sàng...` : `🚀 BẮT ĐẦU ${startNoun}`);
        }
      }
    } else {
      if (this.raftAiPracticeMode) {
        if (statusText) statusText.innerHTML = `${hostPrefix}${readySuffix} • 🤖 <b>${verb} Đôi (2 Người/${noun})</b> (${participantCount}/8 người + Bot AI)`;
        if (aiTag) { aiTag.textContent = `${verb} Đôi: ${participantCount}/8 Người + AI`; aiTag.style.background = '#dcfce7'; aiTag.style.color = '#15803d'; }
        if (fillAiBtn) { fillAiBtn.innerHTML = '✕ Tắt Bot AI'; fillAiBtn.style.color = '#ef4444'; fillAiBtn.style.borderColor = '#ef4444'; }
        if (startBtn) {
          startBtn.disabled = !canHostStart;
          startBtn.style.opacity = canHostStart ? '1.0' : '0.62';
          startBtn.style.cursor = canHostStart ? 'pointer' : 'not-allowed';
          startBtn.innerHTML = !amHost
            ? `⏳ Chờ ${this.escapeHTML(st?.gameHostName || 'Chủ phòng')} bắt đầu...`
            : (unreadyCount > 0 ? `⏳ Chờ ${unreadyCount} người Sẵn sàng...` : `🚀 BẮT ĐẦU ${startNoun} (${verb} Đôi với AI)`);
        }
      } else {
        if (statusText) statusText.innerHTML = `${hostPrefix}${readySuffix} • 👥 <b>${verb} Đôi (2 Người/${noun})</b> • 1 Trái [A], 1 Phải [D]`;
        if (aiTag) { aiTag.textContent = `${verb} Đôi: Đợi Người Thật`; aiTag.style.background = '#e0f2fe'; aiTag.style.color = '#0284c7'; }
        if (fillAiBtn) { fillAiBtn.innerHTML = '🤖 Bật Bot AI Luyện Tập'; fillAiBtn.style.color = '#0284c7'; fillAiBtn.style.borderColor = '#0284c7'; }
        const needMore = participantCount < 2 && onlineCount < 2;
        if (startBtn) {
          startBtn.disabled = needMore || !canHostStart;
          startBtn.style.opacity = startBtn.disabled ? '0.6' : '1.0';
          startBtn.style.cursor = startBtn.disabled ? 'not-allowed' : 'pointer';
          startBtn.innerHTML = needMore
            ? '⏳ Cần tối thiểu 2 người (hoặc bật Bot AI)'
            : (!amHost
              ? `⏳ Chờ ${this.escapeHTML(st?.gameHostName || 'Chủ phòng')} bắt đầu...`
              : (unreadyCount > 0 ? `⏳ Chờ ${unreadyCount} người Sẵn sàng...` : `🚀 BẮT ĐẦU ${startNoun} ĐÔI`));
        }
      }
    }
  }

  fillRaftWithAI() {
    const aiNames = [
      'Gấu Nâu 🐻', 'Hươu Sao 🦌', 'Cáo Cam 🦊', 'Sóc Nhí 🐿️',
      'Mèo Mập 🐱', 'Cún Con 🐶', 'Thỏ Trắng 🐰', 'Gấu Trúc 🐼'
    ];
    let aiIdx = 0;

    if (this.raftRaceMode === 'solo') {
      RAFT_TEAMS.forEach(t => {
        if (t.id === this.selectedRaftTeam) return;
        const nameEl = document.getElementById(`name-${t.id}-solo`);
        if (nameEl) {
          nameEl.textContent = `🤖 [AI] ${aiNames[aiIdx++ % aiNames.length]}`;
        }
      });
    } else {
      RAFT_TEAMS.forEach(t => {
        ['left', 'right'].forEach(role => {
          if (t.id === this.selectedRaftTeam && role === this.selectedRaftRole) {
            return;
          }
          const nameEl = document.getElementById(`name-${t.id}-${role}`);
          if (nameEl) {
            nameEl.textContent = `🤖 [AI] ${aiNames[aiIdx++ % aiNames.length]}`;
          }
        });
      });
    }
  }
  enterParkourRealm() {
    this._lastExitedFromParkour = false;
    this.switchRoom('tower_parkour');
  }

  setupParkourUI() {
    // 1. Reset / Respawn button
    const resetBtn = document.getElementById('parkour-reset-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (this.parkourGame && this.myPlayer) {
          this.parkourGame.quickReset(this.myPlayer);
        }
      });
    }

    // 2. Exit button
    const exitBtn = document.getElementById('exit-parkour-race-btn');
    if (exitBtn) {
      exitBtn.addEventListener('click', () => {
        this._lastExitedFromParkour = true;
        this.switchRoom('island');
      });
    }

    // 3. Victory Modal Buttons
    const replayBtn = document.getElementById('parkour-replay-btn');
    if (replayBtn) {
      replayBtn.addEventListener('click', () => {
        if (this.currentRoom === 'party_random') return;
        if (this.parkourGame && this.myPlayer) {
          this.parkourGame.restart(this.myPlayer);
          this.cameraFollowPlayer(true);
          this.sendNetworkMove(true);
        }
      });
    }

    const backIslandBtn = document.getElementById('parkour-back-island-btn');
    if (backIslandBtn) {
      backIslandBtn.addEventListener('click', () => {
        this._lastExitedFromParkour = true;
        this.switchRoom('island');
      });
    }

    // 4. Parkour Guide Modal
    const pkGuideModal = document.getElementById('parkour-guide-modal');
    const pkOpenGuideBtn = document.getElementById('parkour-open-guide-btn');
    const pkCloseGuideBtn = document.getElementById('parkour-close-guide-btn');
    const pkGuideOkBtn = document.getElementById('parkour-guide-ok-btn');
    const pkGuidePlayBtn = document.getElementById('parkour-guide-play-btn');
    if (pkOpenGuideBtn && pkGuideModal) {
      pkOpenGuideBtn.addEventListener('click', () => { pkGuideModal.style.display = 'flex'; });
    }
    const hidePkGuide = () => { if (pkGuideModal) pkGuideModal.style.display = 'none'; };
    if (pkCloseGuideBtn) pkCloseGuideBtn.addEventListener('click', hidePkGuide);
    if (pkGuideOkBtn) pkGuideOkBtn.addEventListener('click', hidePkGuide);
    if (pkGuidePlayBtn) {
      pkGuidePlayBtn.addEventListener('click', () => {
        hidePkGuide();
        const portalModal = document.getElementById('game-portal-select-modal');
        if (portalModal) portalModal.style.display = 'none';
        if (this.currentRoom !== 'tower_parkour') {
          this.enterParkourRealm();
        }
      });
    }
  }

  enterFishingTournament() {
    this.switchRoom('fishing_tournament');
  }

  updateTourneyCastBtn(state = 'IDLE', distText = '') {
    const btn = document.getElementById('ft-cast-btn');
    if (!btn) return;
    btn.classList.remove('biting');
    btn.style.background = '';
    if (state === 'BITING') {
      btn.classList.add('biting');
      btn.textContent = '❗ GIẬT CẦN NGAY! [Space]';
    } else if (state === 'REELING_TIRED') {
      btn.classList.add('biting');
      btn.style.background = 'linear-gradient(135deg, #10b981, #06b6d4)';
      btn.textContent = `⚡ KÉO CẦN! [Space] (${distText}m)`;
    } else if (state === 'REELING_FRENZY') {
      btn.classList.add('biting');
      btn.style.background = 'linear-gradient(135deg, #ef4444, #dc2626)';
      btn.textContent = `⚠️ CÁ GIÃY! NHẢ TAY! (${distText}m)`;
    } else if (state === 'CASTING') {
      btn.textContent = '🎣 Đang quăng cần...';
    } else if (state === 'WAITING' || state === 'NIBBLING') {
      btn.textContent = '⏳ Đợi cá cắn câu [❗]...';
    } else {
      btn.textContent = '🎣 Quăng Cần Câu [Space]';
    }
  }

  setupFishingTournamentUI() {
    if (!this.fishingTourney) return;

    const castBtn = document.getElementById('ft-cast-btn');
    if (castBtn) {
      castBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this._reelPointerHeld = true;
        this.handleFishingAction();
      });
      const releaseFtReel = () => { this._reelPointerHeld = false; };
      castBtn.addEventListener('pointerup', releaseFtReel);
      castBtn.addEventListener('pointerleave', releaseFtReel);
      castBtn.addEventListener('pointercancel', releaseFtReel);
    }

    const rulesModal = document.getElementById('ft-rules-modal');
    const rulesBtn = document.getElementById('ft-rules-btn');
    const inMatchRulesBtn = document.getElementById('ft-inmatch-rules-btn');
    const closeRulesBtn = document.getElementById('ft-close-rules-btn');
    const okRulesBtn = document.getElementById('ft-rules-ok-btn');
    const showRules = () => { if (rulesModal) rulesModal.style.display = 'flex'; };
    if (rulesBtn) rulesBtn.addEventListener('click', showRules);
    if (inMatchRulesBtn) inMatchRulesBtn.addEventListener('click', showRules);
    const hideRules = () => { if (rulesModal) rulesModal.style.display = 'none'; };
    if (closeRulesBtn) closeRulesBtn.addEventListener('click', hideRules);
    if (okRulesBtn) okRulesBtn.addEventListener('click', hideRules);

    // Pre-Match Setup Modal & Collapsible Minimal In-Match HUD
    const setupModal = document.getElementById('ft-setup-modal');
    const startMatchBtn = document.getElementById('ft-start-match-btn');
    const setupBackBtn = document.getElementById('ft-setup-back-btn');
    const setupExitX = document.getElementById('ft-setup-exit-x');
    const timeBtn = document.getElementById('ft-time-btn');
    const editMinEl = document.getElementById('ft-edit-min');
    const editSecEl = document.getElementById('ft-edit-sec');
    const modalPresets = document.querySelectorAll('.ft-modal-preset');
    const lbToggleBtn = document.getElementById('ft-lb-toggle-btn');
    const lbCloseBtn = document.getElementById('ft-lb-close-btn');
    const liveBoard = document.getElementById('ft-live-board');
    const hostBadgeEl = document.getElementById('ft-lobby-host-badge');
    const capBadgeEl = document.getElementById('ft-lobby-cap-badge');
    const waitingBannerEl = document.getElementById('ft-waiting-match-banner');
    const slotsWrapEl = document.getElementById('ft-lobby-slots-wrap');
    const durationWrapEl = document.getElementById('ft-duration-config-wrap');
    const createRoomBtn = document.getElementById('ft-create-room-btn');
    const readyBtn = document.getElementById('ft-ready-btn');

    const lobbyState = {
      roomId: null,
      listOnly: true,
      roomLabel: 'Phòng Câu Cá #1',
      status: 'WAITING',
      durationSec: 150,
      remainingSec: 150,
      endsAt: 0,
      maxPlayers: 8,
      gameHostId: null,
      gameHostName: null,
      gameHostIsRoomHost: false,
      players: [],
      waitQueue: [],
      activeMatchIds: [],
      islandCandidates: [],
      roomList: []
    };
    let ftWaitCountdownTimer = null;
    let ftStartFallbackTimer = null;

    const getMyId = () => (this.socket && this.socket.id) || 'player';
    const isGameHost = () => !lobbyState.gameHostId || lobbyState.gameHostId === getMyId();
    const isQueuedOrRunning = () => {
      const myId = getMyId();
      if (lobbyState.status === 'RUNNING') return true;
      return Array.isArray(lobbyState.waitQueue) && lobbyState.waitQueue.some(w => w.id === myId);
    };

    const syncDurationUI = (sec) => {
      const clamped = this.fishingTourney.setDurationSeconds(sec);
      lobbyState.durationSec = clamped;
      try { localStorage.setItem('cozy_ft_duration_sec', String(clamped)); } catch (e) {}
      if (editMinEl) editMinEl.value = Math.floor(clamped / 60);
      if (editSecEl) editSecEl.value = clamped % 60;
      modalPresets.forEach(p => p.classList.toggle('active', parseInt(p.getAttribute('data-sec'), 10) === clamped));
      return clamped;
    };
    this._syncTourneySetupUI = syncDurationUI;

    const updateWaitingBannerCountdown = () => {
      if (!waitingBannerEl) return;
      const myId = getMyId();
      const inWaitQueue = Array.isArray(lobbyState.waitQueue) && lobbyState.waitQueue.some(w => w.id === myId);
      const maxCap = lobbyState.maxPlayers || 8;
      if (lobbyState.status === 'RUNNING') {
        const remSec = lobbyState.endsAt > 0
          ? Math.max(0, Math.ceil((lobbyState.endsAt - Date.now()) / 1000))
          : (lobbyState.remainingSec || 0);
        const mm = String(Math.floor(remSec / 60)).padStart(2, '0');
        const ss = String(remSec % 60).padStart(2, '0');
        const activeCount = Array.isArray(lobbyState.players) ? lobbyState.players.length : 1;
        waitingBannerEl.style.display = 'flex';
        waitingBannerEl.innerHTML = `
          <div>⏳ <strong>Cuộc thi trong phòng đang diễn ra (${activeCount}/${maxCap} người thật)!</strong> Còn khoảng <strong>${mm}:${ss}</strong> nữa sẽ xong.</div>
          <div class="match-waiting-sub">Bạn đang ngồi chờ tại sảnh — ngay khi trận này kết thúc, bạn sẽ tự động được ghép vào lượt tiếp theo!</div>
        `;
      } else if (inWaitQueue) {
        waitingBannerEl.style.display = 'flex';
        waitingBannerEl.innerHTML = `
          <div>🔒 <strong>Bàn thi đã đủ ${maxCap}/${maxCap} người thật!</strong></div>
          <div class="match-waiting-sub">Bạn đang ở hàng chờ lượt kế tiếp (vị trí #${lobbyState.waitQueue.findIndex(w => w.id === myId) + 1}).</div>
        `;
      } else {
        waitingBannerEl.style.display = 'none';
      }
    };

    this._resetFTLobbyClient = () => {
      if (ftWaitCountdownTimer) {
        clearInterval(ftWaitCountdownTimer);
        ftWaitCountdownTimer = null;
      }
      if (ftStartFallbackTimer) {
        clearTimeout(ftStartFallbackTimer);
        ftStartFallbackTimer = null;
      }
      lobbyState.roomId = null;
      lobbyState.listOnly = true;
      lobbyState.status = 'WAITING';
      lobbyState.players = [];
      lobbyState.waitQueue = [];
      this._ftActiveRoomId = null;
    };

    const renderFTLobbyUI = () => {
      const inRoom = this.renderGameRoomHubView({
        gameType: 'fishing_tournament',
        state: lobbyState,
        onCreateRoom: () => {
          if (this.socket && this.socket.connected) {
            this.socket.emit('ft-lobby-join', { createNew: true, durationSec: lobbyState.durationSec });
          }
        },
        onJoinRoom: (roomId) => {
          if (this.socket && this.socket.connected) {
            this.socket.emit('ft-lobby-join', { joinRoomId: roomId });
          }
        }
      });
      if (!inRoom) return;

      const myId = getMyId();
      const amHost = isGameHost();
      const blocked = isQueuedOrRunning();
      const maxCap = lobbyState.maxPlayers || 8;
      const myName = (this.myPlayer && this.myPlayer.name) || (this.currentUser && (this.currentUser.displayName || this.currentUser.name)) || 'Bạn';
      const humanList = (Array.isArray(lobbyState.players) && lobbyState.players.length > 0)
        ? lobbyState.players
        : [{ id: myId, name: myName }];
      const aiNeeded = Math.max(0, 4 - humanList.length);
      const displaySlotCount = Math.max(4, humanList.length);
      const aiPool = [
        { name: 'Mèo Ngư Phủ (AI)', emoji: '🐱' },
        { name: 'Gấu Biển Khơi (AI)', emoji: '🐻' },
        { name: 'Cáo Thần Câu (AI)', emoji: '🦊' }
      ];
      const me = humanList.find(m => m.id === myId);
      const unreadyCount = humanList.filter(m => m.id !== lobbyState.gameHostId && !m.ready).length;

      this.renderGameRoomAndInviteBar({
        labelId: 'ft-room-label',
        pillsId: 'ft-room-pills',
        inviteListId: 'ft-invite-list',
        inviteAllBtnId: 'ft-invite-all-btn',
        gameType: 'fishing_tournament',
        state: lobbyState,
        onSwitchRoom: (targetRoomId) => {
          if (this.socket && this.socket.connected) {
            this.socket.emit('ft-lobby-join', { joinRoomId: targetRoomId });
          }
        }
      });

      if (readyBtn) {
        if (!amHost && !blocked && me) {
          readyBtn.style.display = 'inline-flex';
          const isReady = Boolean(me.ready);
          readyBtn.textContent = isReady ? '❌ Hủy Sẵn Sàng' : '✅ Sẵn Sàng';
          readyBtn.style.background = isReady ? '#fee2e2' : '#dcfce7';
          readyBtn.style.color = isReady ? '#b91c1c' : '#15803d';
          readyBtn.style.borderColor = isReady ? '#ef4444' : '#16a34a';
        } else {
          readyBtn.style.display = 'none';
        }
      }

      if (hostBadgeEl) {
        const roleLabel = lobbyState.gameHostIsRoomHost ? 'Chủ phòng' : 'Chủ phòng game';
        hostBadgeEl.textContent = amHost
          ? `👑 Bạn là ${roleLabel} (Quyền chọn Thời gian & Bắt đầu)`
          : `👑 ${roleLabel}: ${lobbyState.gameHostName || 'Chủ phòng'}`;
      }
      if (capBadgeEl) {
        capBadgeEl.textContent = aiNeeded > 0
          ? `🎣 ${humanList.length}/${maxCap} Người thật • ${aiNeeded} AI bù slot`
          : `🔥 ${humanList.length}/${maxCap} Người thật`;
      }

      const formatReadyTag = (m) => {
        if (m.id === lobbyState.gameHostId) return '<span style="font-size:11px;color:#b45309;font-weight:800;">👑 Chủ phòng</span>';
        return m.ready
          ? '<span style="font-size:11px;color:#16a34a;font-weight:700;">✅ Sẵn sàng</span>'
          : '<span style="font-size:11px;color:#64748b;">⏳ Chờ</span>';
      };

      if (slotsWrapEl) {
        let html = '';
        for (let i = 0; i < displaySlotCount; i++) {
          const h = humanList[i];
          if (h) {
            const isMe = h.id === myId;
            html += `<div class="ft-slot-item ${isMe ? 'is-me' : ''}"><span>🎣 #${i + 1} ${this.escapeHTML(h.name)}${isMe ? ' <strong>(Bạn)</strong>' : ''}</span>${formatReadyTag(h)}</div>`;
          } else {
            const bot = aiPool[(i - humanList.length) % aiPool.length];
            html += `<div class="ft-slot-item is-ai"><span>🤖 #${i + 1} ${bot.emoji} ${bot.name}</span><span>Bot AI</span></div>`;
          }
        }
        slotsWrapEl.innerHTML = html;
      }

      updateWaitingBannerCountdown();
      if (lobbyState.status === 'RUNNING') {
        if (!ftWaitCountdownTimer) {
          ftWaitCountdownTimer = setInterval(updateWaitingBannerCountdown, 1000);
        }
      } else if (ftWaitCountdownTimer) {
        clearInterval(ftWaitCountdownTimer);
        ftWaitCountdownTimer = null;
      }

      const canEdit = amHost && !blocked;
      modalPresets.forEach(p => { p.disabled = !canEdit; });
      if (editMinEl) editMinEl.disabled = !canEdit;
      if (editSecEl) editSecEl.disabled = !canEdit;
      if (durationWrapEl) durationWrapEl.style.opacity = canEdit ? '1' : '0.68';

      if (startMatchBtn) {
        const canStart = canEdit && unreadyCount === 0;
        startMatchBtn.disabled = !canStart;
        startMatchBtn.style.opacity = canStart ? '1' : '0.62';
        startMatchBtn.style.cursor = canStart ? 'pointer' : 'not-allowed';
        if (lobbyState.status === 'RUNNING') {
          startMatchBtn.textContent = '⏳ Cuộc thi đang diễn ra — Vui lòng chờ...';
        } else if (blocked) {
          startMatchBtn.textContent = `⏳ Bàn đã đủ ${maxCap}/${maxCap} — Đang ở hàng chờ...`;
        } else if (amHost && unreadyCount > 0) {
          startMatchBtn.textContent = `⏳ Chờ ${unreadyCount} người ấn Sẵn sàng...`;
        } else if (!amHost) {
          startMatchBtn.textContent = `⏳ Chờ ${lobbyState.gameHostName || 'Chủ phòng'} bắt đầu...`;
        } else {
          startMatchBtn.textContent = '🎣 Bắt Đầu Thi Đấu!';
        }
      }
    };

    this._openFTLobby = () => {
      if (setupModal) setupModal.style.display = 'flex';
      const ftHud = document.getElementById('fishing-tourney-hud');
      if (ftHud) ftHud.style.display = 'none';
      if (liveBoard) liveBoard.style.display = 'none';
      const resModal = document.getElementById('fishing-tourney-result-modal');
      if (resModal) resModal.style.display = 'none';
      if (rulesModal) rulesModal.style.display = 'none';
      renderFTLobbyUI();
      if (this.socket && this.socket.connected) {
        const inv = this._pendingGameInvite?.gameType === 'fishing_tournament' ? this._pendingGameInvite : null;
        if (inv) this._pendingGameInvite = null;
        const hasActiveRoom = Boolean(lobbyState.roomId && !lobbyState.listOnly);
        if (!inv && !hasActiveRoom) {
          lobbyState.roomId = null;
          lobbyState.listOnly = true;
        }
        this.socket.emit('ft-lobby-join', inv ? { joinRoomId: inv.roomId } : (hasActiveRoom ? {} : { listOnly: true }));
      }
    };

    const ftLeaveRoomBtn = document.getElementById('ft-leave-room-btn');
    if (ftLeaveRoomBtn) {
      ftLeaveRoomBtn.addEventListener('click', () => {
        if (ftWaitCountdownTimer) {
          clearInterval(ftWaitCountdownTimer);
          ftWaitCountdownTimer = null;
        }
        if (ftStartFallbackTimer) {
          clearTimeout(ftStartFallbackTimer);
          ftStartFallbackTimer = null;
        }
        if (this.socket && this.socket.connected) {
          lobbyState.roomId = null;
          lobbyState.listOnly = true;
          lobbyState.status = 'WAITING';
          lobbyState.players = [];
          lobbyState.waitQueue = [];
          this._ftActiveRoomId = null;
          this.socket.emit('ft-lobby-leave');
          renderFTLobbyUI();
        }
      });
    }

    if (createRoomBtn) {
      createRoomBtn.addEventListener('click', () => {
        if (this.socket && this.socket.connected) {
          this.socket.emit('ft-lobby-join', { createNew: true });
        }
      });
    }
    if (readyBtn) {
      readyBtn.addEventListener('click', () => {
        if (!this.socket || !this.socket.connected || isQueuedOrRunning()) return;
        const me = (lobbyState.players || []).find(p => p.id === getMyId());
        this.socket.emit('ft-lobby-ready', { ready: !me?.ready });
      });
    }

    try {
      const savedSec = parseInt(localStorage.getItem('cozy_ft_duration_sec'), 10);
      if (savedSec >= 30 && savedSec <= 1800) syncDurationUI(savedSec);
    } catch (e) {}

    const pushFTConfig = (sec) => {
      const clamped = syncDurationUI(sec);
      if (this.socket && this.socket.connected && isGameHost() && !isQueuedOrRunning()) {
        this.socket.emit('ft-lobby-config', { durationSec: clamped });
      }
    };

    modalPresets.forEach(btn => {
      btn.addEventListener('click', () => {
        if (!isGameHost() || isQueuedOrRunning()) return;
        const sec = parseInt(btn.getAttribute('data-sec'), 10);
        pushFTConfig(sec);
      });
    });

    const onCustomTimeInput = () => {
      if (!isGameHost() || isQueuedOrRunning()) return;
      const m = Math.max(0, Math.min(30, parseInt(editMinEl?.value, 10) || 0));
      const s = Math.max(0, Math.min(59, parseInt(editSecEl?.value, 10) || 0));
      pushFTConfig(Math.max(30, Math.min(1800, m * 60 + s)));
    };
    if (editMinEl) editMinEl.addEventListener('change', onCustomTimeInput);
    if (editSecEl) editSecEl.addEventListener('change', onCustomTimeInput);

    const launchFTMatchLocally = (cfg = {}) => {
      if (ftStartFallbackTimer) {
        clearTimeout(ftStartFallbackTimer);
        ftStartFallbackTimer = null;
      }
      if (ftWaitCountdownTimer) {
        clearInterval(ftWaitCountdownTimer);
        ftWaitCountdownTimer = null;
      }
      const totalSec = syncDurationUI(cfg.durationSec || lobbyState.durationSec || 150);
      const myId = getMyId();
      const serverPlayers = Array.isArray(cfg.players) ? cfg.players : lobbyState.players;
      const humanPeers = serverPlayers.filter(pl => pl && pl.id && pl.id !== myId);
      const aiCount = Math.max(0, 3 - humanPeers.length);
      const mySlotIndex = Math.max(0, serverPlayers.findIndex(pl => pl && pl.id === myId));
      const isAiAuthority = !cfg.matchHostId || cfg.matchHostId === myId;

      if (setupModal) setupModal.style.display = 'none';
      const ftHud = document.getElementById('fishing-tourney-hud');
      if (ftHud) ftHud.style.display = 'block';
      if (timeBtn) timeBtn.style.display = isGameHost() ? 'inline-flex' : 'none';
      const ftFinishBtn = document.getElementById('ft-finish-now-btn');
      if (ftFinishBtn) ftFinishBtn.style.display = isGameHost() ? 'inline-flex' : 'none';
      if (liveBoard) liveBoard.style.display = 'none';
      const resModal = document.getElementById('fishing-tourney-result-modal');
      if (resModal) resModal.style.display = 'none';
      this.stopFishing();
      this.fishingTourney.onAiCatchAuthority = (bot, loot) => {
        if (this.socket && this.socket.connected) {
          this.socket.emit('ft-ai-catch', {
            botId: bot.id,
            botName: bot.name,
            catches: [...(bot.catches || [])],
            latestFish: loot
          });
        }
      };
      this.fishingTourney.resetTournament(this.myPlayer, totalSec, { humanPeers, aiCount, mySlotIndex, isAiAuthority });
      this.sendNetworkMove(true);
      this.cameraFollowPlayer(true);
      this.updateTourneyCastBtn('IDLE');
      cozyAudio.playCountdownGo();
    };

    this._onFTLobbySync = (data) => {
      if (!data) return;
      const prevStatus = lobbyState.status;
      lobbyState.roomId = data.roomId !== undefined ? data.roomId : lobbyState.roomId;
      lobbyState.listOnly = Boolean(data.listOnly || !lobbyState.roomId);
      this._ftActiveRoomId = lobbyState.roomId || null;
      lobbyState.roomLabel = data.roomLabel || lobbyState.roomLabel || 'Phòng Câu Cá #1';
      lobbyState.status = data.status || 'WAITING';
      if (typeof data.durationSec === 'number') syncDurationUI(data.durationSec);
      if (typeof data.remainingSec === 'number') lobbyState.remainingSec = data.remainingSec;
      if (typeof data.endsAt === 'number') lobbyState.endsAt = data.endsAt;
      if (typeof data.maxPlayers === 'number') lobbyState.maxPlayers = data.maxPlayers;
      if (data.gameHostId !== undefined) lobbyState.gameHostId = data.gameHostId;
      if (data.gameHostName !== undefined) lobbyState.gameHostName = data.gameHostName;
      if (typeof data.gameHostIsRoomHost === 'boolean') lobbyState.gameHostIsRoomHost = data.gameHostIsRoomHost;
      if (Array.isArray(data.players)) lobbyState.players = data.players;
      if (Array.isArray(data.waitQueue)) lobbyState.waitQueue = data.waitQueue;
      if (Array.isArray(data.activeMatchIds)) lobbyState.activeMatchIds = data.activeMatchIds;
      lobbyState.islandCandidates = Array.isArray(data.islandCandidates) ? data.islandCandidates : [];
      lobbyState.roomList = Array.isArray(data.roomList) ? data.roomList : [];

      if (prevStatus === 'RUNNING' && lobbyState.status === 'WAITING' && this.currentRoom === 'fishing_tournament') {
        const wasWaitingInSetup = setupModal && setupModal.style.display !== 'none';
        if (wasWaitingInSetup) {
          this.showToast('🎉 Cuộc thi trước đã kết thúc! Sảnh đã mở — bạn có thể bắt đầu vòng mới ngay!', 3400);
        }
      }
      renderFTLobbyUI();
    };

    this._onFTMatchStarted = (data) => {
      if (this.currentRoom !== 'fishing_tournament') return;
      if (this.fishingTourney && this.fishingTourney.phase === 'RUNNING') return;
      launchFTMatchLocally(data || {});
    };

    this._onFTMatchEnded = (data) => {
      if (this.currentRoom !== 'fishing_tournament') return;
      if (data) {
        this.fishingTourney.applyAuthoritativeEnd?.(data.players || [], data.aiCatches || {});
      }
      if (this.fishingTourney.phase === 'RUNNING') {
        this._ftServerEnding = true;
        try {
          this.stopFishing();
          this.fishingTourney.finishNow();
        } finally {
          this._ftServerEnding = false;
        }
      } else if (this.fishingTourney.phase === 'FINISHED' && typeof this.fishingTourney.onFinish === 'function') {
        const prevEnding = this._ftServerEnding;
        this._ftServerEnding = true;
        try {
          this.fishingTourney.onFinish();
        } finally {
          this._ftServerEnding = prevEnding;
        }
      }
    };

    if (startMatchBtn) {
      startMatchBtn.addEventListener('click', () => {
        if (isQueuedOrRunning()) {
          this.showToast('⏳ Cuộc thi đang diễn ra trong phòng — Vui lòng chờ hết trận!', 2800);
          return;
        }
        if (!isGameHost()) {
          this.showToast(`👑 Đang chờ ${lobbyState.gameHostName || 'Chủ sảnh'} bấm Bắt Đầu!`, 2600);
          return;
        }
        const unreadyCount = (lobbyState.players || []).filter(m => m.id !== lobbyState.gameHostId && !m.ready).length;
        if (unreadyCount > 0) {
          this.showToast(`⏳ Hãy chờ ${unreadyCount} người trong phòng ấn Sẵn sàng!`, 2600);
          return;
        }
        const m = Math.max(0, Math.min(30, parseInt(editMinEl?.value, 10) || 0));
        const s = Math.max(0, Math.min(59, parseInt(editSecEl?.value, 10) || 0));
        const totalSec = syncDurationUI(Math.max(30, Math.min(1800, m * 60 + s)));
        if (this.socket && this.socket.connected) {
          if (ftStartFallbackTimer) clearTimeout(ftStartFallbackTimer);
          this.socket.emit('ft-match-start', { durationSec: totalSec });
          const isSoloOnly = (lobbyState.players || []).length <= 1;
          if (isSoloOnly) {
            ftStartFallbackTimer = setTimeout(() => {
              ftStartFallbackTimer = null;
              if (this.currentRoom === 'fishing_tournament' && this.fishingTourney.phase !== 'RUNNING') {
                launchFTMatchLocally({ durationSec: totalSec });
              }
            }, 1500);
          }
        } else {
          launchFTMatchLocally({ durationSec: totalSec });
        }
      });
    }

    const exitFromSetup = () => {
      if (ftWaitCountdownTimer) {
        clearInterval(ftWaitCountdownTimer);
        ftWaitCountdownTimer = null;
      }
      this.stopFishing();
      this.switchRoom('island');
    };
    if (setupBackBtn) setupBackBtn.addEventListener('click', exitFromSetup);
    if (setupExitX) setupExitX.addEventListener('click', exitFromSetup);

    const ftVoiceBtn = document.getElementById('ft-voice-toggle-btn');
    if (ftVoiceBtn) {
      ftVoiceBtn.addEventListener('click', () => this.toggleVoiceChat());
    }

    if (timeBtn && setupModal) {
      timeBtn.addEventListener('click', () => {
        if (this.currentRoom === 'party_random') return;
        if (!isGameHost()) {
          this.showToast(`👑 Chỉ ${lobbyState.gameHostName || 'Chủ sảnh'} mới chỉnh được thời gian!`, 2400);
          return;
        }
        if (this.socket && this.socket.connected) {
          this._ftServerEnding = true;
          this.socket.emit('ft-match-finish', { early: true });
          setTimeout(() => { this._ftServerEnding = false; }, 200);
        }
        this.stopFishing();
        this.fishingTourney.prepareLobby(this.myPlayer);
        syncDurationUI(this.fishingTourney.durationSec);
        const ftHud = document.getElementById('fishing-tourney-hud');
        if (ftHud) ftHud.style.display = 'none';
        setupModal.style.display = 'flex';
        renderFTLobbyUI();
      });
    }

    if (lbToggleBtn && liveBoard) {
      lbToggleBtn.addEventListener('click', () => {
        liveBoard.style.display = (liveBoard.style.display === 'none') ? 'block' : 'none';
      });
    }
    if (lbCloseBtn && liveBoard) {
      lbCloseBtn.addEventListener('click', () => {
        liveBoard.style.display = 'none';
      });
    }

    const finishNowBtn = document.getElementById('ft-finish-now-btn');
    if (finishNowBtn) {
      finishNowBtn.addEventListener('click', () => {
        if (this.currentRoom === 'party_random') return;
        if (!isGameHost()) {
          this.showToast(`👑 Chỉ ${lobbyState.gameHostName || 'Chủ sảnh'} mới kết thúc sớm được!`, 2600);
          return;
        }
        this.stopFishing();
        if (this.socket && this.socket.connected) {
          this.socket.emit('ft-match-finish', { early: true });
        }
        const prevEnding = this._ftServerEnding;
        this._ftServerEnding = true;
        try {
          this.fishingTourney.finishNow();
        } finally {
          this._ftServerEnding = prevEnding;
        }
      });
    }

    const exitBtn = document.getElementById('ft-exit-btn');
    if (exitBtn) {
      exitBtn.addEventListener('click', () => {
        this.stopFishing();
        this.switchRoom('island');
      });
    }

    const replayBtn = document.getElementById('ft-replay-btn');
    if (replayBtn) {
      replayBtn.addEventListener('click', () => {
        this.stopFishing();
        this.fishingTourney.prepareLobby(this.myPlayer);
        this._openFTLobby();
      });
    }

    const backIslandBtn = document.getElementById('ft-back-island-btn');
    if (backIslandBtn) {
      backIslandBtn.addEventListener('click', () => {
        this.stopFishing();
        this.switchRoom('island');
      });
    }

    // Live HUD + 4-Angler Leaderboard Callback
    this.fishingTourney.onHUDUpdate = (state) => {
      const myName = (this.myPlayer && this.myPlayer.name) || 'Bạn';
      const standings = this.fishingTourney.getStandings(myName);
      const me = standings.find(s => s.isMe) || standings[0];

      const mins = Math.floor(Math.ceil(state.timeLeft) / 60);
      const secs = Math.ceil(state.timeLeft) % 60;
      const timerEl = document.getElementById('ft-timer-val');
      if (timerEl) timerEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

      if (me) {
        const scoreEl = document.getElementById('ft-score-val');
        const countEl = document.getElementById('ft-count-val');
        const bigEl = document.getElementById('ft-biggest-val');
        const rankEl = document.getElementById('ft-rank-val');
        if (scoreEl) scoreEl.textContent = `${me.grandTotal}đ`;
        if (countEl) countEl.textContent = `${me.count}`;
        if (bigEl) bigEl.textContent = `${me.biggestKg.toFixed(1)}kg`;
        if (rankEl) rankEl.textContent = `#${me.rank}`;
      }

      const lbRows = document.getElementById('ft-lb-rows');
      if (lbRows) {
        const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣'];
        lbRows.innerHTML = standings.map((s, idx) => `
          <div class="ft-lb-row ${s.isMe ? 'is-me' : ''}">
            <div>
              <span>${medals[idx] || `#${idx + 1}`} ${s.emoji} ${this.escapeHTML(s.name)}</span>
              <div class="ft-lb-meta">${s.count} con • Max ${s.biggestKg.toFixed(1)}kg</div>
            </div>
            <strong>${s.grandTotal}đ</strong>
          </div>
        `).join('');
      }
    };

    // Tournament End -> Podium & Full Multi-Criteria Score Breakdown Modal
    this.fishingTourney.onFinish = () => {
      this.stopFishing();
      const myName = (this.myPlayer && this.myPlayer.name) || 'Bạn';
      const standings = this.fishingTourney.getStandings(myName);
      if (this.currentRoom === 'party_random' && typeof this._onPartyFishingFinished === 'function') {
        this._onPartyFishingFinished(standings);
        return;
      }
      if (this.socket && this.socket.connected && !this._ftServerEnding) {
        this.socket.emit('ft-match-finish', { early: false });
      }
      const me = standings.find(s => s.isMe) || standings[0];

      const trophyEl = document.getElementById('ft-result-trophy');
      const titleEl = document.getElementById('ft-result-title');
      const subEl = document.getElementById('ft-result-subtitle');

      if (me.rank === 1 && me.grandTotal > 0) {
        if (trophyEl) trophyEl.textContent = '🏆';
        if (titleEl) titleEl.textContent = 'QUÁN QUÂN CUỘC THI CÂU CÁ VỊNH NGỌC BÍCH!';
        if (subEl) subEl.textContent = `Xuất sắc! Bạn dẫn đầu bảng xếp hạng với tổng ${me.grandTotal} điểm!`;
        cozyAudio.playVictoryFanfare(1);
      } else if (me.rank === 2) {
        if (trophyEl) trophyEl.textContent = '🥈';
        if (titleEl) titleEl.textContent = 'Á QUÂN VỊNH NGỌC BÍCH (HẠNG 2)!';
        if (subEl) subEl.textContent = `Rất sát nút! Bạn đạt ${me.grandTotal} điểm — cố thêm chút nữa ở vòng tới nhé!`;
        cozyAudio.playVictoryFanfare(2);
      } else {
        if (trophyEl) trophyEl.textContent = me.rank === 3 ? '🥉' : '🎣';
        if (titleEl) titleEl.textContent = `HOÀN THÀNH CUỘC THI — HẠNG #${me.rank}`;
        if (subEl) subEl.textContent = `Bạn ghi được ${me.grandTotal} điểm (${me.count} con cá). Thi tiếp để soán ngôi Quán Quân nhé!`;
        cozyAudio.playVictoryFanfare(me.rank || 4);
      }

      const podiumList = document.getElementById('ft-podium-list');
      if (podiumList) {
        const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣'];
        podiumList.innerHTML = standings.map((s, idx) => `
          <div class="ft-podium-row rank-${idx + 1} ${s.isMe ? 'is-me' : ''}">
            <div style="text-align:left;">
              <div>${medals[idx] || `#${idx + 1}`} ${s.emoji} ${this.escapeHTML(s.name)} ${s.hasBiggest ? '<span style="font-size:11px;color:#d97706;">👑 Vua Cá Lớn</span>' : ''}</div>
              <div style="font-size:11px;color:#64748b;font-weight:600;">${s.count} con • Tổng ${s.totalKg.toFixed(1)}kg • Cá lớn nhất: ${s.biggestKg.toFixed(1)}kg</div>
            </div>
            <div style="font-size:16px;color:#0f766e;"><strong>${s.grandTotal}đ</strong></div>
          </div>
        `).join('');
      }

      const bdGrid = document.getElementById('ft-breakdown-grid');
      if (bdGrid && me) {
        bdGrid.innerHTML = `
          <div class="ft-bd-item"><span>💎 Điểm Độ Hiếm</span><strong>+${me.rarityTotal}đ</strong></div>
          <div class="ft-bd-item"><span>⚖️ Điểm Mức Cân Nặng</span><strong>+${me.weightTotal}đ</strong></div>
          <div class="ft-bd-item"><span>🐟 Điểm Số Lượng (${me.count} con × 10đ)</span><strong>+${me.qtyBaseTotal}đ</strong></div>
          <div class="ft-bd-item"><span>🎯 Thưởng Mốc Số Lượng</span><strong>+${me.milestonePts}đ</strong></div>
          <div class="ft-bd-item"><span>🌈 Đa Dạng Loài (${me.varietyCount} loài)</span><strong>+${me.varietyBonus}đ</strong></div>
          <div class="ft-bd-item"><span>👑 Giải Vua Cá Lớn (${me.biggestKg.toFixed(1)}kg)</span><strong>+${me.biggestBonus}đ</strong></div>
          <div class="ft-bd-item" style="grid-column: 1 / -1; background:#ccfbf1; font-size:14px;">
            <span><strong>🏆 TỔNG ĐIỂM CHUNG CUỘC</strong></span>
            <strong style="color:#0f766e;">${me.grandTotal} điểm</strong>
          </div>
        `;
      }

      const resModal = document.getElementById('fishing-tourney-result-modal');
      if (resModal) resModal.style.display = 'flex';
    };
  }

  enterBombArena() {
    this.switchRoom('bomb_arena');
  }

  setupBombArenaUI() {
    if (!this.bombGame) return;

    const setupModal = document.getElementById('bomb-setup-modal');
    const arenaHud = document.getElementById('bomb-arena-hud');
    const resModal = document.getElementById('bomb-result-modal');
    const mapCards = document.querySelectorAll('.bomb-map-card');
    const tabBtns = document.querySelectorAll('.bomb-tab-btn');
    const modeBtns = document.querySelectorAll('.bomb-seg-btn');
    const sizeBtns = document.querySelectorAll('.bomb-size-btn');
    const roundsBtns = document.querySelectorAll('.bomb-rounds-btn');
    const slotsWrap = document.getElementById('bomb-lobby-slots-wrap');
    const onlineBadge = document.getElementById('bomb-island-online-badge');
    const quickGuideBtn = document.getElementById('bomb-quick-guide-btn');
    const readyBtn = document.getElementById('bomb-ready-btn');
    const createRoomBtn = document.getElementById('bomb-create-room-btn');
    const startBtn = document.getElementById('bomb-start-btn');
    const setupBackBtn = document.getElementById('bomb-setup-back-btn');
    const setupExitX = document.getElementById('bomb-setup-exit-x');
    const switchMapBtn = document.getElementById('bomb-switch-map-btn');
    const exitBtn = document.getElementById('bomb-exit-btn');
    const placeBtn = document.getElementById('bomb-place-btn');
    const teleportBtn = document.getElementById('bomb-teleport-btn');
    const nextRoundBtn = document.getElementById('bomb-next-round-btn');
    const replayBtn = document.getElementById('bomb-replay-btn');
    const chooseMapBtn = document.getElementById('bomb-choose-map-btn');
    const backIslandBtn = document.getElementById('bomb-back-island-btn');
    const lbToggleBtn = document.getElementById('bomb-lb-toggle-btn');
    const lbCloseBtn = document.getElementById('bomb-lb-close-btn');
    const liveBoard = document.getElementById('bomb-live-board');
    const inmatchGuideBtn = document.getElementById('bomb-inmatch-guide-btn');
    const quickGuideModal = document.getElementById('bomb-quick-guide-modal');
    const closeQuickGuideX = document.getElementById('bomb-close-quick-guide-x');
    const closeQuickGuideBtn = document.getElementById('bomb-close-quick-guide-btn');

    const waitingBanner = document.getElementById('bomb-waiting-banner');
    const lobbyState = {
      roomId: null,
      listOnly: true,
      roomLabel: 'Phòng Đặt Bom #1',
      status: 'WAITING',
      mapId: 'sakura',
      bo3Maps: ['sakura', 'random', 'random'],
      mode: 'team', // 'solo' | 'team'
      matchSize: 4, // 2 | 4 | 8
      seriesRounds: 3, // 1 | 3 (BO3)
      myTeam: 'red',
      islandCount: 1,
      islandCandidates: [],
      roomList: [],
      gameHostId: null,
      gameHostName: null,
      gameHostIsRoomHost: true,
      players: [],
      waitQueue: [],
      activeMatchIds: []
    };

    const seriesState = {
      totalRounds: 3,
      currentRound: 1,
      mode: 'team',
      matchSize: 4,
      redWins: 0,
      blueWins: 0,
      scores: {} // id -> { id, name, isMe, isHuman, team, totalPts, roundPts, roundWins, totalKills, totalBlocks, lastLives }
    };

    const resetSeriesState = (totalRounds, mode, matchSize) => {
      seriesState.totalRounds = totalRounds === 1 ? 1 : 3;
      seriesState.currentRound = 1;
      seriesState.mode = mode === 'team' ? 'team' : 'solo';
      seriesState.matchSize = [2, 4, 8].includes(matchSize) ? matchSize : 4;
      seriesState.redWins = 0;
      seriesState.blueWins = 0;
      seriesState.scores = {};
    };

    const getMedalLabel = (rank) => (rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`);

    const bombVoiceBtn = document.getElementById('bomb-voice-toggle-btn');
    if (bombVoiceBtn) {
      bombVoiceBtn.addEventListener('click', () => this.toggleVoiceChat());
    }

    if (lbToggleBtn && liveBoard) {
      lbToggleBtn.addEventListener('click', () => {
        const isOpen = liveBoard.style.display !== 'none';
        liveBoard.style.display = isOpen ? 'none' : 'block';
        if (!isOpen && this.bombGame) this.bombGame.emitHUD();
      });
    }
    if (lbCloseBtn && liveBoard) {
      lbCloseBtn.addEventListener('click', () => {
        liveBoard.style.display = 'none';
      });
    }
    const hideQuickGuide = () => { if (quickGuideModal) quickGuideModal.style.display = 'none'; };
    if (inmatchGuideBtn && quickGuideModal) {
      inmatchGuideBtn.addEventListener('click', () => {
        quickGuideModal.style.display = 'flex';
      });
    }
    if (closeQuickGuideX) closeQuickGuideX.addEventListener('click', hideQuickGuide);
    if (closeQuickGuideBtn) closeQuickGuideBtn.addEventListener('click', hideQuickGuide);

    const hostBadge = document.getElementById('bomb-lobby-host-badge');
    const getMyId = () => (this.socket && this.socket.id) || 'player';
    const isGameHost = () => !lobbyState.gameHostId || lobbyState.gameHostId === getMyId();
    const isQueuedOrRunning = () => {
      const myId = getMyId();
      if (lobbyState.status === 'RUNNING') return true;
      return Array.isArray(lobbyState.waitQueue) && lobbyState.waitQueue.some(w => w.id === myId);
    };
    const getEffectiveRoster = () => {
      const myId = getMyId();
      if (lobbyState.players && lobbyState.players.length > 0) {
        return lobbyState.players;
      }
      return [{
        id: myId,
        name: (this.myPlayer && this.myPlayer.name) || 'Bạn',
        team: lobbyState.myTeam
      }];
    };

    const switchSetupTab = (tabName) => {
      tabBtns.forEach(b => b.classList.toggle('active', b.getAttribute('data-tab') === tabName));
      const pSetup = document.getElementById('bomb-tab-setup');
      const pGuide = document.getElementById('bomb-tab-guide');
      if (pSetup) pSetup.classList.toggle('active', tabName === 'setup');
      if (pGuide) pGuide.classList.toggle('active', tabName === 'guide');
      if (quickGuideBtn) {
        quickGuideBtn.textContent = tabName === 'guide' ? '🎮 Về Cài Đặt' : '📖 Luật Chơi';
      }
    };

    tabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        switchSetupTab(btn.getAttribute('data-tab') || 'setup');
      });
    });

    if (quickGuideBtn) {
      quickGuideBtn.addEventListener('click', () => {
        const isGuide = document.getElementById('bomb-tab-guide')?.classList.contains('active');
        switchSetupTab(isGuide ? 'setup' : 'guide');
      });
    }

    let bombStartFallbackTimer = null;

    this._resetBombLobbyClient = () => {
      if (bombStartFallbackTimer) {
        clearTimeout(bombStartFallbackTimer);
        bombStartFallbackTimer = null;
      }
      lobbyState.roomId = null;
      lobbyState.listOnly = true;
      lobbyState.status = 'WAITING';
      lobbyState.gameHostId = null;
      lobbyState.players = [];
      lobbyState.waitQueue = [];
      this._bombConfigSeq = 0;
      this._bombActiveRoomId = null;
    };

    const renderLobbyUI = () => {
      const inRoom = this.renderGameRoomHubView({
        gameType: 'bomb_arena',
        state: lobbyState,
        onCreateRoom: () => {
          if (this.socket && this.socket.connected) {
            this.socket.emit('bomb-lobby-join', {
              createNew: true,
              mode: lobbyState.mode,
              mapId: lobbyState.mapId,
              matchSize: lobbyState.matchSize,
              seriesRounds: lobbyState.seriesRounds
            });
          }
        },
        onJoinRoom: (roomId) => {
          if (this.socket && this.socket.connected) {
            this.socket.emit('bomb-lobby-join', { joinRoomId: roomId });
          }
        }
      });
      if (!inRoom) {
        if (onlineBadge) {
          onlineBadge.textContent = `🟢 Đang có ${Math.max(lobbyState.islandCount || 1, 1)} người trên đảo`;
        }
        if (hostBadge) {
          hostBadge.textContent = '🏠 Tạo phòng mới hoặc chọn phòng đang mở';
        }
        return;
      }

      const myId = getMyId();
      const amHost = isGameHost();
      const blocked = isQueuedOrRunning();
      const inWaitQueue = Array.isArray(lobbyState.waitQueue) && lobbyState.waitQueue.some(w => w.id === myId);
      const roster = getEffectiveRoster();
      const me = roster.find(p => p.id === myId);
      if (me && (me.team === 'red' || me.team === 'blue')) {
        lobbyState.myTeam = me.team;
      }

      if (waitingBanner) {
        if (lobbyState.status === 'RUNNING') {
          waitingBanner.style.display = 'flex';
          waitingBanner.innerHTML = `
            <div>⏳ <strong>Trận Đặt Bom trong phòng đang diễn ra (${roster.length} người chơi)!</strong></div>
            <div class="match-waiting-sub">Vui lòng ngồi chờ tại sảnh — ngay khi trận đấu kết thúc, bạn sẽ tự động vào sảnh cho ván kế tiếp!</div>
          `;
        } else if (inWaitQueue) {
          waitingBanner.style.display = 'flex';
          waitingBanner.innerHTML = `
            <div>🔒 <strong>Bàn đấu đã đủ ${lobbyState.matchSize}/${lobbyState.matchSize} người!</strong></div>
            <div class="match-waiting-sub">Bạn đang ở hàng chờ lượt kế tiếp (vị trí #${lobbyState.waitQueue.findIndex(w => w.id === myId) + 1}).</div>
          `;
        } else {
          waitingBanner.style.display = 'none';
        }
      }

      const canEdit = amHost && !blocked;
      mapCards.forEach(c => {
        c.classList.toggle('active', c.getAttribute('data-map') === lobbyState.mapId);
        c.disabled = !canEdit;
      });
      modeBtns.forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-mode') === lobbyState.mode);
        b.disabled = !canEdit;
      });
      sizeBtns.forEach(b => {
        b.classList.toggle('active', parseInt(b.getAttribute('data-size'), 10) === lobbyState.matchSize);
        b.disabled = !canEdit;
      });
      roundsBtns.forEach(b => {
        b.classList.toggle('active', parseInt(b.getAttribute('data-rounds'), 10) === lobbyState.seriesRounds);
        b.disabled = !canEdit;
      });
      const bo3Row = document.getElementById('bomb-bo3-maps-row');
      if (bo3Row) {
        bo3Row.style.display = lobbyState.seriesRounds === 3 ? 'flex' : 'none';
      }
      const bo3Arr = Array.isArray(lobbyState.bo3Maps) && lobbyState.bo3Maps.length === 3
        ? lobbyState.bo3Maps
        : [lobbyState.mapId || 'sakura', 'random', 'random'];
      lobbyState.bo3Maps = bo3Arr;
      for (let i = 0; i < 3; i++) {
        const sel = document.getElementById(`bomb-bo3-map-${i}`);
        if (sel) {
          sel.value = bo3Arr[i] || 'random';
          sel.disabled = !canEdit;
        }
      }

      const onlineCount = Math.max(lobbyState.islandCount || 1, roster.length);
      const unreadyCount = roster.filter(m => m.id !== lobbyState.gameHostId && !m.ready).length;

      this.renderGameRoomAndInviteBar({
        labelId: 'bomb-room-label',
        pillsId: 'bomb-room-pills',
        inviteListId: 'bomb-invite-list',
        inviteAllBtnId: 'bomb-invite-all-btn',
        gameType: 'bomb_arena',
        state: lobbyState,
        onSwitchRoom: (targetRoomId) => {
          if (this.socket && this.socket.connected) {
            this.socket.emit('bomb-lobby-join', { joinRoomId: targetRoomId });
          }
        }
      });

      if (readyBtn) {
        if (!amHost && !blocked && me) {
          readyBtn.style.display = 'inline-flex';
          const isReady = Boolean(me.ready);
          readyBtn.textContent = isReady ? '❌ Hủy Sẵn Sàng' : '✅ Sẵn Sàng';
          readyBtn.style.background = isReady ? '#fee2e2' : '#dcfce7';
          readyBtn.style.color = isReady ? '#b91c1c' : '#15803d';
          readyBtn.style.borderColor = isReady ? '#ef4444' : '#16a34a';
        } else {
          readyBtn.style.display = 'none';
        }
      }

      if (onlineBadge) {
        onlineBadge.textContent = `🟢 Đang có ${onlineCount} người trên đảo`;
      }
      if (hostBadge) {
        const roleLabel = lobbyState.gameHostIsRoomHost ? 'Chủ phòng' : 'Chủ phòng game';
        hostBadge.textContent = amHost
          ? `👑 Bạn là ${roleLabel} (Quyền chọn Map, Chế độ & Bắt đầu)`
          : `👑 ${roleLabel}: ${lobbyState.gameHostName || 'Chủ phòng'}`;
      }
      if (startBtn) {
        const canStart = canEdit && unreadyCount === 0;
        startBtn.disabled = !canStart;
        startBtn.style.opacity = canStart ? '1' : '0.62';
        startBtn.style.cursor = canStart ? 'pointer' : 'not-allowed';
        const roundLabel = lobbyState.seriesRounds === 3 ? ' (3 Trận BO3)' : '';
        if (lobbyState.status === 'RUNNING') {
          startBtn.textContent = '⏳ Trận đấu đang diễn ra — Vui lòng chờ...';
        } else if (inWaitQueue) {
          startBtn.textContent = '⏳ Phòng đã đủ slot — Đang ở hàng chờ...';
        } else if (amHost && unreadyCount > 0) {
          startBtn.textContent = `⏳ Chờ ${unreadyCount} người ấn Sẵn sàng...`;
        } else {
          startBtn.textContent = amHost
            ? `💣 Bắt Đầu${roundLabel}!`
            : `⏳ Chờ ${lobbyState.gameHostName || 'Chủ phòng'} bắt đầu...`;
        }
      }

      if (!slotsWrap) return;

      const formatReadyTag = (m) => {
        if (m.id === lobbyState.gameHostId) return '<span style="font-size:11px;color:#b45309;font-weight:800;">👑 Chủ phòng</span>';
        return m.ready
          ? '<span style="font-size:11px;color:#16a34a;font-weight:700;">✅ Sẵn sàng</span>'
          : '<span style="font-size:11px;color:#64748b;">⏳ Chờ</span>';
      };

      if (lobbyState.mode === 'team') {
        const maxPerTeam = Math.max(1, Math.floor(lobbyState.matchSize / 2));
        const redPlayers = roster.filter(p => p.team === 'red');
        const bluePlayers = roster.filter(p => p.team === 'blue');

        const buildTeamCard = (teamKey, title, members) => {
          const isMeIn = members.some(m => m.id === myId);
          const isFull = members.length >= maxPerTeam && !isMeIn;
          let slotsHtml = '';
          for (let i = 0; i < maxPerTeam; i++) {
            const m = members[i];
            if (m) {
              const isMe = m.id === myId;
              slotsHtml += `<div class="bomb-slot-item ${isMe ? 'is-me' : ''}"><span>👤 ${this.escapeHTML(m.name)}${isMe ? ' <strong>(Bạn)</strong>' : ''}</span>${formatReadyTag(m)}</div>`;
            } else {
              slotsHtml += `<div class="bomb-slot-item is-ai"><span>🤖 Slot trống (AI tự điền)</span><span>Bot</span></div>`;
            }
          }

          let btnClass = teamKey === 'red' ? 'btn-red' : 'btn-blue';
          let btnText = teamKey === 'red' ? '+ Vào Đội Đỏ' : '+ Vào Đội Xanh';
          let disabledAttr = '';
          if (blocked) {
            btnClass = 'is-full';
            btnText = '⏳ Đang chờ lượt sau...';
            disabledAttr = 'disabled';
          } else if (isMeIn) {
            btnClass = 'is-current';
            btnText = '✓ Bạn đang ở đội này';
            disabledAttr = 'disabled';
          } else if (isFull) {
            btnClass = 'is-full';
            btnText = '🔒 Đã đủ slot — Chọn đội khác';
            disabledAttr = 'disabled';
          }

          return `
            <div class="bomb-team-card team-${teamKey}">
              <div class="bomb-team-head">
                <span>${title}</span>
                <span class="bomb-team-cap">${members.length}/${maxPerTeam} người</span>
              </div>
              <div class="bomb-slot-list">${slotsHtml}</div>
              <button type="button" class="bomb-join-team-btn ${btnClass}" data-pick-team="${teamKey}" ${disabledAttr}>${btnText}</button>
            </div>
          `;
        };

        slotsWrap.innerHTML = `
          <div class="bomb-team-grid">
            ${buildTeamCard('red', '🔴 ĐỘI ĐỎ', redPlayers)}
            ${buildTeamCard('blue', '🔵 ĐỘI XANH', bluePlayers)}
          </div>
          <div style="font-size:11px; color:#64748b; text-align:center; margin-top:6px;">
            🤝 Tự do chọn đội — khi 1 đội đủ <strong>${maxPerTeam}/${maxPerTeam}</strong> người, người chơi khác sẽ chọn đội còn lại! (Chạm đồng đội dính bóng nước để giải cứu 💚)
          </div>
        `;

        slotsWrap.querySelectorAll('[data-pick-team]').forEach(btn => {
          btn.addEventListener('click', () => {
            const target = btn.getAttribute('data-pick-team');
            if (!target || btn.disabled) return;
            const targetList = target === 'red' ? redPlayers : bluePlayers;
            if (targetList.length >= maxPerTeam && !targetList.some(m => m.id === myId)) {
              this.showToast(`🔒 Đội này đã đủ ${maxPerTeam}/${maxPerTeam} người! Hãy chọn đội còn lại nhé.`, 2600);
              return;
            }
            lobbyState.myTeam = target;
            if (lobbyState.players.length > 0) {
              const mine = lobbyState.players.find(p => p.id === myId);
              if (mine) mine.team = target;
            }
            if (this.socket) {
              this.socket.emit('bomb-lobby-pick-team', { team: target });
            }
            renderLobbyUI();
            this.bombGame.prepareSetup(this.myPlayer, this.world, lobbyState.mapId, {
              mode: lobbyState.mode,
              matchSize: lobbyState.matchSize,
              myTeam: lobbyState.myTeam,
              mySocketId: myId,
              roster: getEffectiveRoster()
            });
          });
        });
      } else {
        const total = lobbyState.matchSize;
        let soloHtml = '';
        for (let i = 0; i < total; i++) {
          const m = roster[i];
          if (m) {
            const isMe = m.id === myId;
            soloHtml += `<div class="bomb-slot-item ${isMe ? 'is-me' : ''}"><span>⚔️ #${i + 1} ${this.escapeHTML(m.name)}${isMe ? ' <strong>(Bạn)</strong>' : ''}</span>${formatReadyTag(m)}</div>`;
          } else {
            soloHtml += `<div class="bomb-slot-item is-ai"><span>🤖 #${i + 1} Đấu thủ AI</span><span>Tự điền</span></div>`;
          }
        }
        slotsWrap.innerHTML = `
          <div class="bomb-solo-grid">${soloHtml}</div>
          <div style="font-size:11px; color:#64748b; text-align:center; margin-top:6px;">
            ⚔️ Đấu Đơn Tự Do (<strong>${total} người</strong>) — Mỗi đấu thủ có ❤️ 3 mạng hồi sinh, ai sống sót mạnh nhất sẽ vô địch!
          </div>
        `;
      }
    };
    this._renderBombLobbyUI = renderLobbyUI;

    const bombLeaveRoomBtn = document.getElementById('bomb-leave-room-btn');
    if (bombLeaveRoomBtn) {
      bombLeaveRoomBtn.addEventListener('click', () => {
        if (this.socket && this.socket.connected) {
          this._resetBombLobbyClient();
          this.socket.emit('bomb-lobby-leave');
          renderLobbyUI();
        }
      });
    }
    if (createRoomBtn) {
      createRoomBtn.addEventListener('click', () => {
        if (this.socket && this.socket.connected) {
          this.socket.emit('bomb-lobby-join', { createNew: true, mode: lobbyState.mode });
        }
      });
    }
    if (readyBtn) {
      readyBtn.addEventListener('click', () => {
        if (!this.socket || !this.socket.connected || isQueuedOrRunning()) return;
        const me = (lobbyState.players || []).find(p => p.id === getMyId());
        this.socket.emit('bomb-lobby-ready', { ready: !me?.ready });
      });
    }

    const pushLobbyConfig = () => {
      if (!isGameHost()) {
        this.showToast(`👑 Chỉ ${lobbyState.gameHostIsRoomHost ? 'Chủ phòng' : 'Chủ sảnh game'} (${lobbyState.gameHostName || 'Host'}) mới đổi được cài đặt!`, 2600);
        return;
      }
      this._bombConfigSeq = (this._bombConfigSeq || 0) + 1;
      if (this.socket) {
        this.socket.emit('bomb-lobby-config', {
          mapId: lobbyState.mapId,
          bo3Maps: lobbyState.bo3Maps,
          mode: lobbyState.mode,
          matchSize: lobbyState.matchSize,
          seriesRounds: lobbyState.seriesRounds,
          configSeq: this._bombConfigSeq
        });
      }
      renderLobbyUI();
      this.bombGame.prepareSetup(this.myPlayer, this.world, lobbyState.mapId, {
        mode: lobbyState.mode,
        matchSize: lobbyState.matchSize,
        myTeam: lobbyState.myTeam,
        mySocketId: getMyId(),
        roster: getEffectiveRoster()
      });
      this.bombGame.snapArenaCamera(this.controls);
    };

    mapCards.forEach(card => {
      card.addEventListener('click', () => {
        if (!isGameHost()) return;
        const picked = card.getAttribute('data-map') || 'sakura';
        lobbyState.mapId = picked;
        if (!Array.isArray(lobbyState.bo3Maps) || lobbyState.bo3Maps.length !== 3) {
          lobbyState.bo3Maps = [picked, 'random', 'random'];
        } else {
          lobbyState.bo3Maps[0] = picked;
        }
        pushLobbyConfig();
      });
    });

    for (let i = 0; i < 3; i++) {
      const sel = document.getElementById(`bomb-bo3-map-${i}`);
      if (sel) {
        sel.addEventListener('change', () => {
          if (!isGameHost()) {
            renderLobbyUI();
            return;
          }
          if (!Array.isArray(lobbyState.bo3Maps) || lobbyState.bo3Maps.length !== 3) {
            lobbyState.bo3Maps = [lobbyState.mapId || 'sakura', 'random', 'random'];
          }
          lobbyState.bo3Maps[i] = sel.value || 'random';
          if (i === 0) lobbyState.mapId = lobbyState.bo3Maps[0];
          pushLobbyConfig();
        });
      }
    }

    modeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        if (!isGameHost()) return;
        lobbyState.mode = btn.getAttribute('data-mode') === 'team' ? 'team' : 'solo';
        pushLobbyConfig();
      });
    });

    sizeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        if (!isGameHost()) return;
        const sz = parseInt(btn.getAttribute('data-size'), 10);
        lobbyState.matchSize = [2, 4, 8].includes(sz) ? sz : 4;
        pushLobbyConfig();
      });
    });

    roundsBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        if (!isGameHost()) return;
        lobbyState.seriesRounds = parseInt(btn.getAttribute('data-rounds'), 10) === 1 ? 1 : 3;
        pushLobbyConfig();
      });
    });

    const launchMatchLocally = (cfg) => {
      if (bombStartFallbackTimer) {
        clearTimeout(bombStartFallbackTimer);
        bombStartFallbackTimer = null;
      }
      const resolvedMapId = (cfg && cfg.mapId) || lobbyState.mapId;
      const matchSeed = (cfg && typeof cfg.matchSeed === 'number') ? cfg.matchSeed : Math.floor(100000 + Math.random() * 899999);
      if (cfg) {
        if (cfg.mode) lobbyState.mode = cfg.mode;
        if (cfg.matchSize) lobbyState.matchSize = cfg.matchSize;
        if (cfg.seriesRounds) lobbyState.seriesRounds = cfg.seriesRounds === 1 ? 1 : 3;
        if (Array.isArray(cfg.players) && cfg.players.length > 0) lobbyState.players = cfg.players;
      }

      if (cfg && cfg.isNextRound) {
        seriesState.currentRound = cfg.roundNumber || (seriesState.currentRound + 1);
      } else {
        resetSeriesState(lobbyState.seriesRounds, lobbyState.mode, lobbyState.matchSize);
      }

      this.currentRoom = 'bomb_arena';
      if (this.bombGame) this.bombGame.setVisible(true);
      if (setupModal) setupModal.style.display = 'none';
      if (resModal) resModal.style.display = 'none';
      hideQuickGuide();
      if (arenaHud) arenaHud.style.display = 'block';

      const myId = getMyId();
      const roster = getEffectiveRoster();
      const me = roster.find(p => p.id === myId);
      if (me && (me.team === 'red' || me.team === 'blue')) lobbyState.myTeam = me.team;
      const isAiAuthority = !cfg?.matchHostId || cfg.matchHostId === myId;
      const hasRemoteHumans = roster.filter(p => p && p.id !== myId).length > 0;

      this.bombGame.startMatch(this.myPlayer, this.world, resolvedMapId, {
        mode: lobbyState.mode,
        matchSize: lobbyState.matchSize,
        myTeam: lobbyState.myTeam,
        mySocketId: myId,
        matchSeed,
        roster,
        isAiAuthority,
        hasRemoteHumans
      });
      this.bombGame.snapArenaCamera(this.controls);
      cozyAudio.playCountdownGo();
    };

    const startBombMatchOrRound = (isNextRound = false) => {
      const resOpen = resModal && resModal.style.display !== 'none';
      if (!isNextRound && isQueuedOrRunning()) {
        if (resOpen && isGameHost()) {
          if (this.socket && this.socket.connected) this.socket.emit('bomb-match-ended', { forceReset: true });
          lobbyState.status = 'WAITING';
          if (resModal) resModal.style.display = 'none';
          if (arenaHud) arenaHud.style.display = 'none';
          if (setupModal) setupModal.style.display = 'flex';
          if ((lobbyState.players || []).length > 1) {
            this.showToast('🔄 Đã đưa phòng về sảnh chờ — mọi người ấn Sẵn sàng để đấu trận mới!', 3000);
            return;
          }
        } else {
          this.showToast('⏳ Trận Đặt Bom đang diễn ra trong phòng — Vui lòng chờ hết trận!', 2800);
          return;
        }
      }
      if (!isGameHost()) {
        this.showToast(`⏳ Đang chờ ${lobbyState.gameHostName || 'Chủ phòng'} bấm Bắt Đầu!`, 2600);
        return;
      }
      if (!isNextRound) {
        const unready = (lobbyState.players || []).filter(p => p.id !== lobbyState.gameHostId && !p.ready);
        if (unready.length > 0) {
          this.showToast(`⏳ Còn ${unready.length} người chưa ấn Sẵn sàng (${unready.map(u => u.name).join(', ')})!`, 2800);
          return;
        }
      }
      const nextRoundNum = isNextRound ? Math.min(seriesState.totalRounds, seriesState.currentRound + 1) : 1;
      const roundMapPick = (lobbyState.seriesRounds === 3 && Array.isArray(lobbyState.bo3Maps) && lobbyState.bo3Maps[nextRoundNum - 1])
        ? lobbyState.bo3Maps[nextRoundNum - 1]
        : lobbyState.mapId;
      const payload = {
        mapId: roundMapPick,
        bo3Maps: lobbyState.bo3Maps,
        mode: lobbyState.mode,
        matchSize: lobbyState.matchSize,
        seriesRounds: lobbyState.seriesRounds,
        isNextRound,
        roundNumber: nextRoundNum
      };
      if (this.socket && this.socket.connected) {
        if (bombStartFallbackTimer) clearTimeout(bombStartFallbackTimer);
        this.socket.emit('bomb-match-start', payload);
        // Only use offline solo fallback if no other humans are in lobby and server takes > 1.5s
        const isSoloOnly = (lobbyState.players || []).length <= 1;
        if (isSoloOnly) {
          bombStartFallbackTimer = setTimeout(() => {
            bombStartFallbackTimer = null;
            if (this.currentRoom === 'bomb_arena' && this.bombGame && this.bombGame.phase !== 'RUNNING') {
              launchMatchLocally({
                ...payload,
                wasRandomMap: roundMapPick === 'random'
              });
            }
          }, 1500);
        }
      } else {
        launchMatchLocally({
          ...payload,
          wasRandomMap: roundMapPick === 'random'
        });
      }
    };

    const beginBombMatch = () => startBombMatchOrRound(false);
    const beginNextRound = () => startBombMatchOrRound(true);

    this._onBombLobbySync = (data) => {
      if (!data) return;
      const prevStatus = lobbyState.status;
      if (data.roomId !== undefined) lobbyState.roomId = data.roomId;
      lobbyState.listOnly = Boolean(data.listOnly || !lobbyState.roomId);
      this._bombActiveRoomId = lobbyState.roomId || null;
      if (data.roomLabel !== undefined) lobbyState.roomLabel = data.roomLabel;
      if (data.status) lobbyState.status = data.status;
      const incomingSeq = typeof data.configSeq === 'number' ? data.configSeq : 0;
      const ignoreStaleCfg = isGameHost() && (this._bombConfigSeq || 0) > 0 && incomingSeq > 0 && incomingSeq < this._bombConfigSeq;
      if (!ignoreStaleCfg) {
        if (data.mapId) lobbyState.mapId = data.mapId;
        if (Array.isArray(data.bo3Maps) && data.bo3Maps.length === 3) lobbyState.bo3Maps = [...data.bo3Maps];
        if (data.mode) lobbyState.mode = data.mode;
        if (data.matchSize) lobbyState.matchSize = data.matchSize;
        if (data.seriesRounds) lobbyState.seriesRounds = data.seriesRounds === 1 ? 1 : 3;
      }
      if (typeof data.islandCount === 'number') lobbyState.islandCount = data.islandCount;
      if (Array.isArray(data.islandCandidates)) lobbyState.islandCandidates = data.islandCandidates;
      if (Array.isArray(data.roomList)) lobbyState.roomList = data.roomList;
      if (data.gameHostId !== undefined) lobbyState.gameHostId = data.gameHostId;
      if (data.gameHostName !== undefined) lobbyState.gameHostName = data.gameHostName;
      if (typeof data.gameHostIsRoomHost === 'boolean') lobbyState.gameHostIsRoomHost = data.gameHostIsRoomHost;
      if (Array.isArray(data.players)) lobbyState.players = data.players;
      if (Array.isArray(data.waitQueue)) lobbyState.waitQueue = data.waitQueue;
      if (Array.isArray(data.activeMatchIds)) lobbyState.activeMatchIds = data.activeMatchIds;

      if (prevStatus === 'RUNNING' && lobbyState.status === 'WAITING' && this.currentRoom === 'bomb_arena') {
        const setupOpen = setupModal && setupModal.style.display !== 'none';
        if (setupOpen) {
          this.showToast('🎉 Trận Đặt Bom vừa kết thúc! Sảnh đã mở cho lượt mới!', 3200);
        }
      }

      renderLobbyUI();
      if (resModal && resModal.style.display !== 'none') {
        const amHostNow = isGameHost();
        if (nextRoundBtn && nextRoundBtn.style.display !== 'none') {
          nextRoundBtn.disabled = !amHostNow;
          nextRoundBtn.style.opacity = amHostNow ? '1' : '0.62';
          nextRoundBtn.textContent = amHostNow
            ? `▶ Tiếp Tục Ván ${seriesState.currentRound + 1}/${seriesState.totalRounds}`
            : `⏳ Chờ ${lobbyState.gameHostName || 'Chủ sảnh'} sang Ván ${seriesState.currentRound + 1}...`;
        }
        if (replayBtn) {
          replayBtn.disabled = !amHostNow;
          replayBtn.style.opacity = amHostNow ? '1' : '0.62';
        }
      }
      if (this.currentRoom === 'bomb_arena' && this.bombGame.phase === 'SETUP') {
        this.bombGame.prepareSetup(this.myPlayer, this.world, lobbyState.mapId, {
          mode: lobbyState.mode,
          matchSize: lobbyState.matchSize,
          myTeam: lobbyState.myTeam,
          mySocketId: getMyId(),
          roster: getEffectiveRoster()
        });
      }
    };

    this._onBombMatchStarted = (data) => {
      if (bombStartFallbackTimer) {
        clearTimeout(bombStartFallbackTimer);
        bombStartFallbackTimer = null;
      }
      const setupOpen = setupModal && setupModal.style.display !== 'none';
      const resOpen = resModal && resModal.style.display !== 'none';
      if (this.currentRoom !== 'bomb_arena' && !setupOpen && !resOpen) return;
      if (this.bombGame && this.bombGame.phase === 'RUNNING' && !data?.isNextRound) return;
      launchMatchLocally(data);
    };

    const openBombSetup = () => {
      if (arenaHud) arenaHud.style.display = 'none';
      if (liveBoard) liveBoard.style.display = 'none';
      if (resModal) resModal.style.display = 'none';
      hideQuickGuide();
      switchSetupTab('setup');
      if (this.socket && this.socket.connected) {
        if (isGameHost() && lobbyState.status === 'RUNNING') {
          this.socket.emit('bomb-match-ended', { forceReset: true });
        }
        const inv = this._pendingGameInvite?.gameType === 'bomb_arena' ? this._pendingGameInvite : null;
        if (inv) this._pendingGameInvite = null;
        const hasActiveRoom = Boolean(lobbyState.roomId && !lobbyState.listOnly);
        this.socket.emit('bomb-lobby-join', inv ? { joinRoomId: inv.roomId } : (hasActiveRoom ? {} : { listOnly: true }));
      }
      renderLobbyUI();
      this.bombGame.prepareSetup(this.myPlayer, this.world, lobbyState.mapId, {
        mode: lobbyState.mode,
        matchSize: lobbyState.matchSize,
        myTeam: lobbyState.myTeam,
        mySocketId: getMyId(),
        roster: getEffectiveRoster()
      });
      this.bombGame.snapArenaCamera(this.controls);
      if (setupModal) setupModal.style.display = 'flex';
    };

    this._onBombForceReset = (data) => {
      if (bombStartFallbackTimer) {
        clearTimeout(bombStartFallbackTimer);
        bombStartFallbackTimer = null;
      }
      if (this.currentRoom !== 'bomb_arena') return;
      if (arenaHud) arenaHud.style.display = 'none';
      if (liveBoard) liveBoard.style.display = 'none';
      if (resModal) resModal.style.display = 'none';
      hideQuickGuide();
      if (data?.message) this.showToast(data.message, 3200);
      renderLobbyUI();
      this.bombGame?.prepareSetup(this.myPlayer, this.world, lobbyState.mapId, {
        mode: lobbyState.mode,
        matchSize: lobbyState.matchSize,
        myTeam: lobbyState.myTeam,
        mySocketId: getMyId(),
        roster: getEffectiveRoster()
      });
      this.bombGame?.snapArenaCamera(this.controls);
      if (setupModal) setupModal.style.display = 'flex';
    };

    const leaveBombArena = () => {
      if (bombStartFallbackTimer) {
        clearTimeout(bombStartFallbackTimer);
        bombStartFallbackTimer = null;
      }
      if (liveBoard) liveBoard.style.display = 'none';
      hideQuickGuide();
      this.switchRoom('island');
    };

    if (startBtn) startBtn.addEventListener('click', beginBombMatch);
    if (nextRoundBtn) nextRoundBtn.addEventListener('click', beginNextRound);
    if (replayBtn) {
      replayBtn.addEventListener('click', () => {
        const unready = (lobbyState.players || []).filter(p => p.id !== lobbyState.gameHostId && !p.ready);
        if (unready.length > 0 || !isGameHost()) {
          // Return cleanly to Setup Lobby so non-hosts can press Ready without deadlocking!
          openBombSetup();
          this.showToast('🔄 Đã quay lại Sảnh Phòng để mọi người ấn Sẵn sàng cho trận mới!', 3000);
          return;
        }
        beginBombMatch();
      });
    }
    if (switchMapBtn) switchMapBtn.addEventListener('click', openBombSetup);
    if (chooseMapBtn) chooseMapBtn.addEventListener('click', openBombSetup);
    if (setupBackBtn) setupBackBtn.addEventListener('click', leaveBombArena);
    if (setupExitX) setupExitX.addEventListener('click', leaveBombArena);
    if (exitBtn) exitBtn.addEventListener('click', leaveBombArena);
    if (backIslandBtn) backIslandBtn.addEventListener('click', leaveBombArena);

    if (placeBtn) {
      placeBtn.addEventListener('click', () => {
        this.bombGame.placeBomb(this.bombGame.playerState);
      });
    }
    if (teleportBtn) {
      teleportBtn.addEventListener('click', () => {
        this.bombGame.triggerTeleport(this.bombGame.playerState);
      });
    }

    // Multiplayer Position (reliable on stop/start flip, volatile while running) & Bomb Emit Hooks
    this.bombGame.onLocalStateSync = (payload) => {
      if (this.socket && this.getActiveGameSpace() === 'bomb_arena') {
        if (payload && payload.reliable) {
          this.socket.emit('bomb-player-state', payload);
        } else {
          this.socket.volatile.emit('bomb-player-state', payload);
        }
      }
    };
    this.bombGame.onLocalBombPlaced = (payload) => {
      if (this.socket && this.getActiveGameSpace() === 'bomb_arena') {
        this.socket.emit('bomb-place', payload);
      }
    };
    this.bombGame.onLocalAction = (payload) => {
      if (this.socket && this.getActiveGameSpace() === 'bomb_arena') {
        this.socket.emit('bomb-action', payload);
      }
    };

    // Audio & Toast callbacks
    this.bombGame.onToast = (msg, dur) => this.showToast(msg, dur || 2600);
    this.bombGame.onAudio = (type) => {
      try {
        if (type === 'place') cozyAudio.playBombPlant && cozyAudio.playBombPlant();
        else if (type === 'explode') {
          cozyAudio.playExplosion ? cozyAudio.playExplosion() : (cozyAudio.playHeavySplash && cozyAudio.playHeavySplash());
          this.triggerScreenShake(0.28, 0.24);
        } else if (type === 'powerup') cozyAudio.playCollectStar && cozyAudio.playCollectStar();
        else if (type === 'pop') cozyAudio.playHazardHit && cozyAudio.playHazardHit();
      } catch (e) {}
    };

    // Slim HUD Live Updates (with instant stat pop glow & live available bomb counter on bottom button!)
    let prevHudStats = { maxBombs: 1, range: 1, speedLevel: 1, shield: 0, canKick: false, needles: 0 };
    let lastBombTickSec = -1;
    const flashStatPill = (el) => {
      if (!el || !el.parentElement) return;
      const pill = el.parentElement;
      pill.classList.remove('bomb-stat-pop');
      void pill.offsetWidth;
      pill.classList.add('bomb-stat-pop');
    };

    this.bombGame.onHUDUpdate = (st) => {
      const totalCeilSec = Math.ceil(st.timeLeft);
      if (totalCeilSec > 0 && totalCeilSec <= 5 && totalCeilSec !== lastBombTickSec) {
        lastBombTickSec = totalCeilSec;
        cozyAudio.playTickAlert();
      } else if (totalCeilSec > 5) {
        lastBombTickSec = -1;
      }
      const mins = Math.floor(totalCeilSec / 60);
      const secs = totalCeilSec % 60;
      const tEl = document.getElementById('bomb-timer-val');
      const roundEl = document.getElementById('bomb-round-pill');
      const mEl = document.getElementById('bomb-map-pill');
      const lEl = document.getElementById('bomb-stat-lives');
      const kEl = document.getElementById('bomb-stat-kills');
      const aEl = document.getElementById('bomb-alive-val');
      const bEl = document.getElementById('bomb-stat-bombs');
      const rEl = document.getElementById('bomb-stat-range');
      const spEl = document.getElementById('bomb-stat-speed');
      const kickEl = document.getElementById('bomb-stat-kick');
      const needleEl = document.getElementById('bomb-stat-needle');
      const shEl = document.getElementById('bomb-stat-shield');
      if (tEl) tEl.textContent = `${st.suddenDeath ? '🔥' : ''}${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      if (roundEl) {
        if (this.currentRoom !== 'party_random' && seriesState.totalRounds > 1) {
          roundEl.style.display = 'inline-flex';
          const teamScoreTag = st.mode === 'team' ? ` (${seriesState.redWins}-${seriesState.blueWins})` : '';
          roundEl.textContent = `Ván ${seriesState.currentRound}/${seriesState.totalRounds}${teamScoreTag}`;
        } else {
          roundEl.style.display = 'none';
        }
      }
      if (mEl) {
        mEl.textContent = st.mapName || '';
      }
      if (lEl) lEl.textContent = String(st.lives ?? 3);
      if (kEl) kEl.textContent = String(st.kills ?? 0);
      if (aEl) {
        aEl.textContent = st.mode === 'team'
          ? `🔴${st.redLives} - 🔵${st.blueLives}`
          : `${st.aliveCount}/${st.totalCount}`;
      }
      if (bEl) {
        bEl.textContent = String(st.maxBombs);
        if (st.maxBombs > prevHudStats.maxBombs) flashStatPill(bEl);
      }
      if (rEl) {
        rEl.textContent = `${st.range}`;
        if (st.range > prevHudStats.range) flashStatPill(rEl);
      }
      if (spEl) {
        spEl.textContent = `${st.speedLevel}`;
        if (st.speedLevel > prevHudStats.speedLevel) flashStatPill(spEl);
      }
      if (kickEl) {
        kickEl.textContent = st.canKick ? '✓' : '—';
        if (st.canKick && !prevHudStats.canKick) flashStatPill(kickEl);
      }
      if (needleEl) {
        needleEl.textContent = String(st.needles || 0);
        if ((st.needles || 0) > prevHudStats.needles) flashStatPill(needleEl);
      }
      if (shEl) {
        shEl.textContent = String(st.shield);
        if (st.shield > prevHudStats.shield) flashStatPill(shEl);
      }
      if (placeBtn) {
        if (st.isTrapped && (st.needles || 0) > 0) {
          placeBtn.textContent = '📌 Châm Bóng Tự Cứu! [Space]';
          placeBtn.style.background = 'linear-gradient(135deg,#ec4899,#f59e0b)';
        } else {
          const avail = Math.max(0, (st.maxBombs || 1) - (st.activeBombs || 0));
          placeBtn.textContent = `💣 Đặt Bom (${avail}/${st.maxBombs || 1}) [Space]`;
          placeBtn.style.background = 'linear-gradient(135deg,#ef4444,#f97316)';
        }
      }
      if (teleportBtn) {
        teleportBtn.style.display = st.canTeleport ? 'inline-flex' : 'none';
      }

      // Live Collapsible Leaderboard Update (only renders DOM when user opened 📊 BXH!)
      if (liveBoard && liveBoard.style.display !== 'none' && Array.isArray(st.standings)) {
        const bannerEl = document.getElementById('bomb-live-series-banner');
        const rowsEl = document.getElementById('bomb-live-board-rows');
        if (bannerEl) {
          if (st.mode === 'team') {
            bannerEl.textContent = seriesState.totalRounds > 1
              ? `🤝 BO3 Ván ${seriesState.currentRound}/${seriesState.totalRounds} • 🔴 ${seriesState.redWins} - ${seriesState.blueWins} 🔵`
              : `🤝 Đấu Đội (${st.totalCount / 2}v${st.totalCount / 2}) • 🔴${st.redLives}❤️ vs 🔵${st.blueLives}❤️`;
          } else {
            bannerEl.textContent = seriesState.totalRounds > 1
              ? `👤 Đấu Đơn (${st.totalCount}N) • Ván ${seriesState.currentRound}/${seriesState.totalRounds}`
              : `👤 Đấu Đơn (${st.totalCount} người) • BXH Trực Tiếp`;
          }
        }
        if (rowsEl) {
          rowsEl.innerHTML = st.standings.map((c) => {
            const teamDot = c.team === 'red' ? '🔴 ' : (c.team === 'blue' ? '🔵 ' : '');
            const teamCls = c.team === 'red' ? 'team-red' : (c.team === 'blue' ? 'team-blue' : '');
            const prevPts = (seriesState.scores[c.id] && seriesState.scores[c.id].totalPts) || 0;
            const ptsHtml = seriesState.totalRounds > 1 ? `<span class="bomb-lb-pts">${prevPts}đ</span>` : '';
            return `
              <div class="bomb-lb-row rank-${c.rank <= 3 ? c.rank : 'other'} ${c.isMe ? 'is-me' : ''} ${teamCls}" style="${c.eliminated ? 'opacity:0.55;' : ''}">
                <div class="bomb-lb-left">
                  <span class="bomb-lb-rank">${getMedalLabel(c.rank)}</span>
                  <span class="bomb-lb-name">${teamDot}${this.escapeHTML(c.name)}${c.isMe ? ' (Bạn)' : ''}</span>
                </div>
                <div class="bomb-lb-stats">
                  <span>❤️${c.lives}</span>
                  <span>💥${c.kills}</span>
                  ${ptsHtml}
                </div>
              </div>
            `;
          }).join('');
        }
      }

      prevHudStats = {
        maxBombs: st.maxBombs,
        range: st.range,
        speedLevel: st.speedLevel,
        shield: st.shield,
        canKick: !!st.canKick,
        needles: st.needles || 0
      };
    };

    // Match End Result Modal + 3-Round Series (BO3 Team & 3-Round Cumulative Solo Leaderboard!)
    this.bombGame.onMatchEnd = (res) => {
      if (this.currentRoom === 'party_random' && typeof this._onPartyBombFinished === 'function') {
        this._onPartyBombFinished(res);
        return;
      }
      if (liveBoard) liveBoard.style.display = 'none';
      hideQuickGuide();

      const iconEl = document.getElementById('bomb-res-icon');
      const titleEl = document.getElementById('bomb-res-title');
      const subEl = document.getElementById('bomb-res-subtitle');
      const seriesBarEl = document.getElementById('bomb-res-series-bar');
      const lbEl = document.getElementById('bomb-res-leaderboard');
      const statsEl = document.getElementById('bomb-res-stats');

      // 1. Accumulate Round Points & Series Wins across all 2 / 4 / 8 contestants
      const standings = Array.isArray(res.standings) ? res.standings : [];
      const placePtsTable = [12, 9, 7, 5, 4, 3, 2, 1];
      for (const c of standings) {
        const placePts = placePtsTable[Math.min(placePtsTable.length - 1, Math.max(0, (c.rank || 1) - 1))] || 1;
        const winBonus = (res.mode === 'team' && c.team === res.winningTeam) ? 4 : (res.mode === 'solo' && c.rank === 1 ? 3 : 0);
        const roundPts = placePts + (c.kills || 0) * 2 + (c.lives || 0) + winBonus;
        const rec = seriesState.scores[c.id] || {
          id: c.id,
          name: c.name,
          isMe: c.isMe,
          isHuman: c.isHuman,
          team: c.team,
          totalPts: 0,
          roundPts: 0,
          roundWins: 0,
          totalKills: 0,
          totalBlocks: 0,
          lastLives: 0
        };
        rec.name = c.name;
        rec.isMe = c.isMe;
        rec.team = c.team;
        rec.roundPts = roundPts;
        rec.totalPts += roundPts;
        rec.totalKills += (c.kills || 0);
        rec.totalBlocks += (c.blocksBroken || 0);
        rec.lastLives = c.lives || 0;
        if ((res.mode === 'team' && c.team === res.winningTeam) || (res.mode === 'solo' && c.rank === 1)) {
          rec.roundWins += 1;
        }
        seriesState.scores[c.id] = rec;
      }

      if (res.mode === 'team') {
        if (res.winningTeam === 'red') seriesState.redWins += 1;
        else if (res.winningTeam === 'blue') seriesState.blueWins += 1;
      }

      const winsNeeded = Math.ceil(seriesState.totalRounds / 2); // 2 wins for BO3
      const teamSeriesDone = res.mode === 'team' && (seriesState.redWins >= winsNeeded || seriesState.blueWins >= winsNeeded || seriesState.currentRound >= seriesState.totalRounds);
      const soloSeriesDone = res.mode !== 'team' && seriesState.currentRound >= seriesState.totalRounds;
      const seriesFinished = seriesState.totalRounds <= 1 || teamSeriesDone || soloSeriesDone;

      const cumulativeList = Object.values(seriesState.scores)
        .sort((a, b) => b.totalPts - a.totalPts || b.roundWins - a.roundWins || b.totalKills - a.totalKills || b.totalBlocks - a.totalBlocks)
        .map((item, idx) => ({ ...item, seriesRank: idx + 1 }));

      const myCumulative = cumulativeList.find(x => x.isMe);
      const myFinalRank = myCumulative ? myCumulative.seriesRank : res.rank;
      const seriesWinTeam = seriesState.redWins >= seriesState.blueWins ? 'red' : 'blue';
      const winTeamLabel = res.winningTeam === 'red' ? '🔴 ĐỘI ĐỎ' : '🔵 ĐỘI XANH';
      const seriesWinTeamLabel = seriesWinTeam === 'red' ? '🔴 ĐỘI ĐỎ' : '🔵 ĐỘI XANH';
      const myTeamLabel = res.myTeam === 'red' ? '🔴 Đội Đỏ' : '🔵 Đội Xanh';

      // 2. Render Header (Mid-Series Round Result vs Final Series Championship!)
      if (!seriesFinished) {
        if (iconEl) iconEl.textContent = res.won ? '🏅' : '⚔️';
        if (titleEl) {
          titleEl.textContent = res.mode === 'team'
            ? `VÁN ${seriesState.currentRound}/${seriesState.totalRounds}: ${winTeamLabel} THẮNG VÁN!`
            : `KẾT THÚC VÁN ${seriesState.currentRound}/${seriesState.totalRounds} — HẠNG #${res.rank}`;
          titleEl.style.color = res.won ? '#d97706' : '#dc2626';
        }
        if (subEl) {
          subEl.textContent = res.mode === 'team'
            ? `Tỉ số chuỗi BO3 hiện tại: 🔴 ${seriesState.redWins} - ${seriesState.blueWins} 🔵 (Đội thắng trước 2 trận vô địch!).`
            : `Điểm ván này đã cộng vào Bảng Xếp Hạng tổng 3 trận — chuẩn bị sang Ván ${seriesState.currentRound + 1}!`;
        }
        if (res.won) { try { cozyAudio.playVictoryFanfare && cozyAudio.playVictoryFanfare(1); } catch (e) {} }
        else { try { cozyAudio.playQuizWrong && cozyAudio.playQuizWrong(); } catch (e) {} }
      } else if (seriesState.totalRounds > 1) {
        const seriesPlayerWon = res.mode === 'team' ? (res.myTeam === seriesWinTeam) : (myFinalRank === 1);
        if (iconEl) iconEl.textContent = seriesPlayerWon ? '👑' : (myFinalRank === 2 ? '🥈' : (myFinalRank === 3 ? '🥉' : '🏁'));
        if (titleEl) {
          titleEl.textContent = res.mode === 'team'
            ? `👑 VÔ ĐỊCH BO3: ${seriesWinTeamLabel} (${seriesState.redWins} - ${seriesState.blueWins})!`
            : (myFinalRank === 1 ? '👑 QUÁN QUÂN CHUNG CUỘC 3 TRẬN!' : `🏆 CHUNG CUỘC 3 TRẬN — HẠNG #${myFinalRank}`);
          titleEl.style.color = seriesPlayerWon ? '#d97706' : '#dc2626';
        }
        if (subEl) {
          subEl.textContent = res.mode === 'team'
            ? (seriesPlayerWon
                ? `Chúc mừng ${myTeamLabel} đã đăng quang sau chuỗi 3 trận kịch tính tại ${res.mapName}!`
                : `${seriesWinTeamLabel} đã vô địch chuỗi BO3. Bấm Đấu Series Mới để phục thù nhé!`)
            : `Tổng kết Bảng Xếp Hạng chung cuộc sau 3 trận (${res.totalContestants || 4} đấu thủ) — bạn đạt ${myCumulative ? myCumulative.totalPts : 0} điểm!`;
        }
        try {
          if (seriesPlayerWon) cozyAudio.playVictoryFanfare(1);
          else cozyAudio.playVictoryFanfare(myFinalRank || 3);
        } catch (e) {}
      } else {
        if (res.won) {
          if (iconEl) iconEl.textContent = '🏆';
          if (titleEl) {
            titleEl.textContent = res.mode === 'team'
              ? `${winTeamLabel} CHIẾN THẮNG!`
              : 'QUÁN QUÂN ĐẠI CHIẾN ĐẶT BOM!';
            titleEl.style.color = '#d97706';
          }
          if (subEl) {
            subEl.textContent = res.mode === 'team'
              ? `Chúc mừng ${myTeamLabel} đã phối hợp xuất sắc làm chủ ${res.mapName}!`
              : `Xuất sắc! Bạn đã áp đảo đấu trường ${res.mapName}!`;
          }
          try { cozyAudio.playVictoryFanfare && cozyAudio.playVictoryFanfare(1); } catch (e) {}
        } else {
          if (iconEl) iconEl.textContent = res.rank === 2 ? '🥈' : '💥';
          if (titleEl) {
            titleEl.textContent = res.mode === 'team'
              ? `${winTeamLabel} GIÀNH CHIẾN THẮNG`
              : `KẾT THÚC TRẬN ĐẤU — HẠNG #${res.rank}`;
            titleEl.style.color = '#dc2626';
          }
          if (subEl) {
            subEl.textContent = res.mode === 'team'
              ? `${myTeamLabel} đã cố gắng hết sức tại ${res.mapName}. Tái đấu ngay nhé!`
              : `Bạn đã dừng bước tại ${res.mapName}. Thử lại hoặc đổi map để phục thù nhé!`;
          }
          try {
            if ((res.rank || 4) <= 3) cozyAudio.playVictoryFanfare(res.rank);
            else cozyAudio.playQuizWrong();
          } catch (e) {}
        }
      }

      // 3. Render 3-Round Series Banner
      if (seriesBarEl) {
        if (seriesState.totalRounds > 1) {
          seriesBarEl.style.display = 'flex';
          if (res.mode === 'team') {
            seriesBarEl.innerHTML = `
              <span>🏆 BO3 (Ván ${seriesState.currentRound}/${seriesState.totalRounds})</span>
              <span>🔴 ĐỘI ĐỎ <strong>${seriesState.redWins}</strong> — <strong>${seriesState.blueWins}</strong> ĐỘI XANH 🔵</span>
              <span>${seriesFinished ? `👑 Vô địch: ${seriesWinTeamLabel}` : '🎯 Thắng 2/3 trận đoạt Cúp'}</span>
            `;
          } else {
            seriesBarEl.innerHTML = `
              <span>🏆 ĐẤU ĐƠN 3 TRẬN (Ván ${seriesState.currentRound}/${seriesState.totalRounds})</span>
              <span>📊 Bảng Xếp Hạng Tích Lũy (${res.totalContestants || 4} đấu thủ)</span>
            `;
          }
        } else {
          seriesBarEl.style.display = 'none';
        }
      }

      // 4. Render Full Ranked Leaderboard (all 2 / 4 / 8 players!)
      if (lbEl) {
        const displayRows = seriesState.totalRounds > 1 ? cumulativeList : standings.map((c) => {
          const sc = seriesState.scores[c.id];
          return {
            ...c,
            seriesRank: c.rank,
            roundPts: sc ? sc.roundPts : 0,
            totalPts: sc ? sc.totalPts : 0,
            totalKills: c.kills || 0,
            lastLives: c.lives || 0
          };
        });
        const lbTitle = seriesState.totalRounds > 1
          ? `📊 BẢNG XẾP HẠNG TỔNG (${seriesState.currentRound}/${seriesState.totalRounds} TRẬN)`
          : `📊 BẢNG XẾP HẠNG TRẬN ĐẤU (${displayRows.length} ĐẤU THỦ)`;
        lbEl.innerHTML = `
          <div class="bomb-lb-head-title">
            <span>${lbTitle}</span>
            <span style="font-size:11px; color:#64748b;">❤️ Mạng • 💥 Hạ gục • ⭐ Điểm</span>
          </div>
          ${displayRows.map((row) => {
            const r = row.seriesRank || row.rank || 1;
            const teamDot = row.team === 'red' ? '🔴 ' : (row.team === 'blue' ? '🔵 ' : '');
            const teamCls = row.team === 'red' ? 'team-red' : (row.team === 'blue' ? 'team-blue' : '');
            const ptsText = seriesState.totalRounds > 1
              ? `+${row.roundPts}đ → <strong>${row.totalPts}đ</strong>`
              : `${row.totalPts}đ`;
            return `
              <div class="bomb-lb-row rank-${r <= 3 ? r : 'other'} ${row.isMe ? 'is-me' : ''} ${teamCls}">
                <div class="bomb-lb-left">
                  <span class="bomb-lb-rank">${getMedalLabel(r)}</span>
                  <span class="bomb-lb-name">${teamDot}${this.escapeHTML(row.name)}${row.isMe ? ' <strong>(Bạn)</strong>' : ''}${!row.isHuman ? ' <small style="color:#94a3b8;">[AI]</small>' : ''}</span>
                </div>
                <div class="bomb-lb-stats">
                  <span>❤️${row.lastLives ?? row.lives ?? 0}</span>
                  <span>💥${seriesState.totalRounds > 1 ? row.totalKills : (row.kills || 0)}</span>
                  <span class="bomb-lb-pts">${ptsText}</span>
                </div>
              </div>
            `;
          }).join('')}
        `;
      }

      // 5. Render Compact Personal Stats Grid
      if (statsEl) {
        const modeStat = res.mode === 'team'
          ? `<div class="ft-bd-item"><span>🤝 Mạng ván này</span><strong>🔴 ${res.redLives}❤️ vs 🔵 ${res.blueLives}❤️</strong></div>`
          : `<div class="ft-bd-item"><span>🏅 Hạng tổng BXH</span><strong>#${myFinalRank} / ${res.totalContestants || 4}</strong></div>`;
        statsEl.innerHTML = `
          <div class="ft-bd-item"><span>🗺️ Bản đồ</span><strong>${this.escapeHTML(res.mapName)}</strong></div>
          ${modeStat}
          <div class="ft-bd-item"><span>❤️ Mạng còn lại</span><strong>${res.livesLeft ?? 0} / 3</strong></div>
          <div class="ft-bd-item"><span>💥 Hạ gục ván này</span><strong>${res.kills} lần</strong></div>
          <div class="ft-bd-item"><span>📦 Vật cản đã phá</span><strong>${res.blocksBroken} ô</strong></div>
          <div class="ft-bd-item"><span>⏱️ Thời gian ván</span><strong>${res.survivedSec} giây</strong></div>
        `;
      }

      // 6. Show/Hide "Next Round" vs "New Series" buttons & unlock room lobby when series ends
      if (seriesFinished && this.socket && this.socket.connected) {
        this.socket.emit('bomb-match-ended', { earlyExit: false });
      }
      const amHost = isGameHost();
      if (nextRoundBtn) {
        if (!seriesFinished) {
          nextRoundBtn.style.display = 'inline-flex';
          nextRoundBtn.disabled = !amHost;
          nextRoundBtn.style.opacity = amHost ? '1' : '0.62';
          nextRoundBtn.textContent = amHost
            ? `▶ Tiếp Tục Ván ${seriesState.currentRound + 1}/${seriesState.totalRounds}`
            : `⏳ Chờ ${lobbyState.gameHostName || 'Chủ sảnh'} sang Ván ${seriesState.currentRound + 1}...`;
        } else {
          nextRoundBtn.style.display = 'none';
        }
      }
      if (replayBtn) {
        replayBtn.disabled = !amHost;
        replayBtn.style.opacity = amHost ? '1' : '0.62';
        replayBtn.textContent = seriesState.totalRounds > 1
          ? (seriesFinished ? '🔄 Đấu Series 3 Trận Mới' : '🔄 Đấu Lại Từ Ván 1')
          : '🔄 Chơi Lại';
      }

      if (resModal) resModal.style.display = 'flex';
    };
  }

  applySceneDioramaMode(spaceName) {
    if (!this.scene || !this.renderer) return;
    if (spaceName === 'ski_race') {
      if (this._dioramaEnvMap) {
        this.scene.environment = this._dioramaEnvMap;
      }
      this.renderer.toneMappingExposure = 1.11;
    } else {
      this.scene.environment = null;
      this.renderer.toneMappingExposure = 1.05;
    }
  }

  enterPartyRealm() {
    this.switchRoom('party_random');
  }

  setupPartyRandomUI() {
    const lobbyModal = document.getElementById('party-lobby-modal');
    const rouletteModal = document.getElementById('party-roulette-modal');
    const resultModal = document.getElementById('party-result-modal');
    const stageBanner = document.getElementById('party-stage-banner');
    const stagePillText = document.getElementById('party-stage-pill-text');
    const ftEarlyBtn = document.getElementById('party-ft-early-btn');

    const roomListView = document.getElementById('party-room-list-view');
    const roomDetailView = document.getElementById('party-room-detail-view');
    const roomListEl = document.getElementById('party-room-list');
    const islandCountHubEl = document.getElementById('party-island-count-hub');
    const activeBadgeEl = document.getElementById('party-active-room-badge');
    const hostPillEl = document.getElementById('party-room-host-pill');
    const ftDurSel = document.getElementById('party-ft-duration-select');
    const pkDurSel = document.getElementById('party-pk-duration-select');
    const fillBotsChk = document.getElementById('party-fill-bots-chk');
    const inviteSel = document.getElementById('party-invite-select');
    const inviteSendBtn = document.getElementById('party-invite-send-btn');
    const inviteAllBtn = document.getElementById('party-invite-all-btn');
    const statusEl = document.getElementById('party-lobby-status');
    const playerListEl = document.getElementById('party-player-list');
    const readyBtn = document.getElementById('party-ready-btn');
    const startBtn = document.getElementById('party-start-btn');

    let lobbyState = {
      roomId: null,
      listOnly: true,
      roomLabel: 'Phòng Bí Cảnh #1',
      status: 'WAITING',
      ftDurationSec: 180,
      parkourTimeSec: 150,
      fillBots: true,
      islandCount: 1,
      islandCandidates: [],
      roomList: [],
      gameHostId: null,
      gameHostName: null,
      players: []
    };
    let tourneyState = null;

    const getMyId = () => (this.socket && this.socket.id) ? this.socket.id : 'player';
    const amHost = () => !lobbyState.gameHostId || lobbyState.gameHostId === getMyId();
    const medalFor = (r) => (r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : `#${r}`);

    const cleanupActivePartySubgame = () => {
      this._partyActiveStageGame = null;
      this._onPartyFishingFinished = null;
      this._onPartyBombFinished = null;
      this.stopFishing();
      window.cozyAudio?.stopMinigameBGM?.();
      if (this.raftGame) {
        this.raftGame.partyMode = false;
        this.raftGame.onPartyFinish = null;
        this.raftGame.setVisible(false);
        this.raftGame.state = 'LOBBY';
      }
      if (this.parkourGame) {
        this.parkourGame.onPartyFinish = null;
        this.parkourGame.setVisible(false);
      }
      if (this.fishingTourney) {
        this.fishingTourney.setVisible(false);
      }
      if (this.bombGame) {
        if (typeof this.bombGame.resetToIdle === 'function') this.bombGame.resetToIdle(this.myPlayer);
        else this.bombGame.setVisible(false);
      }
      if (this.myPlayer) {
        this.myPlayer.externalPhysics = false;
        this.myPlayer.group.visible = false;
      }
      if (this.controls) {
        this.controls.minDistance = 4.0;
        this.controls.maxDistance = 24.0;
      }
      [
        'raft-lobby-modal', 'raft-countdown-modal', 'raft-results-modal', 'raft-race-hud',
        'parkour-race-hud', 'parkour-victory-modal',
        'ft-setup-modal', 'fishing-tourney-hud', 'ft-live-board', 'fishing-tourney-result-modal',
        'bomb-setup-modal', 'bomb-arena-hud', 'bomb-live-board', 'bomb-result-modal'
      ].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
      });
      const raftReplay = document.getElementById('raft-replay-btn');
      if (raftReplay) raftReplay.style.display = '';
      const pkReplay = document.getElementById('parkour-replay-btn');
      if (pkReplay) pkReplay.style.display = '';
      if (stageBanner) stageBanner.style.display = 'none';
      if (ftEarlyBtn) ftEarlyBtn.style.display = 'none';
    };

    this._cleanupPartyTourneyClient = (fullReset = false) => {
      cleanupActivePartySubgame();
      if (fullReset) {
        tourneyState = null;
        this._partyTourneyState = null;
      }
    };

    const renderLobbyUI = () => {
      const inRoom = Boolean(lobbyState.roomId && !lobbyState.listOnly);
      if (roomListView) roomListView.style.display = inRoom ? 'none' : 'block';
      if (roomDetailView) roomDetailView.style.display = inRoom ? 'block' : 'none';
      if (islandCountHubEl) islandCountHubEl.textContent = String(lobbyState.islandCount || 1);

      if (!inRoom) {
        if (readyBtn) readyBtn.style.display = 'none';
        if (startBtn) startBtn.style.display = 'none';
        if (roomListEl) {
          const list = Array.isArray(lobbyState.roomList) ? lobbyState.roomList : [];
          if (list.length === 0) {
            roomListEl.innerHTML = `<div class="game-hub-empty">🌴 Chưa có phòng Giải 3 Game nào.<br>Bấm <strong>➕ Tạo Phòng Mới</strong> để mở giải và mời bạn bè nhé!</div>`;
          } else {
            roomListEl.innerHTML = list.map((rm) => `
              <div class="game-hub-room-card">
                <div class="game-hub-room-main">
                  <div class="game-hub-room-name"><span>🎲 ${this.escapeHTML(rm.roomLabel || 'Phòng Bí Cảnh')}</span>
                    <span style="font-size:10.5px; padding:2px 8px; border-radius:999px; background:${rm.status === 'RUNNING' ? '#fef3c7;color:#b45309' : '#dcfce7;color:#15803d'}; font-weight:800;">${rm.status === 'RUNNING' ? '⏳ Đang đấu' : '🟢 Đang chờ'}</span>
                  </div>
                  <div class="game-hub-room-meta">👑 ${this.escapeHTML(rm.hostName || 'Chủ phòng')} • 👥 ${rm.playerCount}/${rm.maxPlayers} • 🎣 ${Math.round((rm.ftDurationSec || 180) / 60)}p • ☁️ ${Math.round((rm.parkourTimeSec || 150))}s</div>
                </div>
                <button type="button" class="game-hub-join-btn party-join-room-btn" data-room-id="${this.escapeHTML(rm.roomId)}" ${rm.status === 'RUNNING' ? 'disabled' : ''}>${rm.status === 'RUNNING' ? '⏳ Đang đấu' : '🚪 Vào'}</button>
              </div>
            `).join('');
            roomListEl.querySelectorAll('.party-join-room-btn').forEach((btn) => {
              btn.addEventListener('click', () => {
                const rid = btn.getAttribute('data-room-id');
                if (rid && this.socket) this.socket.emit('party-lobby-join', { joinRoomId: rid });
              });
            });
          }
        }
        return;
      }

      if (activeBadgeEl) activeBadgeEl.textContent = `🏠 ${lobbyState.roomLabel || 'Phòng Bí Cảnh'}`;
      const isMeHost = amHost();
      if (hostPillEl) hostPillEl.textContent = isMeHost ? '👑 Bạn là Chủ phòng' : `👑 Chủ phòng: ${lobbyState.gameHostName || 'Host'}`;
      if (ftDurSel) {
        ftDurSel.value = String(lobbyState.ftDurationSec || 180);
        ftDurSel.disabled = !isMeHost;
      }
      if (pkDurSel) {
        pkDurSel.value = String(lobbyState.parkourTimeSec || 150);
        pkDurSel.disabled = !isMeHost;
      }
      if (fillBotsChk) {
        fillBotsChk.checked = lobbyState.fillBots !== false;
        fillBotsChk.disabled = !isMeHost;
      }

      if (inviteSel) {
        const curVal = inviteSel.value;
        const cands = Array.isArray(lobbyState.islandCandidates) ? lobbyState.islandCandidates : [];
        inviteSel.innerHTML = `<option value="">-- Chọn bạn trên Đảo (${cands.length} online) --</option>` +
          cands.map(c => `<option value="${this.escapeHTML(c.id)}">🏝️ ${this.escapeHTML(c.name)}</option>`).join('');
        if (curVal && cands.some(c => c.id === curVal)) inviteSel.value = curVal;
      }

      const players = Array.isArray(lobbyState.players) ? lobbyState.players : [];
      const myId = getMyId();
      const me = players.find(p => p.id === myId);
      const unready = players.filter(p => p.id !== lobbyState.gameHostId && !p.ready);

      if (statusEl) {
        if (lobbyState.status === 'RUNNING') {
          statusEl.textContent = '🎮 Giải 3 Game đang diễn ra...';
        } else if (unready.length > 0) {
          statusEl.innerHTML = `⏳ Đang chờ <strong>${unready.length} người</strong> bấm Sẵn sàng (${unready.map(u => this.escapeHTML(u.name)).join(', ')})`;
        } else if (isMeHost) {
          statusEl.innerHTML = `✅ Tất cả <strong>${players.length}</strong> người đã sẵn sàng — Bấm <strong>Quay 3 Game &amp; Bắt Đầu</strong>!`;
        } else {
          statusEl.innerHTML = `✅ Bạn đã Sẵn sàng! Đang chờ <strong>${this.escapeHTML(lobbyState.gameHostName || 'Chủ phòng')}</strong> bấm Bắt đầu...`;
        }
      }

      if (playerListEl) {
        let rowsHtml = players.map((pl) => {
          const isH = pl.id === lobbyState.gameHostId;
          const badge = isH
            ? '<span style="color:#d97706;font-weight:800;">👑 Chủ phòng</span>'
            : (pl.ready ? '<span style="color:#16a34a;font-weight:800;">✅ Sẵn sàng</span>' : '<span style="color:#94a3b8;font-weight:700;">⏳ Chưa SS</span>');
          return `<div class="ft-lobby-player-item ${pl.id === myId ? 'is-me' : ''}"><span>👤 ${this.escapeHTML(pl.name)}${pl.id === myId ? ' <strong>(Bạn)</strong>' : ''}</span> <span>${badge}</span></div>`;
        }).join('');
        if (lobbyState.fillBots && players.length < 5) {
          const aiNeed = 5 - players.length;
          rowsHtml += `<div class="ft-lobby-player-item" style="opacity:0.75;"><span>🤖 +${aiNeed} Bot AI tự vào đủ 5 đấu thủ</span> <span style="color:#64748b;font-weight:700;">Tự động</span></div>`;
        }
        playerListEl.innerHTML = rowsHtml;
      }

      if (readyBtn) {
        readyBtn.style.display = isMeHost ? 'none' : 'inline-flex';
        if (me) {
          readyBtn.textContent = me.ready ? '⏸️ Hủy Sẵn Sàng' : '✅ Sẵn Sàng';
          readyBtn.style.background = me.ready ? '#fef3c7' : '#dcfce7';
          readyBtn.style.color = me.ready ? '#b45309' : '#15803d';
          readyBtn.style.borderColor = me.ready ? '#f59e0b' : '#16a34a';
        }
      }
      if (startBtn) {
        startBtn.style.display = 'inline-flex';
        const canStart = isMeHost && unready.length === 0 && lobbyState.status !== 'RUNNING';
        startBtn.disabled = !canStart;
        startBtn.style.opacity = canStart ? '1' : '0.6';
        startBtn.textContent = isMeHost
          ? (unready.length > 0 ? `⏳ Chờ ${unready.length} người SS...` : '🎲 Quay 3 Game & Bắt Đầu!')
          : `👑 Chờ ${lobbyState.gameHostName || 'Chủ phòng'} bắt đầu...`;
      }
    };

    this._openPartyLobby = () => {
      cleanupActivePartySubgame();
      if (rouletteModal) rouletteModal.style.display = 'none';
      if (resultModal) resultModal.style.display = 'none';
      if (lobbyModal) lobbyModal.style.display = 'flex';
      if (this.socket && this.socket.connected) {
        const inv = this._pendingGameInvite?.gameType === 'party_random' ? this._pendingGameInvite : null;
        if (inv) this._pendingGameInvite = null;
        this.socket.emit('party-lobby-join', inv ? { joinRoomId: inv.roomId } : (this._partyActiveRoomId ? {} : { listOnly: true }));
      }
      renderLobbyUI();
    };

    this._resetPartyLobbyClient = () => {
      this._partyActiveRoomId = null;
      lobbyState = { ...lobbyState, roomId: null, listOnly: true, players: [] };
    };

    const pushConfig = () => {
      if (!this.socket || !this.socket.connected || !amHost()) return;
      this.socket.emit('party-config', {
        ftDurationSec: Number(ftDurSel?.value) || 180,
        parkourTimeSec: Number(pkDurSel?.value) || 150,
        fillBots: fillBotsChk ? Boolean(fillBotsChk.checked) : true
      });
    };
    if (ftDurSel) ftDurSel.addEventListener('change', pushConfig);
    if (pkDurSel) pkDurSel.addEventListener('change', pushConfig);
    if (fillBotsChk) fillBotsChk.addEventListener('change', pushConfig);

    document.getElementById('party-create-room-btn')?.addEventListener('click', () => {
      if (this.socket) this.socket.emit('party-lobby-join', { createNew: true });
    });
    document.getElementById('party-refresh-rooms-btn')?.addEventListener('click', () => {
      if (this.socket) this.socket.emit('party-lobby-join', { listOnly: true });
    });
    document.getElementById('party-leave-room-btn')?.addEventListener('click', () => {
      if (this.socket) this.socket.emit('party-lobby-leave');
    });
    document.getElementById('party-ready-btn')?.addEventListener('click', () => {
      const me = (lobbyState.players || []).find(p => p.id === getMyId());
      if (this.socket) this.socket.emit('party-ready-toggle', { ready: !me?.ready });
    });
    document.getElementById('party-start-btn')?.addEventListener('click', () => {
      if (this.socket) this.socket.emit('party-start-tourney');
    });
    if (inviteSendBtn) {
      inviteSendBtn.addEventListener('click', () => {
        const tid = inviteSel?.value;
        if (!tid) return this.showToast('🏝️ Hãy chọn 1 người bạn đang ở trên Đảo!', 2200);
        this.socket?.emit('game-invite-send', { gameType: 'party_random', roomId: lobbyState.roomId, targetId: tid });
      });
    }
    if (inviteAllBtn) {
      inviteAllBtn.addEventListener('click', () => {
        this.socket?.emit('game-invite-send', { gameType: 'party_random', roomId: lobbyState.roomId, targetId: 'ALL' });
      });
    }

    const leaveToIsland = () => {
      cleanupActivePartySubgame();
      if (lobbyModal) lobbyModal.style.display = 'none';
      if (rouletteModal) rouletteModal.style.display = 'none';
      if (resultModal) resultModal.style.display = 'none';
      this.switchRoom('island');
    };
    ['close-party-lobby-btn', 'party-back-island-btn', 'party-exit-btn'].forEach((id) => {
      document.getElementById(id)?.addEventListener('click', leaveToIsland);
    });
    document.getElementById('party-next-stage-btn')?.addEventListener('click', () => {
      this.socket?.emit('party-next-stage');
    });
    document.getElementById('party-replay-btn')?.addEventListener('click', () => {
      if (resultModal) resultModal.style.display = 'none';
      this._openPartyLobby();
    });
    if (ftEarlyBtn) {
      ftEarlyBtn.addEventListener('click', () => {
        this.socket?.emit('party-ft-finish-early');
      });
    }

    let lastPartyStageEndData = null;
    const refreshPartyStageHostUI = (hostId, hostName) => {
      if (hostId !== undefined) lobbyState.gameHostId = hostId;
      if (hostName !== undefined) lobbyState.gameHostName = hostName;
      const myId = getMyId();
      const isHostNow = !lobbyState.gameHostId || lobbyState.gameHostId === myId;
      if (isHostNow && this.currentRoom === 'party_random') {
        const sub = this._partyActiveStageGame;
        if (sub === 'bomb_arena' && this.bombGame) this.bombGame.isAiAuthority = true;
        if (sub === 'fishing_tournament' && this.fishingTourney) {
          this.fishingTourney.isAiAuthority = true;
          if (ftEarlyBtn) ftEarlyBtn.style.display = 'inline-flex';
        }
        if ((sub === 'raft_race' || sub === 'ski_race') && this.raftGame) this.raftGame.isAiAuthority = true;
      }
      if (resultModal && resultModal.style.display !== 'none') {
        const nextBtn = document.getElementById('party-next-stage-btn');
        if (nextBtn && nextBtn.style.display !== 'none') {
          const stIdx = ((lastPartyStageEndData?.stageIndex || 0) + 1);
          const totSt = lastPartyStageEndData?.totalStages || 3;
          nextBtn.disabled = !isHostNow;
          nextBtn.style.opacity = isHostNow ? '1' : '0.62';
          nextBtn.textContent = isHostNow
            ? `▶ Tiếp Tục Chặng ${stIdx + 1}/${totSt}`
            : `⏳ Chờ ${lobbyState.gameHostName || 'Chủ phòng'} sang Chặng ${stIdx + 1}...`;
        }
      }
    };
    this._refreshPartyHostUI = refreshPartyStageHostUI;

    this._onPartyLobbySync = (data) => {
      if (!data) return;
      lobbyState = { ...lobbyState, ...data, listOnly: Boolean(data.listOnly) };
      this._partyActiveRoomId = data.roomId || null;
      if (this.currentRoom === 'party_random' && lobbyModal && lobbyModal.style.display !== 'none') {
        renderLobbyUI();
      }
      refreshPartyStageHostUI(data.gameHostId, data.gameHostName);
    };

    this._onPartyTourneyStarted = (data) => {
      if (this.currentRoom !== 'party_random') return;
      tourneyState = data;
      this._partyTourneyState = data;
      cleanupActivePartySubgame();
      if (lobbyModal) lobbyModal.style.display = 'none';
      if (resultModal) resultModal.style.display = 'none';
      const grid = document.getElementById('party-roulette-grid');
      if (grid && Array.isArray(data.queue)) {
        grid.innerHTML = data.queue.map((q, idx) => `
          <div class="party-roulette-card" style="animation-delay:${idx * 0.22}s;">
            <span class="pr-stage-tag">CHẶNG ${idx + 1} / 3</span>
            <div class="pr-icon">${q.emoji || '🎮'}</div>
            <div class="pr-name">${this.escapeHTML(q.name)}</div>
            <div class="pr-rule">${this.escapeHTML(q.ruleText || '1 Ván • Đấu Đơn')}</div>
          </div>
        `).join('');
      }
      if (rouletteModal) rouletteModal.style.display = 'flex';
    };

    this._onPartyStageStarted = (data) => {
      if (this.currentRoom !== 'party_random' || !data || !data.stage) return;
      cleanupActivePartySubgame();
      if (lobbyModal) lobbyModal.style.display = 'none';
      if (rouletteModal) rouletteModal.style.display = 'none';
      if (resultModal) resultModal.style.display = 'none';

      const spec = data.stage;
      const stageIdx = data.stageIndex || 0;
      const myId = getMyId();
      const isHostNow = !data.gameHostId || data.gameHostId === myId;
      this._partyActiveStageGame = spec.gameType;
      if (this.world && typeof this.world.switchRoom === 'function') this.world.switchRoom(spec.gameType);
      this.applySceneDioramaMode(spec.gameType);
      const showRemoteHumanBodies = (spec.gameType === 'tower_parkour' || spec.gameType === 'fishing_tournament');
      this.remotePlayers.forEach((rp) => {
        if (rp.group) rp.group.visible = showRemoteHumanBodies;
      });

      if (stageBanner && stagePillText) {
        stageBanner.style.display = 'flex';
        stagePillText.textContent = `🎲 Chặng ${stageIdx + 1}/${data.totalStages || 3}: ${spec.emoji} ${spec.name} (1 Ván • Đấu Đơn)`;
      }

      if (spec.gameType === 'raft_race' || spec.gameType === 'ski_race') {
        this.raftLobbySlots = data.slots || {};
        const mySlot = Object.values(this.raftLobbySlots).find(s => s && s.socketId === myId);
        const myTeam = mySlot?.team || 'red';
        this.selectedRaftTeam = myTeam;
        this.selectedRaftRole = 'solo';
        this.raftRaceMode = 'solo';
        this.selectedRaftMap = spec.mapId || (spec.gameType === 'ski_race' ? 'aurora' : 'canyon');
        const humanCount = (data.humanTeams || []).length;
        if (this.raftGame) {
          this.raftGame.setVisible(true);
          this.raftGame.startRace(myTeam, 'solo', data.activeTeamIds || ['red', 'blue', 'yellow', 'green'], {
            mapId: this.selectedRaftMap,
            humanTeams: data.humanTeams || [myTeam],
            slots: this.raftLobbySlots,
            raceSeed: data.matchSeed,
            isAiAuthority: isHostNow,
            hasRemoteHumans: humanCount > 1,
            hasHumanPartner: false,
            partyMode: true,
            onPartyFinish: (rr) => {
              const myEntry = (rr?.standings || []).find(s => s.teamId === rr.myTeam) || {};
              this.socket?.emit('party-stage-submit', {
                stageIndex: stageIdx,
                finished: Boolean(myEntry.finished),
                finishTime: myEntry.finishTime || 0,
                progress: myEntry.progress || 1,
                standings: rr?.standings || []
              });
            }
          });
        }
      } else if (spec.gameType === 'tower_parkour') {
        if (this.myPlayer) {
          this.myPlayer.externalPhysics = true;
          this.myPlayer.group.visible = true;
        }
        const pkReplay = document.getElementById('parkour-replay-btn');
        if (pkReplay) pkReplay.style.display = 'none';
        if (this.parkourGame) {
          this.parkourGame.setVisible(true);
          if (this.myPlayer) {
            this.parkourGame.restart(this.myPlayer, {
              timeLimitSec: spec.durationSec || 150,
              onPartyFinish: (pkRes) => {
                this.socket?.emit('party-stage-submit', {
                  stageIndex: stageIdx,
                  finished: Boolean(pkRes.finished),
                  dnf: Boolean(pkRes.dnf),
                  finishTime: pkRes.finishTime || 0,
                  altitude: pkRes.altitude || 0,
                  stars: pkRes.stars || 0
                });
              }
            });
          }
          this.cameraFollowPlayer(true);
        }
      } else if (spec.gameType === 'fishing_tournament') {
        if (ftEarlyBtn) ftEarlyBtn.style.display = isHostNow ? 'inline-flex' : 'none';
        const standaloneFtTimeBtn = document.getElementById('ft-time-btn');
        if (standaloneFtTimeBtn) standaloneFtTimeBtn.style.display = 'none';
        const standaloneFtFinishBtn = document.getElementById('ft-finish-now-btn');
        if (standaloneFtFinishBtn) standaloneFtFinishBtn.style.display = 'none';
        if (this.myPlayer) {
          this.myPlayer.externalPhysics = false;
          this.myPlayer.group.visible = true;
        }
        const ftHud = document.getElementById('fishing-tourney-hud');
        if (ftHud) ftHud.style.display = 'flex';
        const ftResModal = document.getElementById('fishing-tourney-result-modal');
        if (ftResModal) ftResModal.style.display = 'none';
        const humans = (data.contestants || []).filter(c => !c.isAi);
        const humanPeers = humans.filter(c => c.id !== myId).map(c => ({ id: c.id, name: c.name }));
        const mySlotIndex = Math.max(0, humans.findIndex(c => c.id === myId));
        const aiCount = (data.contestants || []).filter(c => c.isAi).length;
        if (this.fishingTourney) {
          this.fishingTourney.setVisible(true);
          this.fishingTourney.prepareLobby(this.myPlayer);
          this.fishingTourney.onAiCatchAuthority = (bot, loot) => {
            if (this.socket && this.socket.connected) {
              this.socket.emit('ft-ai-catch', {
                botId: bot.id,
                botName: bot.name,
                catches: [...(bot.catches || [])],
                latestFish: loot
              });
            }
          };
          this.fishingTourney.resetTournament(this.myPlayer, spec.durationSec || 180, {
            humanPeers,
            aiCount: Math.min(3, aiCount),
            mySlotIndex,
            isAiAuthority: isHostNow
          });
          this.sendNetworkMove(true);
          this.updateTourneyCastBtn('IDLE');
          this.cameraFollowPlayer(true);
          this._onPartyFishingFinished = (standings) => {
            const meSt = (standings || []).find(s => s.isMe) || { grandTotal: 0, count: 0 };
            this.socket?.emit('party-stage-submit', {
              stageIndex: stageIdx,
              finished: true,
              score: meSt.grandTotal || 0,
              fishCount: meSt.count || 0
            });
          };
        }
      } else if (spec.gameType === 'bomb_arena') {
        const bPlayers = Array.isArray(data.bombPlayers) ? data.bombPlayers : [];
        const humanRoster = bPlayers.filter(bp => !bp.isAi).map(bp => ({
          id: bp.id,
          name: bp.name,
          team: null,
          color: bp.color
        }));
        const aiPartyIds = bPlayers.filter(bp => bp.isAi).map(bp => bp.id);
        const matchSize = data.matchSize || (bPlayers.length <= 4 ? 4 : 8);
        if (this.controls) {
          this.controls.minDistance = 14.0;
          this.controls.maxDistance = 42.0;
        }
        const bHud = document.getElementById('bomb-arena-hud');
        if (bHud) bHud.style.display = 'block';
        const roundPill = document.getElementById('bomb-round-pill');
        if (roundPill) roundPill.style.display = 'none';
        if (this.bombGame) {
          this.bombGame.setVisible(true);
          this.bombGame.startMatch(this.myPlayer, this.world, spec.mapId || 'random', {
            mode: 'solo',
            matchSize,
            mySocketId: myId,
            roster: humanRoster,
            matchSeed: data.matchSeed,
            isAiAuthority: isHostNow,
            hasRemoteHumans: humanRoster.length > 1
          });
          this.bombGame.snapArenaCamera(this.controls);
          this._onPartyBombFinished = (res) => {
            const standings = Array.isArray(res?.standings) ? res.standings : [];
            const mapped = [];
            let aiCursor = 0;
            for (const s of standings) {
              const isAlive = !s.eliminated && (Number(s.lives) || 0) > 0;
              if (s.isHuman) {
                mapped.push({
                  id: s.id,
                  name: s.name,
                  alive: isAlive,
                  kills: s.kills || 0,
                  survivedSec: res.survivedSec || 0,
                  placementRank: s.rank || 1
                });
              } else if (aiCursor < aiPartyIds.length) {
                mapped.push({
                  id: aiPartyIds[aiCursor++],
                  name: s.name,
                  alive: isAlive,
                  kills: s.kills || 0,
                  survivedSec: isAlive ? (res.survivedSec || 60) : 30,
                  placementRank: s.rank || 2
                });
              }
            }
            const myRow = mapped.find(r => r.id === myId) || mapped[0] || {};
            this.socket?.emit('party-stage-submit', {
              stageIndex: stageIdx,
              finished: true,
              matchEnded: true,
              alive: Boolean(myRow.alive),
              kills: myRow.kills || 0,
              survivedSec: myRow.survivedSec || 0,
              placementRank: myRow.placementRank || 1,
              bombStandings: mapped
            });
          };
        }
      }
    };

    this._onPartyStageEnded = (data) => {
      if (this.currentRoom !== 'party_random' || !data) return;
      lastPartyStageEndData = data;
      cleanupActivePartySubgame();

      const badgeEl = document.getElementById('party-res-badge');
      const titleEl = document.getElementById('party-res-title');
      const subEl = document.getElementById('party-res-sub');
      const stageListEl = document.getElementById('party-res-stage-list');
      const totalListEl = document.getElementById('party-res-total-list');
      const nextBtn = document.getElementById('party-next-stage-btn');
      const replayBtn = document.getElementById('party-replay-btn');

      const stIdx = (data.stageIndex || 0) + 1;
      const totSt = data.totalStages || 3;
      const isFinal = Boolean(data.isFinal);
      const spec = data.stage || {};
      const myId = getMyId();
      const isHostNow = !data.gameHostId || data.gameHostId === myId;

      if (badgeEl) {
        badgeEl.textContent = isFinal ? '👑 CHUNG KẾT ĐẠI HỘI 3 GAME NGẪU NHIÊN' : `🎲 KẾT QUẢ CHẶNG ${stIdx}/${totSt} • ${spec.emoji || ''} ${spec.name || ''}`;
      }
      const cum = Array.isArray(data.cumulativeStandings) ? data.cumulativeStandings : [];
      const champ = cum[0];
      if (titleEl) {
        titleEl.textContent = isFinal
          ? `🏆 VÔ ĐỊCH TOÀN GIẢI: ${champ ? champ.name : 'Nhà Vô Địch'} (${champ ? champ.totalPoints : 0}đ)!`
          : `📊 TỔNG KẾT CHẶNG ${stIdx}/${totSt}`;
      }
      if (subEl) {
        subEl.textContent = isFinal
          ? 'Hoàn thành 3 chặng thi đấu Đấu Đơn Ngẫu Nhiên!'
          : 'Nhất +5đ • Nhì +3đ • Ba +1đ • 2 hạng cuối / DNF: +0đ';
      }

      if (stageListEl) {
        const rows = Array.isArray(data.stageStandings) ? data.stageStandings : [];
        stageListEl.innerHTML = rows.map((r) => `
          <div class="bomb-lb-row rank-${r.rank <= 3 ? r.rank : 'other'} ${r.id === myId ? 'is-me' : ''}">
            <div class="bomb-lb-left">
              <span class="bomb-lb-rank">${medalFor(r.rank)}</span>
              <span class="bomb-lb-name">${this.escapeHTML(r.name)}${r.id === myId ? ' <strong>(Bạn)</strong>' : ''}</span>
            </div>
            <div class="bomb-lb-stats">
              <span style="color:#64748b;">${this.escapeHTML(r.metricText || '')}</span>
              <span class="party-pts-pill ${r.points <= 0 ? 'zero' : ''}">${r.points > 0 ? `+${r.points}đ` : '0đ'}</span>
            </div>
          </div>
        `).join('');
      }

      if (totalListEl) {
        totalListEl.innerHTML = cum.map((c) => `
          <div class="bomb-lb-row rank-${c.rank <= 3 ? c.rank : 'other'} ${c.id === myId ? 'is-me' : ''}">
            <div class="bomb-lb-left">
              <span class="bomb-lb-rank">${medalFor(c.rank)}</span>
              <span class="bomb-lb-name">${this.escapeHTML(c.name)}${c.id === myId ? ' <strong>(Bạn)</strong>' : ''}</span>
            </div>
            <div class="bomb-lb-stats">
              <span style="font-size:11px; color:#64748b;">🥇${c.wins || 0}</span>
              <span class="bomb-lb-pts"><strong>${c.totalPoints || 0}đ</strong></span>
            </div>
          </div>
        `).join('');
      }

      if (nextBtn) {
        if (isFinal) {
          nextBtn.style.display = 'none';
        } else {
          nextBtn.style.display = 'inline-flex';
          nextBtn.disabled = !isHostNow;
          nextBtn.style.opacity = isHostNow ? '1' : '0.62';
          nextBtn.textContent = isHostNow
            ? `▶ Tiếp Tục Chặng ${stIdx + 1}/${totSt}`
            : `⏳ Chờ ${data.gameHostName || 'Chủ phòng'} sang Chặng ${stIdx + 1}...`;
        }
      }
      if (replayBtn) {
        replayBtn.style.display = isFinal ? 'inline-flex' : 'none';
      }
      if (resultModal) resultModal.style.display = 'flex';
    };
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.game = new CozyGame();
  window.gameInstance = window.game;
  window.cozyGame = window.game;
});
