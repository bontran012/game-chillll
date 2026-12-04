import * as THREE from '/three/build/three.module.js';
import { CozyCharacter } from './character.js?v=7.1';
import { mergeStaticGroup, collectRefsIntoSet, disposeObjectTree } from './perf_utils.js';

// =========================================================================
// ĐẠI CHIẾN ĐẶT BOM 3D (COZY BOOM ARENA — DELUXE EDITION)
// - 3 Rich, Detailed 3D Scenic Worlds:
//   1. 🌸 Làng Anh Đào (Japanese Sakura Village, Pagodas, Koi Moat, Torii Bridge)
//   2. 🏜️ Thành Cổ Sa Mạc (Egyptian Oasis Citadel, Pyramids, Dunes, Tents, Flames)
//   3. ❄️ Pháo Đài Băng Giá (Arctic Aurora Citadel, Northern Lights, Cabins, Icebergs)
//   4. 🏘️ Thị Trấn Bến Cảng (Bright stylized Boom Town, Cobblestone Plaza, Wooden Crates & Sailboats)
// - Full Respawn & 3-Lives System (❤️❤️❤️ + 2.5s Respawn Beacon + 3s Invuln Halo)
// - Cross (+) Explosions, Chain Reactions, Water Bubbles, Clear Icon Power-Ups & Smart AI
// =========================================================================

export const BOMB_MAPS = {
  sakura: {
    id: 'sakura',
    name: '🌸 Làng Anh Đào',
    subtitle: 'Đình chùa Nhật Bản, hồ cá Koi & cầu gỗ • Cân bằng cổ điển',
    sky: 0xcbe8f6,
    fog: 0xfde8ef,
    fogDensity: 0.0068,
    hemiSky: 0xfff1f2,
    hemiGround: 0x86efac,
    hemiInt: 1.08,
    dirColor: 0xfff5e4,
    dirInt: 1.28,
    floorA: '#8ac95d',
    floorB: '#73b848',
    floorLine: '#5c9c37',
    borderColor: 0x8c1d18,
    outerWater: 0x22a6b3,
    hardWallColor: 0x6b7280,
    hardTopColor: 0x374151,
    softBoxColor: 0xb45309,
    softAccentColor: 0xf9a8d4,
    layoutType: 'classic',
    particleType: 'sakura'
  },
  desert: {
    id: 'desert',
    name: '🏜️ Thành Cổ Sa Mạc',
    subtitle: 'Kim tự tháp, ốc đảo xanh & đuốc lửa • Quảng trường mở rực nắng',
    sky: 0xfca564,
    fog: 0xfed7aa,
    fogDensity: 0.0062,
    hemiSky: 0xffedd5,
    hemiGround: 0xd97706,
    hemiInt: 1.12,
    dirColor: 0xffe4b5,
    dirInt: 1.42,
    floorA: '#edc082',
    floorB: '#dda663',
    floorLine: '#b87f3d',
    borderColor: 0x854d0e,
    outerWater: 0xd9a05b,
    hardWallColor: 0xb47b34,
    hardTopColor: 0xfacc15,
    softBoxColor: 0xc2410c,
    softAccentColor: 0xfde68a,
    layoutType: 'oasis',
    particleType: 'sand'
  },
  frost: {
    id: 'frost',
    name: '❄️ Pháo Đài Băng Giá',
    subtitle: 'Cực quang Bắc Cực, nhà gỗ tuyết & núi băng • Phục kích kịch tính',
    sky: 0x0f1d3a,
    fog: 0x1e3a5f,
    fogDensity: 0.0072,
    hemiSky: 0xbae6fd,
    hemiGround: 0x475569,
    hemiInt: 1.15,
    dirColor: 0xe0f2fe,
    dirInt: 1.28,
    floorA: '#e0f2fe',
    floorB: '#bae6fd',
    floorLine: '#7dd3fc',
    borderColor: 0x0369a1,
    outerWater: 0x082f49,
    hardWallColor: 0x38bdf8,
    hardTopColor: 0xe0f2fe,
    softBoxColor: 0xf8fafc,
    softAccentColor: 0x38bdf8,
    layoutType: 'fortress',
    particleType: 'snow'
  },
  harbor: {
    id: 'harbor',
    name: '🏘️ Thị Trấn Bến Cảng',
    subtitle: 'Phố cỏ xanh nhà mái ngói, gạch xếp màu sắc & cầu cảng biển nắng',
    sky: 0x8be2ff,
    fog: 0xdff6ff,
    fogDensity: 0.0018,
    hemiSky: 0xe6f7ff,
    hemiGround: 0x84cc16,
    hemiInt: 1.28,
    dirColor: 0xfff7dc,
    dirInt: 1.45,
    floorA: '#a8d655',
    floorB: '#8dc843',
    floorLine: '#6ea82d',
    borderColor: 0x3b7a24,
    outerWater: 0x72c64b,
    hardWallColor: 0xf8fafc,
    hardTopColor: 0xef4444,
    softBoxColor: 0xd9934a,
    softAccentColor: 0x9a5b25,
    layoutType: 'harbor',
    particleType: 'breeze'
  }
};

const COLS = 13;
const ROWS = 11;
const TILE = 1.65;
const MATCH_DURATION = 180; // 3 phút kịch tính với 3 mạng hồi sinh!
const STARTING_LIVES = 3;
const RESPAWN_DELAY = 2.4; // 2.4 giây hồi sinh kèm cột sáng bảo vệ

export class BombArenaGame {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;

    this.group = new THREE.Group();
    this.group.visible = false;
    this.scene.add(this.group);

    this.mapGroup = new THREE.Group();
    this.dynamicGroup = new THREE.Group();
    this.group.add(this.mapGroup);
    this.group.add(this.dynamicGroup);

    this.currentMapId = 'sakura';
    this.matchSeed = 123456;
    this.gameMode = 'solo'; // 'solo' | 'team'
    this.matchSize = 4;     // 2 | 4
    this.myTeam = 'red';    // 'red' | 'blue' (used in team mode)
    this.mySocketId = null;
    this._netSyncTimer = 0;
    this.isActive = false;
    this.phase = 'SETUP'; // SETUP | RUNNING | FINISHED
    this.timeLeft = MATCH_DURATION;
    this.animTime = 0;

    this.grid = [];
    this.softMeshes = new Map();
    this.bombs = [];
    this.explosions = [];
    this.powerups = [];
    this.particles = [];
    this.ambientParticles = [];
    this.ambientPoints = null;
    this.ambientPointsMeta = null;
    this.animatedProps = [];
    this.specialTiles = [];
    this.suddenDeathOrder = [];
    this.suddenDeathTimer = 0;
    this.suddenDeathAnnounced = false;
    this.suddenDeathWarning = null;
    this.fallingSuddenBlocks = [];
    this.rivals = [];
    this.playerState = null;

    this._iconSpriteCache = new Map();
    this._floorTexCache = new Map();

    this.onHUDUpdate = null;
    this.onMatchEnd = null;
    this.onToast = null;
    this.onAudio = null;
    this.onLocalStateSync = null;
    this.onLocalBombPlaced = null;
    this.onLocalAction = null;

    this.buildMap('sakura');
  }

  gridToWorld(gx, gz) {
    return {
      x: (gx - (COLS - 1) / 2) * TILE,
      z: (gz - (ROWS - 1) / 2) * TILE
    };
  }

  worldToGrid(x, z) {
    return {
      gx: Math.max(0, Math.min(COLS - 1, Math.round(x / TILE + (COLS - 1) / 2))),
      gz: Math.max(0, Math.min(ROWS - 1, Math.round(z / TILE + (ROWS - 1) / 2)))
    };
  }

  isInBounds(gx, gz) {
    return gx >= 0 && gx < COLS && gz >= 0 && gz < ROWS;
  }

  // =========================================================================
  // PROCEDURAL TEXTURES & FLOATING ICON SPRITES (RICH VISUAL DETAIL!)
  // =========================================================================
  getTileTexture(baseColor, lineColor, style) {
    const key = `${baseColor}_${lineColor}_${style}`;
    if (this._floorTexCache.has(key)) return this._floorTexCache.get(key);

    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 128, 128);

    // Subtle bevel border
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, 122, 122);

    if (style === 'sakura') {
      // Soft grass blades & cobblestone dots
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(8, 8, 112, 14);
      ctx.fillStyle = 'rgba(34,85,20,0.12)';
      for (let i = 0; i < 8; i++) {
        ctx.fillRect(14 + (i * 15) % 98, 22 + ((i * 29) % 86), 5, 10);
      }
    } else if (style === 'harbor') {
      // Boom Town crisp beveled grass checkerboard tile
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(6, 6, 116, 10);
      ctx.fillStyle = 'rgba(54,83,20,0.10)';
      ctx.fillRect(6, 112, 116, 10);
    } else if (style === 'harbor_road_plain' || style === 'harbor_road_dash' || style === 'harbor_road_zebra') {
      ctx.fillStyle = '#b4b9c0';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#9aa0a8';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, 124, 124);
      if (style === 'harbor_road_dash') {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(58, 14, 12, 40);
        ctx.fillRect(58, 74, 12, 40);
      } else if (style === 'harbor_road_zebra') {
        ctx.fillStyle = '#f8fafc';
        for (let sx = 12; sx <= 98; sx += 28) {
          ctx.fillRect(sx, 22, 18, 84);
        }
      }
    } else if (style === 'desert') {
      // Carved sandstone masonry lines + desert speckles
      ctx.strokeStyle = 'rgba(120,62,15,0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 64); ctx.lineTo(128, 64);
      ctx.moveTo(64, 0); ctx.lineTo(64, 64);
      ctx.moveTo(32, 64); ctx.lineTo(32, 128);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,244,214,0.18)';
      ctx.fillRect(8, 8, 50, 12);
    } else {
      // Frosted crystal ice diagonal sheen + tiny snowflake star
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(16, 112); ctx.lineTo(112, 16);
      ctx.moveTo(46, 112); ctx.lineTo(112, 46);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(14,116,144,0.20)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(64, 42); ctx.lineTo(64, 86);
      ctx.moveTo(42, 64); ctx.lineTo(86, 64);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this._floorTexCache.set(key, tex);
    return tex;
  }

  getIconSpriteMaterial(emoji, bgHex) {
    const key = `${emoji}_${bgHex}`;
    if (this._iconSpriteCache.has(key)) return this._iconSpriteCache.get(key);

    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.beginPath();
    ctx.arc(64, 64, 54, 0, Math.PI * 2);
    ctx.fillStyle = bgHex;
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.font = '64px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 64, 68);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
    mat._isSharedIconMat = true;
    this._iconSpriteCache.set(key, mat);
    return mat;
  }

  // =========================================================================
  // 1. BUILD LUSH, DETAILED 3D ARENA FOR EACH OF THE 3 MAPS
  // =========================================================================
  clearGroup(grp) {
    const keepSet = new Set();
    if (this._floorTexCache) {
      for (const tex of this._floorTexCache.values()) {
        if (tex) keepSet.add(tex);
      }
    }
    if (this._iconSpriteCache) {
      for (const mat of this._iconSpriteCache.values()) {
        if (mat) {
          keepSet.add(mat);
          if (mat.map) keepSet.add(mat.map);
        }
      }
    }
    disposeObjectTree(grp, keepSet);
  }

  seededUnit(gx, gz, salt = 0) {
    let h = Math.imul((this.matchSeed || 123456) ^ Math.imul(gx + 17, 374761393) ^ Math.imul(gz + 31, 668265263) ^ Math.imul(salt + 13, 2147483647), 1274126177);
    h = (h ^ (h >>> 16)) >>> 0;
    return (h % 100000) / 100000;
  }

  buildMap(mapId = 'sakura', matchSeed = null) {
    if (typeof matchSeed === 'number' && !Number.isNaN(matchSeed)) {
      this.matchSeed = matchSeed;
    }
    const cfg = BOMB_MAPS[mapId] || BOMB_MAPS.sakura;
    this.currentMapId = cfg.id;

    this.clearGroup(this.mapGroup);
    this.clearGroup(this.dynamicGroup);
    this.softMeshes.clear();
    this.bombs = [];
    this.explosions = [];
    this.powerups = [];
    this.particles = [];
    this.ambientParticles = [];
    this.ambientPoints = null;
    this.ambientPointsMeta = null;
    this.animatedProps = [];
    this.specialTiles = [];
    this.suddenDeathOrder = [];
    this.suddenDeathTimer = 0;
    this.suddenDeathAnnounced = false;
    this.suddenDeathWarning = null;
    this.fallingSuddenBlocks = [];
    this.rivals = [];

    const arenaW = COLS * TILE;
    const arenaH = ROWS * TILE;

    // 1A. Outer World Terrain / Water Moat Plane
    const outerPlane = new THREE.Mesh(
      new THREE.CircleGeometry(95, 56),
      new THREE.MeshStandardMaterial({
        color: cfg.outerWater,
        roughness: (cfg.id === 'desert' || cfg.id === 'harbor') ? 0.90 : 0.28,
        metalness: cfg.id === 'frost' ? 0.18 : 0.04
      })
    );
    outerPlane.rotation.x = -Math.PI / 2;
    outerPlane.position.y = -0.45;
    outerPlane.receiveShadow = true;
    this.mapGroup.add(outerPlane);

    // 1B. Ornate Multi-Tiered Arena Foundation & Perimeter Curbs
    const baseMesh = new THREE.Mesh(
      new THREE.BoxGeometry(arenaW + 2.0, 0.72, arenaH + 2.0),
      new THREE.MeshStandardMaterial({ color: cfg.id === 'harbor' ? 0x3f7d20 : cfg.borderColor, roughness: 0.78 })
    );
    baseMesh.position.y = -0.36;
    baseMesh.receiveShadow = true;
    this.mapGroup.add(baseMesh);

    const isHarbor = cfg.id === 'harbor';
    const trimMat = new THREE.MeshStandardMaterial({ color: isHarbor ? 0x925b2d : cfg.hardTopColor, roughness: 0.58 });
    const wallMat = new THREE.MeshStandardMaterial({ color: cfg.borderColor, roughness: 0.72 });
    const borderH = isHarbor ? 0.40 : 0.92;
    const borderThick = isHarbor ? 0.56 : 0.75;

    const northWall = new THREE.Mesh(new THREE.BoxGeometry(arenaW + borderThick * 2, borderH, borderThick), wallMat);
    northWall.position.set(0, borderH / 2 - 0.04, -(arenaH / 2 + borderThick / 2));
    const southWall = northWall.clone();
    southWall.position.z = arenaH / 2 + borderThick / 2;
    const westWall = new THREE.Mesh(new THREE.BoxGeometry(borderThick, borderH, arenaH), wallMat);
    westWall.position.set(-(arenaW / 2 + borderThick / 2), borderH / 2 - 0.04, 0);
    const eastWall = westWall.clone();
    eastWall.position.x = arenaW / 2 + borderThick / 2;
    [northWall, southWall, westWall, eastWall].forEach(w => { w.castShadow = true; w.receiveShadow = true; this.mapGroup.add(w); });

    // Ornate Corner Posts / Picket Railings along Harbor Curb
    const cxEdge = arenaW / 2 + borderThick / 2;
    const czEdge = arenaH / 2 + borderThick / 2;
    [[-cxEdge, -czEdge], [cxEdge, -czEdge], [-cxEdge, czEdge], [cxEdge, czEdge]].forEach(([px, pz], ci) => {
      const tower = new THREE.Group();
      tower.position.set(px, 0, pz);
      if (isHarbor) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 0.76), trimMat);
        post.position.y = 0.36;
        post.castShadow = true;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.84), new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.55 }));
        cap.position.y = 0.76;
        tower.add(post, cap);
      } else {
        const col = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.55, 1.15), wallMat);
        col.position.y = 0.75;
        col.castShadow = true;
        tower.add(col);

        if (cfg.id === 'sakura') {
          const roof = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.75, 4), trimMat);
          roof.rotation.y = Math.PI / 4;
          roof.position.y = 1.9;
          const glow = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
          glow.position.y = 1.48;
          tower.add(roof, glow);
        } else if (cfg.id === 'desert') {
          const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.32, 0.35, 8), trimMat);
          bowl.position.y = 1.65;
          const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
          flame.position.y = 2.10;
          tower.add(bowl, flame);
          this.animatedProps.push({ type: 'flame', mesh: flame, phase: ci * 1.3 });
        } else {
          const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshBasicMaterial({ color: 0x7dd3fc }));
          spire.scale.set(0.8, 1.5, 0.8);
          spire.position.y = 2.1;
          tower.add(spire);
          this.animatedProps.push({ type: 'float', mesh: spire, baseY: 2.1, phase: ci * 1.1 });
        }
      }
      this.mapGroup.add(tower);
    });

    if (isHarbor) {
      // Warm wooden picket fence segments along North & South town curbs (BnB M Harbor style!)
      const fenceWood = new THREE.MeshStandardMaterial({ color: 0xb67b46, roughness: 0.78 });
      const fenceCap = new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.68 });
      for (let fx = -9.6; fx <= 9.6; fx += 1.6) {
        [-czEdge - 0.14, czEdge + 0.14].forEach((fz) => {
          const picket = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.16), fenceWood);
          picket.position.set(fx, 0.38, fz);
          picket.castShadow = true;
          const tip = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.22, 4), fenceCap);
          tip.rotation.y = Math.PI / 4;
          tip.position.set(fx, 0.84, fz);
          this.mapGroup.add(picket, tip);
        });
      }
      const nRail = new THREE.Mesh(new THREE.BoxGeometry(arenaW, 0.12, 0.10), fenceCap);
      nRail.position.set(0, 0.50, -czEdge - 0.14);
      const sRail = nRail.clone();
      sRail.position.z = czEdge + 0.14;
      this.mapGroup.add(nRail, sRail);
    } else {
      for (let gx = -5; gx <= 5; gx += 2) {
        const bx = gx * TILE;
        [-czEdge, czEdge].forEach(bz => {
          const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.35, 0.85), trimMat);
          merlon.position.set(bx, borderH + 0.12, bz);
          this.mapGroup.add(merlon);
        });
      }
    }

    // 1C. Textured Checkerboard Floor Tiles
    const texA = this.getTileTexture(cfg.floorA, cfg.floorLine, cfg.id);
    const texB = this.getTileTexture(cfg.floorB, cfg.floorLine, cfg.id);
    const floorMatA = new THREE.MeshStandardMaterial({ map: texA, roughness: cfg.id === 'frost' ? 0.35 : 0.82 });
    const floorMatB = new THREE.MeshStandardMaterial({ map: texB, roughness: cfg.id === 'frost' ? 0.35 : 0.82 });
    const pathColor = cfg.id === 'sakura' ? 0xe7e5e4 : cfg.id === 'desert' ? 0xfde68a : 0x7dd3fc;
    const floorMatPath = new THREE.MeshStandardMaterial({
      color: pathColor,
      roughness: cfg.id === 'frost' ? 0.16 : 0.68,
      metalness: cfg.id === 'frost' ? 0.12 : 0.02
    });
    const harborRoadPlainMat = isHarbor ? new THREE.MeshStandardMaterial({ map: this.getTileTexture('#b4b9c0', '#9aa0a8', 'harbor_road_plain'), roughness: 0.78 }) : null;
    const harborRoadDashMat = isHarbor ? new THREE.MeshStandardMaterial({ map: this.getTileTexture('#b4b9c0', '#9aa0a8', 'harbor_road_dash'), roughness: 0.78 }) : null;
    const harborRoadZebraMat = isHarbor ? new THREE.MeshStandardMaterial({ map: this.getTileTexture('#b4b9c0', '#9aa0a8', 'harbor_road_zebra'), roughness: 0.78 }) : null;
    const tileGeo = new THREE.BoxGeometry(TILE - 0.02, 0.10, TILE - 0.02);

    const isPathTile = (gx, gz) => {
      if (cfg.id === 'harbor') return gx >= 3 && gx <= 5; // 3-tile wide Boom Town vertical asphalt street!
      if (cfg.id === 'sakura') return gx === 6 || gz === 5; // Clean town cross-road!
      if (cfg.id === 'desert') return Math.abs(gx - 6) + Math.abs(gz - 5) <= 2 || (gx === 6 && gz >= 2 && gz <= 8) || (gz === 5 && gx >= 2 && gx <= 10); // Grand Oasis Plaza!
      return gz === 2 || gz === 8 || gx === 3 || gx === 9; // Frozen skating avenue loop!
    };

    for (let gz = 0; gz < ROWS; gz++) {
      for (let gx = 0; gx < COLS; gx++) {
        const { x, z } = this.gridToWorld(gx, gz);
        let mat;
        if (isHarbor && isPathTile(gx, gz)) {
          if (gz === 1 || gz === 9) mat = harborRoadZebraMat;
          else if (gx === 4) mat = harborRoadDashMat;
          else mat = harborRoadPlainMat;
        } else {
          mat = isPathTile(gx, gz) ? floorMatPath : ((gx + gz) % 2 === 0 ? floorMatA : floorMatB);
        }
        const tile = new THREE.Mesh(tileGeo, mat);
        tile.position.set(x, -0.04, z);
        tile.receiveShadow = true;
        this.mapGroup.add(tile);
      }
    }

    // 1D. Generate 4 Completely Distinct Map Layouts!
    this.grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    const isSpawnSafe = (gx, gz) =>
      (gx <= 1 && gz <= 1) ||
      (gx >= COLS - 2 && gz <= 1) ||
      (gx <= 1 && gz >= ROWS - 2) ||
      (gx >= COLS - 2 && gz >= ROWS - 2) ||
      (gx === 6 && (gz <= 1 || gz >= ROWS - 2)) ||
      (gz === 5 && (gx <= 1 || gx >= COLS - 2));

    // Distinct handcrafted hard-wall architectural patterns per map (NOT a uniform chessboard!)
    const isHardTile = (gx, gz) => {
      if (cfg.id !== 'harbor' && gx === 6 && gz === 5) return true; // Iconic Centerpiece Landmark!
      if (cfg.id === 'sakura') {
        // Cozy Japanese Village: 4 symmetric house/tree garden blocks + open central cross-avenue!
        const gardenHard = [
          [2, 2], [4, 2], [8, 2], [10, 2],
          [2, 4], [4, 4], [8, 4], [10, 4],
          [2, 6], [4, 6], [8, 6], [10, 6],
          [2, 8], [4, 8], [8, 8], [10, 8]
        ];
        return gardenHard.some(([hx, hz]) => hx === gx && hz === gz);
      } else if (cfg.id === 'desert') {
        // Desert Oasis Arena: wide open sandy square in center, twin pillars & palm oasis flanks!
        const oasisHard = [
          [3, 1], [9, 1], [6, 1],
          [1, 3], [4, 3], [8, 3], [11, 3],
          [2, 5], [10, 5],
          [1, 7], [4, 7], [8, 7], [11, 7],
          [3, 9], [9, 9], [6, 9]
        ];
        return oasisHard.some(([hx, hz]) => hx === gx && hz === gz);
      } else if (cfg.id === 'harbor') {
        // BnB M Town & Harbor: Roadside wood dividers + crosswalk traffic cones + mini houses!
        const harborHard = [
          [2, 3], [2, 4], [2, 6], [2, 7],
          [6, 3], [6, 4], [6, 6], [6, 7],
          [4, 1], [4, 9],
          [0, 3], [0, 7],
          [8, 2], [8, 5], [8, 8],
          [10, 4], [10, 6]
        ];
        return harborHard.some(([hx, hz]) => hx === gx && hz === gz);
      } else {
        // Frost Christmas Village: 4 corner igloo/pine fortresses + wide glowing ice-rink loop!
        const frostHard = [
          [2, 1], [5, 1], [7, 1], [10, 1],
          [1, 4], [4, 4], [8, 4], [11, 4],
          [1, 6], [4, 6], [8, 6], [11, 6],
          [2, 9], [5, 9], [7, 9], [10, 9]
        ];
        return frostHard.some(([hx, hz]) => hx === gx && hz === gz);
      }
    };

    // Reserve interactive special tiles (Teleport Pads / Speed Boost Pads) so no block spawns on top!
    this.specialTiles = [];
    const reservedSpecial = new Set();
    const addSpecialTile = (st) => {
      this.specialTiles.push(st);
      reservedSpecial.add(`${st.gx},${st.gz}`);
    };
    if (cfg.id === 'sakura') {
      addSpecialTile({ type: 'teleport', gx: 3, gz: 5, targetGx: 9, targetGz: 5, color: 0xf472b6 });
      addSpecialTile({ type: 'teleport', gx: 9, gz: 5, targetGx: 3, targetGz: 5, color: 0xf472b6 });
    } else if (cfg.id === 'harbor') {
      addSpecialTile({ type: 'teleport', gx: 1, gz: 5, targetGx: 11, targetGz: 5, color: 0x38bdf8 });
      addSpecialTile({ type: 'teleport', gx: 11, gz: 5, targetGx: 1, targetGz: 5, color: 0x38bdf8 });
    } else if (cfg.id === 'desert') {
      [[6, 2], [6, 8], [2, 4], [10, 6]].forEach(([bx, bz]) => {
        addSpecialTile({ type: 'boost', gx: bx, gz: bz, color: 0xfacc15 });
      });
    }

    for (let gz = 0; gz < ROWS; gz++) {
      for (let gx = 0; gx < COLS; gx++) {
        if (isSpawnSafe(gx, gz) || reservedSpecial.has(`${gx},${gz}`)) {
          this.grid[gz][gx] = 0;
          continue;
        }
        if (isHardTile(gx, gz)) {
          this.grid[gz][gx] = 1;
          if (cfg.id !== 'harbor' && gx === 6 && gz === 5) {
            this.spawnCenterLandmark(gx, gz, cfg);
          } else {
            this.spawnHardWallMesh(gx, gz, cfg);
          }
        } else {
          // Keep central asphalt road cleaner on harbor; denser colorful blocks on town & harbor flanks!
          const softChance = (cfg.id === 'harbor' && isPathTile(gx, gz))
            ? 0.16
            : (cfg.id === 'harbor' ? 0.50 : (isPathTile(gx, gz) ? 0.26 : 0.46));
          if (this.seededUnit(gx, gz, 1) < softChance) {
            this.grid[gz][gx] = 2;
            this.spawnSoftBlockMesh(gx, gz, cfg);
          }
        }
      }
    }

    // Build glowing 3D visual pads for Teleport / Speed Boost tiles!
    for (const st of this.specialTiles) {
      const { x, z } = this.gridToWorld(st.gx, st.gz);
      const pad = new THREE.Group();
      pad.position.set(x, 0.05, z);
      const outerRing = new THREE.Mesh(
        new THREE.RingGeometry(0.46, 0.66, 24),
        new THREE.MeshBasicMaterial({ color: st.color, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
      );
      outerRing.rotation.x = -Math.PI / 2;
      const innerDisc = new THREE.Mesh(
        new THREE.CircleGeometry(0.42, 20),
        new THREE.MeshBasicMaterial({ color: st.color, transparent: true, opacity: 0.34, side: THREE.DoubleSide })
      );
      innerDisc.rotation.x = -Math.PI / 2;
      const iconSprite = new THREE.Sprite(this.getIconSpriteMaterial(st.type === 'teleport' ? '🌀' : '⚡', st.type === 'teleport' ? '#db2777' : '#d97706'));
      iconSprite.scale.set(0.68, 0.68, 1);
      iconSprite.position.y = 0.56;
      pad.add(outerRing, innerDisc, iconSprite);
      this.mapGroup.add(pad);
      this.animatedProps.push({ type: 'spin', mesh: outerRing, phase: st.gx });
    }

    // Prepare Sudden Death inward spiral order covering the arena down to a central 3x3 final showdown
    this.suddenDeathOrder = [];
    this.suddenDeathTimer = 0;
    this.suddenDeathAnnounced = false;
    this.suddenDeathWarning = null;
    this.fallingSuddenBlocks = [];
    const maxRings = Math.min(Math.floor(COLS / 2) - 1, Math.floor(ROWS / 2) - 1);
    for (let ring = 0; ring < maxRings; ring++) {
      const minX = ring, maxX = COLS - 1 - ring;
      const minZ = ring, maxZ = ROWS - 1 - ring;
      for (let gx = minX; gx <= maxX; gx++) this.suddenDeathOrder.push({ gx, gz: minZ });
      for (let gz = minZ + 1; gz <= maxZ; gz++) this.suddenDeathOrder.push({ gx: maxX, gz });
      for (let gx = maxX - 1; gx >= minX; gx--) this.suddenDeathOrder.push({ gx, gz: maxZ });
      for (let gz = maxZ - 1; gz >= minZ + 1; gz--) this.suddenDeathOrder.push({ gx: minX, gz });
    }

    // 1E. Build Rich Lush Surrounding 3D Worlds!
    this.buildOuterScenery(cfg, arenaW, arenaH);
    this.buildAmbientParticles(cfg);

    const skipSet = new Set();
    if (this.ambientPoints) skipSet.add(this.ambientPoints);
    collectRefsIntoSet(this.animatedProps, skipSet);
    collectRefsIntoSet(this.ambientParticles, skipSet);
    mergeStaticGroup(this.mapGroup, { skipSet });
  }

  // Iconic Centerpiece Landmark right in the heart of each map (gx=6, gz=5)
  spawnCenterLandmark(gx, gz, cfg) {
    const { x, z } = this.gridToWorld(gx, gz);
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    if (cfg.id === 'sakura') {
      // Ornate Red-Gold Mini Japanese Shrine Pavilion!
      const base = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.92, 0.28, TILE * 0.92), new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.8 }));
      base.position.y = 0.14;
      const body = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.64, 0.72, TILE * 0.64), new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.35 }));
      body.position.y = 0.64;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(TILE * 0.76, 0.64, 4), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 }));
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 1.32;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
      orb.position.y = 1.72;
      g.add(base, body, roof, orb);
    } else if (cfg.id === 'desert') {
      // Glowing Golden Pharaoh Mini-Pyramid with floating emerald sun-crystal!
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.92, 0.24, TILE * 0.92), new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.35 }));
      plinth.position.y = 0.12;
      const pyr = new THREE.Mesh(new THREE.ConeGeometry(TILE * 0.62, 1.35, 4), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45, metalness: 0.25 }));
      pyr.rotation.y = Math.PI / 4;
      pyr.position.y = 0.90;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), new THREE.MeshBasicMaterial({ color: 0x2dd4bf }));
      gem.position.y = 1.85;
      g.add(plinth, pyr, gem);
      this.animatedProps.push({ type: 'float', mesh: gem, baseY: 1.85, phase: 0 });
    } else if (cfg.id === 'harbor') {
      // Clean Harbor Town Fountain Pedestal (light stone basin + aqua water + small finial)
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.58 });
      const capMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.55 });
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(TILE * 0.48, TILE * 0.52, 0.34, 16), stoneMat);
      basin.position.y = 0.17;
      basin.castShadow = true;
      const water = new THREE.Mesh(new THREE.CylinderGeometry(TILE * 0.40, TILE * 0.40, 0.08, 16), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15 }));
      water.position.y = 0.35;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.72, 12), capMat);
      col.position.y = 0.72;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.20, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 }));
      orb.position.y = 1.18;
      g.add(basin, water, col, orb);
      this.animatedProps.push({ type: 'float', mesh: orb, baseY: 1.18, phase: 0.4 });
    } else {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.52, 8), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 }));
      trunk.position.y = 0.26;
      const greenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.78, flatShading: true });
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.95, 8), greenMat);
      c1.position.y = 0.88;
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.82, 8), greenMat);
      c2.position.y = 1.44;
      const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.62, 8), greenMat);
      c3.position.y = 1.94;
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
      star.position.y = 2.38;
      g.add(trunk, c1, c2, c3, star);
      const orbColors = [0xef4444, 0xfacc15, 0x38bdf8, 0xf472b6];
      [[0.46, 0.78, 0.25], [-0.42, 0.82, 0.30], [0.10, 0.80, -0.48], [0.34, 1.32, -0.22], [-0.32, 1.36, 0.22], [0, 1.75, 0.24]].forEach(([ox, oy, oz], idx) => {
        const bauble = new THREE.Mesh(new THREE.SphereGeometry(0.10, 7, 7), new THREE.MeshBasicMaterial({ color: orbColors[idx % orbColors.length] }));
        bauble.position.set(ox, oy, oz);
        g.add(bauble);
      });
      this.animatedProps.push({ type: 'float', mesh: star, baseY: 2.38, phase: 0.8 });
    }

    this.mapGroup.add(g);
  }

  // 3 Distinct Hard Obstacle Models per Map (Varied Houses, Trees, Igloos, Cacti, Lanterns!)
  spawnHardWallMesh(gx, gz, cfg) {
    const { x, z } = this.gridToWorld(gx, gz);
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const variant = (gx * 3 + gz * 5) % 3;

    if (cfg.id === 'sakura') {
      if (variant === 0) {
        // Cozy Traditional Japanese Red-Roof Cottage!
        const wall = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.78, 0.78, TILE * 0.78), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 }));
        wall.position.y = 0.39;
        wall.castShadow = true;
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.08), new THREE.MeshStandardMaterial({ color: 0x78350f }));
        door.position.set(0, 0.26, TILE * 0.39);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(TILE * 0.68, 0.56, 4), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 }));
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 1.06;
        roof.castShadow = true;
        g.add(wall, door, roof);
      } else if (variant === 1) {
        // Lush Blooming Pink Sakura Tree right inside the garden!
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.78, 7), new THREE.MeshStandardMaterial({ color: 0x6b3f1d, roughness: 0.9 }));
        trunk.position.y = 0.39;
        const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 1), new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.75, flatShading: true }));
        c1.position.y = 1.08;
        c1.castShadow = true;
        const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 1), new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.75, flatShading: true }));
        c2.position.set(0.28, 0.92, 0.22);
        g.add(trunk, c1, c2);
      } else {
        // Warm Glowing Japanese Toro Stone Lantern!
        const bodyMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 });
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.74, 0.24, TILE * 0.74), bodyMat);
        plinth.position.y = 0.12;
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.42), bodyMat);
        shaft.position.y = 0.50;
        const core = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.30, 0.38), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
        core.position.y = 0.90;
        const eaves = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.40, 4), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }));
        eaves.rotation.y = Math.PI / 4;
        eaves.position.y = 1.24;
        g.add(plinth, shaft, core, eaves);
      }
    } else if (cfg.id === 'desert') {
      if (variant === 0) {
        // Lush Oasis Palm Tree with vivid green fronds!
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.20, 1.05, 7), new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 }));
        trunk.position.y = 0.52;
        g.add(trunk);
        const frondMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.72 });
        for (let f = 0; f < 5; f++) {
          const a = (f / 5) * Math.PI * 2;
          const fr = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.82), frondMat);
          fr.position.set(Math.cos(a) * 0.34, 1.06, Math.sin(a) * 0.34);
          fr.rotation.y = -a + Math.PI / 2;
          fr.rotation.x = 0.38;
          g.add(fr);
        }
      } else if (variant === 1) {
        // Tall Green Desert Cactus with bright red flower on top!
        const cacMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
        const mainC = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 1.18, 8), cacMat);
        mainC.position.y = 0.59;
        mainC.castShadow = true;
        const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.52, 7), cacMat);
        armL.position.set(-0.30, 0.72, 0);
        armL.rotation.z = 0.45;
        const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.46, 7), cacMat);
        armR.position.set(0.28, 0.58, 0);
        armR.rotation.z = -0.45;
        const flower = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 7), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
        flower.position.y = 1.24;
        g.add(mainC, armL, armR, flower);
      } else {
        // Ornate Egyptian Obelisk with turquoise lapis & gold crown!
        const sandMat = new THREE.MeshStandardMaterial({ color: 0xb47b34, roughness: 0.78 });
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.84, 0.26, TILE * 0.84), sandMat);
        plinth.position.y = 0.13;
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.64, 0.78, TILE * 0.64), sandMat);
        pillar.position.y = 0.64;
        const lapis = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.68, 0.14, TILE * 0.68), new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.3 }));
        lapis.position.y = 0.76;
        const goldCap = new THREE.Mesh(new THREE.ConeGeometry(TILE * 0.48, 0.40, 4), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.4, roughness: 0.35 }));
        goldCap.rotation.y = Math.PI / 4;
        goldCap.position.y = 1.22;
        g.add(plinth, pillar, lapis, goldCap);
      }
    } else if (cfg.id === 'harbor') {
      // BnB M Town & Harbor Obstacles by exact street position!
      if (gx === 2 || gx === 6) {
        // Roadside low warm-brown wooden picket divider on a raised stone curb (matches full tile footprint!)
        const curbMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.75 });
        const woodMat = new THREE.MeshStandardMaterial({ color: 0xc28a4f, roughness: 0.72 });
        const trimWood = new THREE.MeshStandardMaterial({ color: 0x8c5523, roughness: 0.78 });
        const curb = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.78, 0.16, TILE * 0.86), curbMat);
        curb.position.y = 0.08;
        curb.receiveShadow = true;
        const post = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.42, 0.78, TILE * 0.78), woodMat);
        post.position.y = 0.52;
        post.castShadow = true;
        const topBar = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.50, 0.14, TILE * 0.84), trimWood);
        topBar.position.y = 0.90;
        topBar.castShadow = true;
        g.add(curb, post, topBar);
      } else if (gx === 4 && (gz === 1 || gz === 9)) {
        // Red & white striped Traffic Cone on a clear warning pad!
        const pad = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.76, 0.10, TILE * 0.76), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 }));
        pad.position.y = 0.05;
        const base = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.68, 0.16, TILE * 0.68), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 }));
        base.position.y = 0.16;
        base.castShadow = true;
        const coneRed = new THREE.Mesh(new THREE.ConeGeometry(TILE * 0.34, 1.02, 16), new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 }));
        coneRed.position.y = 0.72;
        coneRed.castShadow = true;
        const stripe = new THREE.Mesh(new THREE.CylinderGeometry(TILE * 0.19, TILE * 0.25, 0.26, 16), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
        stripe.position.y = 0.72;
        g.add(pad, base, coneRed, stripe);
      } else if (gx === 8 && gz === 5) {
        // Shiny Town Silver Trash Bin on a stone pad!
        const pad = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.76, 0.12, TILE * 0.76), new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7 }));
        pad.position.y = 0.06;
        const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.45 });
        const darkMetal = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.35 });
        const body = new THREE.Mesh(new THREE.CylinderGeometry(TILE * 0.36, TILE * 0.32, 0.86, 16), metalMat);
        body.position.y = 0.50;
        body.castShadow = true;
        const lid = new THREE.Mesh(new THREE.SphereGeometry(TILE * 0.36, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), darkMetal);
        lid.position.y = 0.92;
        const knob = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.10, 0.14), darkMetal);
        knob.position.y = 1.16;
        g.add(pad, body, lid, knob);
      } else {
        // Signature Boom Town 1x1 Mini Cottage (White stucco walls + steep Red/Blue gable roof + white trim + arched window!)
        const roofHex = (((gx >> 1) + (gz >> 1)) % 2 === 0) ? 0xef4444 : 0x2563eb;
        const wall = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.80, 0.84, TILE * 0.78), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 }));
        wall.position.y = 0.42;
        wall.castShadow = true;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(TILE * 0.68, 0.72, 4), new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.5 }));
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 1.18;
        roof.castShadow = true;
        const trim = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.88, 0.10, TILE * 0.86), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }));
        trim.position.y = 0.85;
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.54, 0.09), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }));
        door.position.set(0, 0.28, TILE * 0.39);
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.06), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
        frame.position.set(0, 0.31, TILE * 0.38);
        g.add(wall, roof, trim, frame, door);
      }
    } else {
      if (variant === 0) {
        // Cozy Snow Igloo Dome with warm glowing doorway!
        const igloo = new THREE.Mesh(new THREE.SphereGeometry(TILE * 0.44, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 }));
        igloo.castShadow = true;
        const doorGlow = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.24), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
        doorGlow.position.set(0, 0.20, TILE * 0.38);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.08, 6, 12, Math.PI), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4 }));
        rim.position.set(0, 0.20, TILE * 0.44);
        g.add(igloo, doorGlow, rim);
      } else if (variant === 1) {
        // Deep-Green Snow-Frosted Pine Tree (pops vividly against icy floor!)
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.20, 0.38, 7), new THREE.MeshStandardMaterial({ color: 0x78350f }));
        trunk.position.y = 0.19;
        const pineMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.8, flatShading: true });
        const p1 = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.78, 7), pineMat);
        p1.position.y = 0.68;
        p1.castShadow = true;
        const p2 = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.64, 7), pineMat);
        p2.position.y = 1.12;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.36, 7), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 }));
        cap.position.y = 1.48;
        g.add(trunk, p1, p2, cap);
      } else {
        // Multi-Crystal Glowing Arctic Ice Cluster!
        const mound = new THREE.Mesh(new THREE.CylinderGeometry(TILE * 0.40, TILE * 0.45, 0.20, 8), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 }));
        mound.position.y = 0.10;
        const mainC = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.30, 1.12, 6), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.2, metalness: 0.25 }));
        mainC.position.y = 0.66;
        const sideC = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.18, 0.72, 6), new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.2 }));
        sideC.position.set(0.28, 0.44, 0.18);
        sideC.rotation.z = -0.28;
        g.add(mound, mainC, sideC);
      }
    }

    this.mapGroup.add(g);
  }

  // 3 Vivid, Colorful Soft Destructible Models per Map!
  spawnSoftBlockMesh(gx, gz, cfg) {
    const { x, z } = this.gridToWorld(gx, gz);
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const v = Math.floor(this.seededUnit(gx, gz, 7) * 3) % 3;

    if (cfg.id === 'sakura') {
      if (v === 0) {
        // Flowering Sakura Hedge Bush (green + bright pink blossoms!)
        const leaves = new THREE.Mesh(new THREE.DodecahedronGeometry(TILE * 0.40, 1), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.82 }));
        leaves.position.y = 0.50;
        leaves.castShadow = true;
        g.add(leaves);
        const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.6 });
        [[-0.24, 0.78, 0.20], [0.26, 0.72, -0.16], [0, 0.88, -0.20]].forEach(([fx, fy, fz]) => {
          const fl = new THREE.Mesh(new THREE.SphereGeometry(0.15, 7, 7), pinkMat);
          fl.position.set(fx, fy, fz);
          g.add(fl);
        });
      } else if (v === 1) {
        // Traditional Wooden Sake Barrel with gold rope bands!
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(TILE * 0.34, TILE * 0.36, 0.88, 12), new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 }));
        barrel.position.y = 0.44;
        barrel.castShadow = true;
        const ropeMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 });
        const b1 = new THREE.Mesh(new THREE.TorusGeometry(TILE * 0.35, 0.045, 6, 14), ropeMat);
        b1.rotation.x = Math.PI / 2;
        b1.position.y = 0.24;
        const b2 = b1.clone();
        b2.position.y = 0.66;
        g.add(barrel, b1, b2);
      } else {
        // Red-Cream Japanese Festival Bento Crate!
        const crate = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.72, 0.74, TILE * 0.72), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.68 }));
        crate.position.y = 0.37;
        crate.castShadow = true;
        const lid = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.76, 0.14, TILE * 0.76), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 }));
        lid.position.y = 0.76;
        g.add(crate, lid);
      }
    } else if (cfg.id === 'desert') {
      if (v === 0) {
        // Painted Turquoise-Terracotta Clay Amphora Jar!
        const jar = new THREE.Mesh(new THREE.SphereGeometry(TILE * 0.36, 12, 10), new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.75 }));
        jar.scale.set(1, 1.15, 1);
        jar.position.y = 0.48;
        jar.castShadow = true;
        const stripe = new THREE.Mesh(new THREE.TorusGeometry(TILE * 0.35, 0.05, 6, 14), new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.4 }));
        stripe.rotation.x = Math.PI / 2;
        stripe.position.y = 0.52;
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.16, 0.22, 10), new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 }));
        neck.position.y = 0.90;
        g.add(jar, stripe, neck);
      } else if (v === 1) {
        // Brass-Bound Golden Desert Treasure Chest!
        const chest = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.74, 0.70, TILE * 0.62), new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.7 }));
        chest.position.y = 0.35;
        chest.castShadow = true;
        const trim = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.78, 0.14, TILE * 0.66), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.45, roughness: 0.35 }));
        trim.position.y = 0.54;
        g.add(chest, trim);
      } else {
        // Spice Merchant Basket with bright purple/amber silk cover!
        const basket = new THREE.Mesh(new THREE.CylinderGeometry(TILE * 0.36, TILE * 0.30, 0.68, 10), new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.85 }));
        basket.position.y = 0.34;
        const cloth = new THREE.Mesh(new THREE.SphereGeometry(TILE * 0.34, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9333ea, roughness: 0.6 }));
        cloth.position.y = 0.66;
        g.add(basket, cloth);
      }
    } else if (cfg.id === 'harbor') {
      const pick = this.seededUnit(gx, gz, 11);
      if (pick < 0.55) {
        // Vibrant BnB M Glossy 2x2 Studded Toy Brick!
        const brickPalette = [0xef4444, 0xf97316, 0x3b82f6, 0x10b981, 0xa855f7, 0xfacc15];
        const bCol = brickPalette[Math.floor(this.seededUnit(gx, gz, 19) * brickPalette.length) % brickPalette.length];
        const brickMat = new THREE.MeshStandardMaterial({ color: bCol, roughness: 0.30, metalness: 0.06 });
        const sz = TILE * 0.78;
        const block = new THREE.Mesh(new THREE.BoxGeometry(sz, sz * 0.80, sz), brickMat);
        block.position.y = sz * 0.40;
        block.castShadow = true;
        g.add(block);
        const studGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12);
        [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]].forEach(([sx, szOff]) => {
          const stud = new THREE.Mesh(studGeo, brickMat);
          stud.position.set(sx, sz * 0.80 + 0.05, szOff);
          g.add(stud);
        });
      } else if (pick < 0.82) {
        // Classic Honey-Oak Wooden Crate with X-brace diagonal planks!
        const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe0a25c, roughness: 0.68 });
        const trimMat = new THREE.MeshStandardMaterial({ color: 0x9a5b25, roughness: 0.74 });
        const sz = TILE * 0.74;
        const crate = new THREE.Mesh(new THREE.BoxGeometry(sz, sz * 0.90, sz), bodyMat);
        crate.position.y = sz * 0.45;
        crate.castShadow = true;
        const topRim = new THREE.Mesh(new THREE.BoxGeometry(sz + 0.05, 0.10, sz + 0.05), trimMat);
        topRim.position.y = sz * 0.86;
        const botRim = new THREE.Mesh(new THREE.BoxGeometry(sz + 0.05, 0.10, sz + 0.05), trimMat);
        botRim.position.y = 0.05;
        g.add(crate, topRim, botRim);
        [-1, 1].forEach(dir => {
          const barFront = new THREE.Mesh(new THREE.BoxGeometry(sz * 0.94, 0.10, sz + 0.04), trimMat);
          barFront.position.y = sz * 0.45;
          barFront.rotation.z = dir * (Math.PI / 4);
          const barSide = new THREE.Mesh(new THREE.BoxGeometry(sz + 0.04, 0.10, sz * 0.94), trimMat);
          barSide.position.y = sz * 0.45;
          barSide.rotation.x = dir * (Math.PI / 4);
          g.add(barFront, barSide);
        });
      } else {
        // Square Boom Town Green Bush with a Bright Blossom!
        const leafA = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.75 });
        const leafB = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.72 });
        const cube = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.72, 0.74, TILE * 0.72), leafA);
        cube.position.y = 0.37;
        cube.castShadow = true;
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(TILE * 0.34, 0), leafB);
        crown.position.y = 0.74;
        const flower = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
        flower.position.set(0.18, 0.92, 0.16);
        const center = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
        center.position.set(0.18, 1.00, 0.16);
        g.add(cube, crown, flower, center);
      }
    } else {
      if (v === 0) {
        // Festive Crimson Red Christmas Gift Box with Golden Ribbon!
        const cube = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.74, 0.78, TILE * 0.74), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.62 }));
        cube.position.y = 0.39;
        cube.castShadow = true;
        const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.25 });
        const r1 = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.78, 0.82, 0.16), goldMat);
        r1.position.y = 0.41;
        const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.82, TILE * 0.78), goldMat);
        r2.position.y = 0.41;
        g.add(cube, r1, r2);
      } else if (v === 1) {
        // Vibrant Emerald Green Gift Box with Red Ribbon!
        const cube = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.74, 0.78, TILE * 0.74), new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65 }));
        cube.position.y = 0.39;
        cube.castShadow = true;
        const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 });
        const r1 = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.78, 0.82, 0.16), redMat);
        r1.position.y = 0.41;
        const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.82, TILE * 0.78), redMat);
        r2.position.y = 0.41;
        g.add(cube, r1, r2);
      } else {
        // Cute Destructible Mini Snowman with Orange Beanie & Carrot Nose!
        const snowM = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
        const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), snowM);
        b1.position.y = 0.40;
        b1.castShadow = true;
        const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), snowM);
        b2.position.y = 0.88;
        const beanie = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.34, 8), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.7 }));
        beanie.position.y = 1.18;
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.20, 6), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
        nose.rotation.x = Math.PI / 2;
        nose.position.set(0, 0.88, 0.30);
        g.add(b1, b2, beanie, nose);
      }
    }

    this.dynamicGroup.add(g);
    this.softMeshes.set(`${gx},${gz}`, g);
  }

  // =========================================================================
  // LUSH OUTER 3D SCENERY (PAGODAS, KOI MOAT, PYRAMIDS, AURORA, CABINS!)
  // =========================================================================
  buildOuterScenery(cfg, arenaW, arenaH) {
    const hx = arenaW / 2 + 4.4;
    const hz = arenaH / 2 + 4.2;

    if (cfg.id === 'sakura') {
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b3f1d, roughness: 0.9 });
      const pinkA = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.82, flatShading: true });
      const pinkB = new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.82, flatShading: true });
      const redMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });
      const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
      const wallPaperMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.35 });
      const grassBankMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.85 });

      // Surrounding emerald grassy outer banks framing the Koi moat!
      [[-hx - 5.5, -2, 6.5, 22], [hx + 5.5, -2, 6.5, 22], [0, -hz - 5.2, 34, 7.5]].forEach(([bx, bz, bw, bd]) => {
        const bank = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.8, bd), grassBankMat);
        bank.position.set(bx, -0.35, bz);
        this.mapGroup.add(bank);
      });

      // 2 Traditional 2-Story Japanese Pagoda Teahouses (NW & NE!)
      [[-11.8, -hz - 1.6], [11.8, -hz - 1.6]].forEach(([px, pz]) => {
        const pg = new THREE.Group();
        pg.position.set(px, 0, pz);
        const f1 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.5, 4.2), wallPaperMat);
        f1.position.y = 1.25;
        const r1 = new THREE.Mesh(new THREE.ConeGeometry(3.8, 1.4, 4), roofMat);
        r1.rotation.y = Math.PI / 4;
        r1.position.y = 3.1;
        const f2 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.9, 2.8), wallPaperMat);
        f2.position.y = 4.3;
        const r2 = new THREE.Mesh(new THREE.ConeGeometry(2.7, 1.3, 4), roofMat);
        r2.rotation.y = Math.PI / 4;
        r2.position.y = 5.75;
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.6 }));
        finial.position.y = 6.55;
        pg.add(f1, r1, f2, r2, finial);
        this.mapGroup.add(pg);
      });

      // Arched Red Wooden Footbridge + Grand Torii Shrine Gate behind North Wall!
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.35, 4.2), redMat);
      bridge.position.set(0, -0.1, -(arenaH / 2 + 2.2));
      this.mapGroup.add(bridge);

      const torii = new THREE.Group();
      torii.position.set(0, 0, -(arenaH / 2 + 3.8));
      const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 5.6, 8), redMat);
      p1.position.set(-2.5, 2.8, 0);
      const p2 = p1.clone();
      p2.position.x = 2.5;
      const topBeam = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.48, 0.55), redMat);
      topBeam.position.set(0, 5.6, 0);
      const subBeam = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.30, 0.36), redMat);
      subBeam.position.set(0, 4.4, 0);
      torii.add(p1, p2, topBeam, subBeam);
      this.mapGroup.add(torii);

      // 8 Lush Sakura Trees around the courtyard
      const treeCoords = [
        [-hx - 0.6, -hz + 3.2], [-hx - 1.2, 2.8], [-hx - 0.5, hz - 1.0],
        [hx + 0.6, -hz + 3.2],  [hx + 1.2, 2.8],  [hx + 0.5, hz - 1.0],
        [-6.2, -hz - 1.6],      [6.2, -hz - 1.6]
      ];
      treeCoords.forEach(([tx, tz], ti) => {
        const tree = new THREE.Group();
        tree.position.set(tx, -0.1, tz);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.44, 3.8, 8), trunkMat);
        trunk.position.y = 1.9;
        const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3, 1), ti % 2 === 0 ? pinkA : pinkB);
        c1.position.y = 4.4;
        const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6, 1), pinkB);
        c2.position.set(1.2, 3.7, 0.7);
        const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 1), pinkA);
        c3.position.set(-1.1, 3.6, -0.6);
        tree.add(trunk, c1, c2, c3);
        this.mapGroup.add(tree);
      });

      // Floating Lily Pads + Lotus Flowers + Animated Swimming Koi Fish in the Moat!
      const padMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 });
      const koiMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
      for (let i = 0; i < 10; i++) {
        const side = i < 5 ? -(arenaW / 2 + 2.2) : (arenaW / 2 + 2.2);
        const lz = -7 + (i % 5) * 3.5;
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 10), padMat);
        pad.position.set(side, -0.38, lz);
        this.mapGroup.add(pad);
        if (i % 2 === 0) {
          const koi = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), koiMat);
          koi.scale.set(0.6, 0.4, 1.8);
          koi.position.set(side, -0.40, lz + 1.1);
          this.mapGroup.add(koi);
          this.animatedProps.push({ type: 'koi', mesh: koi, baseZ: lz + 1.1, phase: i * 1.4 });
        }
      }
    } else if (cfg.id === 'desert') {
      // 3 Monumental Pyramids + Glowing Golden Sunset Sun + Rolling Sand Dunes!
      const pyrMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.85, flatShading: true });
      const duneMat = new THREE.MeshStandardMaterial({ color: 0xeab676, roughness: 0.92, flatShading: true });
      [[-11.5, -hz - 4.5, 7.2, 10.0], [0, -hz - 6.8, 9.2, 12.8], [11.5, -hz - 4.5, 6.8, 9.2]].forEach(([px, pz, r, h]) => {
        const pyr = new THREE.Mesh(new THREE.ConeGeometry(r, h, 4), pyrMat);
        pyr.rotation.y = Math.PI / 4;
        pyr.position.set(px, h / 2 - 0.5, pz);
        this.mapGroup.add(pyr);
      });

      // Glowing golden desert sun disc above the central pyramid!
      const sun = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 14), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      sun.position.set(0, 11.2, -(hz + 14.5));
      this.mapGroup.add(sun);

      // Rolling dunes around perimeter
      [[-hx - 7, 4, 8], [hx + 7, 5, 8.5], [-hx - 6, -8, 7], [hx + 6, -8, 7]].forEach(([dx, dz, dr]) => {
        const dune = new THREE.Mesh(new THREE.SphereGeometry(dr, 12, 8), duneMat);
        dune.scale.set(1.4, 0.35, 1.1);
        dune.position.set(dx, -0.4, dz);
        this.mapGroup.add(dune);
      });

      // Twin Shimmering Emerald Oasis Pools (East & West) + Palm Groves + Bedouin Tents!
      const oasisMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, emissive: 0x14b8a6, emissiveIntensity: 0.2, roughness: 0.18 });
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 });
      const frondMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.78 });
      const tentMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 });
      const tentStripe = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.85 });

      [-hx - 0.8, hx + 0.8].forEach((ox, oi) => {
        const pool = new THREE.Mesh(new THREE.CircleGeometry(4.2, 24), oasisMat);
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(ox, -0.38, -1.0);
        this.mapGroup.add(pool);

        // 3 Curved Palm Trees around each oasis
        [-4.2, 0.5, 4.5].forEach((pz, pi) => {
          const palm = new THREE.Group();
          palm.position.set(ox + (oi === 0 ? -0.8 : 0.8), -0.3, pz);
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.34, 4.8, 7), trunkMat);
          trunk.position.y = 2.4;
          trunk.rotation.z = oi === 0 ? -0.14 : 0.14;
          palm.add(trunk);
          for (let f = 0; f < 6; f++) {
            const a = (f / 6) * Math.PI * 2;
            const frond = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 2.7), frondMat);
            frond.position.set(Math.cos(a) * 1.15 + (oi === 0 ? 0.35 : -0.35), 4.7, Math.sin(a) * 1.15);
            frond.rotation.y = -a + Math.PI / 2;
            frond.rotation.x = 0.38;
            palm.add(frond);
          }
          this.mapGroup.add(palm);
        });

        // Cozy Bedouin Tent at South flank
        const tent = new THREE.Group();
        tent.position.set(ox + (oi === 0 ? -0.4 : 0.4), -0.2, hz - 3.2);
        const body = new THREE.Mesh(new THREE.ConeGeometry(2.4, 2.7, 4), oi === 0 ? tentMat : tentStripe);
        body.position.y = 1.35;
        body.rotation.y = Math.PI / 4;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(1.0, 0.95, 4), oi === 0 ? tentStripe : tentMat);
        cap.position.y = 2.4;
        cap.rotation.y = Math.PI / 4;
        tent.add(body, cap);
        this.mapGroup.add(tent);
      });
    } else if (cfg.id === 'frost') {
      // FROST CITADEL: Animated Northern Lights (Aurora Borealis!), Snowy Mountains, Cozy Ski Cabins, Icebergs & 4 Snowmen!
      const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
      const pineMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.85, flatShading: true });
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
      const warmWinMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });

      // Shimmering Aurora Borealis Ribbons waving across the Arctic sky!
      [
        { y: 7.8, z: -18.5, col: 0x34d399, w: 38 },
        { y: 10.0, z: -20.5, col: 0x818cf8, w: 42 },
        { y: 6.2, z: -17.0, col: 0x22d3ee, w: 34 }
      ].forEach((au, ai) => {
        const ribbon = new THREE.Mesh(
          new THREE.PlaneGeometry(au.w, 2.4, 16, 1),
          new THREE.MeshBasicMaterial({ color: au.col, transparent: true, opacity: 0.42, side: THREE.DoubleSide })
        );
        ribbon.position.set(0, au.y, au.z);
        this.mapGroup.add(ribbon);
        this.animatedProps.push({ type: 'aurora', mesh: ribbon, baseY: au.y, phase: ai * 1.9 });
      });

      // Majestic Arctic Mountain Ring along North & Sides
      [[-14, -15.5, 7.5, 11], [-4.5, -17.5, 8.2, 13.5], [5.5, -17.5, 8.5, 12.8], [14.5, -15.5, 7.2, 10.5]].forEach(([mx, mz, mr, mh]) => {
        const peak = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 6), snowMat);
        peak.position.set(mx, mh / 2 - 0.5, mz);
        this.mapGroup.add(peak);
      });

      // Two Cozy Glowing Wooden Ski Cabins (NW & NE!)
      [[-10.5, -hz - 1.2], [10.5, -hz - 1.2]].forEach(([cx, cz]) => {
        const cabin = new THREE.Group();
        cabin.position.set(cx, -0.2, cz);
        const body = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.4, 3.2), woodMat);
        body.position.y = 1.2;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(3.3, 1.9, 4), snowMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 3.25;
        const win1 = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), warmWinMat);
        win1.position.set(-0.85, 1.35, 1.62);
        const win2 = win1.clone();
        win2.position.x = 0.85;
        cabin.add(body, roof, win1, win2);
        this.mapGroup.add(cabin);
      });

      // Snow-laden Pines + Floating Icebergs + 4 Cute Cheering Snowmen with Hats & Scarves!
      const pineSpots = [[-hx - 0.6, 4.5], [-hx - 1.4, -3.5], [hx + 0.6, 4.5], [hx + 1.4, -3.5], [-4.2, -hz - 1.5], [4.2, -hz - 1.5]];
      pineSpots.forEach(([px, pz]) => {
        const pine = new THREE.Group();
        pine.position.set(px, -0.3, pz);
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.1, 2.9, 7), pineMat);
        c1.position.y = 1.6;
        const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.3, 7), snowMat);
        c2.position.y = 3.1;
        const c3 = new THREE.Mesh(new THREE.ConeGeometry(1.0, 1.5, 7), snowMat);
        c3.position.y = 4.2;
        pine.add(c1, c2, c3);
        this.mapGroup.add(pine);
      });

      [[-hx + 0.6, -2.5], [-hx + 0.6, 3.5], [hx - 0.6, -2.5], [hx - 0.6, 3.5]].forEach(([sx, sz], si) => {
        const sm = new THREE.Group();
        sm.position.set(sx, -0.35, sz);
        const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.82, 10, 8), snowMat);
        b1.position.y = 0.8;
        const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.52, 10, 8), snowMat);
        b2.position.y = 1.88;
        const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.11, 6, 12), new THREE.MeshStandardMaterial({ color: si % 2 === 0 ? 0xef4444 : 0x38bdf8 }));
        scarf.rotation.x = Math.PI / 2;
        scarf.position.y = 1.48;
        const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.52, 8), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
        hat.position.y = 2.52;
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 6), new THREE.MeshStandardMaterial({ color: 0xf97316 }));
        nose.rotation.z = sx < 0 ? -Math.PI / 2 : Math.PI / 2;
        nose.position.set(sx < 0 ? 0.55 : -0.55, 1.88, 0);
        sm.add(b1, b2, scarf, hat, nose);
        this.mapGroup.add(sm);
        this.animatedProps.push({ type: 'cheer', mesh: sm, baseY: -0.35, phase: si * 1.5 });
      });
    }
    if (cfg.id === 'harbor') {
      // BnB M TOWN & COASTAL HARBOR: Continuous Emerald Town Meadow (West/North/South) + Golden Sandy Beach & Turquoise Sea (East)!
      const sandMat = new THREE.MeshStandardMaterial({ color: 0xf6d58e, roughness: 0.88 });
      const seaMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.22, metalness: 0.06 });
      const foamMat = new THREE.MeshBasicMaterial({ color: 0xe0f7ff, transparent: true, opacity: 0.75 });
      const dockMat = new THREE.MeshStandardMaterial({ color: 0xc28a4f, roughness: 0.78 });
      const dockTrimMat = new THREE.MeshStandardMaterial({ color: 0x8c5523, roughness: 0.82 });
      const whiteWallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
      const leafMatA = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.75 });
      const leafMatB = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.72 });

      // East Golden Sandy Beach + Crystal Turquoise Ocean extending seamlessly right from East curb!
      const beach = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.36, 96), sandMat);
      beach.position.set(hx + 2.9, -0.32, 0);
      beach.receiveShadow = true;
      this.mapGroup.add(beach);

      const ocean = new THREE.Mesh(new THREE.BoxGeometry(65, 0.34, 120), seaMat);
      ocean.position.set(hx + 37.6, -0.38, 0);
      ocean.receiveShadow = true;
      this.mapGroup.add(ocean);

      // Gentle shoreline seafoam ribbon along the beach edge
      const foam = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.36, 96), foamMat);
      foam.position.set(hx + 5.25, -0.30, 0);
      this.mapGroup.add(foam);

      // Colorful Studded Brick Steps & Pink Seashells along East beach border
      const stepPalette = [0x94a3b8, 0xd97706, 0xfacc15];
      [-6.8, -5.2, -3.6, 5.4, 7.0].forEach((bz, si) => {
        const block = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.56, 1.4), new THREE.MeshStandardMaterial({ color: stepPalette[si % stepPalette.length], roughness: 0.65 }));
        block.position.set(hx + 1.1, -0.05, bz);
        block.castShadow = true;
        this.mapGroup.add(block);
      });
      const shellMat = new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.55 });
      [[hx + 2.0, -2.1], [hx + 3.2, -0.8], [hx + 2.2, 4.4]].forEach(([sx, sz]) => {
        const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.14, 7), shellMat);
        shell.position.set(sx, -0.08, sz);
        this.mapGroup.add(shell);
      });

      // Wooden Harbor Pier / Dock extending halfway over the turquoise sea + Orange-White Lifebuoy Ring!
      const pierGroup = new THREE.Group();
      pierGroup.position.set(hx + 4.9, 0, 2.2);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.28, 3.8), dockMat);
      deck.position.y = 0.04;
      deck.receiveShadow = true;
      deck.castShadow = true;
      pierGroup.add(deck);
      [-2.1, 0, 2.1].forEach((px) => {
        [-1.65, 1.65].forEach((pz) => {
          const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 1.15, 10), dockTrimMat);
          piling.position.set(px, 0.02, pz);
          piling.castShadow = true;
          pierGroup.add(piling);
        });
      });
      // Iconic Orange & White Striped Lifebuoy on upper-right dock corner!
      const ringWhite = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.18, 10, 18), whiteWallMat);
      ringWhite.rotation.x = Math.PI / 2;
      ringWhite.position.set(1.9, 0.28, -1.5);
      const ringOrange = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.19, 8, 12, Math.PI * 0.42), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 }));
      ringOrange.rotation.x = Math.PI / 2;
      ringOrange.position.set(1.9, 0.28, -1.5);
      const ringOrange2 = ringOrange.clone();
      ringOrange2.rotation.z = Math.PI;
      pierGroup.add(ringWhite, ringOrange, ringOrange2);
      this.mapGroup.add(pierGroup);

      // Town Cobblestone Sidewalk Apron framing West & South Lawn!
      const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.82 });
      const westWalk = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.24, arenaH + 3.2), sidewalkMat);
      westWalk.position.set(-hx - 1.6, -0.34, 0);
      westWalk.receiveShadow = true;
      const southWalk = new THREE.Mesh(new THREE.BoxGeometry(arenaW + 3.6, 0.24, 1.8), sidewalkMat);
      southWalk.position.set(0, -0.34, hz + 1.7);
      southWalk.receiveShadow = true;
      this.mapGroup.add(westWalk, southWalk);

      // Stylized Boom Town Cottages framing North & West Grasslands!
      const cottageCoords = [
        [-hx - 4.2, -5.2, 0xef4444],
        [-hx - 4.4, 3.2, 0x2563eb],
        [-9.2, -hz - 3.2, 0xef4444],
        [-1.8, -hz - 3.5, 0x2563eb],
        [5.8, -hz - 3.2, 0xf97316]
      ];
      cottageCoords.forEach(([cx, cz, roofHex]) => {
        const house = new THREE.Group();
        house.position.set(cx, -0.35, cz);
        const body = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 3.0), whiteWallMat);
        body.position.y = 1.1;
        body.castShadow = true;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.75, 4), new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.55 }));
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 3.05;
        roof.castShadow = true;
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 0.14), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
        win.position.set(0, 1.15, 1.52);
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.05, 0.14), dockTrimMat);
        door.position.set(0.9, 0.55, 1.52);
        house.add(body, roof, win, door);
        this.mapGroup.add(house);
      });

      // Lush Rounded Village Trees around the West & North Meadow Borders!
      [[-hx - 3.2, -1.2], [-hx - 3.6, 7.6], [-13.2, -hz - 1.6], [-5.5, -hz - 2.4], [2.2, -hz - 2.4], [9.5, -hz - 2.2]].forEach(([tx, tz], idx) => {
        const tree = new THREE.Group();
        tree.position.set(tx, -0.35, tz);
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.6, 8), trunkMat);
        tr.position.y = 0.8;
        const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 1), idx % 2 === 0 ? leafMatA : leafMatB);
        c1.position.y = 2.25;
        c1.castShadow = true;
        const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), leafMatB);
        c2.position.set(0.65, 2.05, 0.45);
        tree.add(tr, c1, c2);
        this.mapGroup.add(tree);
      });

      // Bobbing White-Sailed Wooden Sailboat clearly visible beside the Harbor Pier!
      const boat = new THREE.Group();
      boat.position.set(hx + 7.9, -0.15, -3.2);
      boat.rotation.y = -0.38;
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.8, 4.0), dockMat);
      hull.position.y = 0.25;
      hull.castShadow = true;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 3.6, 8), trunkMat);
      mast.position.y = 2.1;
      const sail = new THREE.Mesh(new THREE.ConeGeometry(1.45, 2.8, 3), whiteWallMat);
      sail.position.set(0, 2.3, 0.3);
      sail.scale.set(0.18, 1, 1);
      boat.add(hull, mast, sail);
      this.mapGroup.add(boat);
      this.animatedProps.push({ type: 'float', mesh: boat, baseY: -0.15, phase: 0.6 });
    }
  }

  buildAmbientParticles(cfg) {
    const count = cfg.particleType === 'snow' ? 140 : cfg.particleType === 'breeze' ? 45 : 100;
    const col = cfg.particleType === 'sakura' ? 0xffccd5 : (cfg.particleType === 'sand' ? 0xfef08a : 0xffffff);
    const positions = new Float32Array(count * 3);
    const meta = [];
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 34;
      positions[i * 3 + 1] = 1.2 + Math.random() * 12;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 30;
      meta.push({
        spdY: cfg.particleType === 'sand' ? 0.25 + Math.random() * 0.3 : cfg.particleType === 'breeze' ? 0.22 + Math.random() * 0.25 : 0.9 + Math.random() * 0.8,
        driftX: cfg.particleType === 'sand' ? 1.8 : 0.65,
        phase: Math.random() * Math.PI * 2
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({ color: col, size: 0.24, transparent: true, opacity: 0.88, depthWrite: false });
    this.ambientPoints = new THREE.Points(geo, mat);
    this.ambientPointsMeta = meta;
    this.mapGroup.add(this.ambientPoints);
  }

  // =========================================================================
  // 2. MATCH LIFECYCLE, 3-LIVES RESPAWN BEACON & SPAWNING
  // =========================================================================
  setVisible(visible) {
    this.group.visible = visible;
    this.isActive = visible;
    if (!visible) this.phase = 'SETUP';
  }

  clearEntityVisuals(ent, fallbackGroup = null) {
    if (!ent) return;
    this.removeTeamRing(ent);
    this.removeShieldVisual(ent);
    this.removeInvulnHalo(ent);
    this.removeRespawnBeacon(ent);
    const parentGroup = ent.char?.group || fallbackGroup;
    if (ent.bubbleMesh && parentGroup) {
      this._disposeObj(ent.bubbleMesh);
      parentGroup.remove(ent.bubbleMesh);
      ent.bubbleMesh = null;
    }
  }

  resetToIdle(localPlayer = null) {
    this.setVisible(false);
    this.clearSuddenDeathWarning();
    for (const c of this.getAllContestants()) {
      this.clearEntityVisuals(c, c === this.playerState ? localPlayer?.group : null);
    }
    this.clearEntityVisuals(this.playerState, localPlayer?.group || null);
    if (localPlayer && localPlayer.group) {
      localPlayer.group.visible = true;
    }
    this.playerState = null;
    this.rivals = [];
    this.bombs = [];
    this.explosions = [];
    this.powerups = [];
    this.particles = [];
    this.fallingSuddenBlocks = [];
    this.softMeshes.clear();
    this.clearGroup(this.dynamicGroup);
    this.clearGroup(this.mapGroup);
    this.suddenDeathOrder = [];
    this.suddenDeathTimer = 0;
    this.suddenDeathAnnounced = false;
  }

  applyMapAtmosphere(world) {
    const cfg = BOMB_MAPS[this.currentMapId] || BOMB_MAPS.sakura;
    this.scene.background = new THREE.Color(cfg.sky);
    this.scene.fog = new THREE.FogExp2(cfg.fog, cfg.fogDensity);
    if (world && world.hemiLight) {
      world.hemiLight.color.setHex(cfg.hemiSky);
      world.hemiLight.groundColor.setHex(cfg.hemiGround);
      world.hemiLight.intensity = cfg.hemiInt;
    }
    if (world && world.dirLight) {
      world.dirLight.color.setHex(cfg.dirColor);
      world.dirLight.intensity = cfg.dirInt;
      world.dirLight.position.set(16, 32, 18);
    }
  }

  _disposeObj(obj) {
    if (!obj) return;
    obj.traverse?.((ch) => {
      if (ch.geometry && typeof ch.geometry.dispose === 'function') ch.geometry.dispose();
      if (ch.material) {
        const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
        mats.forEach((m) => {
          // Do not dispose shared cached sprite icon materials
          if (m && !m._isSharedIconMat && typeof m.dispose === 'function') {
            m.dispose();
          }
        });
      }
    });
  }

  prepareSetup(player, world, mapId = null, options = null) {
    if (options) {
      if (options.mode) this.gameMode = options.mode === 'team' ? 'team' : 'solo';
      if ([2, 4, 8].includes(options.matchSize)) this.matchSize = options.matchSize;
      if (options.myTeam) this.myTeam = options.myTeam === 'blue' ? 'blue' : 'red';
      if (options.mySocketId) this.mySocketId = options.mySocketId;
    }
    const previewMap = (mapId === 'random' || !mapId) ? (this.currentMapId || 'sakura') : mapId;
    // Always rebuild cleanly when soft blocks would otherwise be cleared from dynamicGroup
    this.buildMap(previewMap, options?.matchSeed ?? this.matchSeed);
    this.applyMapAtmosphere(world);
    this.phase = 'SETUP';
    this.timeLeft = MATCH_DURATION;
    this._lastCanTeleport = false;
    this._lastNetX = undefined;
    this._lastNetZ = undefined;
    this._lastNetRot = undefined;
    this._lastNetMoving = undefined;
    this.spawnContestants(player, options || {});
    this.snapArenaCamera();
    this.emitHUD();
  }

  startMatch(player, world, mapId = null, options = null) {
    if (options) {
      if (options.mode) this.gameMode = options.mode === 'team' ? 'team' : 'solo';
      if ([2, 4, 8].includes(options.matchSize)) this.matchSize = options.matchSize;
      if (options.myTeam) this.myTeam = options.myTeam === 'blue' ? 'blue' : 'red';
      if (options.mySocketId) this.mySocketId = options.mySocketId;
    }
    this.isAiAuthority = (typeof options?.isAiAuthority === 'boolean') ? options.isAiAuthority : true;
    this.hasRemoteHumans = Boolean(options?.hasRemoteHumans);
    const seed = (options && typeof options.matchSeed === 'number')
      ? options.matchSeed
      : Math.floor(100000 + Math.random() * 899999);
    this._aiRngState = ((seed * 1664525) + 1013904223) >>> 0;
    const resolvedMap = (mapId === 'random')
      ? ['sakura', 'desert', 'frost', 'harbor'][seed % 4]
      : (mapId || this.currentMapId || 'sakura');
    this.buildMap(resolvedMap, seed);
    this.applyMapAtmosphere(world);
    this.phase = 'RUNNING';
    this.timeLeft = MATCH_DURATION;
    this._lastCanTeleport = false;
    this._lastNetX = undefined;
    this._lastNetZ = undefined;
    this._lastNetRot = undefined;
    this._lastNetMoving = undefined;
    this._netSyncTimer = 0;
    this._aiNetSyncTimer = 0;
    this._detonateDepth = 0;
    this._pendingSoftDestroy = [];
    this.spawnContestants(player, options || {});
    this.snapArenaCamera();
    this.emitHUD();
  }

  snapArenaCamera(controls = null) {
    this.camera.position.set(0, 21.8, 23.2);
    this.camera.lookAt(0, 0, -2.0);
    if (controls) {
      controls.target.set(0, 0, -2.0);
      controls.update();
    }
  }

  isSameTeam(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    return this.gameMode === 'team' && Boolean(a.team) && a.team === b.team;
  }

  attachTeamRing(ent) {
    this.removeTeamRing(ent);
    if (this.gameMode !== 'team' || !ent || !ent.team || !ent.char || !ent.char.group) return;
    const col = ent.team === 'red' ? 0xef4444 : 0x3b82f6;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.56, 0.78, 24),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    ent.char.group.add(ring);
    ent.teamRing = ring;
  }

  removeTeamRing(ent) {
    if (ent && ent.teamRing && ent.char && ent.char.group) {
      this._disposeObj(ent.teamRing);
      ent.char.group.remove(ent.teamRing);
      ent.teamRing = null;
    }
  }

  syncRemotePlayerState(data) {
    if (!data || !data.id) return;
    const ent = this.rivals.find(r => r.id === data.id && (r.isHuman || this.isAiAuthority === false));
    if (!ent || !ent.alive) return;
    if (typeof data.x === 'number' && typeof data.z === 'number') {
      const movedPos = (typeof ent.netTargetX !== 'number') || Math.hypot(data.x - ent.netTargetX, data.z - ent.netTargetZ) > 0.005;
      ent.netTargetX = data.x;
      ent.netTargetZ = data.z;
      if (typeof data.rot === 'number') ent.netTargetRot = data.rot;
      ent.netMoving = !!data.isMoving;
      if (movedPos || ent.netMoving) {
        ent._lastNetAt = performance.now();
      }
      // Snap immediately on large teleport/respawn jumps; otherwise smoothly interpolate every frame in update()
      if (Math.hypot(ent.x - data.x, ent.z - data.z) > TILE * 2.5) {
        ent.x = data.x;
        ent.z = data.z;
        if (ent.char && ent.char.group) {
          ent.char.group.position.set(ent.x, 0, ent.z);
          if (ent.char.targetPos) ent.char.targetPos.set(ent.x, 0, ent.z);
        }
      }
      if (ent.trappedTimer <= 0) {
        const beforeLen = this.powerups.length;
        const gx = this.worldToGrid(ent.x, ent.z).gx;
        const gz = this.worldToGrid(ent.x, ent.z).gz;
        this.checkPowerupPickup(ent);
        if (this.powerups.length < beforeLen) {
          ent._localPickedTiles = ent._localPickedTiles || new Set();
          ent._localPickedTiles.add(`${gx},${gz}`);
        }
      }
    }
  }

  syncRemoteBomb(data, lagSec = 0) {
    if (!data || !data.id) return;
    const ent = this.rivals.find(r => r.id === data.id && (r.isHuman || this.isAiAuthority === false));
    if (!ent || !ent.alive) return;
    if (typeof data.range === 'number' && data.range >= 1) {
      ent.range = Math.min(6, Math.max(1, data.range));
    }
    const overrideTile = (typeof data.gx === 'number' && typeof data.gz === 'number')
      ? { gx: data.gx, gz: data.gz }
      : null;
    this.placeBomb(ent, true, overrideTile, lagSec);
  }

  syncRemoteAction(data) {
    if (!data || !data.id || this.phase !== 'RUNNING') return;
    const all = this.getAllContestants();
    const ent = this.rivals.find(r => r.id === data.id && (r.isHuman || this.isAiAuthority === false));
    if (data.type === 'respawn' && ent && !ent.eliminated) {
      ent.respawnTimer = 0;
      this.removeRespawnBeacon(ent);
      ent.alive = true;
      ent.trappedTimer = 0;
      ent.invulnTimer = 3.0;
      if (typeof data.destX === 'number' && typeof data.destZ === 'number') {
        ent.x = data.destX;
        ent.z = data.destZ;
        ent.netTargetX = data.destX;
        ent.netTargetZ = data.destZ;
        if (ent.char && ent.char.group) {
          ent.char.group.position.set(data.destX, 0, data.destZ);
          if (ent.char.targetPos) ent.char.targetPos.set(data.destX, 0, data.destZ);
          ent.char.group.visible = true;
          ent.char.showBubble('✨ HỒI SINH!', true);
        }
      }
      this.attachInvulnHalo(ent);
      this.emitHUD();
      return;
    }
    if (data.type === 'trap' && ent) {
      if (data.shieldBroken) {
        ent.shield = 0;
        ent.invulnTimer = 2.0;
        this.removeShieldVisual(ent);
        this.attachInvulnHalo(ent);
        if (ent.char) ent.char.showBubble('🛡️ ĐỠ ĐÒN!', true);
        this.emitHUD();
        return;
      }
      const attacker = data.targetId ? all.find(c => c.id === data.targetId) : null;
      this.trapInWaterBubble(ent, attacker, true);
      return;
    }
    if (data.type === 'pop-life' && ent) {
      const killer = data.killerId ? all.find(c => c.id === data.killerId) : null;
      if (typeof data.lives === 'number') ent.lives = Math.max(0, data.lives);
      this.popBubbleAndLoseLife(ent, killer, true);
      return;
    }
    if (data.type === 'pickup' && ent) {
      const tileKey = `${data.gx},${data.gz}`;
      if (ent._localPickedTiles && ent._localPickedTiles.has(tileKey)) {
        // Already picked up & stat-applied locally during remote interpolation — do NOT double-apply!
        ent._localPickedTiles.delete(tileKey);
        return;
      }
      const idx = this.powerups.findIndex(pu => pu.gx === data.gx && pu.gz === data.gz);
      const itemType = idx >= 0 ? this.powerups[idx].type : data.itemType;
      if (idx >= 0) {
        const pu = this.powerups[idx];
        this._disposeObj(pu.mesh);
        this.dynamicGroup.remove(pu.mesh);
        this.powerups.splice(idx, 1);
      }
      if (itemType === 'shield') { ent.shield = 1; this.attachShieldVisual(ent); }
      else if (itemType === 'bomb') ent.maxBombs = Math.min(6, ent.maxBombs + 1);
      else if (itemType === 'range') ent.range = Math.min(4, ent.range + 1);
      else if (itemType === 'speed') ent.speedLevel = Math.min(5, ent.speedLevel + 1);
      else if (itemType === 'kick') ent.canKick = true;
      else if (itemType === 'needle') ent.needles = Math.min(2, (ent.needles || 0) + 1);
      return;
    }
    if (data.type === 'rescue' && data.targetId && ent) {
      const target = all.find(c => c.id === data.targetId);
      if (target && target.alive && target.trappedTimer > 0) {
        this.rescueFromBubble(target, ent, true);
      }
      return;
    }
    if (!ent || !ent.alive) return;
    if (data.type === 'needle') {
      if (ent.trappedTimer > 0) {
        ent.needles = Math.max(1, ent.needles || 0);
        this.useNeedleEscape(ent, true);
      }
    } else if (data.type === 'kick') {
      const targetBomb = this.bombs.find(b => b.gx === data.gx && b.gz === data.gz && !b.sliding);
      if (targetBomb && (data.kdx || data.kdz)) {
        targetBomb.sliding = true;
        targetBomb.slideDx = data.kdx || 0;
        targetBomb.slideDz = data.kdz || 0;
        if (targetBomb.previewGroup) targetBomb.previewGroup.visible = false;
      }
    } else if (data.type === 'teleport' && typeof data.destX === 'number' && typeof data.destZ === 'number') {
      ent.x = data.destX;
      ent.z = data.destZ;
      ent.netTargetX = data.destX;
      ent.netTargetZ = data.destZ;
      if (ent.char && ent.char.group) {
        ent.char.group.position.set(data.destX, 0, data.destZ);
        if (ent.char.targetPos) ent.char.targetPos.set(data.destX, 0, data.destZ);
        ent.char.showBubble('🌀 DỊCH CHUYỂN!', true);
      }
    }
  }

  /** Xử lý khi có người thoát giữa trận Đặt Bom: loại khỏi sân & kiểm tra điều kiện thắng luôn. */
  handleRemotePlayerLeft(id, name) {
    if (!id || this.phase !== 'RUNNING') return;
    const ent = this.rivals.find((r) => r.isHuman && r.id === id);
    if (!ent || ent.eliminated) return;
    ent.eliminated = true;
    ent.alive = false;
    ent.lives = 0;
    ent.trappedTimer = 0;
    this.removeTeamRing(ent);
    this.removeShieldVisual(ent);
    this.removeInvulnHalo(ent);
    this.removeRespawnBeacon(ent);
    if (ent.char && ent.char.group) {
      if (ent.bubbleMesh) {
        this._disposeObj(ent.bubbleMesh);
        ent.char.group.remove(ent.bubbleMesh);
        ent.bubbleMesh = null;
      }
      ent.char.group.visible = false;
    }
    this.emitHUD();
    this.checkWinCondition();
  }

  spawnContestants(player, options = {}) {
    if (this.playerState) {
      this.removeTeamRing(this.playerState);
      this.removeShieldVisual(this.playerState);
      this.removeInvulnHalo(this.playerState);
      this.removeRespawnBeacon(this.playerState);
      if (this.playerState.bubbleMesh && player && player.group) {
        player.group.remove(this.playerState.bubbleMesh);
      }
    }

    const mode = this.gameMode;
    const totalSlots = [2, 4, 8].includes(this.matchSize) ? this.matchSize : 4;
    const maxPerTeam = totalSlots / 2;

    // Spawn tables supporting 2 (1v1), 4 (2v2 / 4 FFA), and 8 (4v4 / 8 FFA) contestants cleanly!
    const redCorners = totalSlots === 2
      ? [{ gx: 0, gz: ROWS - 1 }]
      : totalSlots === 4
        ? [{ gx: 0, gz: ROWS - 1 }, { gx: 0, gz: 0 }]
        : [{ gx: 0, gz: ROWS - 1 }, { gx: 0, gz: 0 }, { gx: 0, gz: 5 }, { gx: 6, gz: ROWS - 1 }];
    const blueCorners = totalSlots === 2
      ? [{ gx: COLS - 1, gz: 0 }]
      : totalSlots === 4
        ? [{ gx: COLS - 1, gz: 0 }, { gx: COLS - 1, gz: ROWS - 1 }]
        : [{ gx: COLS - 1, gz: 0 }, { gx: COLS - 1, gz: ROWS - 1 }, { gx: COLS - 1, gz: 5 }, { gx: 6, gz: 0 }];
    const soloCorners = totalSlots === 2
      ? [{ gx: 0, gz: ROWS - 1 }, { gx: COLS - 1, gz: 0 }]
      : totalSlots === 4
        ? [{ gx: 0, gz: ROWS - 1 }, { gx: COLS - 1, gz: 0 }, { gx: 0, gz: 0 }, { gx: COLS - 1, gz: ROWS - 1 }]
        : [
            { gx: 0, gz: ROWS - 1 }, { gx: COLS - 1, gz: 0 }, { gx: 0, gz: 0 }, { gx: COLS - 1, gz: ROWS - 1 },
            { gx: 6, gz: 0 }, { gx: 6, gz: ROWS - 1 }, { gx: 0, gz: 5 }, { gx: COLS - 1, gz: 5 }
          ];

    const aiPool = [
      { id: 'ai_cat',     name: 'Mèo Phá Đảo',  species: 'cat',     color: '#f59e0b' },
      { id: 'ai_bear',    name: 'Gấu Nổ Hũ',    species: 'bear',    color: '#8b5a2b' },
      { id: 'ai_fox',     name: 'Cáo Bẫy Bom',  species: 'fox',     color: '#ea580c' },
      { id: 'ai_bunny',   name: 'Thỏ Bạo Chúa', species: 'bunny',   color: '#ec4899' },
      { id: 'ai_frog',    name: 'Ếch Tốc Độ',   species: 'frog',    color: '#10b981' },
      { id: 'ai_penguin', name: 'Cánh Cụt Băng',species: 'penguin', color: '#0ea5e9' },
      { id: 'ai_dog',     name: 'Cún Shiba',    species: 'dog',     color: '#eab308' }
    ];

    const roster = Array.isArray(options.roster) ? options.roster : [];
    const meId = this.mySocketId || 'player';
    const meInRoster = roster.find(r => r.id && r.id === meId);
    const myTeam = mode === 'team' ? ((meInRoster && meInRoster.team) || this.myTeam || 'red') : null;
    this.myTeam = myTeam || 'red';

    // Build deterministic ordered entries matching server roster order so ALL clients agree on spawn corners!
    const orderedHumans = [];
    const seenIds = new Set();
    for (const r of roster) {
      if (!r || !r.id || seenIds.has(r.id)) continue;
      seenIds.add(r.id);
      const isMe = (r.id === meId);
      orderedHumans.push({
        ...r,
        name: isMe ? ((player && player.name) || r.name || 'Bạn') : r.name,
        isMe,
        isHuman: true
      });
    }
    if (!seenIds.has(meId)) {
      orderedHumans.unshift({
        id: meId,
        name: (player && player.name) || 'Bạn',
        isMe: true,
        isHuman: true,
        team: myTeam
      });
    }
    const cappedHumans = orderedHumans.slice(0, totalSlots);
    const assignedEntries = [];

    if (mode === 'team') {
      const redList = [];
      const blueList = [];
      for (const h of cappedHumans) {
        const t = h.team === 'blue' ? 'blue' : 'red';
        if (t === 'red' && redList.length < maxPerTeam) {
          redList.push({ ...h, team: 'red' });
        } else if (t === 'blue' && blueList.length < maxPerTeam) {
          blueList.push({ ...h, team: 'blue' });
        } else if (redList.length < maxPerTeam) {
          redList.push({ ...h, team: 'red' });
        } else if (blueList.length < maxPerTeam) {
          blueList.push({ ...h, team: 'blue' });
        }
      }

      let aiIdx = 0;
      while (redList.length < maxPerTeam && aiIdx < aiPool.length) {
        redList.push({ ...aiPool[aiIdx++], isMe: false, isHuman: false, team: 'red' });
      }
      while (blueList.length < maxPerTeam && aiIdx < aiPool.length) {
        blueList.push({ ...aiPool[aiIdx++], isMe: false, isHuman: false, team: 'blue' });
      }

      redList.forEach((e, idx) => assignedEntries.push({ ...e, ...redCorners[idx] }));
      blueList.forEach((e, idx) => assignedEntries.push({ ...e, ...blueCorners[idx] }));
    } else {
      const list = cappedHumans.map(h => ({ ...h, team: null }));
      let aiIdx = 0;
      while (list.length < totalSlots && aiIdx < aiPool.length) {
        list.push({ ...aiPool[aiIdx++], isMe: false, isHuman: false, team: null });
      }
      list.forEach((e, idx) => assignedEntries.push({ ...e, ...soloCorners[idx] }));
    }

    this.rivals = [];
    for (const entry of assignedEntries) {
      const pos = this.gridToWorld(entry.gx, entry.gz);
      if (entry.isMe) {
        if (player && player.group) {
          player.group.position.set(pos.x, 0, pos.z);
          player.group.rotation.y = Math.PI;
          player.group.visible = true;
        }
        this.playerState = {
          id: entry.id,
          name: entry.name,
          isMe: true,
          isHuman: true,
          team: entry.team,
          char: player,
          spawnGx: entry.gx,
          spawnGz: entry.gz,
          x: pos.x,
          z: pos.z,
          lives: STARTING_LIVES,
          respawnTimer: 0,
          respawnBeacon: null,
          maxBombs: 1,
          activeBombs: 0,
          range: 1,
          speedLevel: 1,
          shield: 0,
          canKick: false,
          needles: 0,
          boostTimer: 0,
          teleportCooldown: 0,
          killStreak: 0,
          lastKillTime: 0,
          invulnTimer: 0,
          invulnHalo: null,
          trappedTimer: 0,
          bubbleMesh: null,
          shieldMesh: null,
          teamRing: null,
          alive: true,
          eliminated: false,
          kills: 0,
          deaths: 0,
          blocksBroken: 0,
          itemsPicked: 0
        };
        this.attachTeamRing(this.playerState);
      } else {
        const teamPrefix = entry.team === 'red' ? '🔴 ' : entry.team === 'blue' ? '🔵 ' : '';
        const ch = new CozyCharacter({
          id: entry.id,
          name: `${teamPrefix}${entry.name}`,
          color: entry.team === 'red' ? '#ef4444' : entry.team === 'blue' ? '#3b82f6' : (entry.color || '#f59e0b'),
          avatarModel: entry.species || 'cat',
          accessory: entry.accessory || 'none',
          isSelf: false
        });
        ch.group.position.set(pos.x, 0, pos.z);
        if (ch.targetPos) ch.targetPos.set(pos.x, 0, pos.z);
        this.dynamicGroup.add(ch.group);

        const rivalObj = {
          id: entry.id,
          name: entry.name,
          isMe: false,
          isHuman: !!entry.isHuman,
          team: entry.team,
          char: ch,
          spawnGx: entry.gx,
          spawnGz: entry.gz,
          x: pos.x,
          z: pos.z,
          lives: STARTING_LIVES,
          respawnTimer: 0,
          respawnBeacon: null,
          maxBombs: 1,
          activeBombs: 0,
          range: 1,
          speedLevel: 1,
          shield: 0,
          canKick: false,
          needles: 0,
          boostTimer: 0,
          teleportCooldown: 0,
          killStreak: 0,
          lastKillTime: 0,
          invulnTimer: 0,
          invulnHalo: null,
          trappedTimer: 0,
          bubbleMesh: null,
          shieldMesh: null,
          teamRing: null,
          alive: true,
          eliminated: false,
          kills: 0,
          deaths: 0,
          blocksBroken: 0,
          itemsPicked: 0,
          aiTargetTile: null,
          aiThinkTimer: 0.35 + this.nextAiRand() * 0.4,
          aiBombCooldown: 1.5 + this.nextAiRand() * 1.2
        };
        this.attachTeamRing(rivalObj);
        this.rivals.push(rivalObj);
      }
    }
  }

  getAllContestants() {
    return this.playerState ? [this.playerState, ...this.rivals] : [...this.rivals];
  }

  // Pick safest spawn corner for respawn (prefers home corner if safe from bombs!)
  pickSafeRespawnTile(ent) {
    const danger = this.computeDangerSet();
    const corners = [
      { gx: ent.spawnGx, gz: ent.spawnGz },
      { gx: 0, gz: ROWS - 1 },
      { gx: COLS - 1, gz: 0 },
      { gx: 0, gz: 0 },
      { gx: COLS - 1, gz: ROWS - 1 },
      { gx: 6, gz: 0 },
      { gx: 6, gz: ROWS - 1 },
      { gx: 0, gz: 5 },
      { gx: COLS - 1, gz: 5 }
    ];
    for (const c of corners) {
      if (this.grid[c.gz][c.gx] === 0 && !danger.has(`${c.gx},${c.gz}`)) {
        return c;
      }
    }
    // Sudden Death fallback: pick safest interior empty tile (never spawn inside a Sudden Death hard wall!)
    const candidates = [];
    for (let gz = 0; gz < ROWS; gz++) {
      for (let gx = 0; gx < COLS; gx++) {
        if (this.grid[gz][gx] !== 1) {
          candidates.push({
            gx,
            gz,
            isEmpty: this.grid[gz][gx] === 0,
            isSafe: !danger.has(`${gx},${gz}`),
            distCenter: Math.hypot(gx - Math.floor(COLS / 2), gz - Math.floor(ROWS / 2))
          });
        }
      }
    }
    candidates.sort((a, b) =>
      (b.isEmpty - a.isEmpty) ||
      (b.isSafe - a.isSafe) ||
      (a.distCenter - b.distCenter)
    );
    if (candidates.length > 0) {
      return { gx: candidates[0].gx, gz: candidates[0].gz };
    }
    return { gx: ent.spawnGx, gz: ent.spawnGz };
  }

  spawnRespawnBeacon(ent, gx, gz) {
    this.removeRespawnBeacon(ent);
    const { x, z } = this.gridToWorld(gx, gz);
    const bg = new THREE.Group();
    bg.position.set(x, 0, z);
    const col = ent.isMe ? 0xfacc15 : 0x38bdf8;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.52, 0.52, 5.2, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    beam.position.y = 2.6;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.72, 24),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    bg.add(beam, ring);
    this.dynamicGroup.add(bg);
    ent.respawnBeacon = { group: bg, gx, gz };
  }

  removeRespawnBeacon(ent) {
    if (ent && ent.respawnBeacon) {
      this._disposeObj(ent.respawnBeacon.group);
      this.dynamicGroup.remove(ent.respawnBeacon.group);
      ent.respawnBeacon = null;
    }
  }

  attachInvulnHalo(ent) {
    this.removeInvulnHalo(ent);
    if (!ent.char || !ent.char.group) return;
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.08, 8, 22),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.88 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.14;
    ent.char.group.add(halo);
    ent.invulnHalo = halo;
  }

  removeInvulnHalo(ent) {
    if (ent && ent.invulnHalo && ent.char && ent.char.group) {
      this._disposeObj(ent.invulnHalo);
      ent.char.group.remove(ent.invulnHalo);
      ent.invulnHalo = null;
    }
  }

  completeRespawn(ent) {
    let tile = ent.respawnBeacon ? { gx: ent.respawnBeacon.gx, gz: ent.respawnBeacon.gz } : this.pickSafeRespawnTile(ent);
    this.removeRespawnBeacon(ent);

    // Safety: If Sudden Death dropped a hard wall onto the beacon during the 2.4s delay, pick a new safe tile!
    if (!this.isInBounds(tile.gx, tile.gz) || this.grid[tile.gz][tile.gx] === 1) {
      tile = this.pickSafeRespawnTile(ent);
    }

    // Clear any soft block accidentally sitting on spawn tile
    if (this.grid[tile.gz][tile.gx] === 2) {
      this.destroySoftBlock(tile.gx, tile.gz, null);
    }

    const pos = this.gridToWorld(tile.gx, tile.gz);
    ent.x = pos.x;
    ent.z = pos.z;
    ent.alive = true;
    ent.trappedTimer = 0;
    ent.invulnTimer = 3.0; // 3 seconds of spawn protection!

    if (ent.char && ent.char.group) {
      ent.char.group.position.set(pos.x, 0, pos.z);
      if (ent.char.targetPos) ent.char.targetPos.set(pos.x, 0, pos.z);
      ent.char.group.visible = true;
      ent.char.showBubble('✨ HỒI SINH!', true);
    }
    this.attachInvulnHalo(ent);

    // Golden sparkle burst on respawn!
    const starMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), starMat);
      m.position.set(pos.x, 0.6, pos.z);
      this.dynamicGroup.add(m);
      const a = (i / 10) * Math.PI * 2;
      this.particles.push({ mesh: m, vx: Math.cos(a) * 3.0, vy: 3.6, vz: Math.sin(a) * 3.0, life: 0.55 });
    }

    if (ent.isMe || (!ent.isHuman && this.isAiAuthority && this.hasRemoteHumans)) {
      if (typeof this.onLocalAction === 'function') {
        this.onLocalAction({ entityId: ent.isMe ? undefined : ent.id, type: 'respawn', destX: pos.x, destZ: pos.z });
      }
    }
    if (ent.isMe) {
      if (typeof this.onAudio === 'function') this.onAudio('powerup');
    }
    this.emitHUD();
  }

  // =========================================================================
  // 3. GRID MOVEMENT WITH SMOOTH CORNER-SLIDING ASSIST
  // =========================================================================
  isTileBlockedFor(gx, gz, entity) {
    if (!this.isInBounds(gx, gz)) return true;
    if (this.grid[gz][gx] !== 0) return true;
    for (const b of this.bombs) {
      if (b.gx === gx && b.gz === gz) {
        if (b.passThroughIds && b.passThroughIds.has(entity.id)) continue;
        return true;
      }
    }
    return false;
  }

  moveContestant(ent, dx, dz, delta) {
    if (!ent.alive) return false;
    const isTrapped = ent.trappedTimer > 0;
    if (ent.boostTimer > 0) ent.boostTimer = Math.max(0, ent.boostTimer - delta);
    if (ent.teleportCooldown > 0) ent.teleportCooldown = Math.max(0, ent.teleportCooldown - delta);

    const baseSpeed = 4.8 + (ent.speedLevel - 1) * 1.15;
    const boostMult = ent.boostTimer > 0 ? 1.42 : 1.0;
    const spd = isTrapped ? 0.65 : Math.min(10.8, baseSpeed * boostMult);

    const len = Math.hypot(dx, dz);
    if (len < 0.001) {
      if (ent.char) ent.char.isMoving = false;
      return false;
    }

    // 🥾 BOMB KICK MECHANIC: If player has Kick boots & pushes directly into an adjacent bomb, kick it sliding!
    if (!isTrapped && ent.canKick) {
      const kdx = Math.abs(dx) >= Math.abs(dz) ? Math.sign(dx) : 0;
      const kdz = Math.abs(dz) > Math.abs(dx) ? Math.sign(dz) : 0;
      if (kdx !== 0 || kdz !== 0) {
        const curG = this.worldToGrid(ent.x, ent.z);
        const targetBomb = this.bombs.find(b =>
          b.gx === curG.gx + kdx && b.gz === curG.gz + kdz && !b.sliding &&
          (!b.passThroughIds || !b.passThroughIds.has(ent.id))
        );
        if (targetBomb) {
          const nextX = targetBomb.gx + kdx, nextZ = targetBomb.gz + kdz;
          if (this.isInBounds(nextX, nextZ) && this.grid[nextZ][nextX] === 0 && !this.bombs.some(ob => ob !== targetBomb && ob.gx === nextX && ob.gz === nextZ)) {
            targetBomb.sliding = true;
            targetBomb.slideDx = kdx;
            targetBomb.slideDz = kdz;
            if (targetBomb.previewGroup) targetBomb.previewGroup.visible = false;
            if (ent.char) ent.char.showBubble('🥾 ĐÁ BOM!', true);
            if (typeof this.onAudio === 'function') this.onAudio('pop');
            if ((ent.isMe || (!ent.isHuman && this.isAiAuthority && this.hasRemoteHumans)) && typeof this.onLocalAction === 'function') {
              this.onLocalAction({ entityId: ent.id, type: 'kick', gx: targetBomb.gx, gz: targetBomb.gz, kdx, kdz });
            }
          }
        }
      }
    }

    const vx = (dx / len) * spd * delta;
    const vz = (dz / len) * spd * delta;
    const r = TILE * 0.27;
    const halfW = (COLS * TILE) / 2 - 0.1;
    const halfH = (ROWS * TILE) / 2 - 0.1;

    const isBombAllowingEscape = (gx, gz, testX, testZ) => {
      for (const b of this.bombs) {
        if (b.gx !== gx || b.gz !== gz) continue;
        if (b.passThroughIds && b.passThroughIds.has(ent.id)) return true;
        const bw = this.gridToWorld(b.gx, b.gz);
        const halfBox = TILE * 0.5 + r;
        const currentlyOverlapping = Math.abs(ent.x - bw.x) < halfBox && Math.abs(ent.z - bw.z) < halfBox;
        if (currentlyOverlapping && Math.hypot(testX - bw.x, testZ - bw.z) > Math.hypot(ent.x - bw.x, ent.z - bw.z) + 0.0001) {
          return true;
        }
        return false;
      }
      return true;
    };

    const canOccupy = (nx, nz) => {
      for (const [cx, cz] of [[nx - r, nz - r], [nx + r, nz - r], [nx - r, nz + r], [nx + r, nz + r]]) {
        if (Math.abs(cx) > halfW || Math.abs(cz) > halfH) return false;
        const g = this.worldToGrid(cx, cz);
        if (!this.isInBounds(g.gx, g.gz) || this.grid[g.gz][g.gx] !== 0) return false;
        if (!isBombAllowingEscape(g.gx, g.gz, nx, nz)) return false;
      }
      return true;
    };

    let nx = ent.x, nz = ent.z, moved = false;
    if (canOccupy(nx + vx, nz + vz)) {
      nx += vx; nz += vz; moved = true;
    } else {
      if (Math.abs(vx) > 0.0001) {
        if (canOccupy(nx + vx, nz)) {
          nx += vx;
          moved = true;
        } else {
          // Smart Boom-style corner slide toward nearest open row lane
          const curG = this.worldToGrid(nx, nz);
          const stepDist = Math.abs(vx);
          const curCenterZ = this.gridToWorld(curG.gx, curG.gz).z;
          let slideDir = Math.sign(curCenterZ - nz);
          if (slideDir === 0) {
            const lookGx = curG.gx + Math.sign(vx);
            const upOpen = this.isInBounds(lookGx, curG.gz - 1) && !this.isTileBlockedFor(lookGx, curG.gz - 1, ent);
            const dnOpen = this.isInBounds(lookGx, curG.gz + 1) && !this.isTileBlockedFor(lookGx, curG.gz + 1, ent);
            if (upOpen !== dnOpen) slideDir = upOpen ? -1 : 1;
          }
          if (slideDir !== 0 && canOccupy(nx, nz + slideDir * stepDist)) {
            nz += slideDir * stepDist;
            moved = true;
          }
        }
      }
      if (Math.abs(vz) > 0.0001) {
        if (canOccupy(nx, nz + vz)) {
          nz += vz;
          moved = true;
        } else {
          // Smart Boom-style corner slide toward nearest open column lane
          const curG = this.worldToGrid(nx, nz);
          const stepDist = Math.abs(vz);
          const curCenterX = this.gridToWorld(curG.gx, curG.gz).x;
          let slideDir = Math.sign(curCenterX - nx);
          if (slideDir === 0) {
            const lookGz = curG.gz + Math.sign(vz);
            const leftOpen = this.isInBounds(curG.gx - 1, lookGz) && !this.isTileBlockedFor(curG.gx - 1, lookGz, ent);
            const rightOpen = this.isInBounds(curG.gx + 1, lookGz) && !this.isTileBlockedFor(curG.gx + 1, lookGz, ent);
            if (leftOpen !== rightOpen) slideDir = leftOpen ? -1 : 1;
          }
          if (slideDir !== 0 && canOccupy(nx + slideDir * stepDist, nz)) {
            nx += slideDir * stepDist;
            moved = true;
          }
        }
      }
    }

    ent.x = nx;
    ent.z = nz;

    const clearMargin = TILE * 0.5 + r + 0.04;
    for (const b of this.bombs) {
      if (b.passThroughIds && b.passThroughIds.has(ent.id)) {
        const bw = this.gridToWorld(b.gx, b.gz);
        if (Math.abs(ent.x - bw.x) > clearMargin || Math.abs(ent.z - bw.z) > clearMargin) {
          b.passThroughIds.delete(ent.id);
        }
      }
    }

    if (ent.char && ent.char.group) {
      ent.char.group.position.set(ent.x, 0, ent.z);
      if (ent.char.targetPos) ent.char.targetPos.set(ent.x, 0, ent.z);
      ent.char.isMoving = moved && !isTrapped;
      if (moved) {
        const targetRot = Math.atan2(dx, dz);
        let diff = targetRot - ent.char.group.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        ent.char.group.rotation.y += diff * 0.28;
        ent.char.targetRot = ent.char.group.rotation.y;

        // Visible emerald speed trail puffs behind feet when speedLevel >= 2!
        if (!isTrapped && ent.speedLevel >= 2 && Math.random() < 0.35) {
          const puff = new THREE.Mesh(
            new THREE.SphereGeometry(0.11 + (ent.speedLevel - 2) * 0.02, 6, 6),
            new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.75 })
          );
          puff.position.set(ent.x + (Math.random() - 0.5) * 0.3, 0.16, ent.z + (Math.random() - 0.5) * 0.3);
          this.dynamicGroup.add(puff);
          this.particles.push({ mesh: puff, vx: (Math.random() - 0.5) * 0.6, vy: 0.8 + Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.6, life: 0.28 });
        }
      }
    }

    if (!isTrapped) {
      this.checkPowerupPickup(ent);
      this.checkSpecialTileTrigger(ent);
    }
    return moved;
  }

  // Interactive Map Tiles:
  // - Desert Wind Boost Pads (⚡): auto-trigger speed boost when stepping on them
  // - Sakura/Harbor Teleport Pads (🌀): OPT-IN! Humans press [E] / click button when standing on pad (no accidental teleports!)
  getStandingTeleportPad(ent) {
    if (!ent || !ent.alive || ent.trappedTimer > 0 || (ent.teleportCooldown || 0) > 0) return null;
    if (!this.specialTiles || this.specialTiles.length === 0) return null;
    for (const st of this.specialTiles) {
      if (st.type !== 'teleport') continue;
      const pw = this.gridToWorld(st.gx, st.gz);
      if (Math.hypot(ent.x - pw.x, ent.z - pw.z) < TILE * 0.65) {
        return st;
      }
    }
    return null;
  }

  triggerTeleport(ent) {
    if (this.phase !== 'RUNNING' || !ent) return false;
    const st = this.getStandingTeleportPad(ent);
    if (!st) {
      return false;
    }

    // Safety: Prevent teleporting into a Sudden Death hard stone wall!
    if (!this.isInBounds(st.targetGx, st.targetGz) || this.grid[st.targetGz][st.targetGx] === 1) {
      return false;
    }
    if (this.grid[st.targetGz][st.targetGx] === 2) {
      this.destroySoftBlock(st.targetGx, st.targetGz, null);
    }

    const dest = this.gridToWorld(st.targetGx, st.targetGz);
    ent.x = dest.x;
    ent.z = dest.z;
    ent.teleportCooldown = 2.6;
    if (ent.char && ent.char.group) {
      ent.char.group.position.set(dest.x, 0, dest.z);
      if (ent.char.targetPos) ent.char.targetPos.set(dest.x, 0, dest.z);
      ent.char.showBubble('🌀 DỊCH CHUYỂN!', true);
    }
    const tMat = new THREE.MeshBasicMaterial({ color: st.color });
    for (let k = 0; k < 10; k++) {
      const pm = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), tMat);
      pm.position.set(dest.x, 0.7, dest.z);
      this.dynamicGroup.add(pm);
      const a = (k / 10) * Math.PI * 2;
      this.particles.push({ mesh: pm, vx: Math.cos(a) * 3.0, vy: 2.8, vz: Math.sin(a) * 3.0, life: 0.45 });
    }
    if (ent.isMe) {
      if (typeof this.onAudio === 'function') this.onAudio('powerup');
      if (typeof this.onLocalAction === 'function') {
        this.onLocalAction({ type: 'teleport', destX: dest.x, destZ: dest.z });
      }
      this.emitHUD();
    }
    return true;
  }

  checkSpecialTileTrigger(ent) {
    if (!this.specialTiles || this.specialTiles.length === 0) return;
    const g = this.worldToGrid(ent.x, ent.z);
    for (const st of this.specialTiles) {
      if (st.gx !== g.gx || st.gz !== g.gz) continue;
      if (st.type === 'boost' && ent.boostTimer <= 0.3) {
        ent.boostTimer = 1.8;
        if (ent.char) ent.char.showBubble('⚡', true);
        if (ent.isMe && typeof this.onAudio === 'function') this.onAudio('powerup');
        return;
      }
    }
  }

  // 📌 NEEDLE SELF-RESCUE: Pop your own water bubble when trapped!
  useNeedleEscape(ent, fromRemote = false) {
    if (!ent || !ent.alive || ent.trappedTimer <= 0 || (ent.needles || 0) <= 0) return false;
    ent.needles--;
    ent.trappedTimer = 0;
    ent.invulnTimer = 1.8;
    if (ent.bubbleMesh && ent.char && ent.char.group) {
      ent.char.group.remove(ent.bubbleMesh);
      ent.bubbleMesh = null;
    }
    this.attachInvulnHalo(ent);
    if (ent.char) ent.char.showBubble('📌 TỰ CỨU!', true);
    const nMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    for (let i = 0; i < 12; i++) {
      const pm = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), nMat);
      pm.position.set(ent.x, 0.8, ent.z);
      this.dynamicGroup.add(pm);
      const a = (i / 12) * Math.PI * 2;
      this.particles.push({ mesh: pm, vx: Math.cos(a) * 3.4, vy: 3.0, vz: Math.sin(a) * 3.4, life: 0.5 });
    }
    if (typeof this.onAudio === 'function') this.onAudio('powerup');
    if (ent.isMe && !fromRemote && typeof this.onLocalAction === 'function') {
      this.onLocalAction({ type: 'needle' });
    }
    this.emitHUD();
    return true;
  }

  // =========================================================================
  // 4. BOMBS, CROSS EXPLOSIONS (+), POWER-UPS WITH CLEAR ICON SPRITES & BUBBLES
  // =========================================================================
  placeBomb(ent, fromRemote = false, overrideTile = null, fuseCompSec = 0) {
    if (this.phase !== 'RUNNING' || !ent || !ent.alive) return false;
    // If player is trapped in a water bubble and holds a Needle 📌, Space pops the bubble to escape!
    if (ent.trappedTimer > 0) {
      if ((ent.needles || 0) > 0) return this.useNeedleEscape(ent, fromRemote);
      return false;
    }
    if (!fromRemote && ent.activeBombs >= ent.maxBombs) return false;

    const { gx, gz } = overrideTile || this.worldToGrid(ent.x, ent.z);
    if (!this.isInBounds(gx, gz) || this.grid[gz][gx] !== 0) return false;
    if (this.bombs.some(b => b.gx === gx && b.gz === gz)) return false;

    const { x, z } = this.gridToWorld(gx, gz);
    const bombGroup = new THREE.Group();
    bombGroup.position.set(x, 0, z);

    const isFrost = this.currentMapId === 'frost';
    const isHarbor = this.currentMapId === 'harbor';
    const isDesert = this.currentMapId === 'desert';
    const orbColor = isFrost ? 0x0284c7 : (isHarbor ? 0x0ea5e9 : (isDesert ? 0xb45309 : 0x1e293b));
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 14, 12),
      new THREE.MeshStandardMaterial({
        color: orbColor,
        roughness: isHarbor ? 0.18 : 0.28,
        metalness: 0.22
      })
    );
    orb.position.y = 0.46;
    orb.castShadow = true;

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.19, 0.16, 8),
      new THREE.MeshStandardMaterial({ color: isFrost ? 0xbae6fd : 0xfacc15, metalness: 0.55, roughness: 0.3 })
    );
    cap.position.y = 0.92;

    const spark = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshBasicMaterial({ color: (isFrost || isHarbor) ? 0x38bdf8 : 0xff5722 })
    );
    spark.position.y = 1.12;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.48, 0.64, 22),
      new THREE.MeshBasicMaterial({ color: (isFrost || isHarbor) ? 0x38bdf8 : 0xef4444, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;

    bombGroup.add(orb, cap, spark, ring);

    // Visual Ground Cross Blast Preview (+): clearly shows exact blast range (1..4 tiles each direction!)
    const previewGroup = new THREE.Group();
    const previewMat = new THREE.MeshBasicMaterial({
      color: (isFrost || isHarbor) ? 0x38bdf8 : 0xf97316,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide
    });
    const previewGeo = new THREE.PlaneGeometry(TILE * 0.84, TILE * 0.84);
    for (const [ddx, ddz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let step = 1; step <= ent.range; step++) {
        const tx = gx + ddx * step;
        const tz = gz + ddz * step;
        if (!this.isInBounds(tx, tz)) break;
        const cell = this.grid[tz][tx];
        if (cell === 1) break;
        const tileMark = new THREE.Mesh(previewGeo, previewMat);
        tileMark.rotation.x = -Math.PI / 2;
        tileMark.position.set(ddx * step * TILE, 0.035, ddz * step * TILE);
        previewGroup.add(tileMark);
        if (cell === 2) break;
      }
    }
    bombGroup.add(previewGroup);
    this.dynamicGroup.add(bombGroup);

    const passThroughIds = new Set();
    const ptBox = TILE * 0.5 + TILE * 0.27 + 0.02;
    for (const c of this.getAllContestants()) {
      if (c.alive && Math.abs(c.x - x) < ptBox && Math.abs(c.z - z) < ptBox) passThroughIds.add(c.id);
    }

    ent.activeBombs++;
    const compensatedFuse = Math.max(2.05, 2.75 - Math.min(0.35, Math.max(0, fuseCompSec || 0)));
    this.bombs.push({
      owner: ent, gx, gz, x, z, range: ent.range, fuse: compensatedFuse,
      mesh: bombGroup, orb, spark, previewGroup, previewMat, passThroughIds,
      sliding: false, slideDx: 0, slideDz: 0
    });
    if (ent.isMe) this.emitHUD();
    if (typeof this.onAudio === 'function') this.onAudio('place');
    const shouldBroadcastBomb = !fromRemote && (ent.isMe || (!ent.isHuman && this.isAiAuthority && this.hasRemoteHumans));
    if (shouldBroadcastBomb && typeof this.onLocalBombPlaced === 'function') {
      this.onLocalBombPlaced({
        entityId: ent.isMe ? undefined : ent.id,
        gx,
        gz,
        range: ent.range
      });
    }
    return true;
  }

  detonateBomb(bomb) {
    const idx = this.bombs.indexOf(bomb);
    if (idx === -1) return;
    this.bombs.splice(idx, 1);

    if (bomb.mesh) {
      this._disposeObj(bomb.mesh);
      this.dynamicGroup.remove(bomb.mesh);
    }
    if (bomb.owner) {
      bomb.owner.activeBombs = Math.max(0, bomb.owner.activeBombs - 1);
      if (bomb.owner.isMe) this.emitHUD();
    }
    if (typeof this.onAudio === 'function') this.onAudio('explode');

    const affectedTiles = [{ gx: bomb.gx, gz: bomb.gz }];
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const chainQueue = [];
    this._pendingSoftDestroy = this._pendingSoftDestroy || [];
    this._detonateDepth = (this._detonateDepth || 0) + 1;

    for (const [dx, dz] of dirs) {
      for (let step = 1; step <= bomb.range; step++) {
        const tx = bomb.gx + dx * step;
        const tz = bomb.gz + dz * step;
        if (!this.isInBounds(tx, tz)) break;
        const cell = this.grid[tz][tx];
        if (cell === 1) break;
        affectedTiles.push({ gx: tx, gz: tz });
        const otherBomb = this.bombs.find(b => b.gx === tx && b.gz === tz);
        if (otherBomb) chainQueue.push(otherBomb);
        if (cell === 2) {
          this._pendingSoftDestroy.push({ tx, tz, owner: bomb.owner });
          break;
        }
      }
    }

    const blastColor = this.currentMapId === 'frost' ? 0x38bdf8 : 0xf97316;
    const coreColor = this.currentMapId === 'frost' ? 0xe0f2fe : 0xfef08a;

    for (const t of affectedTiles) {
      const { x, z } = this.gridToWorld(t.gx, t.gz);
      const eg = new THREE.Group();
      eg.position.set(x, 0, z);
      const outer = new THREE.Mesh(
        new THREE.BoxGeometry(TILE * 0.92, 0.78, TILE * 0.92),
        new THREE.MeshBasicMaterial({ color: blastColor, transparent: true, opacity: 0.88 })
      );
      outer.position.y = 0.39;
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.48, 8, 8),
        new THREE.MeshBasicMaterial({ color: coreColor, transparent: true, opacity: 0.96 })
      );
      core.position.y = 0.48;
      const shock = new THREE.Mesh(
        new THREE.RingGeometry(0.4, 0.78, 18),
        new THREE.MeshBasicMaterial({ color: coreColor, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
      );
      shock.rotation.x = -Math.PI / 2;
      shock.position.y = 0.08;
      eg.add(outer, core, shock);
      this.dynamicGroup.add(eg);

      this.explosions.push({ gx: t.gx, gz: t.gz, mesh: eg, outer, core, shock, life: 0.62, maxLife: 0.62, owner: bomb.owner });
    }

    for (const cb of chainQueue) this.detonateBomb(cb);
    this._detonateDepth -= 1;
    if (this._detonateDepth === 0 && this._pendingSoftDestroy.length > 0) {
      const seen = new Set();
      for (const item of this._pendingSoftDestroy) {
        const key = `${item.tx},${item.tz}`;
        if (seen.has(key) || this.grid[item.tz]?.[item.tx] !== 2) continue;
        seen.add(key);
        this.destroySoftBlock(item.tx, item.tz, item.owner);
      }
      this._pendingSoftDestroy.length = 0;
    }
  }

  destroySoftBlock(gx, gz, owner) {
    this.grid[gz][gx] = 0;
    const key = `${gx},${gz}`;
    const mesh = this.softMeshes.get(key);
    if (mesh) {
      this._disposeObj(mesh);
      this.dynamicGroup.remove(mesh);
      this.softMeshes.delete(key);
    }
    if (owner) owner.blocksBroken++;

    const { x, z } = this.gridToWorld(gx, gz);
    const cfg = BOMB_MAPS[this.currentMapId] || BOMB_MAPS.sakura;
    const pMat = new THREE.MeshBasicMaterial({ color: cfg.softAccentColor });
    for (let i = 0; i < 6; i++) {
      const pm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), pMat);
      pm.position.set(x, 0.5, z);
      this.dynamicGroup.add(pm);
      const a = Math.random() * Math.PI * 2;
      this.particles.push({ mesh: pm, vx: Math.cos(a) * (2.2 + Math.random() * 2.2), vy: 3.6 + Math.random() * 2.4, vz: Math.sin(a) * (2.2 + Math.random() * 2.2), life: 0.45 });
    }

    const dropRate = this.currentMapId === 'frost' ? 0.58 : 0.50;
    if (owner && this.seededUnit(gx, gz, 2) < dropRate) {
      this.spawnPowerup(gx, gz);
    }
  }

  spawnPowerup(gx, gz) {
    const roll = this.seededUnit(gx, gz, 3);
    let type = 'bomb', color = 0x3b82f6, bgHex = '#2563eb', emoji = '💣', label = '💣 +1 Bom!';
    if (roll < 0.26) {
      type = 'bomb'; color = 0x3b82f6; bgHex = '#2563eb'; emoji = '💣'; label = '💣 +1 Bom!';
    } else if (roll < 0.50) {
      type = 'range'; color = 0xf97316; bgHex = '#ea580c'; emoji = '🔥'; label = '🔥 +1 Tầm Nổ!';
    } else if (roll < 0.68) {
      type = 'speed'; color = 0x10b981; bgHex = '#059669'; emoji = '👟'; label = '👟 Tăng Tốc!';
    } else if (roll < 0.82) {
      type = 'kick'; color = 0xeab308; bgHex = '#ca8a04'; emoji = '🥾'; label = '🥾 Giày Đá Bom!';
    } else if (roll < 0.92) {
      type = 'needle'; color = 0xec4899; bgHex = '#db2777'; emoji = '📌'; label = '📌 Kim Châm Tự Cứu!';
    } else {
      type = 'shield'; color = 0xa855f7; bgHex = '#9333ea'; emoji = '🛡️'; label = '🛡️ Khiên Bảo Vệ!';
    }

    const { x, z } = this.gridToWorld(gx, gz);
    const pg = new THREE.Group();
    pg.position.set(x, 0.55, z);

    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.4, roughness: 0.2 })
    );
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.05, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })
    );
    halo.rotation.x = Math.PI / 2;
    const sprite = new THREE.Sprite(this.getIconSpriteMaterial(emoji, bgHex));
    sprite.scale.set(0.82, 0.82, 1);
    sprite.position.y = 0.72;

    pg.add(gem, halo, sprite);
    this.dynamicGroup.add(pg);
    this.powerups.push({ gx, gz, x, z, type, label, mesh: pg, gem });
  }

  checkPowerupPickup(ent) {
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const pu = this.powerups[i];
      if (Math.hypot(ent.x - pu.x, ent.z - pu.z) < TILE * 0.56) {
        this._disposeObj(pu.mesh);
        this.dynamicGroup.remove(pu.mesh);
        this.powerups.splice(i, 1);
        ent.itemsPicked++;

        let detailToast = pu.label;
        let burstHex = 0xfacc15;
        if (pu.type === 'bomb') {
          ent.maxBombs = Math.min(6, ent.maxBombs + 1);
          burstHex = 0x3b82f6;
          detailToast = `💣 +1 Bom! Giờ bạn đặt được tối đa ${ent.maxBombs} quả bom cùng lúc!`;
        } else if (pu.type === 'range') {
          ent.range = Math.min(4, ent.range + 1);
          burstHex = 0xf97316;
          detailToast = `🔥 +1 Tầm Nổ! Tia nổ chữ thập (+) nay vươn xa ${ent.range} ô mỗi hướng (Tối đa 4 ô)!`;
        } else if (pu.type === 'speed') {
          ent.speedLevel = Math.min(5, ent.speedLevel + 1);
          burstHex = 0x10b981;
          detailToast = `👟 Giày Tốc Độ Cấp ${ent.speedLevel}! Chạy nhanh hơn +${(ent.speedLevel - 1) * 24}%!`;
        } else if (pu.type === 'kick') {
          ent.canKick = true;
          burstHex = 0xeab308;
          detailToast = '🥾 Giày Đá Bom! Đi húc thẳng vào bom để ĐÁ BOM trượt đi tấn công đối thủ!';
        } else if (pu.type === 'needle') {
          ent.needles = Math.min(2, (ent.needles || 0) + 1);
          burstHex = 0xec4899;
          detailToast = `📌 Kim Châm Tự Cứu (${ent.needles}/2)! Khi dính bóng nước, bấm [Space] tự phá bóng thoát hiểm!`;
        } else if (pu.type === 'shield') {
          ent.shield = 1;
          burstHex = 0xa855f7;
          this.attachShieldVisual(ent);
          detailToast = '🛡️ Khiên Bảo Vệ! Chặn miễn phí 1 lần dính tia nổ bom!';
        }

        // Vivid colored pickup celebration burst around player feet!
        const bMat = new THREE.MeshBasicMaterial({ color: burstHex });
        for (let k = 0; k < 10; k++) {
          const pm = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), bMat);
          pm.position.set(ent.x, 0.65, ent.z);
          this.dynamicGroup.add(pm);
          const a = (k / 10) * Math.PI * 2;
          this.particles.push({ mesh: pm, vx: Math.cos(a) * 3.1, vy: 2.8 + Math.random() * 1.6, vz: Math.sin(a) * 3.1, life: 0.45 });
        }

        if (ent.char) ent.char.showBubble(pu.label, true);
        if (ent.isMe || (!ent.isHuman && this.isAiAuthority && this.hasRemoteHumans)) {
          if (typeof this.onLocalAction === 'function') {
            this.onLocalAction({
              entityId: ent.isMe ? undefined : ent.id,
              type: 'pickup',
              gx: pu.gx,
              gz: pu.gz,
              itemType: pu.type
            });
          }
        }
        if (ent.isMe) {
          if (typeof this.onAudio === 'function') this.onAudio('powerup');
          this.emitHUD();
        }
      }
    }
  }

  attachShieldVisual(ent) {
    if (ent.shieldMesh || !ent.char || !ent.char.group) return;
    const sm = new THREE.Mesh(
      new THREE.SphereGeometry(0.92, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.28 })
    );
    sm.position.y = 0.72;
    ent.char.group.add(sm);
    ent.shieldMesh = sm;
  }

  removeShieldVisual(ent) {
    if (ent && ent.shieldMesh && ent.char && ent.char.group) {
      ent.char.group.remove(ent.shieldMesh);
      ent.shieldMesh = null;
    }
  }

  trapInWaterBubble(ent, attacker, fromRemote = false) {
    if (!ent.alive || (!fromRemote && ent.invulnTimer > 0) || ent.trappedTimer > 0) return;
    // Remote humans adjudicate their own hits; non-host clients let Host adjudicate AI hits!
    if (!fromRemote && ((ent.isHuman && !ent.isMe) || (!ent.isHuman && this.isAiAuthority === false))) return;

    const shouldSync = !fromRemote && (ent.isMe || (!ent.isHuman && this.isAiAuthority && this.hasRemoteHumans));

    if (ent.shield > 0) {
      ent.shield = 0;
      ent.invulnTimer = 2.0;
      this.removeShieldVisual(ent);
      this.attachInvulnHalo(ent);
      if (ent.char) ent.char.showBubble('🛡️ ĐỠ ĐÒN!', true);
      if (shouldSync && typeof this.onLocalAction === 'function') {
        this.onLocalAction({
          entityId: ent.isMe ? undefined : ent.id,
          type: 'trap',
          shieldBroken: true,
          targetId: attacker?.id || null
        });
      }
      this.emitHUD();
      return;
    }

    ent.trappedTimer = 3.2;
    ent.trappedBy = attacker;
    if (shouldSync && typeof this.onLocalAction === 'function') {
      this.onLocalAction({
        entityId: ent.isMe ? undefined : ent.id,
        type: 'trap',
        shieldBroken: false,
        targetId: attacker?.id || null
      });
    }
    if (ent.char && ent.char.group) {
      const bubble = new THREE.Mesh(
        new THREE.SphereGeometry(1.06, 18, 14),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.28, transparent: true, opacity: 0.56, roughness: 0.1 })
      );
      bubble.position.y = 0.82;
      ent.char.group.add(bubble);
      ent.bubbleMesh = bubble;
    }

    if (ent.isMe) this.emitHUD();
  }

  // Team Mode: Touching a trapped teammate rescues them immediately!
  rescueFromBubble(ent, rescuer, fromRemote = false) {
    if (!ent.alive || ent.trappedTimer <= 0) return;
    ent.trappedTimer = 0;
    ent.invulnTimer = 1.5;
    if (ent.bubbleMesh && ent.char && ent.char.group) {
      this._disposeObj(ent.bubbleMesh);
      ent.char.group.remove(ent.bubbleMesh);
      ent.bubbleMesh = null;
    }
    this.attachInvulnHalo(ent);
    if (ent.char) ent.char.showBubble('💚 ĐƯỢC CỨU!', true);
    const isAiAuthRescue = !ent.isHuman && this.isAiAuthority && this.hasRemoteHumans;
    if (!fromRemote && ((rescuer && rescuer.isMe) || ent.isMe || isAiAuthRescue) && typeof this.onLocalAction === 'function') {
      this.onLocalAction({ entityId: rescuer?.id || ent.id, type: 'rescue', targetId: ent.id });
    }

    const healMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
    for (let i = 0; i < 10; i++) {
      const pm = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), healMat);
      pm.position.set(ent.x, 0.8, ent.z);
      this.dynamicGroup.add(pm);
      const a = Math.random() * Math.PI * 2;
      this.particles.push({ mesh: pm, vx: Math.cos(a) * 2.5, vy: 3.0 + Math.random() * 2.0, vz: Math.sin(a) * 2.5, life: 0.5 });
    }
    if (typeof this.onAudio === 'function') this.onAudio('powerup');
  }

  // Handle losing 1 life: triggers Respawn Beacon if lives > 0, or permanent elimination if lives === 0!
  popBubbleAndLoseLife(ent, killer = null, fromRemote = false) {
    if (!ent.alive) return;
    if (!fromRemote && ((ent.isHuman && !ent.isMe) || (!ent.isHuman && this.isAiAuthority === false))) return;
    ent.alive = false;
    ent.trappedTimer = 0;
    ent.deaths++;
    if (!fromRemote) {
      ent.lives = Math.max(0, ent.lives - 1);
    }
    const shouldSync = !fromRemote && (ent.isMe || (!ent.isHuman && this.isAiAuthority && this.hasRemoteHumans));
    if (shouldSync && typeof this.onLocalAction === 'function') {
      this.onLocalAction({
        entityId: ent.isMe ? undefined : ent.id,
        type: 'pop-life',
        lives: ent.lives,
        eliminated: ent.lives <= 0,
        killerId: killer?.id || null
      });
    }

    if (ent.bubbleMesh && ent.char && ent.char.group) {
      this._disposeObj(ent.bubbleMesh);
      ent.char.group.remove(ent.bubbleMesh);
      ent.bubbleMesh = null;
    }
    this.removeShieldVisual(ent);
    this.removeInvulnHalo(ent);
    if (ent.char && ent.char.group) ent.char.group.visible = false;

    if (killer && killer !== ent && !this.isSameTeam(killer, ent)) {
      killer.kills++;
      if (this.animTime - (killer.lastKillTime || -99) < 8.0) {
        killer.killStreak = (killer.killStreak || 1) + 1;
      } else {
        killer.killStreak = 1;
      }
      killer.lastKillTime = this.animTime;
    }

    // Splash burst!
    const popMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
    for (let i = 0; i < 12; i++) {
      const pm = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), popMat);
      pm.position.set(ent.x, 0.8, ent.z);
      this.dynamicGroup.add(pm);
      const a = Math.random() * Math.PI * 2;
      this.particles.push({ mesh: pm, vx: Math.cos(a) * (2.6 + Math.random() * 2.4), vy: 3.2 + Math.random() * 2.4, vz: Math.sin(a) * (2.6 + Math.random() * 2.4), life: 0.55 });
    }

    if (typeof this.onAudio === 'function') this.onAudio('pop');

    if (ent.lives > 0) {
      // Schedule Respawn with Golden Light Pillar!
      ent.respawnTimer = RESPAWN_DELAY;
      const safeTile = this.pickSafeRespawnTile(ent);
      this.spawnRespawnBeacon(ent, safeTile.gx, safeTile.gz);
    } else {
      ent.eliminated = true;
    }

    this.emitHUD();
    this.checkWinCondition();
  }

  checkWinCondition() {
    if (this.phase !== 'RUNNING') return;
    const all = this.getAllContestants();
    if (this.gameMode === 'team') {
      const redAlive = all.filter(c => c.team === 'red' && !c.eliminated).length;
      const blueAlive = all.filter(c => c.team === 'blue' && !c.eliminated).length;
      if (redAlive === 0 || blueAlive === 0) {
        this.finishMatch();
      }
    } else {
      const remaining = all.filter(c => !c.eliminated);
      const humanCount = all.filter(c => c.isHuman).length;
      if (remaining.length <= 1 || (humanCount <= 1 && this.playerState.eliminated)) {
        this.finishMatch();
      }
    }
  }

  finishMatch() {
    if (this.phase !== 'RUNNING') return;
    this.phase = 'FINISHED';
    this.clearSuddenDeathWarning();

    const all = this.getAllContestants();
    for (const c of all) {
      this.removeRespawnBeacon(c);
      this.removeInvulnHalo(c);
      this.removeShieldVisual(c);
      if (c.bubbleMesh && c.char && c.char.group) {
        this._disposeObj(c.bubbleMesh);
        c.char.group.remove(c.bubbleMesh);
        c.bubbleMesh = null;
      }
    }
    if (this.playerState && this.playerState.char && this.playerState.char.group) {
      this.playerState.char.group.visible = true;
    }

    let playerWon = false;
    let rank = 1;
    let winningTeam = null;
    let redLives = 0, blueLives = 0, redKills = 0, blueKills = 0;

    if (this.gameMode === 'team') {
      for (const c of all) {
        if (c.team === 'red') { redLives += c.lives; redKills += c.kills; }
        else if (c.team === 'blue') { blueLives += c.lives; blueKills += c.kills; }
      }
      if (redLives > blueLives || (redLives === blueLives && redKills >= blueKills)) {
        winningTeam = 'red';
      } else {
        winningTeam = 'blue';
      }
      playerWon = (this.playerState.team === winningTeam);
      rank = playerWon ? 1 : 2;
    } else {
      const sorted = [...all].sort((a, b) =>
        b.lives - a.lives || b.kills - a.kills || b.blocksBroken - a.blocksBroken
      );
      rank = sorted.findIndex(c => c.isMe) + 1;
      playerWon = (rank === 1 && !this.playerState.eliminated);
    }

    this.emitHUD();
    if (typeof this.onMatchEnd === 'function') {
      this.onMatchEnd({
        won: playerWon,
        rank,
        mode: this.gameMode,
        matchSize: this.matchSize,
        totalContestants: all.length,
        myTeam: this.playerState.team,
        winningTeam,
        redLives,
        blueLives,
        standings: this.getRankedStandings(),
        livesLeft: this.playerState.lives,
        mapName: (BOMB_MAPS[this.currentMapId] || BOMB_MAPS.sakura).name,
        kills: this.playerState.kills,
        blocksBroken: this.playerState.blocksBroken,
        itemsPicked: this.playerState.itemsPicked,
        survivedSec: Math.round(MATCH_DURATION - this.timeLeft)
      });
    }
  }

  // =========================================================================
  // 5. SMART TACTICAL AI
  // =========================================================================
  computeDangerSet() {
    const danger = new Set();
    for (const ex of this.explosions) danger.add(`${ex.gx},${ex.gz}`);
    if (this.suddenDeathWarning) {
      danger.add(`${this.suddenDeathWarning.gx},${this.suddenDeathWarning.gz}`);
    }
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const b of this.bombs) {
      danger.add(`${b.gx},${b.gz}`);
      for (const [dx, dz] of dirs) {
        for (let s = 1; s <= b.range; s++) {
          const tx = b.gx + dx * s, tz = b.gz + dz * s;
          if (!this.isInBounds(tx, tz) || this.grid[tz][tx] === 1) break;
          danger.add(`${tx},${tz}`);
          if (this.grid[tz][tx] === 2) break;
        }
      }
    }
    return danger;
  }

  findNearestSafeTile(startGx, startGz, dangerSet, ent) {
    const visited = new Set([`${startGx},${startGz}`]);
    const queue = [{ gx: startGx, gz: startGz, firstStep: null }];
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (queue.length > 0) {
      const cur = queue.shift();
      if (!dangerSet.has(`${cur.gx},${cur.gz}`) && cur.firstStep) return cur.firstStep;
      for (const [dx, dz] of dirs) {
        const nx = cur.gx + dx, nz = cur.gz + dz;
        const nk = `${nx},${nz}`;
        if (visited.has(nk) || this.isTileBlockedFor(nx, nz, ent)) continue;
        visited.add(nk);
        queue.push({ gx: nx, gz: nz, firstStep: cur.firstStep || { gx: nx, gz: nz } });
      }
    }
    return null;
  }

  canEscapeAfterPlacingBomb(gx, gz, range, ent) {
    const hyp = this.computeDangerSet();
    hyp.add(`${gx},${gz}`);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let s = 1; s <= range; s++) {
        const tx = gx + dx * s, tz = gz + dz * s;
        if (!this.isInBounds(tx, tz) || this.grid[tz][tx] === 1) break;
        hyp.add(`${tx},${tz}`);
        if (this.grid[tz][tx] === 2) break;
      }
    }
    return this.findNearestSafeTile(gx, gz, hyp, ent) !== null;
  }

  nextAiRand() {
    this._aiRngState = (Math.imul(1664525, this._aiRngState || 123456) + 1013904223) >>> 0;
    return this._aiRngState / 4294967296;
  }

  updateAI(rival, delta, dangerSet) {
    if (!rival.alive || rival.isHuman) return;
    if (rival.trappedTimer > 0) {
      if (rival.char) rival.char.isMoving = false;
      return;
    }

    rival.aiThinkTimer -= delta;
    rival.aiBombCooldown = Math.max(0, rival.aiBombCooldown - delta);
    const curG = this.worldToGrid(rival.x, rival.z);
    const inDanger = dangerSet.has(`${curG.gx},${curG.gz}`);

    if (inDanger) {
      const esc = this.findNearestSafeTile(curG.gx, curG.gz, dangerSet, rival);
      if (esc) rival.aiTargetTile = esc;
    } else if (rival.aiThinkTimer <= 0 || !rival.aiTargetTile) {
      rival.aiThinkTimer = 0.28 + this.nextAiRand() * 0.24;
      const allC = this.getAllContestants();
      const trappedAlly = this.gameMode === 'team'
        ? allC.find(c => c.alive && c !== rival && this.isSameTeam(c, rival) && c.trappedTimer > 0 && Math.hypot(c.x - rival.x, c.z - rival.z) < TILE * 6.0)
        : null;
      const trappedEnemy = allC.find(c => c.alive && c !== rival && !this.isSameTeam(c, rival) && c.trappedTimer > 0 && Math.hypot(c.x - rival.x, c.z - rival.z) < TILE * 4.5);
      const nearPowerup = this.powerups.find(p => !dangerSet.has(`${p.gx},${p.gz}`) && Math.hypot(p.gx - curG.gx, p.gz - curG.gz) <= 4);

      if (rival.aiBombCooldown <= 0 && rival.activeBombs < rival.maxBombs) {
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        const nearSoft = dirs.some(([dx, dz]) => this.isInBounds(curG.gx + dx, curG.gz + dz) && this.grid[curG.gz + dz][curG.gx + dx] === 2);
        const nearOpp = allC.some(c => c.alive && c !== rival && !this.isSameTeam(c, rival) && c.trappedTimer <= 0 && Math.hypot(c.x - rival.x, c.z - rival.z) < TILE * 2.5);
        if ((nearSoft || nearOpp) && this.canEscapeAfterPlacingBomb(curG.gx, curG.gz, rival.range, rival)) {
          this.placeBomb(rival);
          rival.aiBombCooldown = 2.1 + this.nextAiRand() * 1.4;
          const esc = this.findNearestSafeTile(curG.gx, curG.gz, this.computeDangerSet(), rival);
          if (esc) rival.aiTargetTile = esc;
          return;
        }
      }

      const safeMoves = [];
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = curG.gx + dx, nz = curG.gz + dz;
        if (!this.isTileBlockedFor(nx, nz, rival) && !dangerSet.has(`${nx},${nz}`)) safeMoves.push({ gx: nx, gz: nz });
      }
      if (safeMoves.length > 0) {
        if (trappedAlly) {
          const tg = this.worldToGrid(trappedAlly.x, trappedAlly.z);
          safeMoves.sort((a, b) => Math.hypot(a.gx - tg.gx, a.gz - tg.gz) - Math.hypot(b.gx - tg.gx, b.gz - tg.gz));
          rival.aiTargetTile = safeMoves[0];
        } else if (trappedEnemy) {
          const tg = this.worldToGrid(trappedEnemy.x, trappedEnemy.z);
          safeMoves.sort((a, b) => Math.hypot(a.gx - tg.gx, a.gz - tg.gz) - Math.hypot(b.gx - tg.gx, b.gz - tg.gz));
          rival.aiTargetTile = safeMoves[0];
        } else if (nearPowerup) {
          safeMoves.sort((a, b) => Math.hypot(a.gx - nearPowerup.gx, a.gz - nearPowerup.gz) - Math.hypot(b.gx - nearPowerup.gx, b.gz - nearPowerup.gz));
          rival.aiTargetTile = safeMoves[0];
        } else {
          const idx = Math.floor(this.nextAiRand() * safeMoves.length);
          rival.aiTargetTile = safeMoves[idx];
        }
      }
    }

    if (rival.aiTargetTile) {
      const tw = this.gridToWorld(rival.aiTargetTile.gx, rival.aiTargetTile.gz);
      const dx = tw.x - rival.x, dz = tw.z - rival.z;
      if (Math.hypot(dx, dz) < 0.14) rival.aiTargetTile = null;
      else this.moveContestant(rival, dx, dz, delta);
    }
  }

  // =========================================================================
  // 6. PER-FRAME UPDATE LOOP
  // =========================================================================
  getRankedStandings() {
    return [...this.getAllContestants()]
      .sort((a, b) => b.lives - a.lives || b.kills - a.kills || b.blocksBroken - a.blocksBroken)
      .map((c, idx) => ({
        rank: idx + 1,
        id: c.id,
        name: c.name,
        isMe: !!c.isMe,
        isHuman: !!c.isHuman,
        team: c.team || null,
        lives: c.lives,
        kills: c.kills,
        blocksBroken: c.blocksBroken,
        eliminated: !!c.eliminated
      }));
  }

  emitHUD() {
    if (typeof this.onHUDUpdate === 'function' && this.playerState) {
      const all = this.getAllContestants();
      const aliveCount = all.filter(c => !c.eliminated).length;
      let redLives = 0, blueLives = 0;
      for (const c of all) {
        if (c.team === 'red') redLives += c.lives;
        else if (c.team === 'blue') blueLives += c.lives;
      }
      this.onHUDUpdate({
        phase: this.phase,
        mode: this.gameMode,
        matchSize: this.matchSize,
        myTeam: this.playerState.team,
        redLives,
        blueLives,
        mapId: this.currentMapId,
        mapName: (BOMB_MAPS[this.currentMapId] || BOMB_MAPS.sakura).name,
        timeLeft: this.timeLeft,
        lives: this.playerState.lives,
        kills: this.playerState.kills,
        aliveCount,
        totalCount: all.length,
        standings: this.getRankedStandings(),
        maxBombs: this.playerState.maxBombs,
        activeBombs: this.playerState.activeBombs,
        range: this.playerState.range,
        speedLevel: this.playerState.speedLevel,
        shield: this.playerState.shield,
        canKick: !!this.playerState.canKick,
        needles: this.playerState.needles || 0,
        isTrapped: this.playerState.trappedTimer > 0,
        canTeleport: Boolean(this.getStandingTeleportPad(this.playerState)),
        suddenDeath: this.suddenDeathAnnounced
      });
    }
  }

  clearSuddenDeathWarning() {
    if (this.suddenDeathWarning && this.suddenDeathWarning.mesh) {
      this._disposeObj(this.suddenDeathWarning.mesh);
      this.dynamicGroup.remove(this.suddenDeathWarning.mesh);
    }
    this.suddenDeathWarning = null;
  }

  scheduleNextSuddenDeathWarning() {
    this.clearSuddenDeathWarning();
    while (this.suddenDeathOrder && this.suddenDeathOrder.length > 0) {
      const tile = this.suddenDeathOrder.shift();
      if (!this.isInBounds(tile.gx, tile.gz) || this.grid[tile.gz][tile.gx] === 1) continue;

      const { x, z } = this.gridToWorld(tile.gx, tile.gz);
      const warnGroup = new THREE.Group();
      warnGroup.position.set(x, 0.045, z);

      const fillMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide
      });
      const fillPlane = new THREE.Mesh(new THREE.PlaneGeometry(TILE * 0.88, TILE * 0.88), fillMat);
      fillPlane.rotation.x = -Math.PI / 2;

      const borderMat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide
      });
      const frameRing = new THREE.Mesh(new THREE.RingGeometry(TILE * 0.34, TILE * 0.46, 4), borderMat);
      frameRing.rotation.x = -Math.PI / 2;
      frameRing.rotation.z = Math.PI / 4;
      frameRing.position.y = 0.01;

      const targetRing = new THREE.Mesh(
        new THREE.RingGeometry(TILE * 0.14, TILE * 0.24, 20),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
      );
      targetRing.rotation.x = -Math.PI / 2;
      targetRing.position.y = 0.015;

      warnGroup.add(fillPlane, frameRing, targetRing);
      this.dynamicGroup.add(warnGroup);
      this.suddenDeathWarning = {
        gx: tile.gx,
        gz: tile.gz,
        mesh: warnGroup,
        fillMat,
        borderMat,
        targetRing,
        elapsed: 0
      };
      return true;
    }
    return false;
  }

  dropSuddenDeathBlock() {
    let tile = null;
    if (this.suddenDeathWarning) {
      tile = { gx: this.suddenDeathWarning.gx, gz: this.suddenDeathWarning.gz };
      this.clearSuddenDeathWarning();
    } else {
      while (this.suddenDeathOrder && this.suddenDeathOrder.length > 0) {
        const cand = this.suddenDeathOrder.shift();
        if (this.isInBounds(cand.gx, cand.gz) && this.grid[cand.gz][cand.gx] !== 1) {
          tile = cand;
          break;
        }
      }
    }
    if (!tile || !this.isInBounds(tile.gx, tile.gz) || this.grid[tile.gz][tile.gx] === 1) return;

    // Crush any soft block sitting on that outer tile
    if (this.grid[tile.gz][tile.gx] === 2) {
      const key = `${tile.gx},${tile.gz}`;
      const sm = this.softMeshes.get(key);
      if (sm) {
        this._disposeObj(sm);
        this.dynamicGroup.remove(sm);
        this.softMeshes.delete(key);
      }
    }
    this.grid[tile.gz][tile.gx] = 1;

    const { x, z } = this.gridToWorld(tile.gx, tile.gz);

    // Clear any buried powerups or bombs sitting on the sealed tile
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const pu = this.powerups[i];
      if (pu.gx === tile.gx && pu.gz === tile.gz) {
        this._disposeObj(pu.mesh);
        this.dynamicGroup.remove(pu.mesh);
        this.powerups.splice(i, 1);
      }
    }
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      if (b.gx === tile.gx && b.gz === tile.gz) {
        if (b.mesh) {
          this._disposeObj(b.mesh);
          this.dynamicGroup.remove(b.mesh);
        }
        if (b.owner) b.owner.activeBombs = Math.max(0, b.owner.activeBombs - 1);
        this.bombs.splice(i, 1);
      }
    }

    const sdBlock = new THREE.Mesh(
      new THREE.BoxGeometry(TILE * 0.92, 1.15, TILE * 0.92),
      new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0xef4444, emissiveIntensity: 0.28, roughness: 0.55 })
    );
    sdBlock.position.set(x, 6.8, z);
    sdBlock.castShadow = true;
    this.dynamicGroup.add(sdBlock);
    this.fallingSuddenBlocks.push({ mesh: sdBlock, x, z, targetY: 0.56, vy: 8.0 });

    // Push any overlapping contestant inward onto nearest open tile BEFORE trapping so Shield/Rescue never traps them inside stone!
    const centerGx = Math.floor(COLS / 2);
    const centerGz = Math.floor(ROWS / 2);
    for (const c of this.getAllContestants()) {
      if (c.alive && Math.hypot(c.x - x, c.z - z) < TILE * 0.72) {
        const openNeighbors = [];
        for (let rz = 0; rz < ROWS; rz++) {
          for (let rx = 0; rx < COLS; rx++) {
            if (this.grid[rz][rx] === 0) {
              openNeighbors.push({
                gx: rx,
                gz: rz,
                dSelf: Math.hypot(rx - tile.gx, rz - tile.gz),
                dCenter: Math.hypot(rx - centerGx, rz - centerGz)
              });
            }
          }
        }
        openNeighbors.sort((a, b) => a.dSelf - b.dSelf || a.dCenter - b.dCenter);
        if (openNeighbors.length > 0) {
          const safeW = this.gridToWorld(openNeighbors[0].gx, openNeighbors[0].gz);
          c.x = safeW.x;
          c.z = safeW.z;
          if (c.char && c.char.group) c.char.group.position.set(c.x, 0, c.z);
        }
        this.trapInWaterBubble(c, null);
      }
    }
  }

  update(delta, keys) {
    if (!this.isActive) return;
    const dt = Math.min(delta, 0.05);
    this.animTime += dt;

    // 1. Ambient Scenery Animations (Aurora waves, flames, Koi fish, cheering snowmen, petals/snow/rising embers!)
    if (this.ambientPoints && this.ambientPointsMeta) {
      const posAttr = this.ambientPoints.geometry.attributes.position;
      const arr = posAttr.array;
      const meta = this.ambientPointsMeta;
      for (let i = 0; i < meta.length; i++) {
        const ap = meta[i];
        const idx = i * 3;
        arr[idx + 1] -= ap.spdY * dt;
        arr[idx] += (ap.driftX + Math.sin(this.animTime * 1.6 + ap.phase) * 0.5) * dt;
        if (ap.spdY > 0 && arr[idx + 1] < 0.1) {
          arr[idx] = (Math.random() - 0.5) * 34;
          arr[idx + 1] = 11 + Math.random() * 3;
          arr[idx + 2] = (Math.random() - 0.5) * 30;
        } else if (ap.spdY < 0 && arr[idx + 1] > 12.5) {
          arr[idx] = (Math.random() - 0.5) * 34;
          arr[idx + 1] = 0.3 + Math.random() * 1.5;
          arr[idx + 2] = (Math.random() - 0.5) * 30;
        }
      }
      posAttr.needsUpdate = true;
    }
    for (const prop of this.animatedProps) {
      if (prop.type === 'flame') {
        const s = 0.85 + Math.sin(this.animTime * 12 + prop.phase) * 0.25;
        prop.mesh.scale.set(s, s * 1.2, s);
        prop.mesh.rotation.y += dt * 4;
      } else if (prop.type === 'float') {
        prop.mesh.position.y = prop.baseY + Math.sin(this.animTime * 2.5 + prop.phase) * 0.16;
        prop.mesh.rotation.y += dt * 1.5;
      } else if (prop.type === 'koi') {
        prop.mesh.position.z = prop.baseZ + Math.sin(this.animTime * 1.4 + prop.phase) * 1.3;
      } else if (prop.type === 'aurora') {
        prop.mesh.position.y = prop.baseY + Math.sin(this.animTime * 0.8 + prop.phase) * 0.8;
        prop.mesh.material.opacity = 0.25 + Math.sin(this.animTime * 1.2 + prop.phase) * 0.12;
      } else if (prop.type === 'cheer') {
        prop.mesh.position.y = prop.baseY + Math.abs(Math.sin(this.animTime * 3.0 + prop.phase)) * 0.24;
      } else if (prop.type === 'spin') {
        prop.mesh.rotation.z += dt * 2.4;
      }
    }

    for (const r of this.rivals) {
      if (r.char) r.char.update(dt);
    }
    if (this.phase !== 'RUNNING') return;

    // 2. Player Movement + Live Teleport Prompt State Check
    if (this.playerState && this.playerState.alive) {
      let ix = 0, iz = 0;
      if (keys.forward) iz -= 1;
      if (keys.backward) iz += 1;
      if (keys.left) ix -= 1;
      if (keys.right) ix += 1;
      this.moveContestant(this.playerState, ix, iz, dt);
      const canTpNow = Boolean(this.getStandingTeleportPad(this.playerState));
      if (canTpNow !== this._lastCanTeleport) {
        this._lastCanTeleport = canTpNow;
        this.emitHUD();
      }
    }

    // 3. Bombs (including kicked sliding bombs! Two-pass safe detonation prevents chain-reaction splice crash!)
    const allForSlide = this.getAllContestants();
    const clearMarginGlobal = TILE * 0.5 + 0.42;
    const bombsToDetonate = [];
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      if (!b) continue;
      if (b.passThroughIds && b.passThroughIds.size > 0) {
        const bw = this.gridToWorld(b.gx, b.gz);
        for (const pid of b.passThroughIds) {
          const ent = allForSlide.find(c => c.id === pid);
          if (!ent || !ent.alive || Math.abs(ent.x - bw.x) > clearMarginGlobal || Math.abs(ent.z - bw.z) > clearMarginGlobal) {
            b.passThroughIds.delete(pid);
          }
        }
      }
      b.fuse -= dt;
      if (b.sliding) {
        const slideSpeed = 10.5;
        const nx = b.x + b.slideDx * slideSpeed * dt;
        const nz = b.z + b.slideDz * slideSpeed * dt;
        const lookX = nx + b.slideDx * TILE * 0.44;
        const lookZ = nz + b.slideDz * TILE * 0.44;
        const lg = this.worldToGrid(lookX, lookZ);
        const hitWall = !this.isInBounds(lg.gx, lg.gz) || this.grid[lg.gz][lg.gx] !== 0;
        const hitOtherBomb = this.bombs.some(ob => ob !== b && ob.gx === lg.gx && ob.gz === lg.gz);
        const hitPlayer = allForSlide.some(c => c.alive && Math.hypot(c.x - nx, c.z - nz) < TILE * 0.55 && (!b.passThroughIds || !b.passThroughIds.has(c.id)));
        if (hitWall || hitOtherBomb || hitPlayer) {
          const snapped = this.worldToGrid(b.x, b.z);
          b.gx = Math.max(0, Math.min(COLS - 1, snapped.gx));
          b.gz = Math.max(0, Math.min(ROWS - 1, snapped.gz));
          const sw = this.gridToWorld(b.gx, b.gz);
          b.x = sw.x; b.z = sw.z;
          b.mesh.position.set(b.x, 0, b.z);
          b.sliding = false;
        } else {
          b.x = nx; b.z = nz;
          const cg = this.worldToGrid(b.x, b.z);
          b.gx = cg.gx; b.gz = cg.gz;
          b.mesh.position.set(b.x, 0, b.z);
        }
      }
      const pulse = 1 + Math.sin(this.animTime * (b.fuse < 0.8 ? 22 : 10)) * 0.12;
      b.orb.scale.set(pulse, 1 / Math.sqrt(pulse), pulse);
      b.spark.rotation.y += dt * 8;
      if (b.previewMat) {
        b.previewMat.opacity = (b.fuse < 0.85 ? 0.56 : 0.34) + Math.sin(this.animTime * (b.fuse < 0.85 ? 20 : 8)) * 0.14;
      }
      if (b.fuse <= 0) bombsToDetonate.push(b);
    }
    for (const b of bombsToDetonate) {
      if (this.bombs.includes(b)) this.detonateBomb(b);
    }

    // 4. Explosions & Hits
    const all = this.getAllContestants();
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.life -= dt;
      const ratio = Math.max(0, ex.life / ex.maxLife);
      ex.outer.material.opacity = ratio * 0.88;
      ex.core.material.opacity = ratio;
      ex.core.scale.setScalar(0.75 + ratio * 0.55);
      if (ex.shock) {
        ex.shock.scale.setScalar(1.0 + (1 - ratio) * 1.1);
        ex.shock.material.opacity = ratio * 0.7;
      }

      if (ratio > 0.25) {
        const ew = this.gridToWorld(ex.gx, ex.gz);
        for (const c of all) {
          if (c.alive && c.trappedTimer <= 0 && Math.hypot(c.x - ew.x, c.z - ew.z) < TILE * 0.56) {
            this.trapInWaterBubble(c, ex.owner);
          }
        }
      }
      if (ex.life <= 0) {
        this._disposeObj(ex.mesh);
        this.dynamicGroup.remove(ex.mesh);
        this.explosions.splice(i, 1);
      }
    }

    // 5. Power-Ups & Burst Particles
    for (const pu of this.powerups) {
      pu.gem.rotation.y += dt * 2.6;
      pu.mesh.position.y = 0.52 + Math.sin(this.animTime * 3.5 + pu.gx) * 0.12;
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy -= 11 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.life <= 0 || p.mesh.position.y < -0.2) {
        this._disposeObj(p.mesh);
        this.dynamicGroup.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }

    // 6. Respawn Timers, Invulnerability Halo & Water Bubbles
    for (const c of all) {
      if (c.eliminated) continue;
      const isNetworkControlled = (c.isHuman && !c.isMe) || (!c.isHuman && this.isAiAuthority === false);

      if (!c.alive && (c.respawnTimer > 0 || (isNetworkControlled && c.lives > 0 && c.respawnTimer > -4.0))) {
        c.respawnTimer -= dt;
        if (c.respawnBeacon) {
          c.respawnBeacon.group.rotation.y += dt * 3.2;
        }
        // Only locally authoritative entities trigger completeRespawn immediately; network entities wait up to 3.5s grace
        if (!isNetworkControlled && c.respawnTimer <= 0) {
          this.completeRespawn(c);
        } else if (isNetworkControlled && c.respawnTimer <= -3.5) {
          this.completeRespawn(c);
        }
        continue;
      }

      if (c.invulnTimer > 0) {
        c.invulnTimer = Math.max(0, c.invulnTimer - dt);
        if (c.invulnHalo) {
          c.invulnHalo.rotation.z += dt * 5;
          c.invulnHalo.visible = Math.floor(this.animTime * 14) % 2 === 0;
        }
        if (c.invulnTimer <= 0) this.removeInvulnHalo(c);
      }

      if (c.trappedTimer > 0 || (isNetworkControlled && c.bubbleMesh && c.trappedTimer > -2.5)) {
        c.trappedTimer -= dt;
        if (c.bubbleMesh) c.bubbleMesh.scale.setScalar(1.0 + Math.sin(this.animTime * 10) * 0.08);
        if (!isNetworkControlled) {
          for (const other of all) {
            if (other !== c && other.alive && other.trappedTimer <= 0) {
              if (Math.hypot(other.x - c.x, other.z - c.z) < TILE * 0.65) {
                if (this.isSameTeam(other, c)) {
                  this.rescueFromBubble(c, other);
                } else {
                  this.popBubbleAndLoseLife(c, other);
                }
                break;
              }
            }
          }
          if (c.alive && c.trappedTimer <= 0) {
            this.popBubbleAndLoseLife(c, c.trappedBy);
          }
        } else if (c.trappedTimer <= -1.8) {
          // Failsafe cleanup if remote pop-life packet was dropped
          c.trappedTimer = 0;
          if (c.bubbleMesh && c.char && c.char.group) {
            this._disposeObj(c.bubbleMesh);
            c.char.group.remove(c.bubbleMesh);
            c.bubbleMesh = null;
          }
        }
      }
    }

    // 6B. Smooth 60-144Hz exponential interpolation for remote human contestants AND non-host AI bots!
    const netAlpha = 1 - Math.exp(-18 * dt);
    const nowMs = performance.now();
    for (const r of this.rivals) {
      const isNetInterp = r.isHuman || this.isAiAuthority === false;
      if (isNetInterp && r.alive && typeof r.netTargetX === 'number' && typeof r.netTargetZ === 'number') {
        r.x += (r.netTargetX - r.x) * netAlpha;
        r.z += (r.netTargetZ - r.z) * netAlpha;
        if (r.netMoving && Math.hypot(r.netTargetX - r.x, r.netTargetZ - r.z) < 0.025 && (nowMs - (r._lastNetAt || 0) > 180)) {
          r.netMoving = false;
        }
        if (r.char && r.char.group) {
          r.char.group.position.set(r.x, 0, r.z);
          if (r.char.targetPos) r.char.targetPos.set(r.x, 0, r.z);
          if (typeof r.netTargetRot === 'number') {
            let diff = r.netTargetRot - r.char.group.rotation.y;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            r.char.group.rotation.y += diff * netAlpha;
            r.char.targetRot = r.char.group.rotation.y;
          }
          r.char.isMoving = !!r.netMoving;
        }
      }
    }

    // 6C. Broadcast local human player position at 20Hz only when changed
    if (this.playerState && this.playerState.alive && typeof this.onLocalStateSync === 'function') {
      this._netSyncTimer += dt;
      if (this._netSyncTimer >= 0.05) {
        this._netSyncTimer = 0;
        const rot = this.playerState.char && this.playerState.char.group ? this.playerState.char.group.rotation.y : 0;
        const moving = !!(this.playerState.char && this.playerState.char.isMoving);
        const movingChanged = moving !== this._lastNetMoving;
        const movedEnough =
          this._lastNetX === undefined ||
          Math.hypot(this.playerState.x - this._lastNetX, this.playerState.z - this._lastNetZ) > 0.015 ||
          Math.abs(rot - (this._lastNetRot || 0)) > 0.03 ||
          movingChanged;
        if (movedEnough) {
          this._lastNetX = this.playerState.x;
          this._lastNetZ = this.playerState.z;
          this._lastNetRot = rot;
          this._lastNetMoving = moving;
          this.onLocalStateSync({
            x: this.playerState.x,
            z: this.playerState.z,
            rot,
            isMoving: moving,
            reliable: movingChanged
          });
        }
      }
    }

    // 7. Host-Authoritative Smart AI (only Host simulates AI and syncs them at ~12Hz to all friends!)
    if (this.isAiAuthority !== false) {
      const dangerSet = this.computeDangerSet();
      this._aiNetSyncTimer = (this._aiNetSyncTimer || 0) + dt;
      const shouldBroadcastAi = this.hasRemoteHumans && typeof this.onLocalStateSync === 'function' && this._aiNetSyncTimer >= 0.085;
      if (shouldBroadcastAi) this._aiNetSyncTimer = 0;

      for (const r of this.rivals) {
        if (!r.isHuman) {
          this.updateAI(r, dt, dangerSet);
          if (shouldBroadcastAi && r.alive) {
            const rot = r.char && r.char.group ? r.char.group.rotation.y : 0;
            this.onLocalStateSync({
              entityId: r.id,
              x: r.x,
              z: r.z,
              rot,
              isMoving: !!(r.char && r.char.isMoving),
              reliable: false
            });
          }
        }
      }
    }

    // 8. Countdown Timer & Sudden Death Shrinking Ring (Final 45s!)
    if (this.suddenDeathWarning) {
      this.suddenDeathWarning.elapsed += dt;
      const pulse = 0.45 + 0.45 * Math.abs(Math.sin(this.animTime * 16));
      this.suddenDeathWarning.fillMat.opacity = 0.25 + pulse * 0.42;
      this.suddenDeathWarning.borderMat.opacity = 0.45 + pulse * 0.55;
      const ratio = Math.max(0.25, 1.0 - (this.suddenDeathWarning.elapsed / 0.8) * 0.72);
      this.suddenDeathWarning.targetRing.scale.setScalar(ratio);
    }
    for (let i = this.fallingSuddenBlocks.length - 1; i >= 0; i--) {
      const fb = this.fallingSuddenBlocks[i];
      fb.vy += 64 * dt;
      fb.mesh.position.y -= fb.vy * dt;
      if (fb.mesh.position.y <= fb.targetY) {
        fb.mesh.position.y = fb.targetY;
        const dustMat = new THREE.MeshBasicMaterial({ color: 0xfca5a5 });
        for (let k = 0; k < 6; k++) {
          const pm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), dustMat);
          pm.position.set(fb.x, 0.22, fb.z);
          this.dynamicGroup.add(pm);
          const a = (k / 6) * Math.PI * 2;
          this.particles.push({ mesh: pm, vx: Math.cos(a) * 2.4, vy: 2.2, vz: Math.sin(a) * 2.4, life: 0.35 });
        }
        this.fallingSuddenBlocks.splice(i, 1);
      }
    }

    const prevSec = Math.ceil(this.timeLeft);
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft <= 45) {
      if (!this.suddenDeathAnnounced) {
        this.suddenDeathAnnounced = true;
        this.scheduleNextSuddenDeathWarning();
        this.emitHUD();
      }
      this.suddenDeathTimer += dt;
      if (this.suddenDeathTimer >= 0.8) {
        this.suddenDeathTimer = 0;
        this.dropSuddenDeathBlock();
        this.scheduleNextSuddenDeathWarning();
      }
    }
    if (Math.ceil(this.timeLeft) !== prevSec) {
      this.emitHUD();
    }
    if (this.timeLeft <= 0) this.finishMatch();
  }
}
