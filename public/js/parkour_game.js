import * as THREE from '/three/build/three.module.js';
import { mergeStaticGroup } from './perf_utils.js';

// =============================================================================
// SKY SANCTUARY: FLOATING TEMPLE GARDENS (THIÊN ĐỈNH PARKOUR 3D — 10 TẦNG)
// Extended 10-Stage Sky Kingdom Expedition (0m -> 128m):
//  - Classic Mechanics: Islands, Stepping Stones, Sky Bridges, Moving Gliders,
//    Rotating Windmills, Lotus Bounce Pads, Crumble Crystals, Wind Updrafts
//  - New Obby / Fall-Guys / Tower Mechanics:
//    * Speed Boost Rings (Vòng Gió Tăng Tốc 3.0s)
//    * Conveyor Sky-Belts (Forward Turbo, Reverse Treadmill & Sideways Drift)
//    * Rotating Sweeper Arms (Chùy Quét Đẩy Lùi)
//    * Bouncy Bumper Pillars (Trụ Nấm Đẩy Bật)
//    * Blinking Ghost Tiles (Đá Ảo Ảnh Nhấp Nháy theo nhịp)
//    * Sweeping Laser Barriers (Thanh Laser Quét dọc hành lang)
//    * Low-Gravity Cosmic Moon Zone (Vùng Không Trọng Lực Tầng 9)
//    * Risk vs Safe Split Route (Tầng 7: Đường An Toàn vs Đường Mạo Hiểm)
// =============================================================================

export class SkyParkourGame {
  constructor(scene, camera, renderer) {
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;

    this.group = new THREE.Group();
    this.group.name = 'sky_sanctuary_parkour';
    this.group.visible = false;
    this.scene.add(this.group);

    this.staticGroup = new THREE.Group();
    this.staticGroup.name = 'sky_parkour_static';
    this.group.add(this.staticGroup);

    // Course Constants (5-Biome 10-Stage Sky Kingdom: 0m -> 136m!)
    this.SUMMIT_Y = 136.0;
    this.TOTAL_CHECKPOINTS = 10;

    // Game State
    this.isActive = false;
    this.animTime = 0;
    this.gameTime = 0;
    this.fallsCount = 0;
    this.currentCheckpointIndex = 0;
    this.isFinished = false;
    this.isTimedOut = false;
    this.timeLimitSec = 0; // 0 = không giới hạn (chế độ thường), >0 = giới hạn giây (Đại Hội Ngẫu Nhiên)
    this.onPartyFinish = null;
    this._partyNotified = false;
    this.highestAltitude = 0;
    this.starsCollected = 0;

    // Smart Auto-Follow Course Camera State (Zero annoying manual spinning!)
    this.camYaw = 0;                // Camera azimuth behind player (0 = looking -Z)
    this.manualCameraCooldown = 0;  // Pauses auto-align briefly after manual mouse drag
    this.courseWaypoints = [];
    this.skyLanterns = [];

    // Pro Platformer Physics State (owned cleanly per run)
    this.phys = {
      vx: 0,
      vy: 0,
      vz: 0,
      isGrounded: true,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      jumpsUsed: 0,
      maxJumps: 2,          // Ground jump + Double Jump!
      jumpHeld: false,
      spinAnimTimer: 0,
      activePlatform: null,
      inUpdraft: false,
      speedBoostTimer: 0,
      inLowGravity: false,
      hitCooldown: 0
    };

    // World collections
    this.platforms = [];
    this.movingPlatforms = [];
    this.rotatingBridges = [];
    this.seesaws = [];
    this.pendulums = [];
    this.windFans = [];
    this.bouncePads = [];
    this.crumbleTiles = [];
    this.blinkingTiles = [];
    this.conveyors = [];
    this.sweepers = [];
    this.bumpers = [];
    this.lasers = [];
    this.speedGates = [];
    this.gravityZones = [];
    this.updrafts = [];
    this.checkpoints = [];
    this.stars = [];
    this.clouds = [];
    this.particles = [];
    this.skyUniforms = null;
    this.skyDome = null;
    this.landingMarker = null;
    this.goldenBell = null;
    this.bellSwingTimer = 0;
    this._puffGeo = new THREE.SphereGeometry(0.14, 6, 6);

    // Shared handcrafted material library
    this.initMaterials();

    // Build entire expanded 10-Stage floating Sky Sanctuary world
    this.buildSkyAndCloudSea();
    this.buildDistantVistaIslands();
    this.buildFloatingSkyLanterns();
    this.build10StageCourse();
    this.buildLandingMarker();
    mergeStaticGroup(this.staticGroup, { disableShadowsOnMerged: false });
  }

  // =========================================================================
  // FLOATING WARM SKY LANTERNS (LỒNG ĐÈN TRỜI BAY LƠ LỬNG)
  // =========================================================================
  buildFloatingSkyLanterns() {
    this.skyLanterns = [];
    const bodyMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.88 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.6 });

    for (let i = 0; i < 34; i++) {
      const lg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.44, 7), bodyMat);
      lg.add(body);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.24, 0.08, 7), capMat);
      top.position.y = 0.24;
      lg.add(top);

      const angle = (i / 34) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 24 + Math.random() * 48;
      const startY = Math.random() * 136;
      lg.position.set(Math.cos(angle) * dist, startY, -90 + Math.sin(angle) * dist * 1.4);
      lg.userData = {
        riseSpeed: 0.45 + Math.random() * 0.55,
        swayPhase: Math.random() * Math.PI * 2,
        baseX: lg.position.x,
        baseZ: lg.position.z
      };
      this.group.add(lg);
      this.skyLanterns.push(lg);
    }
  }

  // =========================================================================
  // SMART AUTO-FOLLOW COURSE CAMERA (NO MORE CONSTANT MANUAL ROTATION!)
  // Automatically glides behind player looking straight toward the next platform!
  // =========================================================================
  onUserCameraDrag() {
    this.manualCameraCooldown = 2.6;
  }

  updateCamera(delta, player, controls, snap = false) {
    if (!player || !player.group || !this.camera || !controls) return;
    const dt = Math.min(delta || 0.016, 0.05);
    const pPos = player.group.position;

    if (this.manualCameraCooldown > 0 && !snap) {
      this.manualCameraCooldown = Math.max(0, this.manualCameraCooldown - dt);
    }

    // 1. Find closest ordered waypoint along the 6-stage sky course (altitude-weighted!)
    let bestIdx = 0;
    let bestScore = Infinity;
    for (let i = 0; i < this.courseWaypoints.length; i++) {
      const wp = this.courseWaypoints[i];
      const dh = Math.hypot(pPos.x - wp.x, pPos.z - wp.z);
      const dy = Math.abs(pPos.y - wp.y);
      const score = dh + dy * 1.9; // strongly prefers current altitude tier!
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    const nextIdx = Math.min(this.courseWaypoints.length - 1, bestIdx + 1);
    const lookWp = this.courseWaypoints[nextIdx] || new THREE.Vector3(0, pPos.y, pPos.z - 8);

    // Ideal camera azimuth placing camera behind player looking toward next platform
    const dxToNext = lookWp.x - pPos.x;
    const dzToNext = lookWp.z - pPos.z;
    let desiredYaw = this.camYaw;
    if (Math.hypot(dxToNext, dzToNext) > 1.2) {
      // Camera sits opposite to forward vector (+sin(yaw), +cos(yaw))
      desiredYaw = Math.atan2(-dxToNext, -dzToNext);
    }

    const camDist = 8.8;
    const camHeight = 4.35;

    if (snap) {
      this.camYaw = desiredYaw;
      this.manualCameraCooldown = 0;
      const tx = pPos.x + Math.sin(this.camYaw) * camDist;
      const tz = pPos.z + Math.cos(this.camYaw) * camDist;
      const ty = pPos.y + camHeight;
      this.camera.position.set(tx, ty, tz);
      controls.target.set(pPos.x - Math.sin(this.camYaw) * 1.4, pPos.y + 1.45, pPos.z - Math.cos(this.camYaw) * 1.4);
      controls.update();
      return;
    }

    // If user manually dragged mouse, let OrbitControls keep their angle; otherwise auto-glide smoothly!
    if (this.manualCameraCooldown <= 0) {
      let diff = desiredYaw - this.camYaw;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      this.camYaw += diff * Math.min(1, dt * 3.0);

      const desiredCamPos = new THREE.Vector3(
        pPos.x + Math.sin(this.camYaw) * camDist,
        pPos.y + camHeight,
        pPos.z + Math.cos(this.camYaw) * camDist
      );
      this.camera.position.lerp(desiredCamPos, Math.min(1, dt * 5.2));
    } else {
      // Preserve user's manual orbit offset while smoothly following player translation
      const prevTarget = controls.target.clone();
      const newTarget = new THREE.Vector3(pPos.x, pPos.y + 1.35, pPos.z);
      const deltaMove = newTarget.clone().sub(prevTarget);
      this.camera.position.addScaledVector(deltaMove, 0.22);
      // Sync camYaw from current manual angle so resuming later is seamless with zero jump!
      const offX = this.camera.position.x - pPos.x;
      const offZ = this.camera.position.z - pPos.z;
      this.camYaw = Math.atan2(offX, offZ);
    }

    const desiredTarget = new THREE.Vector3(
      pPos.x - Math.sin(this.camYaw) * 1.5,
      pPos.y + 1.45,
      pPos.z - Math.cos(this.camYaw) * 1.5
    );
    controls.target.lerp(desiredTarget, Math.min(1, dt * 7.5));
  }

  initMaterials() {
    this.mat = {
      grass: new THREE.MeshStandardMaterial({ color: 0x52b765, roughness: 0.82, flatShading: true }),
      grassLight: new THREE.MeshStandardMaterial({ color: 0x76cc6d, roughness: 0.82, flatShading: true }),
      rockWarm: new THREE.MeshStandardMaterial({ color: 0xb09e8b, roughness: 0.88, flatShading: true }),
      rockDark: new THREE.MeshStandardMaterial({ color: 0x948c84, roughness: 0.88, flatShading: true }),
      marble: new THREE.MeshStandardMaterial({ color: 0xf6f2ea, roughness: 0.50 }),
      marbleTrim: new THREE.MeshStandardMaterial({ color: 0xddd6c9, roughness: 0.60 }),
      jade: new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.28, roughness: 0.35 }),
      gold: new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.30, metalness: 0.72, roughness: 0.24 }),
      wood: new THREE.MeshStandardMaterial({ color: 0xa06035, roughness: 0.78 }),
      woodDark: new THREE.MeshStandardMaterial({ color: 0x6b3e20, roughness: 0.85 }),
      toriiRed: new THREE.MeshStandardMaterial({ color: 0xe03535, roughness: 0.48 }),
      blossom: new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.72, flatShading: true }),
      pine: new THREE.MeshStandardMaterial({ color: 0x227d4a, roughness: 0.82, flatShading: true }),
      lanternOff: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0x64748b, emissiveIntensity: 0.25 }),
      lanternOn: new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.1 }),
      lotusPink: new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xdb2777, emissiveIntensity: 0.28, roughness: 0.42 }),
      lotusGold: new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xeab308, emissiveIntensity: 0.55, roughness: 0.35 }),
      crystal: new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x0ea5e9, emissiveIntensity: 0.42, transparent: true, opacity: 0.88, roughness: 0.15 }),
      crystalWarn: new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf97316, emissiveIntensity: 0.65, transparent: true, opacity: 0.9, roughness: 0.2 }),
      rope: new THREE.MeshStandardMaterial({ color: 0xd6b88d, roughness: 0.9 }),
      beltTrack: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 }),
      beltChevron: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.65, roughness: 0.3 }),
      beltWarnChevron: new THREE.MeshStandardMaterial({ color: 0xfb923c, emissive: 0xea580c, emissiveIntensity: 0.65, roughness: 0.3 }),
      sweeperBar: new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.4, roughness: 0.35 }),
      laserBeam: new THREE.MeshBasicMaterial({ color: 0xff3b5c, transparent: true, opacity: 0.88 }),
      blinkSolid: new THREE.MeshStandardMaterial({ color: 0xa78bfa, emissive: 0x7c3aed, emissiveIntensity: 0.45, transparent: true, opacity: 0.92, roughness: 0.25 }),
      blinkWarn: new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.75, transparent: true, opacity: 0.85, roughness: 0.25 }),
      blinkGhost: new THREE.MeshStandardMaterial({ color: 0xc4b5fd, transparent: true, opacity: 0.18, roughness: 0.4 }),
      bumperPink: new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xdb2777, emissiveIntensity: 0.35, roughness: 0.35 }),
      speedCyan: new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
      // Multi-Biome Materials (Windmill Autumn, Stadium Terracotta, Twilight Citadel, Cosmic Starlight)
      goldMoss: new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.80, flatShading: true }),
      sandstone: new THREE.MeshStandardMaterial({ color: 0xe7d3b0, roughness: 0.72 }),
      stadiumTop: new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.55 }),
      slateRock: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, flatShading: true }),
      twilightTop: new THREE.MeshStandardMaterial({ color: 0x5b21b6, roughness: 0.62 }),
      amethystTrim: new THREE.MeshStandardMaterial({ color: 0xc084fc, emissive: 0x9333ea, emissiveIntensity: 0.32, roughness: 0.35 }),
      cosmicTop: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45 }),
      seesawDeck: new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.52 }),
      dangerZone: new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.42, side: THREE.DoubleSide }),
      windStreak: new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.65 })
    };
  }

  // =========================================================================
  // 1. ALTITUDE-REACTIVE SKY DOME & SEA OF CLOUDS
  // =========================================================================
  buildSkyAndCloudSea() {
    this.skyUniforms = {
      uTopColor: { value: new THREE.Color(0x2563eb) },
      uMidColor: { value: new THREE.Color(0x7dd3fc) },
      uHorizonColor: { value: new THREE.Color(0xfef3c7) },
      uSunDir: { value: new THREE.Vector3(-0.35, 0.38, -0.85).normalize() }
    };

    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y * 0.85 + 0.15, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.05, 0.42, h));
          col = mix(col, uTopColor, smoothstep(0.38, 0.92, h));
          float sunDot = max(dot(d, uSunDir), 0.0);
          col += vec3(1.0, 0.88, 0.62) * pow(sunDot, 10.0) * 0.48;
          col += vec3(1.0, 0.98, 0.92) * smoothstep(0.996, 0.999, sunDot) * 1.3;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(450, 32, 24), skyMat);
    this.group.add(this.skyDome);

    // Soft glowing Sea of Clouds stretching far below the floating islands
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xfffaf0,
      roughness: 0.92,
      flatShading: true,
      transparent: true,
      opacity: 0.92
    });

    for (let i = 0; i < 42; i++) {
      const cg = new THREE.Group();
      const angle = (i / 42) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 16 + Math.random() * 115;
      const y = (i < 26) ? (-13.5 - Math.random() * 6.0) : (10 + Math.random() * 58);
      cg.position.set(Math.cos(angle) * dist, y, -30 + Math.sin(angle) * dist * 1.15);

      const puffs = 3 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const r = (i < 26 ? 6.5 : 3.2) + Math.random() * 3.5;
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), cloudMat);
        m.scale.set(1.5, 0.52, 1.2);
        m.position.set((p - puffs * 0.5) * r * 0.85, (p % 2) * 0.7, (Math.random() - 0.5) * 2.5);
        cg.add(m);
      }
      cg.userData = { speed: 0.45 + Math.random() * 0.65, baseX: cg.position.x };
      this.group.add(cg);
      this.clouds.push(cg);
    }
  }

  // Distant scenic floating islands with waterfalls for majestic Laputa atmosphere
  buildDistantVistaIslands() {
    const waterMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.65 });
    const vistas = [
      { x: -38, y: 12, z: -26, r: 9.5, hasWaterfall: true },
      { x: 42,  y: 24, z: -48, r: 11.0, hasWaterfall: true },
      { x: -46, y: 42, z: -64, r: 10.0, hasWaterfall: true },
      { x: 38,  y: 54, z: -22, r: 8.5, hasWaterfall: false },
      { x: -24, y: 66, z: -92, r: 12.0, hasWaterfall: true },
      { x: 36,  y: 86, z: -125, r: 10.5, hasWaterfall: true },
      { x: -40, y: 106, z: -175, r: 11.5, hasWaterfall: true },
      { x: 34,  y: 122, z: -225, r: 10.0, hasWaterfall: false }
    ];

    vistas.forEach((v) => {
      const g = new THREE.Group();
      g.position.set(v.x, v.y, v.z);

      // Tapered rocky floating spire underside
      const under = new THREE.Mesh(new THREE.ConeGeometry(v.r, v.r * 1.85, 7), this.mat.rockWarm);
      under.rotation.x = Math.PI;
      under.position.y = -v.r * 0.92;
      g.add(under);

      // Lush grass cap
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(v.r * 1.04, v.r * 0.95, 1.4, 8), this.mat.grass);
      cap.position.y = 0.5;
      g.add(cap);

      // Decorative trees on vista island
      this.addStylizedTree(g, -v.r * 0.35, 1.1, 0.6, 1.35, true);
      this.addStylizedTree(g, v.r * 0.3, 1.1, -1.2, 1.15, false);

      // Miniature waterfall pouring into the clouds below
      if (v.hasWaterfall) {
        const wf = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.2, 34, 8, 1, true), waterMat);
        wf.position.set(v.r * 0.72, -16.5, 0);
        g.add(wf);
      }

      this.staticGroup.add(g);
    });
  }

  // =========================================================================
  // 2. HANDCRAFTED ARCHITECTURAL & NATURAL PLATFORM BUILDERS
  // =========================================================================
  addStylizedTree(parent, x, y, z, scale = 1.0, isBlossom = false) {
    const t = new THREE.Group();
    t.position.set(x, y, z);
    t.scale.setScalar(scale);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 1.8, 6), this.mat.woodDark);
    trunk.position.y = 0.9;
    trunk.castShadow = true;
    t.add(trunk);

    if (isBlossom) {
      const offsets = [[0, 2.2, 0, 1.05], [-0.65, 1.85, 0.35, 0.75], [0.68, 1.95, -0.25, 0.78], [0.1, 2.65, -0.2, 0.68]];
      offsets.forEach(([ox, oy, oz, r]) => {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), this.mat.blossom);
        puff.position.set(ox, oy, oz);
        puff.castShadow = true;
        t.add(puff);
      });
    } else {
      for (let i = 0; i < 3; i++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(1.15 - i * 0.25, 1.3, 7), this.mat.pine);
        cone.position.y = 1.5 + i * 0.78;
        cone.castShadow = true;
        t.add(cone);
      }
    }
    parent.add(t);
  }

  addStoneLantern(parent, x, y, z, lit = true) {
    const lg = new THREE.Group();
    lg.position.set(x, y, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.28, 0.25, 6), this.mat.marbleTrim);
    base.position.y = 0.12;
    lg.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.95, 6), this.mat.marbleTrim);
    pole.position.y = 0.68;
    lg.add(pole);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.28), lit ? this.mat.lanternOn : this.mat.lanternOff);
    glow.position.y = 1.28;
    lg.add(glow);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.25, 4), this.mat.rockDark);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 1.56;
    lg.add(roof);
    parent.add(lg);
    return glow;
  }

  // A. Floating Sanctuary Island (Supports 5 Biome Themes: sakura | windmill | stadium | twilight | cosmic)
  createSanctuaryIsland(x, topY, z, radius = 3.8, opts = {}) {
    const theme = opts.theme || 'sakura';
    let underMat = this.mat.rockWarm;
    let collarMat = this.mat.marbleTrim;
    let topMat = opts.lightGrass ? this.mat.grassLight : this.mat.grass;
    let inlayMat = this.mat.marble;
    if (theme === 'windmill') {
      topMat = this.mat.goldMoss;
      collarMat = this.mat.sandstone;
    } else if (theme === 'stadium') {
      underMat = this.mat.slateRock;
      topMat = this.mat.stadiumTop;
      collarMat = this.mat.gold;
    } else if (theme === 'twilight') {
      underMat = this.mat.slateRock;
      topMat = this.mat.twilightTop;
      collarMat = this.mat.amethystTrim;
      inlayMat = this.mat.marbleTrim;
    } else if (theme === 'cosmic') {
      underMat = this.mat.slateRock;
      topMat = this.mat.cosmicTop;
      collarMat = this.mat.gold;
      inlayMat = this.mat.amethystTrim;
    }

    const g = new THREE.Group();
    g.position.set(x, topY, z);

    // Sculpted rocky tapered underside
    const underH = radius * 1.45;
    const under = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.96, underH, 8), underMat);
    under.rotation.x = Math.PI;
    under.position.y = -0.55 - underH * 0.5;
    under.castShadow = true;
    g.add(under);

    // Stone collar band
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.0, radius * 0.94, 0.55, 10), collarMat);
    collar.position.y = -0.32;
    collar.receiveShadow = true;
    g.add(collar);

    // Top deck surface
    const grass = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.97, radius * 1.01, 0.26, 12), topMat);
    grass.position.y = -0.09;
    grass.receiveShadow = true;
    g.add(grass);

    // Inlaid stone center medallion for crisp visual footing
    const inlay = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.52, radius * 0.54, 0.05, 12), inlayMat);
    inlay.position.y = 0.02;
    inlay.receiveShadow = true;
    g.add(inlay);

    // Optional hanging ivy vines
    for (let v = 0; v < 4; v++) {
      const a = v * Math.PI * 0.5 + 0.4;
      const vLen = 1.2 + (v % 2) * 0.9;
      const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.02, vLen, 4), this.mat.pine);
      vine.position.set(Math.cos(a) * radius * 0.92, -0.4 - vLen * 0.5, Math.sin(a) * radius * 0.92);
      g.add(vine);
    }

    if (opts.tree) {
      const ang = opts.treeAngle !== undefined ? opts.treeAngle : 0.7;
      this.addStylizedTree(g, Math.cos(ang) * (radius - 0.9), 0.02, Math.sin(ang) * (radius - 0.9), opts.treeScale || 0.95, !!opts.blossom);
    }
    if (opts.lantern) {
      this.addStoneLantern(g, -radius * 0.65, 0.02, radius * 0.45, true);
    }

    this.staticGroup.add(g);
    this.platforms.push({
      shape: 'circle',
      x, z,
      topY,
      bottomY: topY - 1.4,
      radius: radius * 0.98,
      type: 'island',
      mesh: g
    });
    return g;
  }

  // B. Carved Temple Stepping Stone (Supports biome themes: marble/stadium/twilight/cosmic!)
  createTempleStone(x, topY, z, radius = 1.9, accent = 'jade', theme = 'sakura') {
    const g = new THREE.Group();
    g.position.set(x, topY, z);

    let slabMat = this.mat.marble;
    let underMat = this.mat.rockDark;
    if (theme === 'stadium') { slabMat = this.mat.sandstone; underMat = this.mat.slateRock; }
    else if (theme === 'twilight') { slabMat = this.mat.twilightTop; underMat = this.mat.slateRock; }
    else if (theme === 'cosmic') { slabMat = this.mat.cosmicTop; underMat = this.mat.slateRock; }

    // Tapered floating stone core
    const under = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.85, radius * 1.1, 8), underMat);
    under.rotation.x = Math.PI;
    under.position.y = -0.35 - radius * 0.55;
    g.add(under);

    // Carved slab
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.92, 0.42, 8), slabMat);
    slab.position.y = -0.21;
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(slab);

    // Bright landing trim ring for instant depth perception
    const trimMat = accent === 'gold' ? this.mat.gold : (accent === 'amethyst' ? this.mat.amethystTrim : this.mat.jade);
    const trimRing = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.64, radius * 0.78, 8),
      trimMat
    );
    trimRing.rotation.x = -Math.PI / 2;
    trimRing.position.y = 0.015;
    g.add(trimRing);

    this.staticGroup.add(g);
    this.platforms.push({
      shape: 'circle',
      x, z,
      topY,
      bottomY: topY - 0.8,
      radius: radius * 0.98,
      type: 'stone',
      mesh: g
    });
    return g;
  }

  // C. Timber Sky Bridge (Exact oriented rectangle box collision!)
  createSkyBridge(x1, y1, z1, x2, y2, z2, width = 2.0) {
    const start = new THREE.Vector3(x1, y1, z1);
    const end = new THREE.Vector3(x2, y2, z2);
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    const dir = new THREE.Vector3().subVectors(end, start);
    const flatLen = Math.hypot(dir.x, dir.z);
    const yaw = Math.atan2(dir.x, dir.z);

    const g = new THREE.Group();
    const plankCount = Math.max(5, Math.round(flatLen / 0.72));

    for (let i = 0; i < plankCount; i++) {
      const t = (i + 0.5) / plankCount;
      const p = new THREE.Vector3().lerpVectors(start, end, t);
      const plank = new THREE.Mesh(new THREE.BoxGeometry(width, 0.16, 0.58), this.mat.wood);
      plank.position.set(p.x, p.y - 0.08, p.z);
      plank.rotation.y = yaw;
      plank.castShadow = true;
      plank.receiveShadow = true;
      g.add(plank);

      // Register smooth overlapping circular/box footsteps along inclined bridge
      this.platforms.push({
        shape: 'box',
        x: p.x,
        z: p.z,
        halfW: width * 0.52,
        halfD: 0.55,
        yaw,
        topY: p.y,
        bottomY: p.y - 0.6,
        type: 'bridge'
      });
    }

    // Side rope handrails
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    [-1, 1].forEach((side) => {
      const pA = start.clone().addScaledVector(right, side * width * 0.48).add(new THREE.Vector3(0, 0.75, 0));
      const pB = end.clone().addScaledVector(right, side * width * 0.48).add(new THREE.Vector3(0, 0.75, 0));
      const pM = mid.clone().addScaledVector(right, side * width * 0.48).add(new THREE.Vector3(0, 0.42, 0));
      const curve = new THREE.CatmullRomCurve3([pA, pM, pB]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.04, 6, false), this.mat.rope));

      // End posts
      [start, end].forEach((ep) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 1.0, 6), this.mat.woodDark);
        post.position.copy(ep).addScaledVector(right, side * width * 0.48).add(new THREE.Vector3(0, 0.45, 0));
        g.add(post);
      });
    });

    this.staticGroup.add(g);
    return g;
  }

  // D. Moving Wind-Glider Sky Ferry (Smoothly carries the player!)
  createMovingGlider(x1, y1, z1, x2, y2, z2, halfSize = 1.65, speed = 0.55, phase = 0) {
    const g = new THREE.Group();
    g.position.set(x1, y1, z1);

    // Crafted wooden sky-deck with brass corner brackets
    const deck = new THREE.Mesh(new THREE.BoxGeometry(halfSize * 2, 0.32, halfSize * 2), this.mat.wood);
    deck.position.y = -0.16;
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);

    const inlay = new THREE.Mesh(new THREE.BoxGeometry(halfSize * 1.5, 0.05, halfSize * 1.5), this.mat.marble);
    inlay.position.y = 0.015;
    g.add(inlay);

    // Glowing wind-rune core & twin brass propellers underneath
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), this.mat.crystal);
    core.position.y = -0.58;
    g.add(core);

    const propellers = [];
    [-halfSize * 0.85, halfSize * 0.85].forEach((px) => {
      const prop = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.06, 0.16), this.mat.gold);
      prop.position.set(px, -0.36, 0);
      g.add(prop);
      propellers.push(prop);
    });

    // Subtle visual wind-path guide dots between endpoints
    const pStart = new THREE.Vector3(x1, y1, z1);
    const pEnd = new THREE.Vector3(x2, y2, z2);
    for (let i = 1; i < 6; i++) {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.45 })
      );
      dot.position.lerpVectors(pStart, pEnd, i / 6);
      dot.position.y -= 0.2;
      this.group.add(dot);
    }

    this.group.add(g);

    const plat = {
      shape: 'box',
      x: x1, z: z1,
      topY: y1,
      bottomY: y1 - 0.7,
      halfW: halfSize,
      halfD: halfSize,
      yaw: 0,
      type: 'moving',
      mesh: g,
      start: pStart,
      end: pEnd,
      speed,
      phase,
      propellers,
      dx: 0, dy: 0, dz: 0
    };
    this.platforms.push(plat);
    this.movingPlatforms.push(plat);
    return plat;
  }

  // E. Rotating Ancient Windmill Bridge (4 broad plank blades)
  createRotatingWindmill(cx, topY, cz, armLength = 5.4, armWidth = 1.65, rotSpeed = 0.42) {
    const hub = new THREE.Group();
    hub.position.set(cx, topY, cz);

    // Central carved hub island
    const centerCyl = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.35, 0.65, 10), this.mat.marble);
    centerCyl.position.y = -0.30;
    centerCyl.receiveShadow = true;
    hub.add(centerCyl);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.4, 6), this.mat.gold);
    spire.position.y = 0.7;
    hub.add(spire);

    // 2 crossing full-span wooden beams (= 4 arms)
    const beam1 = new THREE.Mesh(new THREE.BoxGeometry(armLength * 2, 0.24, armWidth), this.mat.wood);
    beam1.position.y = -0.12;
    beam1.castShadow = true;
    beam1.receiveShadow = true;
    hub.add(beam1);

    const beam2 = new THREE.Mesh(new THREE.BoxGeometry(armWidth, 0.24, armLength * 2), this.mat.wood);
    beam2.position.y = -0.12;
    beam2.castShadow = true;
    beam2.receiveShadow = true;
    hub.add(beam2);

    // Golden edge tips for crisp readability
    [[-armLength, 0], [armLength, 0], [0, -armLength], [0, armLength]].forEach(([bx, bz]) => {
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), this.mat.gold);
      tip.position.set(bx, 0.12, bz);
      hub.add(tip);
    });

    this.group.add(hub);

    const bridge = {
      hub,
      cx, topY, cz,
      armLength,
      armWidth,
      rotSpeed,
      angle: 0
    };
    this.rotatingBridges.push(bridge);

    // Register 2 dynamic rotating box colliders + 1 center circle collider
    const p1 = { shape: 'box', x: cx, z: cz, topY, bottomY: topY - 0.6, halfW: armLength, halfD: armWidth * 0.54, yaw: 0, type: 'rotating', bridge, offsetYaw: 0 };
    const p2 = { shape: 'box', x: cx, z: cz, topY, bottomY: topY - 0.6, halfW: armWidth * 0.54, halfD: armLength, yaw: 0, type: 'rotating', bridge, offsetYaw: 0 };
    const centerHub = { shape: 'circle', x: cx, z: cz, topY, bottomY: topY - 0.65, radius: 1.55, type: 'rotating', bridge };
    this.platforms.push(p1, p2, centerHub);
    bridge.colliders = [p1, p2];
    return bridge;
  }

  // F. Giant Lotus Blossom Bounce Pad (Launches player smoothly to higher tier!)
  createLotusBouncePad(x, baseY, z, radius = 1.95, bounceVel = 17.5) {
    const g = new THREE.Group();
    g.position.set(x, baseY, z);

    // Floating lilypad stone base
    const base = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.9, radius * 0.65, 0.5, 10), this.mat.grass);
    base.position.y = -0.25;
    g.add(base);

    // Petals group (squashes & stretches when bounced!)
    const blossomGroup = new THREE.Group();
    const numPetals = 8;
    for (let i = 0; i < numPetals; i++) {
      const ang = (i / numPetals) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.52, 8, 6), this.mat.lotusPink);
      petal.scale.set(0.65, 0.25, 1.35);
      petal.position.set(Math.sin(ang) * radius * 0.62, 0.14, Math.cos(ang) * radius * 0.62);
      petal.rotation.y = ang;
      petal.rotation.x = -0.22;
      blossomGroup.add(petal);
    }

    // Glowing bouncy golden pollen cushion
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.68, radius * 0.72, 0.32, 12), this.mat.lotusGold);
    cushion.position.y = 0.16;
    blossomGroup.add(cushion);

    // Rising energy ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.75, radius * 1.02, 18),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.35;
    g.add(ring);

    g.add(blossomGroup);
    this.group.add(g);

    const pad = {
      shape: 'circle',
      x, z,
      topY: baseY + 0.34,
      bottomY: baseY - 0.6,
      radius: radius * 0.96,
      type: 'bounce',
      bounceVel,
      blossomGroup,
      ring,
      squashTimer: 0
    };
    this.platforms.push(pad);
    this.bouncePads.push(pad);
    return pad;
  }

  // G. Fragile Cloud-Crystal Tile (Shakes 0.85s -> shatters for 2.4s -> reforms!)
  createCrumbleCrystal(x, topY, z, halfSize = 1.55) {
    const g = new THREE.Group();
    g.position.set(x, topY, z);

    const slabMat = this.mat.crystal.clone();
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(halfSize * 1.12, halfSize * 0.85, 0.38, 6), slabMat);
    slab.position.y = -0.19;
    g.add(slab);

    const rim = new THREE.Mesh(
      new THREE.RingGeometry(halfSize * 0.78, halfSize * 0.96, 6),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.015;
    g.add(rim);

    this.group.add(g);

    const tile = {
      shape: 'circle',
      x, z,
      topY,
      bottomY: topY - 0.6,
      radius: halfSize * 1.08,
      type: 'crumble',
      mesh: g,
      slab,
      basePos: new THREE.Vector3(x, topY, z),
      state: 'solid', // solid -> shaking -> gone
      timer: 0,
      solid: true
    };
    this.platforms.push(tile);
    this.crumbleTiles.push(tile);
    return tile;
  }

  // H. Swirling Wind Updraft Column (Lifts player gracefully upward!)
  createWindUpdraft(x, baseY, z, height = 9.5, radius = 2.0) {
    const g = new THREE.Group();
    g.position.set(x, baseY, z);

    // Stone wind-vent pedestal at bottom
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.85, radius, 0.45, 10), this.mat.marbleTrim);
    vent.position.y = -0.22;
    g.add(vent);

    const rings = [];
    for (let i = 0; i < 6; i++) {
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(radius * (0.65 + (i % 2) * 0.15), 0.06, 6, 18, Math.PI * 1.4),
        new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.62 })
      );
      r.rotation.x = Math.PI / 2;
      r.position.y = (i / 6) * height;
      g.add(r);
      rings.push(r);
    }

    this.group.add(g);

    // Also register pedestal as safe floor
    this.platforms.push({
      shape: 'circle',
      x, z,
      topY: baseY,
      bottomY: baseY - 0.8,
      radius: radius * 0.9,
      type: 'stone'
    });

    this.updrafts.push({
      x, baseY, z, height, radius, group: g, rings
    });
  }

  // I. Traditional Torii Gate Checkpoint with Igniting Golden Lanterns
  createCheckpoint(index, name, x, y, z, yaw = 0, respawnYaw = Math.PI) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = yaw;

    // Torii Archway
    const span = 2.6;
    [-span * 0.5, span * 0.5].forEach((px) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.6, 8), this.mat.toriiRed);
      col.position.set(px, 1.8, 0);
      col.castShadow = true;
      g.add(col);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.35, 8), this.mat.rockDark);
      foot.position.set(px, 0.18, 0);
      g.add(foot);
    });
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(span + 1.2, 0.26, 0.34), this.mat.toriiRed);
    topBeam.position.set(0, 3.62, 0);
    g.add(topBeam);
    const subBeam = new THREE.Mesh(new THREE.BoxGeometry(span + 0.4, 0.16, 0.20), this.mat.toriiRed);
    subBeam.position.set(0, 3.05, 0);
    g.add(subBeam);
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.52, 0.14), this.mat.gold);
    plaque.position.set(0, 3.32, 0);
    g.add(plaque);

    // Twin Stone Lanterns that light up brightly when Checkpoint is activated!
    const isStart = index === 0;
    const glowL = this.addStoneLantern(g, -span * 0.5 - 0.72, 0, 0.35, isStart);
    const glowR = this.addStoneLantern(g, span * 0.5 + 0.72, 0, 0.35, isStart);

    // Subtle ground halo ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.75, 2.05, 24),
      new THREE.MeshBasicMaterial({
        color: isStart ? 0x22c55e : 0x38bdf8,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    g.add(ring);

    this.group.add(g);

    this.checkpoints.push({
      index,
      name,
      x, y, z,
      yaw,
      respawnYaw,
      radius: 4.5,
      group: g,
      ring,
      lanterns: [glowL, glowR],
      activated: isStart
    });
  }

  // J. Collectible Golden Sky Star (Guides the player's eyes along the route!)
  createSkyStar(x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), this.mat.gold);
    core.scale.set(1.0, 1.3, 0.65);
    g.add(core);

    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.48, 0.60, 16),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    g.add(halo);

    this.group.add(g);
    this.stars.push({
      x, baseY: y, z,
      group: g,
      collected: false
    });
  }

  // K. Conveyor Sky-Belt (Forward Turbo, Reverse Treadmill, or Sideways Drift!)
  // pushMode: 'forward' | 'backward' | 'left' | 'right'
  createConveyorBelt(x1, y1, z1, x2, y2, z2, width = 3.0, beltSpeed = 3.2, pushMode = 'forward') {
    const start = new THREE.Vector3(x1, y1, z1);
    const end = new THREE.Vector3(x2, y2, z2);
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    const dir = new THREE.Vector3().subVectors(end, start);
    const flatLen = Math.hypot(dir.x, dir.z);
    const yaw = Math.atan2(dir.x, dir.z);
    const slopePitch = Math.atan2(dir.y, Math.max(0.01, flatLen));

    const g = new THREE.Group();
    g.position.copy(mid);
    g.rotation.y = yaw;

    // Frame deck
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.4, 0.34, flatLen + 0.6),
      this.mat.marbleTrim
    );
    frame.position.y = -0.17;
    frame.rotation.x = -slopePitch;
    g.add(frame);

    const track = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.08, flatLen + 0.3),
      this.mat.beltTrack
    );
    track.position.y = -0.02;
    track.rotation.x = -slopePitch;
    g.add(track);

    // Animated directional chevron strips on top of conveyor!
    const chevMat = (pushMode === 'forward') ? this.mat.beltChevron : this.mat.beltWarnChevron;
    const chevrons = [];
    const count = Math.max(4, Math.floor(flatLen / 1.5));
    const forwardVec = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const rightVec = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    let pushVec = forwardVec.clone();
    let chevYaw = 0;
    if (pushMode === 'backward') { pushVec.negate(); chevYaw = Math.PI; }
    else if (pushMode === 'left') { pushVec = rightVec.clone().negate(); chevYaw = -Math.PI / 2; }
    else if (pushMode === 'right') { pushVec = rightVec.clone(); chevYaw = Math.PI / 2; }

    for (let i = 0; i < count; i++) {
      const ch = new THREE.Mesh(new THREE.RingGeometry(width * 0.2, width * 0.34, 3), chevMat);
      ch.rotation.x = -Math.PI / 2;
      ch.rotation.z = chevYaw + Math.PI;
      const frac = (i + 0.5) / count - 0.5;
      ch.position.set(0, 0.04 + frac * dir.y, frac * flatLen);
      g.add(ch);
      chevrons.push({ mesh: ch, baseFrac: (i + 0.5) / count });
    }
    this.group.add(g);

    // Register segmented OBB platforms along conveyor so slope elevation stays exact
    const segs = Math.max(4, Math.round(flatLen / 1.1));
    const segHalfD = (flatLen / segs) * 0.62;
    for (let i = 0; i < segs; i++) {
      const t = (i + 0.5) / segs;
      const p = new THREE.Vector3().lerpVectors(start, end, t);
      this.platforms.push({
        shape: 'box',
        x: p.x,
        z: p.z,
        halfW: width * 0.52,
        halfD: segHalfD,
        yaw,
        topY: p.y,
        bottomY: p.y - 0.65,
        type: 'conveyor',
        pushX: pushVec.x * beltSpeed,
        pushZ: pushVec.z * beltSpeed
      });
    }

    this.conveyors.push({ group: g, chevrons, flatLen, width, dy: dir.y, beltSpeed, pushMode });
    return g;
  }

  // L. Rotating Sweeper Arm (Fall Guys padded spinning bar that knocks you back if hit!)
  createSweeperArm(cx, baseY, cz, armRadius = 4.0, rotSpeed = 1.45, doubleArm = true) {
    const g = new THREE.Group();
    g.position.set(cx, baseY, cz);

    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.68, 1.05, 10), this.mat.gold);
    turret.position.y = 0.52;
    g.add(turret);

    const spinner = new THREE.Group();
    spinner.position.y = 0.62;
    const armCount = doubleArm ? 2 : 1;
    for (let i = 0; i < armCount; i++) {
      const barPivot = new THREE.Group();
      barPivot.rotation.y = i * Math.PI;
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, armRadius, 8), this.mat.sweeperBar);
      beam.rotation.z = Math.PI / 2;
      beam.position.x = armRadius * 0.5;
      barPivot.add(beam);

      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), this.mat.gold);
      tip.position.x = armRadius;
      barPivot.add(tip);
      spinner.add(barPivot);
    }
    g.add(spinner);
    this.group.add(g);

    this.sweepers.push({
      cx, baseY, cz, armRadius, rotSpeed, doubleArm, angle: 0, spinner
    });
  }

  // M. Bouncy Bumper Pillar (Fall Guys spring mushroom bumper!)
  createBumperPillar(x, baseY, z, radius = 0.85) {
    const g = new THREE.Group();
    g.position.set(x, baseY, z);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.5, radius * 0.65, 1.05, 10), this.mat.marble);
    stem.position.y = 0.52;
    g.add(stem);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.92, 0.45, 12), this.mat.bumperPink);
    cap.position.y = 1.08;
    g.add(cap);

    const crown = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.6, radius * 0.72, 0.16, 12), this.mat.gold);
    crown.position.y = 1.35;
    g.add(crown);

    this.group.add(g);
    this.bumpers.push({ x, baseY, z, radius, group: g, bounceTimer: 0 });
  }

  // N. Blinking Ghost Tile (Alternates Solid -> Warning Amber -> Transparent Ghost -> Solid!)
  createBlinkingTile(x, topY, z, halfSize = 1.65, phaseOffset = 0, period = 3.8) {
    const g = new THREE.Group();
    g.position.set(x, topY, z);

    const slabMat = this.mat.blinkSolid.clone();
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(halfSize * 1.08, halfSize * 0.88, 0.36, 6), slabMat);
    slab.position.y = -0.18;
    g.add(slab);

    const rim = new THREE.Mesh(
      new THREE.RingGeometry(halfSize * 0.75, halfSize * 0.95, 6),
      new THREE.MeshBasicMaterial({ color: 0xe9d5ff, transparent: true, opacity: 0.78, side: THREE.DoubleSide })
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.015;
    g.add(rim);

    this.group.add(g);
    const tile = {
      shape: 'circle',
      x, z,
      topY,
      bottomY: topY - 0.6,
      radius: halfSize * 1.05,
      type: 'crumble', // Uses same solid toggle check cleanly!
      isBlinking: true,
      mesh: g,
      slab,
      slabMat,
      basePos: new THREE.Vector3(x, topY, z),
      phaseOffset,
      period,
      solid: true
    };
    this.platforms.push(tile);
    this.blinkingTiles.push(tile);
    return tile;
  }

  // O. Sweeping Laser Barrier (Oscillates smoothly along track at ankle/waist height!)
  createLaserBar(x1, y, z1, x2, z2, barHalfW = 1.85, speed = 0.85, phase = 0) {
    const g = new THREE.Group();
    g.position.set(x1, y + 0.52, z1);

    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, barHalfW * 2, 8), this.mat.laserBeam);
    beam.rotation.z = Math.PI / 2;
    g.add(beam);

    [-barHalfW, barHalfW].forEach((ex) => {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), this.mat.gold);
      cap.position.x = ex;
      g.add(cap);
    });

    this.group.add(g);
    this.lasers.push({
      start: new THREE.Vector3(x1, y + 0.52, z1),
      end: new THREE.Vector3(x2, y + 0.52, z2),
      barHalfW,
      speed,
      phase,
      group: g,
      curPos: new THREE.Vector3(x1, y + 0.52, z1)
    });
  }

  // P. Speed Boost Ring Gate (Grants 3.0s speed burst & restores Double Jump!)
  createSpeedGate(x, y, z, yaw = 0, radius = 1.75, duration = 3.0) {
    const g = new THREE.Group();
    g.position.set(x, y + radius * 0.85, z);
    g.rotation.y = yaw;

    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.14, 8, 22), this.mat.speedCyan);
    g.add(ring);

    const inner = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.72, radius * 0.88, 20),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
    );
    g.add(inner);

    this.group.add(g);
    this.speedGates.push({
      x, y: y + radius * 0.85, z, radius: radius + 0.45, duration, group: g, ring, cooldown: 0
    });
  }

  // Q. Low-Gravity Cosmic Moon Zone (Reduces gravity smoothly for floaty moon jumps!)
  createGravityZone(cx, baseY, cz, radius = 18.0, height = 22.0, gravScale = 0.56) {
    const g = new THREE.Group();
    g.position.set(cx, baseY, cz);

    // Subtle glowing cosmic aura rings around zone boundary
    const rings = [];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(radius * (0.85 - i * 0.12), 0.10, 6, 36),
        new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.42 })
      );
      r.rotation.x = Math.PI / 2;
      r.position.y = 2.0 + i * 5.2;
      g.add(r);
      rings.push(r);
    }
    this.group.add(g);

    this.gravityZones.push({
      cx, baseY, cz, radius, height, gravScale, group: g, rings
    });
  }

  // R. Dynamic Physics Seesaw Plank (Tilts toward player's weight along plank axis!)
  createSeesawPlank(cx, baseY, cz, length = 6.4, width = 2.5, yaw = 0, maxAngleDeg = 18) {
    const pivot = new THREE.Group();
    pivot.position.set(cx, baseY, cz);
    pivot.rotation.order = 'YXZ';
    pivot.rotation.y = yaw;

    // Fulcrum axle beam under center
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, width + 0.6, 10), this.mat.gold);
    axle.rotation.z = Math.PI / 2;
    axle.position.y = -0.22;
    pivot.add(axle);

    // Striped seesaw plank deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.26, length), this.mat.seesawDeck);
    deck.position.y = -0.13;
    deck.castShadow = true;
    deck.receiveShadow = true;
    pivot.add(deck);

    // Crisp center line + end hazard markers for instant depth perception
    const centerBar = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.04, 0.36), this.mat.marble);
    centerBar.position.y = 0.01;
    pivot.add(centerBar);
    [-length * 0.44, length * 0.44].forEach((pz) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(width * 0.85, 0.03, 0.38), this.mat.sweeperBar);
      strip.position.set(0, 0.015, pz);
      pivot.add(strip);
    });

    this.group.add(pivot);

    const maxTilt = (maxAngleDeg * Math.PI) / 180;
    const plat = {
      shape: 'box',
      x: cx,
      z: cz,
      topY: baseY,
      bottomY: baseY - 0.8,
      halfW: width * 0.52,
      halfD: length * 0.50,
      yaw,
      type: 'seesaw',
      mesh: pivot,
      tiltAngle: 0,
      targetTilt: 0,
      maxTilt
    };
    this.platforms.push(plat);
    this.seesaws.push(plat);
    return plat;
  }

  // S. Swinging Giant Pendulum Hammer + Ground Danger-Zone Telegraphing!
  createPendulumHammer(cx, floorY, cz, armLen = 4.6, speed = 2.0, phase = 0, yaw = 0) {
    const g = new THREE.Group();
    g.position.set(cx, floorY, cz);
    g.rotation.y = yaw;

    // Archway frame overhead
    const postH = armLen + 0.65;
    [-2.1, 2.1].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, postH, 8), this.mat.slateRock);
      post.position.set(px, postH * 0.5, 0);
      g.add(post);
    });
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.24, 0.28), this.mat.gold);
    crossbar.position.y = postH;
    g.add(crossbar);

    // High-contrast Ground Danger Strip showing exact swing sweep path (Fall Guys telegraphing!)
    const swingWidth = armLen * 1.65;
    const dangerStrip = new THREE.Mesh(new THREE.PlaneGeometry(swingWidth, 1.35), this.mat.dangerZone);
    dangerStrip.rotation.x = -Math.PI / 2;
    dangerStrip.position.y = 0.04;
    g.add(dangerStrip);

    // Swinging Arm + Mallet Head
    const pivot = new THREE.Group();
    pivot.position.set(0, postH, 0);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, armLen, 6), this.mat.marbleTrim);
    rod.position.y = -armLen * 0.5;
    pivot.add(rod);

    const mallet = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1.35, 12), this.mat.sweeperBar);
    mallet.rotation.x = Math.PI / 2;
    mallet.position.y = -armLen + 0.2;
    pivot.add(mallet);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.71, 0.71, 0.26, 12), this.mat.gold);
    band.rotation.x = Math.PI / 2;
    band.position.y = -armLen + 0.2;
    pivot.add(band);

    g.add(pivot);
    this.group.add(g);

    this.pendulums.push({
      cx, floorY, cz, yaw, armLen, speed, phase, maxSwing: 0.92,
      group: g, pivot, mallet, headPos: new THREE.Vector3(cx, floorY + 0.85, cz)
    });
  }

  // T. Pulsing Wind Fan Gust Turret (Blows wind across platform with pulsing blades + wind streaks!)
  createWindFan(fx, fy, fz, dirX, dirZ, rangeLen = 9.0, halfW = 2.2, pushStrength = 5.2, cyclePeriod = 4.6) {
    const dLen = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / dLen;
    const nz = dirZ / dLen;
    const yaw = Math.atan2(nx, nz);

    const g = new THREE.Group();
    g.position.set(fx, fy, fz);
    g.rotation.y = yaw;

    // Fan Housing Ring & Pedestal
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 0.6, 8), this.mat.slateRock);
    base.position.y = 0.3;
    g.add(base);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.16, 8, 16), this.mat.gold);
    ring.position.y = 1.45;
    g.add(ring);

    // Spinning 4-blade propeller
    const blades = new THREE.Group();
    blades.position.y = 1.45;
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.0, 0.08), this.mat.marble);
      const pivotB = new THREE.Group();
      pivotB.rotation.z = (i * Math.PI) / 2;
      blade.position.y = 0.52;
      pivotB.add(blade);
      blades.add(pivotB);
    }
    g.add(blades);

    // Telegraphing Status Beacon on top of Fan Ring (turns Cyan when active, Amber right before gust!)
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), beaconMat);
    beacon.position.y = 2.82;
    g.add(beacon);

    // Animated Wind Stream Lines stretching forward (+local Z)
    const streaks = [];
    for (let s = 0; s < 5; s++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.4), this.mat.windStreak);
      st.position.set(((s % 3) - 1) * (halfW * 0.55), 0.75 + (s % 2) * 0.55, 1.2 + (s / 5) * (rangeLen - 1.2));
      g.add(st);
      streaks.push({ mesh: st, baseT: s / 5, xOff: st.position.x, yOff: st.position.y });
    }
    this.group.add(g);

    this.windFans.push({
      fx, fy, fz, nx, nz, rangeLen, halfW, pushStrength, cyclePeriod,
      group: g, blades, beaconMat, streaks, blowing: true
    });
  }

  // =========================================================================
  // 3. 5-BIOME KISHOTENKETSU 10-STAGE SKY KINGDOM COURSE (0m -> 136m)
  // =========================================================================
  build10StageCourse() {
    // -----------------------------------------------------------------------
    // BIOME 1: VƯỜN ANH ĐÀO & HOA SEN ('sakura' • Stages 1-2 • Y: 0m -> 26m)
    // -----------------------------------------------------------------------
    this.createSanctuaryIsland(0, 0.0, 0, 4.6, { theme: 'sakura', tree: true, blossom: true, treeAngle: 0.9, lantern: true });
    this.createCheckpoint(0, 'Vườn Cổng Đá', 0, 0.0, 0, 0, Math.PI);

    this.createTempleStone(0, 1.0, -6.2, 2.0, 'jade');
    this.createSkyStar(0, 2.2, -6.2);
    this.createTempleStone(3.2, 2.2, -10.8, 1.9, 'jade');
    this.createTempleStone(0.8, 3.4, -15.6, 1.9, 'gold');
    this.createSkyStar(0.8, 4.6, -15.6);

    this.createSkyBridge(0.8, 3.6, -17.3, -3.5, 6.0, -24.2, 2.1);
    this.createSanctuaryIsland(-4.4, 6.2, -26.5, 2.9, { theme: 'sakura', tree: true, blossom: false, treeAngle: 2.3 });
    this.createSkyStar(-4.4, 7.6, -26.5);

    this.createMovingGlider(-4.4, 7.2, -31.0, -4.4, 9.8, -37.2, 1.75, 0.65, 0);
    this.createSkyStar(-4.4, 10.2, -34.2);
    this.createTempleStone(-4.4, 11.0, -41.2, 2.0, 'gold');

    // Stage 2: Hoa Sen Bounce & Bumper Meadow (Y: 12m -> 25m)
    this.createSanctuaryIsland(-4.4, 12.0, -47.2, 4.0, { theme: 'sakura', tree: true, blossom: true, treeAngle: 2.5, lantern: true });
    this.createCheckpoint(1, 'Cổng Hoa Anh Đào', -4.4, 12.0, -47.2, 0, Math.atan2(4.6, -4.3));

    this.createLotusBouncePad(0.2, 12.2, -51.5, 2.15, 19.5);
    this.createSkyStar(2.2, 17.6, -54.5);

    this.createSanctuaryIsland(3.8, 18.2, -57.2, 3.4, { theme: 'sakura', lightGrass: true, lantern: true });
    this.createBumperPillar(2.4, 18.2, -57.2, 0.75);
    this.createBumperPillar(5.2, 18.2, -56.4, 0.75);

    this.createTempleStone(8.6, 19.4, -59.5, 1.85, 'jade');
    this.createSkyStar(8.6, 20.6, -59.5);
    this.createTempleStone(12.2, 20.8, -55.8, 1.85, 'jade');

    this.createMovingGlider(12.2, 21.8, -51.2, 12.2, 23.8, -44.2, 1.7, 0.68, 1.2);
    this.createSkyStar(12.2, 24.4, -47.6);

    // -----------------------------------------------------------------------
    // BIOME 2: THUNG LŨNG PHONG XA ('windmill' • Stages 3-4 • Y: 25m -> 51m)
    // -----------------------------------------------------------------------
    this.createSanctuaryIsland(12.2, 25.0, -39.0, 4.0, { theme: 'windmill', tree: true, blossom: false, treeAngle: -0.6, lantern: true });
    this.createCheckpoint(2, 'Thung Lũng Phong Xa', 12.2, 25.0, -39.0, Math.PI, 0);

    this.createRotatingWindmill(12.2, 26.2, -30.5, 5.2, 1.75, 0.42);
    this.createSkyStar(12.2, 27.6, -30.5);
    this.createTempleStone(6.5, 27.4, -26.8, 2.0, 'gold');

    this.createCrumbleCrystal(1.8, 28.6, -26.8, 1.55);
    this.createSkyStar(1.8, 29.8, -26.8);
    this.createCrumbleCrystal(-2.8, 29.8, -26.8, 1.55);
    this.createCrumbleCrystal(-7.2, 31.0, -24.8, 1.55);
    this.createSkyStar(-7.2, 32.2, -24.8);

    this.createWindUpdraft(-11.2, 31.2, -22.2, 9.2, 2.15);
    this.createSkyStar(-11.2, 36.2, -22.2);

    // Stage 4: Crosswind Conveyor + First Safe Seesaw Intro (Ki!)
    this.createSanctuaryIsland(-11.2, 38.0, -15.5, 4.0, { theme: 'windmill', tree: true, blossom: false, treeAngle: 2.6, lantern: true });
    this.createCheckpoint(3, 'Tháp Gió Ngàn', -11.2, 38.0, -15.5, Math.PI * 0.5, Math.atan2(3.0, 1.3));

    this.createSkyBridge(-8.2, 38.2, -14.2, -2.0, 40.4, -10.5, 2.0);
    this.createTempleStone(0.0, 40.8, -9.2, 2.1, 'gold');
    this.createSkyStar(0.0, 42.2, -9.2);

    this.createConveyorBelt(-3.2, 42.0, -4.5, 3.6, 43.4, -4.5, 3.0, 2.4, 'right');
    this.createSkyStar(0.2, 44.0, -4.5);

    this.createSeesawPlank(3.5, 44.4, 0.2, 5.4, 2.5, 0, 14);
    this.createSkyStar(3.5, 45.8, 0.2);

    this.createLotusBouncePad(0.0, 44.8, 4.8, 2.2, 19.8);
    this.createSkyStar(0.0, 50.2, 8.4);

    // -----------------------------------------------------------------------
    // BIOME 3: ĐẤU TRƯỜNG BÃO GIÓ ('stadium' • Stages 5-6 • Y: 51m -> 76m)
    // -----------------------------------------------------------------------
    this.createSanctuaryIsland(0.0, 51.0, 10.6, 4.0, { theme: 'stadium', lantern: true });
    this.createCheckpoint(4, 'Đấu Trường Hoàng Hôn', 0.0, 51.0, 10.6, Math.PI, Math.PI);

    // Stage 5 (Shō): Twin Seesaws + Pendulum Hammer Bridge with Ground Danger Zone!
    this.createSeesawPlank(0.0, 52.0, 2.2, 6.4, 2.5, 0, 18);
    this.createSkyStar(0.0, 53.5, 2.2);
    this.createSeesawPlank(0.0, 53.2, -6.2, 6.4, 2.5, 0, 18);
    this.createSkyStar(0.0, 54.7, -6.2);

    this.createSkyBridge(0.0, 54.0, -11.5, 0.0, 55.8, -19.8, 3.0);
    this.createPendulumHammer(0.0, 54.9, -15.6, 4.2, 1.9, 0.0, 0);
    this.createSkyStar(0.0, 56.6, -15.6);

    this.createLotusBouncePad(0.0, 56.2, -23.0, 2.2, 19.2);
    this.createSkyStar(0.0, 61.2, -26.5);

    // Stage 6 (Ten + Ketsu): Speed Gate -> Turbo Laser Conveyor -> Sweeper + Wind Fan Stadium!
    this.createSanctuaryIsland(0.0, 62.0, -30.5, 4.5, { theme: 'stadium', lantern: true });
    this.createCheckpoint(5, 'Sân Vận Động Bão Gió', 0.0, 62.0, -30.5, 0, Math.PI);

    this.createSpeedGate(0.0, 62.0, -34.5, 0, 1.85, 3.4);
    this.createConveyorBelt(0.0, 63.0, -37.2, 0.0, 65.2, -48.2, 3.2, 3.4, 'forward');
    this.createLaserBar(-1.3, 64.1, -42.6, 1.3, -42.6, 1.65, 1.6, 0);
    this.createSkyStar(0.0, 65.8, -42.6);

    this.createSanctuaryIsland(0.0, 66.2, -55.0, 4.8, { theme: 'stadium', lantern: true });
    this.createSweeperArm(0.0, 66.2, -55.0, 4.1, 1.35, true);
    this.createBumperPillar(-3.2, 66.2, -57.2, 0.72);
    this.createBumperPillar(3.2, 66.2, -57.2, 0.72);
    this.createWindFan(-5.2, 66.2, -55.0, 1, 0, 10.2, 2.4, 4.6, 4.8);
    this.createSkyStar(0.0, 68.5, -55.0);

    this.createBlinkingTile(-3.2, 67.6, -62.0, 1.75, 0.0, 4.0);
    this.createSkyStar(-3.2, 69.0, -62.0);
    this.createBlinkingTile(0.0, 69.0, -66.5, 1.75, Math.PI, 4.0);
    this.createSkyStar(0.0, 70.4, -66.5);

    this.createWindUpdraft(0.0, 69.6, -71.8, 9.2, 2.3);
    this.createSkyStar(0.0, 74.5, -71.8);

    // -----------------------------------------------------------------------
    // BIOME 4: THÀNH CỔ ẢO ẢNH ('twilight' • Stages 7-8 • Y: 76m -> 104m)
    // -----------------------------------------------------------------------
    this.createSanctuaryIsland(0.0, 76.0, -78.5, 4.4, { theme: 'twilight', tree: true, blossom: true, treeAngle: -2.2, lantern: true });
    this.createCheckpoint(6, 'Thành Cổ Ảo Ảnh', 0.0, 76.0, -78.5, 0, Math.PI);

    // LEFT BRANCH (SAFE PATH): Steady bridges + Wind Glider + Twilight Stones
    this.createSkyBridge(-2.8, 76.6, -81.8, -8.0, 79.2, -88.5, 2.1);
    this.createSanctuaryIsland(-8.5, 79.6, -91.8, 3.0, { theme: 'twilight', lantern: true });
    this.createSkyStar(-8.5, 81.2, -91.8);
    this.createMovingGlider(-8.5, 80.8, -96.5, -8.5, 84.8, -103.5, 1.85, 0.65, 0.4);
    this.createTempleStone(-5.5, 86.4, -108.5, 2.1, 'amethyst', 'twilight');
    this.createSkyStar(-5.5, 87.8, -108.5);
    this.createTempleStone(-2.5, 88.2, -113.0, 2.1, 'amethyst', 'twilight');

    // RIGHT BRANCH (RISKY SPEED PATH): Speed Ring -> Blinking -> Pendulum Plaza -> Super Bounce!
    this.createTempleStone(4.6, 77.0, -81.8, 2.1, 'gold', 'twilight');
    this.createSpeedGate(4.6, 77.0, -81.8, -0.35, 1.75, 3.6);
    this.createBlinkingTile(7.8, 78.4, -86.8, 1.7, 0.3, 3.6);
    this.createSkyStar(7.8, 79.8, -86.8);
    this.createTempleStone(9.6, 79.8, -92.0, 2.4, 'gold', 'twilight');
    this.createPendulumHammer(9.6, 79.8, -92.0, 3.8, 2.2, 0.8, Math.PI * 0.5);
    this.createSkyStar(9.6, 81.5, -92.0);
    this.createBlinkingTile(7.8, 81.2, -97.2, 1.7, Math.PI + 0.3, 3.6);
    this.createLotusBouncePad(5.2, 82.0, -102.5, 2.25, 20.5);
    this.createSkyStar(4.2, 87.6, -105.8);
    this.createTempleStone(3.2, 88.2, -108.8, 2.2, 'gold', 'twilight');
    this.createSkyStar(3.2, 89.6, -108.8);

    // Stage 8: Reverse Treadmill + Twin Lasers -> Crosswind Fan + Conveyor -> Windmill
    this.createSanctuaryIsland(0.0, 90.0, -118.5, 4.4, { theme: 'twilight', lantern: true });
    this.createCheckpoint(7, 'Hành Lang Laser', 0.0, 90.0, -118.5, 0, Math.PI);

    this.createConveyorBelt(0.0, 91.0, -124.0, 0.0, 92.4, -132.5, 3.2, 2.4, 'backward');
    this.createLaserBar(0.0, 91.5, -125.5, 0.0, -128.2, 1.6, 1.35, 0.0);
    this.createLaserBar(0.0, 92.0, -128.8, 0.0, -131.6, 1.6, 1.35, Math.PI);
    this.createSkyStar(0.0, 93.4, -128.5);

    this.createSanctuaryIsland(0.0, 93.2, -138.0, 3.6, { theme: 'twilight', lantern: true });
    this.createBumperPillar(-1.9, 93.2, -138.0, 0.72);
    this.createBumperPillar(1.9, 93.2, -138.0, 0.72);

    this.createConveyorBelt(0.0, 94.4, -143.5, 0.0, 95.8, -151.5, 3.4, 2.4, 'left');
    this.createWindFan(4.2, 95.0, -147.5, -1, 0, 8.5, 2.6, 3.8, 4.2);
    this.createSkyStar(0.0, 96.4, -147.5);

    this.createRotatingWindmill(0.0, 97.2, -159.5, 5.0, 1.75, 0.52);
    this.createSkyStar(0.0, 98.8, -159.5);

    this.createLotusBouncePad(0.0, 98.2, -167.8, 2.2, 19.2);
    this.createSkyStar(0.0, 103.2, -171.0);

    // -----------------------------------------------------------------------
    // BIOME 5: CUNG TRĂNG & THIÊN ĐỈNH ('cosmic' • Stages 9-10 • Y: 104m -> 136m)
    // -----------------------------------------------------------------------
    this.createSanctuaryIsland(0.0, 104.0, -174.5, 4.4, { theme: 'cosmic', lantern: true });
    this.createCheckpoint(8, 'Cổng Không Trọng Lực', 0.0, 104.0, -174.5, 0, Math.PI);

    // Huge Low-Gravity Cosmic Dome spanning Stage 9!
    this.createGravityZone(0.0, 103.5, -198.0, 28.0, 28.0, 0.54);

    this.createTempleStone(-4.0, 107.2, -184.0, 2.05, 'gold', 'cosmic');
    this.createSkyStar(-4.0, 108.8, -184.0);
    this.createTempleStone(4.0, 110.5, -192.0, 2.05, 'amethyst', 'cosmic');
    this.createSkyStar(4.0, 112.1, -192.0);
    this.createSeesawPlank(0.0, 113.8, -200.5, 6.4, 2.6, 0, 16);
    this.createSkyStar(0.0, 115.6, -200.5);

    this.createMovingGlider(0.0, 115.6, -207.8, 0.0, 119.5, -216.0, 1.85, 0.65, 0.2);
    this.createSkyStar(0.0, 120.2, -212.0);

    // Stage 10 (Ketsu Finale): Celestial Gauntlet to Grand Summit (121m -> 136m)
    this.createSanctuaryIsland(0.0, 121.0, -223.0, 4.5, { theme: 'cosmic', lantern: true });
    this.createCheckpoint(9, 'Cung Trăng Ánh Bạc', 0.0, 121.0, -223.0, 0, Math.PI);

    this.createSpeedGate(0.0, 121.0, -227.0, 0, 1.85, 3.2);
    this.createBlinkingTile(0.0, 122.4, -230.5, 1.75, 0.0, 3.8);
    this.createSkyStar(0.0, 123.8, -230.5);
    this.createBlinkingTile(0.0, 124.0, -235.5, 1.75, Math.PI, 3.8);
    this.createSkyStar(0.0, 125.4, -235.5);

    this.createWindUpdraft(0.0, 124.8, -241.5, 12.2, 2.35);
    this.createSkyStar(0.0, 130.0, -241.5);
    this.createSkyStar(0.0, 134.5, -241.5);

    this.createTempleStone(0.0, 134.8, -248.5, 2.25, 'gold', 'cosmic');
    this.createSkyStar(0.0, 136.2, -248.5);

    // GRAND CELESTIAL SUMMIT PAVILION (Y = 136.0m, Z = -257.0)
    this.buildGrandSummitPavilion(0.0, this.SUMMIT_Y, -257.0);

    // Ordered Course Waypoints for Smart Auto-Follow Camera (Stages 1 -> 10)
    this.courseWaypoints = [
      new THREE.Vector3(0.0, 0.0, 0.0),
      new THREE.Vector3(0.0, 1.0, -6.2),
      new THREE.Vector3(3.2, 2.2, -10.8),
      new THREE.Vector3(0.8, 3.4, -15.6),
      new THREE.Vector3(-4.4, 6.2, -26.5),
      new THREE.Vector3(-4.4, 9.8, -37.2),
      new THREE.Vector3(-4.4, 12.0, -47.2),
      new THREE.Vector3(0.2, 12.2, -51.5),
      new THREE.Vector3(3.8, 18.2, -57.2),
      new THREE.Vector3(8.6, 19.4, -59.5),
      new THREE.Vector3(12.2, 20.8, -55.8),
      new THREE.Vector3(12.2, 25.0, -39.0),
      new THREE.Vector3(12.2, 26.2, -30.5),
      new THREE.Vector3(6.5, 27.4, -26.8),
      new THREE.Vector3(-2.8, 29.8, -26.8),
      new THREE.Vector3(-11.2, 31.2, -22.2),
      new THREE.Vector3(-11.2, 38.0, -15.5),
      new THREE.Vector3(0.0, 40.8, -9.2),
      new THREE.Vector3(3.5, 44.4, 0.2),
      new THREE.Vector3(0.0, 44.8, 4.8),
      new THREE.Vector3(0.0, 51.0, 10.6),
      new THREE.Vector3(0.0, 52.0, 2.2),
      new THREE.Vector3(0.0, 53.2, -6.2),
      new THREE.Vector3(0.0, 54.9, -15.6),
      new THREE.Vector3(0.0, 62.0, -30.5),
      new THREE.Vector3(0.0, 64.2, -42.6),
      new THREE.Vector3(0.0, 66.2, -55.0),
      new THREE.Vector3(0.0, 69.6, -71.8),
      new THREE.Vector3(0.0, 76.0, -78.5),
      new THREE.Vector3(0.0, 82.0, -96.0),
      new THREE.Vector3(0.0, 90.0, -118.5),
      new THREE.Vector3(0.0, 93.2, -138.0),
      new THREE.Vector3(0.0, 97.2, -159.5),
      new THREE.Vector3(0.0, 104.0, -174.5),
      new THREE.Vector3(0.0, 113.8, -200.5),
      new THREE.Vector3(0.0, 121.0, -223.0),
      new THREE.Vector3(0.0, 124.8, -241.5),
      new THREE.Vector3(0.0, 136.0, -257.0)
    ];
  }

  buildGrandSummitPavilion(cx, topY, cz) {
    // Broad marble celestial sanctuary plaza
    this.createSanctuaryIsland(cx, topY, cz, 6.8, { theme: 'sakura', lightGrass: true, tree: true, blossom: true, treeAngle: 2.35 });
    this.createCheckpoint(10, 'Thiên Đỉnh Chuông Vàng', cx, topY, cz + 2.8, 0);

    const shrine = new THREE.Group();
    shrine.position.set(cx, topY, cz - 1.2);

    // Tiered octagonal white marble dais
    const dais1 = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 0.35, 8), this.mat.marble);
    dais1.position.y = 0.17;
    dais1.receiveShadow = true;
    shrine.add(dais1);

    const dais2 = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.7, 0.28, 8), this.mat.marbleTrim);
    dais2.position.y = 0.48;
    shrine.add(dais2);

    // 6 Vermilion Lacquered Pagoda Pillars
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const px = Math.cos(a) * 2.85;
      const pz = Math.sin(a) * 2.85;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.8, 10), this.mat.toriiRed);
      pillar.position.set(px, 2.9, pz);
      pillar.castShadow = true;
      shrine.add(pillar);
    }

    // Two-tier ornate sweeping Pagoda Roof
    const roof1 = new THREE.Mesh(new THREE.ConeGeometry(4.8, 1.85, 6), this.mat.rockDark);
    roof1.position.y = 5.95;
    roof1.castShadow = true;
    shrine.add(roof1);

    const goldEave = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 4.85, 0.22, 6), this.mat.gold);
    goldEave.position.y = 5.1;
    shrine.add(goldEave);

    const roof2 = new THREE.Mesh(new THREE.ConeGeometry(3.1, 1.65, 6), this.mat.rockDark);
    roof2.position.y = 7.45;
    shrine.add(roof2);

    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), this.mat.gold);
    finial.position.y = 8.75;
    shrine.add(finial);

    // Sacred Swinging Golden Wind Bell hanging in center of pavilion!
    const bellPivot = new THREE.Group();
    bellPivot.position.set(0, 4.8, 0);

    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 6), this.mat.rope);
    rope.position.y = -0.6;
    bellPivot.add(rope);

    const bellBody = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.88, 1.35, 16, 1, true), this.mat.gold);
    bellBody.position.y = -1.65;
    bellPivot.add(bellBody);

    const bellTop = new THREE.Mesh(new THREE.SphereGeometry(0.40, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), this.mat.gold);
    bellTop.position.y = -0.98;
    bellPivot.add(bellTop);

    const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), this.mat.gold);
    clapper.position.y = -2.28;
    bellPivot.add(clapper);

    shrine.add(bellPivot);
    this.goldenBell = bellPivot;
    this.summitCenter = new THREE.Vector3(cx, topY, cz - 1.2);

    // 4 Corner glowing lanterns around plaza
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      this.addStoneLantern(shrine, Math.cos(a) * 4.9, 0.02, Math.sin(a) * 4.9, true);
    }

    this.group.add(shrine);
  }

  // =========================================================================
  // 4. HIGH-CONTRAST DROP-SHADOW LANDING RETICLE
  // =========================================================================
  buildLandingMarker() {
    const markerGroup = new THREE.Group();
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.62, 24),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false })
    );
    outer.rotation.x = -Math.PI / 2;
    markerGroup.add(outer);

    const fill = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 20),
      new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })
    );
    fill.rotation.x = -Math.PI / 2;
    markerGroup.add(fill);

    markerGroup.visible = false;
    this.scene.add(markerGroup);
    this.landingMarker = markerGroup;
    this.landingOuterMat = outer.material;
  }

  // =========================================================================
  // 5. PRO-GRADE 3D PLATFORMER INPUT & PHYSICS ENGINE
  // =========================================================================
  onJumpPressed() {
    this.phys.jumpHeld = true;
    this.phys.jumpBufferTimer = 0.16; // 160ms Jump Buffer!
  }

  onJumpReleased() {
    this.phys.jumpHeld = false;
    // Variable Jump Height: ONLY cut upward momentum from a player jump (never from Lotus Bounce Pads or knockback!)
    if (this.phys.fromJumpInput && this.phys.vy > 4.2) {
      this.phys.vy *= 0.56;
    }
  }

  // Exact point-in-platform check (supports circle & rotated OBB!)
  isPointOverPlatform(px, pz, plat, padRadius = 0.34) {
    if (plat.type === 'crumble' && !plat.solid) return false;
    if (plat.shape === 'circle') {
      return Math.hypot(px - plat.x, pz - plat.z) <= (plat.radius + padRadius);
    }
    // Rotated OBB local transform (inverse of Three.js Y-rotation +yaw)
    const dx = px - plat.x;
    const dz = pz - plat.z;
    const cos = Math.cos(plat.yaw);
    const sin = Math.sin(plat.yaw);
    const localX = dx * cos - dz * sin;
    const localZ = dx * sin + dz * cos;
    return Math.abs(localX) <= (plat.halfW + padRadius) &&
           Math.abs(localZ) <= (plat.halfD + padRadius);
  }

  // Exact surface Y at (px, pz), accounting for tilting Seesaw planks!
  getPlatformSurfaceY(px, pz, plat) {
    if (plat.type === 'seesaw') {
      const dx = px - plat.x;
      const dz = pz - plat.z;
      const localZ = dx * Math.sin(plat.yaw) + dz * Math.cos(plat.yaw);
      return plat.topY - localZ * Math.sin(plat.tiltAngle);
    }
    return plat.topY;
  }

  // Find highest solid platform strictly at or below maxCheckY (never teleports through ceilings!)
  findSupportingPlatform(px, pz, maxCheckY) {
    let best = null;
    let bestY = -9999;
    for (const plat of this.platforms) {
      const surfY = this.getPlatformSurfaceY(px, pz, plat);
      if (surfY <= maxCheckY && surfY > bestY) {
        if (this.isPointOverPlatform(px, pz, plat, 0.34)) {
          bestY = surfY;
          best = plat;
        }
      }
    }
    return best;
  }

  // Main parkour character physics controller (called from main.js when in tower_parkour!)
  updatePlayerPhysics(delta, player, keys, camera) {
    if (!this.isActive || this.isFinished || this.isTimedOut || !player || !player.group) return;
    const dt = Math.min(delta, 0.05);
    const pos = player.group.position;
    const p = this.phys;
    if (p.hitCooldown > 0) p.hitCooldown = Math.max(0, p.hitCooldown - dt);
    if (p.speedBoostTimer > 0) p.speedBoostTimer = Math.max(0, p.speedBoostTimer - dt);

    // 1. Carry player smoothly on moving glider, rotating windmill, conveyor, or tilting seesaw!
    if (p.isGrounded && p.activePlatform) {
      const ap = p.activePlatform;
      if (ap.type === 'moving') {
        // Clamp per-frame carry delta so tab backgrounding or clock-offset jumps never teleport the player
        pos.x += THREE.MathUtils.clamp(ap.dx || 0, -2.5, 2.5);
        pos.y += THREE.MathUtils.clamp(ap.dy || 0, -2.5, 2.5);
        pos.z += THREE.MathUtils.clamp(ap.dz || 0, -2.5, 2.5);
      } else if (ap.type === 'rotating' && ap.bridge) {
        // Use exact actual frame angle delta (dAngle) so player stays synced with rotating windmill even during FPS dips
        const dAng = Number.isFinite(ap.bridge.dAngle) ? THREE.MathUtils.clamp(ap.bridge.dAngle, -0.45, 0.45) : (ap.bridge.rotSpeed * dt);
        const rx = pos.x - ap.bridge.cx;
        const rz = pos.z - ap.bridge.cz;
        const c = Math.cos(-dAng), s = Math.sin(-dAng);
        pos.x = ap.bridge.cx + rx * c - rz * s;
        pos.z = ap.bridge.cz + rx * s + rz * c;
      } else if (ap.type === 'conveyor') {
        pos.x += ap.pushX * dt;
        pos.z += ap.pushZ * dt;
      } else if (ap.type === 'seesaw') {
        const dx = pos.x - ap.x;
        const dz = pos.z - ap.z;
        const localZ = dx * Math.sin(ap.yaw) + dz * Math.cos(ap.yaw);
        ap.targetTilt = THREE.MathUtils.clamp((localZ / ap.halfD) * ap.maxTilt, -ap.maxTilt, ap.maxTilt);
        const slideMag = Math.sin(ap.tiltAngle) * 3.4 * dt;
        pos.x += Math.sin(ap.yaw) * slideMag;
        pos.z += Math.cos(ap.yaw) * slideMag;
      }
    }

    // 1B. Apply Pulsing / Steady Wind Fan Gust Forces!
    for (const wf of this.windFans) {
      if (!wf.blowing) continue;
      if (pos.y < wf.fy - 0.8 || pos.y > wf.fy + 3.2) continue;
      const dx = pos.x - wf.fx;
      const dz = pos.z - wf.fz;
      const along = dx * wf.nx + dz * wf.nz;
      const across = Math.abs(-dx * wf.nz + dz * wf.nx);
      if (along >= 0.3 && along <= wf.rangeLen && across <= wf.halfW) {
        pos.x += wf.nx * wf.pushStrength * dt;
        pos.z += wf.nz * wf.pushStrength * dt;
      }
    }

    // 2. Camera-relative horizontal movement input (supports Shift Sprint!)
    let inX = 0, inZ = 0;
    if (keys && (keys.forward || keys.backward || keys.left || keys.right)) {
      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);
      camDir.y = 0;
      if (camDir.lengthSq() > 0.0001) camDir.normalize();
      const camRight = new THREE.Vector3(-camDir.z, 0, camDir.x);

      if (keys.forward) { inX += camDir.x; inZ += camDir.z; }
      if (keys.backward) { inX -= camDir.x; inZ -= camDir.z; }
      if (keys.left) { inX -= camRight.x; inZ -= camRight.z; }
      if (keys.right) { inX += camRight.x; inZ += camRight.z; }

      const len = Math.hypot(inX, inZ);
      if (len > 0.001) { inX /= len; inZ /= len; }
    }

    const baseSpeed = (keys && keys.shift) ? 9.2 : 7.4;
    const maxSpeed = (p.speedBoostTimer > 0) ? Math.max(baseSpeed + 3.2, 11.6) : baseSpeed;
    const accel = p.isGrounded ? 42.0 : 28.0; // Snappy ground + responsive air control!
    const decel = p.isGrounded ? 36.0 : 10.0;

    if (inX !== 0 || inZ !== 0) {
      // Preserve obstacle knockback momentum briefly even if player keeps holding WASD!
      const ctrlScale = (p.hitCooldown > 0.35) ? 0.14 : 1.0;
      p.vx = THREE.MathUtils.lerp(p.vx, inX * maxSpeed, Math.min(1, accel * dt * 0.25 * ctrlScale));
      p.vz = THREE.MathUtils.lerp(p.vz, inZ * maxSpeed, Math.min(1, accel * dt * 0.25 * ctrlScale));
      player.isMoving = true;

      // Smooth character facing
      const targetRot = Math.atan2(inX, inZ);
      let diff = targetRot - player.group.rotation.y;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      player.group.rotation.y += diff * Math.min(1, dt * 15);
    } else if (p.hitCooldown <= 0.35) {
      const damp = Math.max(0, 1 - decel * dt * 0.3);
      p.vx *= damp;
      p.vz *= damp;
      if (Math.hypot(p.vx, p.vz) < 0.08) { p.vx = 0; p.vz = 0; }
      player.isMoving = false;
    }

    // 3. Timers (Coyote Time & Jump Buffer)
    if (p.isGrounded) {
      p.coyoteTimer = 0.16;
      p.jumpsUsed = 0;
      p.fromJumpInput = false;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }
    if (p.jumpBufferTimer > 0) {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }

    // 4. Execute Jump (Ground / Coyote Jump OR Double Jump!)
    if (p.jumpBufferTimer > 0) {
      if (p.coyoteTimer > 0 && p.jumpsUsed === 0) {
        p.vy = 11.6;
        p.fromJumpInput = true;
        p.isGrounded = false;
        p.activePlatform = null;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
        p.jumpsUsed = 1;
        this.spawnPuffRing(pos.x, pos.y + 0.08, pos.z, 0xffffff);
        if (window.cozyAudio && window.cozyAudio.playJump) window.cozyAudio.playJump();
      } else if (p.jumpsUsed < p.maxJumps) {
        p.vy = 10.6;
        p.fromJumpInput = true;
        p.isGrounded = false;
        p.activePlatform = null;
        p.jumpBufferTimer = 0;
        p.jumpsUsed = 2;
        p.spinAnimTimer = 0.42;
        this.spawnPuffRing(pos.x, pos.y + 0.05, pos.z, 0x7dd3fc);
        if (window.cozyAudio && window.cozyAudio.playWhoosh) window.cozyAudio.playWhoosh();
      }
    }

    // 5. Wind Updraft & Low-Gravity Cosmic Dome Checks
    p.inUpdraft = false;
    for (const up of this.updrafts) {
      const d = Math.hypot(pos.x - up.x, pos.z - up.z);
      if (d <= up.radius && pos.y >= up.baseY - 0.5 && pos.y <= up.baseY + up.height + 1.0) {
        p.inUpdraft = true;
        p.isGrounded = false;
        p.activePlatform = null;
        p.jumpsUsed = Math.min(p.jumpsUsed, 1);
        p.vy = THREE.MathUtils.lerp(p.vy, 7.2, Math.min(1, dt * 6.5));
        break;
      }
    }

    let gravScale = 1.0;
    const wasInLowGrav = p.inLowGravity;
    p.inLowGravity = false;
    for (const gz of this.gravityZones) {
      const d = Math.hypot(pos.x - gz.cx, pos.z - gz.cz);
      if (d <= gz.radius && pos.y >= gz.baseY - 1.0 && pos.y <= gz.baseY + gz.height) {
        p.inLowGravity = true;
        gravScale = gz.gravScale;
        break;
      }
    }
    // Clean HUD: no mid-jump text toast for low-gravity zone

    // 6. Asymmetric Gravity (Apex Hang-Time + Snappy Fall, scaled by Moon Gravity)
    if (!p.isGrounded && !p.inUpdraft) {
      let grav = -26.0 * gravScale;
      if (Math.abs(p.vy) < 2.2) grav = -16.0 * gravScale;
      else if (p.vy < 0) grav = -34.0 * gravScale;
      p.vy = Math.max(-28.0, p.vy + grav * dt);
    }

    // 6B. Interactive Obstacles: Speed Gates, Sweeper Arms, Bumper Pillars & Laser Bars!
    for (const sg of this.speedGates) {
      if (sg.cooldown > 0) { sg.cooldown = Math.max(0, sg.cooldown - dt); continue; }
      if (Math.hypot(pos.x - sg.x, pos.z - sg.z) <= sg.radius && Math.abs(pos.y + 0.8 - sg.y) <= sg.radius + 0.4) {
        p.speedBoostTimer = Math.max(p.speedBoostTimer, sg.duration);
        p.jumpsUsed = Math.min(p.jumpsUsed, 1);
        sg.cooldown = 1.1;
        this.spawnPuffRing(pos.x, pos.y + 0.6, pos.z, 0x22d3ee);
        if (window.cozyAudio && window.cozyAudio.playWhoosh) window.cozyAudio.playWhoosh();
      }
    }

    if (p.hitCooldown <= 0) {
      // Bouncy Bumper Pillars
      for (const bm of this.bumpers) {
        const dx = pos.x - bm.x;
        const dz = pos.z - bm.z;
        const dist = Math.hypot(dx, dz);
        if (dist < bm.radius + 0.42 && pos.y >= bm.baseY - 0.2 && pos.y <= bm.baseY + 1.45) {
          const nx = dist > 0.01 ? dx / dist : 0;
          const nz = dist > 0.01 ? dz / dist : 1;
          p.vx = nx * 9.5;
          p.vz = nz * 9.5;
          p.vy = 6.2;
          p.isGrounded = false;
          p.activePlatform = null;
          p.hitCooldown = 0.45;
          bm.bounceTimer = 0.35;
          this.spawnPuffRing(pos.x, pos.y + 0.3, pos.z, 0xf472b6);
          if (window.cozyAudio && window.cozyAudio.playBounce) window.cozyAudio.playBounce();
          break;
        }
      }
    }

    if (p.hitCooldown <= 0) {
      // Rotating Sweeper Arms
      for (const sw of this.sweepers) {
        if (pos.y < sw.baseY - 0.1 || pos.y > sw.baseY + 0.95) continue;
        const arms = sw.doubleArm ? 2 : 1;
        let hit = false;
        for (let i = 0; i < arms; i++) {
          const ang = sw.angle + i * Math.PI;
          const ux = Math.cos(ang), uz = -Math.sin(ang);
          const rx = pos.x - sw.cx, rz = pos.z - sw.cz;
          const proj = rx * ux + rz * uz;
          if (proj >= 0.4 && proj <= sw.armRadius + 0.25) {
            const perp = Math.abs(-rx * uz + rz * ux);
            if (perp <= 0.55) {
              // Tangential + outward knockback
              const dirSign = sw.rotSpeed >= 0 ? 1 : -1;
              const tx = -uz * dirSign, tz = ux * dirSign;
              p.vx = (tx * 7.2) + ux * 2.5;
              p.vz = (tz * 7.2) + uz * 2.5;
              p.vy = 6.0;
              p.isGrounded = false;
              p.activePlatform = null;
              p.hitCooldown = 0.65;
              this.spawnPuffRing(pos.x, pos.y + 0.4, pos.z, 0xf43f5e);
              if (window.cozyAudio && window.cozyAudio.playBounce) window.cozyAudio.playBounce();
              hit = true;
              break;
            }
          }
        }
        if (hit) break;
      }
    }

    if (p.hitCooldown <= 0) {
      // Oscillating Laser Bars
      for (const ls of this.lasers) {
        if (Math.abs(pos.x - ls.curPos.x) <= ls.barHalfW + 0.28 &&
            Math.abs(pos.z - ls.curPos.z) <= 0.42 &&
            pos.y + 0.85 >= ls.curPos.y - 0.22 && pos.y <= ls.curPos.y + 0.32) {
          p.vz = 7.6;
          p.vy = 5.8;
          p.isGrounded = false;
          p.activePlatform = null;
          p.hitCooldown = 0.65;
          this.spawnPuffRing(pos.x, pos.y + 0.5, pos.z, 0xff3b5c);
          if (window.cozyAudio && window.cozyAudio.playBounce) window.cozyAudio.playBounce();
          break;
        }
      }
    }

    if (p.hitCooldown <= 0) {
      // Swinging Giant Pendulum Hammers
      for (const pm of this.pendulums) {
        const d = pos.distanceTo(pm.headPos);
        if (d < 1.25 || (Math.hypot(pos.x - pm.headPos.x, pos.z - pm.headPos.z) < 0.95 && Math.abs(pos.y + 0.5 - pm.headPos.y) < 1.05)) {
          const awayX = pos.x - pm.cx;
          const awayZ = pos.z - pm.cz;
          const aLen = Math.hypot(awayX, awayZ) || 1;
          p.vx = (awayX / aLen) * 6.5;
          p.vz = (awayZ / aLen) * 6.5 + 4.0;
          p.vy = 6.2;
          p.isGrounded = false;
          p.activePlatform = null;
          p.hitCooldown = 0.7;
          this.spawnPuffRing(pos.x, pos.y + 0.5, pos.z, 0xf43f5e);
          if (window.cozyAudio && window.cozyAudio.playBounce) window.cozyAudio.playBounce();
          break;
        }
      }
    }

    // 7. Integrate Position & Resolve Platform Landing + Ledge Forgiveness
    const prevY = pos.y;
    pos.x += p.vx * dt;
    pos.z += p.vz * dt;
    pos.y += p.vy * dt;

    // Ledge Forgiveness: allow stepping up onto a lip within 0.48m when moving / descending
    const checkCeiling = Math.max(prevY, pos.y) + (p.vy <= 1.2 ? 0.48 : 0.12);
    const support = this.findSupportingPlatform(pos.x, pos.z, checkCeiling);
    const supportY = support ? this.getPlatformSurfaceY(pos.x, pos.z, support) : -9999;

    if (support && p.vy <= 0.6 && pos.y <= supportY + 0.28 && prevY >= supportY - 0.62) {
      // Land cleanly on platform!
      pos.y = supportY;
      p.vy = 0;
      p.isGrounded = true;
      p.activePlatform = support;

      // Lotus Bounce Pad Trigger!
      if (support.type === 'bounce') {
        p.vy = support.bounceVel;
        p.fromJumpInput = false;
        p.isGrounded = false;
        p.activePlatform = null;
        p.jumpsUsed = 1; // Still allow an emergency mid-air double jump after bouncing!
        support.squashTimer = 0.45;
        this.spawnPuffRing(support.x, support.topY + 0.15, support.z, 0xfde047);
        if (window.cozyAudio && window.cozyAudio.playBounce) window.cozyAudio.playBounce();
      }
      // Fragile Cloud-Crystal Trigger (only non-blinking crumble tiles!)
      else if (support.type === 'crumble' && !support.isBlinking && support.state === 'solid') {
        support.state = 'shaking';
        support.timer = 0.85;
      }
    } else {
      p.isGrounded = false;
      p.activePlatform = null;
    }

    // Sync CozyCharacter animation flags cleanly without letting CozyCharacter overwrite Y!
    player.isJumping = !p.isGrounded;
    player.jumpVelocity = p.vy;
    player.floorY = pos.y;

    // Cute double-jump mid-air spin visual on modelGroup (flag externalPitchControl so CozyCharacter doesn't fight it!)
    if (player.modelGroup) {
      if (p.spinAnimTimer > 0) {
        p.spinAnimTimer = Math.max(0, p.spinAnimTimer - dt);
        player.externalPitchControl = true;
        player.modelGroup.rotation.x = (1.0 - p.spinAnimTimer / 0.42) * Math.PI * 2;
      } else {
        player.externalPitchControl = false;
        if (!player.isFishing && !player.isSitting) {
          player.modelGroup.rotation.x = THREE.MathUtils.lerp(player.modelGroup.rotation.x, 0, Math.min(1, dt * 12));
        }
      }
    }

    // 8. Smart Fast Respawn (if fallen 9.5m below latest checkpoint — zero tedious waiting or getting stuck on lower stages!)
    const curCp = this.checkpoints[this.currentCheckpointIndex] || this.checkpoints[0];
    const fallThreshold = curCp.y - 9.5;
    if (pos.y < fallThreshold) {
      this.respawnAtLastCheckpoint(player);
    }
  }

  // Fallback compatibility getter (in case anything external reads floor height)
  getPlayerPlatformHeight(player) {
    if (!player || !player.group) return 0;
    return player.group.position.y;
  }

  // =========================================================================
  // 6. WORLD ANIMATION, INTERACTIONS & HUD UPDATE LOOP
  // =========================================================================
  update(delta, player) {
    if (!this.isActive || !player) return;
    const dt = Math.min(delta, 0.05);
    // Synchronize moving platforms, lasers, pendulums, blinking tiles & sweepers across ALL friends via server clock!
    const syncedMs = Date.now() + (window.game?.serverClockOffsetMs || 0);
    this.animTime = (syncedMs % 3600000) / 1000;

    if (!this.isFinished) {
      this.gameTime += dt;
      if (this.timeLimitSec > 0 && this.gameTime >= this.timeLimitSec) {
        this.gameTime = this.timeLimitSec;
        this.triggerTimeout(player);
      }
    }

    // 1. Dynamic altitude-reactive sky palette!
    const altT = THREE.MathUtils.clamp(player.group.position.y / this.SUMMIT_Y, 0, 1);
    if (this.skyUniforms) {
      this.skyUniforms.uTopColor.value.setRGB(
        THREE.MathUtils.lerp(0.11, 0.24, altT),
        THREE.MathUtils.lerp(0.45, 0.24, altT),
        THREE.MathUtils.lerp(0.90, 0.64, altT)
      );
      this.skyUniforms.uMidColor.value.setRGB(
        THREE.MathUtils.lerp(0.42, 0.62, altT),
        THREE.MathUtils.lerp(0.79, 0.55, altT),
        THREE.MathUtils.lerp(0.98, 0.86, altT)
      );
      this.skyUniforms.uHorizonColor.value.setRGB(
        THREE.MathUtils.lerp(0.86, 1.0, altT),
        THREE.MathUtils.lerp(0.96, 0.80, altT),
        THREE.MathUtils.lerp(1.0, 0.68, altT)
      );
    }
    if (this.skyDome && this.camera) {
      this.skyDome.position.copy(this.camera.position);
    }

    // 2. Drift Sea of Clouds & Rising Sky Lanterns
    this.clouds.forEach((c) => {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 130) c.position.x = -130;
    });
    this.skyLanterns.forEach((lg) => {
      const ud = lg.userData;
      lg.position.y += ud.riseSpeed * dt;
      if (lg.position.y > 142) lg.position.y = -4;
      lg.position.x = ud.baseX + Math.sin(this.animTime * 0.7 + ud.swayPhase) * 1.4;
      lg.position.z = ud.baseZ + Math.cos(this.animTime * 0.6 + ud.swayPhase) * 1.4;
    });

    // 2B. Animate Conveyors, Sweepers, Bumpers, Blinking Tiles, Lasers, Speed Gates & Moon Zone!
    this.conveyors.forEach((cv) => {
      cv.chevrons.forEach((c) => {
        const isSide = (cv.pushMode === 'left' || cv.pushMode === 'right');
        const speedSign = (cv.pushMode === 'backward' || cv.pushMode === 'left') ? -1 : 1;
        const frac = ((c.baseFrac + this.animTime * 0.35 * speedSign) % 1 + 1) % 1 - 0.5;
        if (isSide) {
          c.mesh.position.x = frac * (cv.width || 4.0);
          const zFrac = cv.flatLen ? (c.mesh.position.z / cv.flatLen) : 0;
          c.mesh.position.y = 0.04 + zFrac * (cv.dy || 0);
        } else {
          c.mesh.position.z = frac * cv.flatLen;
          c.mesh.position.y = 0.04 + frac * cv.dy;
        }
      });
    });
    this.sweepers.forEach((sw) => {
      sw.angle = (sw.baseAngle || 0) + this.animTime * sw.rotSpeed;
      sw.spinner.rotation.y = sw.angle;
    });
    this.bumpers.forEach((bm) => {
      if (bm.bounceTimer > 0) {
        bm.bounceTimer = Math.max(0, bm.bounceTimer - dt);
        const s = 1.0 + Math.sin((bm.bounceTimer / 0.35) * Math.PI) * 0.25;
        bm.group.scale.set(s, 1.0 - (s - 1.0) * 0.5, s);
      } else {
        bm.group.scale.set(1, 1, 1);
      }
    });
    this.blinkingTiles.forEach((tile) => {
      const phaseT = (this.animTime + tile.phaseOffset) % tile.period;
      if (phaseT < tile.period * 0.48) {
        tile.solid = true;
        tile.slab.material = this.mat.blinkSolid;
      } else if (phaseT < tile.period * 0.66) {
        tile.solid = true;
        tile.slab.material = (Math.floor(this.animTime * 14) % 2 === 0) ? this.mat.blinkWarn : this.mat.blinkSolid;
      } else {
        tile.solid = false;
        tile.slab.material = this.mat.blinkGhost;
      }
    });
    this.lasers.forEach((ls) => {
      const t = 0.5 - 0.5 * Math.cos(this.animTime * ls.speed * Math.PI + ls.phase);
      ls.curPos.lerpVectors(ls.start, ls.end, t);
      ls.group.position.copy(ls.curPos);
    });
    this.speedGates.forEach((sg) => {
      sg.ring.rotation.z += dt * 2.2;
    });
    this.gravityZones.forEach((gz) => {
      gz.rings.forEach((r, idx) => { r.rotation.z += dt * (0.4 + idx * 0.15); });
    });

    // 2C. Animate Tilting Seesaws, Pendulum Hammers & Wind Fans!
    this.seesaws.forEach((ss) => {
      ss.tiltAngle = THREE.MathUtils.lerp(ss.tiltAngle, ss.targetTilt, Math.min(1, dt * 4.5));
      ss.mesh.rotation.x = ss.tiltAngle;
      ss.targetTilt = THREE.MathUtils.lerp(ss.targetTilt, 0, Math.min(1, dt * 2.2));
    });
    this.pendulums.forEach((pm) => {
      const ang = pm.maxSwing * Math.sin(this.animTime * pm.speed + pm.phase);
      pm.pivot.rotation.z = ang;
      pm.pivot.updateMatrixWorld(true);
      pm.mallet.getWorldPosition(pm.headPos);
    });
    this.windFans.forEach((wf) => {
      if (wf.cyclePeriod > 0) {
        const phase = (this.animTime % wf.cyclePeriod) / wf.cyclePeriod;
        wf.blowing = phase < 0.58;
        const warnSoon = !wf.blowing && phase > 0.82;
        wf.beaconMat.color.setHex(wf.blowing ? 0x22d3ee : (warnSoon ? 0xfbbf24 : 0x64748b));
      } else {
        wf.blowing = true;
        wf.beaconMat.color.setHex(0x22d3ee);
      }
      wf.blades.rotation.z += dt * (wf.blowing ? 14.0 : 2.2);
      wf.streaks.forEach((s) => {
        s.mesh.visible = wf.blowing;
        if (wf.blowing) {
          const t = ((s.baseT + this.animTime * 0.85) % 1);
          s.mesh.position.z = 1.1 + t * (wf.rangeLen - 1.2);
        }
      });
    });

    // 3. Update Moving Wind-Gliders (store exact delta for player carry!)
    this.movingPlatforms.forEach((mp) => {
      const prevX = mp.x, prevY = mp.topY, prevZ = mp.z;
      const t = 0.5 - 0.5 * Math.cos(this.animTime * mp.speed * Math.PI + mp.phase);
      mp.x = THREE.MathUtils.lerp(mp.start.x, mp.end.x, t);
      mp.topY = THREE.MathUtils.lerp(mp.start.y, mp.end.y, t);
      mp.z = THREE.MathUtils.lerp(mp.start.z, mp.end.z, t);
      mp.bottomY = mp.topY - 0.7;
      mp.dx = mp.x - prevX;
      mp.dy = mp.topY - prevY;
      mp.dz = mp.z - prevZ;
      mp.mesh.position.set(mp.x, mp.topY, mp.z);
      mp.propellers.forEach((pr) => { pr.rotation.y += dt * 16.0; });
    });

    // 4. Update Rotating Windmill Bridges (track exact dAngle for player carry)
    this.rotatingBridges.forEach((br) => {
      const prevAngle = br.angle ?? (br.baseAngle || 0);
      br.angle = (br.baseAngle || 0) + this.animTime * br.rotSpeed;
      br.dAngle = br.angle - prevAngle;
      br.hub.rotation.y = br.angle;
      br.colliders.forEach((col) => { col.yaw = br.angle; });
    });

    // 5. Update Lotus Bounce Pads
    this.bouncePads.forEach((pad) => {
      if (pad.squashTimer > 0) {
        pad.squashTimer = Math.max(0, pad.squashTimer - dt);
        const p = pad.squashTimer / 0.45;
        const sy = 1.0 - Math.sin(p * Math.PI) * 0.42;
        const sx = 1.0 + Math.sin(p * Math.PI) * 0.20;
        pad.blossomGroup.scale.set(sx, sy, sx);
      } else {
        pad.blossomGroup.scale.set(1, 1, 1);
      }
      pad.ring.rotation.z += dt * 1.1;
    });

    // 6. Update Fragile Cloud-Crystal Tiles
    this.crumbleTiles.forEach((tile) => {
      if (tile.state === 'shaking') {
        tile.timer -= dt;
        tile.slab.material = this.mat.crystalWarn;
        tile.mesh.position.set(
          tile.basePos.x + (Math.random() - 0.5) * 0.14,
          tile.basePos.y,
          tile.basePos.z + (Math.random() - 0.5) * 0.14
        );
        if (tile.timer <= 0) {
          tile.state = 'gone';
          tile.solid = false;
          tile.timer = 2.4;
          tile.mesh.visible = false;
          this.spawnPuffRing(tile.basePos.x, tile.basePos.y, tile.basePos.z, 0x7dd3fc);
        }
      } else if (tile.state === 'gone') {
        tile.timer -= dt;
        if (tile.timer <= 0) {
          tile.state = 'solid';
          tile.solid = true;
          tile.slab.material = this.mat.crystal;
          tile.mesh.position.copy(tile.basePos);
          tile.mesh.visible = true;
        }
      }
    });

    // 7. Animate Wind Updraft Ribbons
    this.updrafts.forEach((up) => {
      up.rings.forEach((r, idx) => {
        r.rotation.z += dt * (2.6 + idx * 0.25);
        r.position.y = ((r.position.y + dt * 4.5) % up.height);
        const fade = Math.sin((r.position.y / up.height) * Math.PI);
        r.material.opacity = fade * 0.68;
      });
    });

    // 8. Spin & Collect Golden Sky Stars
    const px = player.group.position.x;
    const py = player.group.position.y;
    const pz = player.group.position.z;
    this.stars.forEach((st) => {
      if (st.collected) return;
      st.group.rotation.y += dt * 2.5;
      st.group.position.y = st.baseY + Math.sin(this.animTime * 3.0 + st.x) * 0.22;
      if (Math.hypot(px - st.x, pz - st.z) < 1.35 && Math.abs(py + 0.6 - st.baseY) < 1.5) {
        st.collected = true;
        st.group.visible = false;
        this.starsCollected++;
        this.spawnPuffRing(st.x, st.baseY, st.z, 0xfacc15);
        window.cozyAudio?.playCollectStar?.();
      }
    });

    // 9. Checkpoints & Golden Summit Bell
    this.checkCheckpoints(player);
    this.checkSummitVictory(player);

    if (this.bellSwingTimer > 0 && this.goldenBell) {
      this.bellSwingTimer = Math.max(0, this.bellSwingTimer - dt);
      const decay = this.bellSwingTimer / 5.0;
      this.goldenBell.rotation.z = Math.sin(this.animTime * 9.0) * 0.45 * decay;
    }

    // 10. Particles & Landing Marker & HUD
    this.updateParticles(dt);
    this.updateLandingMarker(player);
    this.updateHUD(player);
  }

  checkCheckpoints(player) {
    const px = player.group.position.x;
    const py = player.group.position.y;
    const pz = player.group.position.z;

    this.checkpoints.forEach((cp) => {
      if (cp.activated) return;
      if (Math.hypot(px - cp.x, pz - cp.z) <= cp.radius && py >= cp.y - 0.8 && py <= cp.y + 4.5) {
        cp.activated = true;
        this.currentCheckpointIndex = Math.max(this.currentCheckpointIndex, cp.index);
        cp.ring.material.color.setHex(0x22c55e);
        cp.lanterns.forEach((glow) => { glow.material = this.mat.lanternOn; });
        this.spawnPuffRing(cp.x, cp.y + 0.3, cp.z, 0x4ade80);
        window.cozyAudio?.playFloodgatePass?.();
      }
    });
  }

  checkSummitVictory(player) {
    if (this.isFinished || !this.summitCenter) return;
    const d = Math.hypot(player.group.position.x - this.summitCenter.x, player.group.position.z - this.summitCenter.z);
    if (d < 4.0 && player.group.position.y >= this.SUMMIT_Y - 0.5) {
      this.triggerVictory();
    }
  }

  triggerVictory() {
    this.isFinished = true;
    this.bellSwingTimer = 5.0;

    window.cozyAudio?.playVictoryFanfare?.(1);

    this._victoryTimers = this._victoryTimers || [];
    this.clearVictoryTimers();
    for (let i = 0; i < 6; i++) {
      const tid = setTimeout(() => {
        if (!this.summitCenter || !this.isActive || !this.isFinished) return;
        this.spawnFirework(
          this.summitCenter.x + (Math.random() - 0.5) * 12,
          this.SUMMIT_Y + 5.0 + Math.random() * 6.0,
          this.summitCenter.z + (Math.random() - 0.5) * 10
        );
        window.cozyAudio?.playFireworkPop?.();
      }, i * 320);
      this._victoryTimers.push(tid);
    }

    const victoryModal = document.getElementById('parkour-victory-modal');
    if (victoryModal) {
      victoryModal.style.display = 'flex';
      const timeEl = document.getElementById('parkour-victory-time');
      const fallsEl = document.getElementById('parkour-victory-falls');
      const starsEl = document.getElementById('parkour-victory-stars');
      const titleEl = document.getElementById('parkour-victory-title');

      if (timeEl) timeEl.textContent = this.formatTime(this.gameTime);
      if (fallsEl) fallsEl.textContent = `${this.fallsCount} lần`;
      if (starsEl) starsEl.textContent = `⭐ ${this.starsCollected} / ${this.stars.length}`;
      if (titleEl) {
        if (this.onPartyFinish) {
          titleEl.textContent = '🏁 ĐÃ VỀ ĐÍCH! ĐANG CHỜ KẾT QUẢ CHẶNG...';
        } else if (this.fallsCount === 0 && this.starsCollected >= 20) {
          titleEl.textContent = '👑 HUYỀN THOẠI THIÊN ĐỈNH (HOÀN HẢO!)';
        } else if (this.fallsCount <= 4) {
          titleEl.textContent = '🌟 BẬC THẦY KHINH CÔNG VƯỢT MÂY';
        } else {
          titleEl.textContent = '💪 Ý CHÍ KIÊN CƯỜNG CHINH PHỤC ĐỈNH CAO';
        }
      }
    }
    this.notifyPartyFinish(true);
  }

  triggerTimeout(player) {
    if (this.isFinished) return;
    this.isFinished = true;
    this.isTimedOut = true;
    this.clearVictoryTimers();

    const victoryModal = document.getElementById('parkour-victory-modal');
    if (victoryModal) {
      victoryModal.style.display = 'flex';
      const timeEl = document.getElementById('parkour-victory-time');
      const fallsEl = document.getElementById('parkour-victory-falls');
      const starsEl = document.getElementById('parkour-victory-stars');
      const titleEl = document.getElementById('parkour-victory-title');
      if (timeEl) timeEl.textContent = `${this.formatTime(this.timeLimitSec)} (Hết giờ)`;
      if (fallsEl) fallsEl.textContent = `${this.fallsCount} lần`;
      if (starsEl) starsEl.textContent = `⭐ ${this.starsCollected} / ${this.stars.length}`;
      if (titleEl) {
        titleEl.textContent = '⏱️ HẾT GIỜ! KHÔNG VỀ ĐÍCH KỊP (DNF • +0 ĐIỂM)';
      }
    }
    this.notifyPartyFinish(false);
  }

  notifyPartyFinish(finished) {
    if (this._partyNotified || typeof this.onPartyFinish !== 'function') return;
    this._partyNotified = true;
    this.onPartyFinish({
      finished: Boolean(finished),
      dnf: !finished,
      finishTime: finished ? this.gameTime : (this.timeLimitSec || this.gameTime),
      altitude: this.highestAltitude,
      stars: this.starsCollected,
      falls: this.fallsCount
    });
  }

  respawnAtLastCheckpoint(player) {
    if (!player || !player.group || this.isFinished || this.isTimedOut) return;
    this.fallsCount++;
    const cp = this.checkpoints[this.currentCheckpointIndex] || this.checkpoints[0];
    player.group.position.set(cp.x, cp.y + 0.25, cp.z);
    player.group.rotation.y = (cp.respawnYaw !== undefined) ? cp.respawnYaw : Math.PI;
    this.phys.vx = 0;
    this.phys.vy = 0;
    this.phys.vz = 0;
    this.phys.isGrounded = true;
    this.phys.jumpsUsed = 0;
    this.phys.jumpHeld = false;
    this.phys.jumpBufferTimer = 0;
    this.phys.coyoteTimer = 0;
    this.phys.fromJumpInput = false;
    this.phys.inLowGravity = false;
    this.phys.inUpdraft = false;
    this.phys.spinAnimTimer = 0;
    this.phys.activePlatform = null;
    this.phys.speedBoostTimer = 0;
    this.phys.hitCooldown = 0;
    player.externalPitchControl = false;
    if (player.modelGroup) player.modelGroup.rotation.x = 0;
    player.isJumping = false;
    player.jumpVelocity = 0;
    player.floorY = cp.y;

    this.spawnPuffRing(cp.x, cp.y + 0.15, cp.z, 0x38bdf8);
    if (window.cozyAudio && window.cozyAudio.playWhoosh) window.cozyAudio.playWhoosh();
    if (window.game) {
      window.game.cameraFollowPlayer(true);
    }
  }

  quickReset(player) {
    if (this.isFinished || this.isTimedOut) return;
    this.respawnAtLastCheckpoint(player);
  }

  updateLandingMarker(player) {
    if (!this.landingMarker || !player) return;
    const px = player.group.position.x;
    const py = player.group.position.y;
    const pz = player.group.position.z;

    const below = this.findSupportingPlatform(px, pz, py + 0.15);
    if (below) {
      const surfY = this.getPlatformSurfaceY(px, pz, below);
      this.landingMarker.position.set(px, surfY + 0.04, pz);
      const heightGap = Math.max(0, py - surfY);
      const scale = THREE.MathUtils.clamp(1.0 - heightGap * 0.04, 0.55, 1.05);
      this.landingMarker.scale.setScalar(scale);
      if (below.type === 'bounce') this.landingOuterMat.color.setHex(0xfacc15);
      else if (below.type === 'conveyor' || below.type === 'seesaw') this.landingOuterMat.color.setHex(0x22d3ee);
      else if (below.type === 'crumble' || below.type === 'moving') this.landingOuterMat.color.setHex(0x38bdf8);
      else this.landingOuterMat.color.setHex(0x22c55e);
      this.landingMarker.visible = true;
    } else {
      this.landingMarker.visible = false;
    }
  }

  updateHUD(player) {
    const timerEl = document.getElementById('parkour-hud-timer');
    if (timerEl) {
      if (this.timeLimitSec > 0) {
        const rem = Math.max(0, this.timeLimitSec - this.gameTime);
        timerEl.textContent = `⏱️ ${this.formatTime(rem)}`;
        timerEl.style.color = rem <= 20 ? '#ef4444' : '';
      } else {
        timerEl.textContent = this.formatTime(this.gameTime);
        timerEl.style.color = '';
      }
    }

    const fallsEl = document.getElementById('parkour-hud-falls');
    if (fallsEl) fallsEl.textContent = `${this.fallsCount}`;

    const starsEl = document.getElementById('parkour-hud-stars');
    if (starsEl) starsEl.textContent = `${this.starsCollected}/${this.stars.length}`;

    const cpEl = document.getElementById('parkour-hud-cp');
    if (cpEl) cpEl.textContent = `${this.currentCheckpointIndex}/${this.TOTAL_CHECKPOINTS}`;

    const curY = Math.max(0, player.group.position.y);
    this.highestAltitude = Math.max(this.highestAltitude, curY);
    const pct = THREE.MathUtils.clamp((curY / this.SUMMIT_Y) * 100, 0, 100);

    const altEl = document.getElementById('parkour-hud-alt');
    const fillEl = document.getElementById('parkour-hud-progress-fill');
    const pinEl = document.getElementById('parkour-hud-avatar-pin');
    if (altEl) altEl.textContent = `${curY.toFixed(1)}m (${Math.round(pct)}%)`;
    if (fillEl) fillEl.style.height = `${pct}%`;
    if (pinEl) pinEl.style.bottom = `${pct}%`;
  }

  formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 10);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${ms}`;
  }

  spawnPuffRing(x, y, z, colorHex = 0xffffff) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const m = new THREE.Mesh(
        this._puffGeo,
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 })
      );
      m.position.set(x + Math.cos(a) * 0.25, y, z + Math.sin(a) * 0.25);
      this.group.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(a) * 2.2, 0.8 + Math.random() * 0.6, Math.sin(a) * 2.2),
        life: 0.42,
        maxLife: 0.42,
        gravity: 1.5
      });
    }
  }

  spawnFirework(x, y, z) {
    const palette = [0xfacc15, 0xef4444, 0x10b981, 0x38bdf8, 0xf472b6];
    const col = palette[Math.floor(Math.random() * palette.length)];
    for (let i = 0; i < 28; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      const spd = 3.5 + Math.random() * 5.5;
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 5, 5),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 1.0 })
      );
      m.position.set(x, y, z);
      this.group.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(Math.sin(phi) * Math.cos(theta) * spd, Math.cos(phi) * spd + 1.8, Math.sin(phi) * Math.sin(theta) * spd),
        life: 1.2 + Math.random() * 0.4,
        maxLife: 1.6,
        gravity: 5.8
      });
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const r = Math.max(0.01, p.life / p.maxLife);
      p.mesh.material.opacity = r;
      p.mesh.scale.setScalar(r);
      if (p.life <= 0) {
        this.group.remove(p.mesh);
        if (p.mesh.geometry && p.mesh.geometry !== this._puffGeo) p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  clearVictoryTimers() {
    if (Array.isArray(this._victoryTimers)) {
      this._victoryTimers.forEach((id) => clearTimeout(id));
    }
    this._victoryTimers = [];
  }

  restart(player, options = {}) {
    this.clearVictoryTimers();
    this.isActive = true;
    this.gameTime = 0;
    this.fallsCount = 0;
    this.currentCheckpointIndex = 0;
    this.isFinished = false;
    this.isTimedOut = false;
    this.timeLimitSec = Number(options?.timeLimitSec) || 0;
    this.onPartyFinish = typeof options?.onPartyFinish === 'function' ? options.onPartyFinish : null;
    this._partyNotified = false;
    this.highestAltitude = 0;
    this.starsCollected = 0;
    this.bellSwingTimer = 0;

    this.checkpoints.forEach((cp, i) => {
      cp.activated = (i === 0);
      cp.ring.material.color.setHex(i === 0 ? 0x22c55e : 0x38bdf8);
      cp.lanterns.forEach((g) => { g.material = i === 0 ? this.mat.lanternOn : this.mat.lanternOff; });
    });
    this.stars.forEach((st) => {
      st.collected = false;
      st.group.visible = true;
    });
    this.crumbleTiles.forEach((t) => {
      t.state = 'solid';
      t.solid = true;
      t.slab.material = this.mat.crystal;
      t.mesh.position.copy(t.basePos);
      t.mesh.visible = true;
    });
    this.seesaws.forEach((ss) => {
      ss.tiltAngle = 0;
      ss.targetTilt = 0;
      ss.mesh.rotation.x = 0;
    });

    const victoryModal = document.getElementById('parkour-victory-modal');
    if (victoryModal) victoryModal.style.display = 'none';

    if (player) {
      const cp0 = this.checkpoints[0];
      player.group.position.set(cp0.x, cp0.y + 0.1, cp0.z);
      player.group.rotation.y = Math.PI; // Facing -Z straight into the course!
      this.phys.vx = 0; this.phys.vy = 0; this.phys.vz = 0;
      this.phys.isGrounded = true;
      this.phys.jumpsUsed = 0;
      this.phys.spinAnimTimer = 0;
      this.phys.activePlatform = null;
      this.phys.speedBoostTimer = 0;
      this.phys.inLowGravity = false;
      this.phys.hitCooldown = 0;
      this.phys.jumpHeld = false;
      this.phys.jumpBufferTimer = 0;
      this.phys.coyoteTimer = 0.16;
      this.phys.fromJumpInput = false;
      player.externalPitchControl = false;
      if (player.modelGroup) player.modelGroup.rotation.x = 0;
      player.isJumping = false;
      player.jumpVelocity = 0;
      player.floorY = cp0.y;
    }
    if (Array.isArray(this.particles)) {
      this.particles.forEach((pt) => {
        if (pt?.mesh) {
          this.group.remove(pt.mesh);
          if (pt.mesh.geometry && pt.mesh.geometry !== this._puffGeo) {
            pt.mesh.geometry.dispose?.();
          }
          pt.mesh.material?.dispose?.();
        }
      });
      this.particles.length = 0;
    }
  }

  setVisible(visible) {
    if (!visible) {
      this.clearVictoryTimers();
      if (window.game?.myPlayer) {
        window.game.myPlayer.externalPitchControl = false;
        if (window.game.myPlayer.modelGroup) window.game.myPlayer.modelGroup.rotation.x = 0;
      }
      if (Array.isArray(this.particles)) {
        this.particles.forEach((pt) => {
          if (pt?.mesh) {
            this.group.remove(pt.mesh);
            if (pt.mesh.geometry && pt.mesh.geometry !== this._puffGeo) pt.mesh.geometry.dispose?.();
            pt.mesh.material?.dispose?.();
          }
        });
        this.particles.length = 0;
      }
    }
    this.group.visible = visible;
    this.isActive = visible;
    if (this.landingMarker) this.landingMarker.visible = false;

    const hud = document.getElementById('parkour-race-hud');
    if (hud) hud.style.display = visible ? 'block' : 'none';
    const victoryModal = document.getElementById('parkour-victory-modal');
    if (victoryModal && !visible) victoryModal.style.display = 'none';
  }
}
