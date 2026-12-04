// =========================================================================
// COZY ANIMAL & CHIBI 3D CHARACTER SYSTEM v6.0
// True Articulated 3D Sculpted Chibi Animals & Characters (18 Species!)
// Inspired by Animal Crossing / Party Animals / Play Together:
//  - Distinct sculpted anatomical rig: Torso + Head + Articulated Arms/Paws
//    + Articulated Legs/Feet + Animated Ears/Wings/Tails + Floating Ghost
//  - Authentic species silhouettes & palettes (Cat, Dog, Bear, Bunny, Frog,
//    Penguin, Fox, Panda, Dragon, Unicorn, Shark, Astronaut, Ninja, Wizard,
//    Ghost, Chibi Boy, Chibi Girl, Bean) with custom accent tinting
//  - Fully re-engineered animations for every gesture: Walking, Sprinting,
//    Jumping, Sitting (Chair/Ground/Swing), Desk Typing, Waving, Two-Handed
//    Fishing Cast/Idle/Struggle/Jerk, and Victory Fish Hold!
// =========================================================================

import * as THREE from '/three/build/three.module.js';

// Bảng màu phù hợp riêng cho từng nhân vật (màu đầu tiên là màu đặc trưng mặc định)
export const SPECIES_COLOR_PALETTES = {
  cat: [
    { hex: '#f4a261', label: 'Mèo Vàng Cam' },
    { hex: '#f8fafc', label: 'Mèo Trắng Kem' },
    { hex: '#94a3b8', label: 'Mèo Xám Tro' },
    { hex: '#9c6644', label: 'Mèo Socola' },
    { hex: '#ffaaa5', label: 'Mèo Hồng Đào' },
    { hex: '#334155', label: 'Mèo Đen Mực' }
  ],
  dog: [
    { hex: '#e89c4c', label: 'Shiba Vàng Mật' },
    { hex: '#b45309', label: 'Corgi Nâu Đỏ' },
    { hex: '#fde68a', label: 'Cún Kem Vani' },
    { hex: '#64748b', label: 'Husky Xám Bạc' },
    { hex: '#78350f', label: 'Cún Nâu Socola' }
  ],
  bear: [
    { hex: '#a4663b', label: 'Gấu Nâu Teddy' },
    { hex: '#5c3419', label: 'Gấu Nâu Cà Phê' },
    { hex: '#eab308', label: 'Gấu Vàng Mật' },
    { hex: '#f1f5f9', label: 'Gấu Bắc Cực' },
    { hex: '#f9a8d4', label: 'Gấu Bông Hồng' }
  ],
  bunny: [
    { hex: '#fff8f5', label: 'Thỏ Trắng Tuyết' },
    { hex: '#fbcfe8', label: 'Thỏ Hồng Phấn' },
    { hex: '#fef3c7', label: 'Thỏ Kem Bơ' },
    { hex: '#cbd5e1', label: 'Thỏ Xám Khói' },
    { hex: '#ddd6fe', label: 'Thỏ Tím Lavender' }
  ],
  frog: [
    { hex: '#65c43a', label: 'Ếch Xanh Lá' },
    { hex: '#16a34a', label: 'Ếch Rừng Rêu' },
    { hex: '#2dd4bf', label: 'Ếch Xanh Ngọc' },
    { hex: '#a3e635', label: 'Ếch Vàng Chanh' },
    { hex: '#f472b6', label: 'Ếch Mochi Hồng' }
  ],
  penguin: [
    { hex: '#263859', label: 'Xanh Đêm Navy' },
    { hex: '#1e293b', label: 'Đen Cổ Điển' },
    { hex: '#0284c7', label: 'Xanh Băng Giá' },
    { hex: '#4338ca', label: 'Tím Đêm Cực' },
    { hex: '#64748b', label: 'Xám Hoàng Đế' }
  ],
  fox: [
    { hex: '#f97316', label: 'Cáo Lửa Cam' },
    { hex: '#f59e0b', label: 'Cáo Vàng Nắng' },
    { hex: '#f8fafc', label: 'Cáo Tuyết Trắng' },
    { hex: '#64748b', label: 'Cáo Xám Bạc' },
    { hex: '#fb7185', label: 'Cáo Anh Đào' }
  ],
  panda: [
    { hex: '#18181b', label: 'Trúc Đen Trắng' },
    { hex: '#b45309', label: 'Gấu Trúc Đỏ' },
    { hex: '#5c3419', label: 'Trúc Nâu Cacao' },
    { hex: '#4c1d95', label: 'Trúc Tím Than' },
    { hex: '#0f766e', label: 'Trúc Xanh Ngọc' }
  ],
  dragon: [
    { hex: '#10b981', label: 'Rồng Ngọc Lục' },
    { hex: '#ef4444', label: 'Rồng Đỏ Lửa' },
    { hex: '#8b5cf6', label: 'Rồng Tím Hoàng Gia' },
    { hex: '#0ea5e9', label: 'Rồng Xanh Băng' },
    { hex: '#f59e0b', label: 'Rồng Vàng Kim' }
  ],
  unicorn: [
    { hex: '#fff8fc', label: 'Kỳ Lân Trắng Ngọc' },
    { hex: '#fbcfe8', label: 'Kỳ Lân Hồng Mây' },
    { hex: '#ddd6fe', label: 'Kỳ Lân Tím Phép' },
    { hex: '#a7f3d0', label: 'Kỳ Lân Bạc Hà' },
    { hex: '#fef3c7', label: 'Kỳ Lân Kem Vàng' }
  ],
  shark: [
    { hex: '#38bdf8', label: 'Cá Mập Đại Dương' },
    { hex: '#64748b', label: 'Cá Mập Xám Thép' },
    { hex: '#0284c7', label: 'Cá Mập Biển Sâu' },
    { hex: '#fb7185', label: 'Cá Mập Baby Hồng' },
    { hex: '#7c3aed', label: 'Cá Mập Tím San Hô' }
  ],
  astronaut: [
    { hex: '#f8fafc', label: 'Phi Hành Trắng NASA' },
    { hex: '#f97316', label: 'Giáp Cam Cứu Hộ' },
    { hex: '#38bdf8', label: 'Giáp Xanh Vũ Trụ' },
    { hex: '#a855f7', label: 'Giáp Tím Thiên Hà' },
    { hex: '#facc15', label: 'Giáp Vàng Tinh Cầu' }
  ],
  ninja: [
    { hex: '#1e293b', label: 'Ninja Đen Đêm' },
    { hex: '#991b1b', label: 'Ninja Đỏ Huyết' },
    { hex: '#1e3a8a', label: 'Ninja Xanh Đêm' },
    { hex: '#581c87', label: 'Ninja Tím Bóng' },
    { hex: '#14532d', label: 'Ninja Xanh Rừng' }
  ],
  wizard: [
    { hex: '#312e81', label: 'Áo Choàng Tinh Tú' },
    { hex: '#6d28d9', label: 'Áo Tím Huyền Bí' },
    { hex: '#b91c1c', label: 'Áo Đỏ Phượng Hoàng' },
    { hex: '#047857', label: 'Áo Ngọc Lục Bảo' },
    { hex: '#0f172a', label: 'Áo Đen Sao Đêm' }
  ],
  ghost: [
    { hex: '#ecfeff', label: 'Ma Trắng Sương' },
    { hex: '#a5f3fc', label: 'Ma Xanh Băng' },
    { hex: '#ddd6fe', label: 'Ma Tím Linh Hồn' },
    { hex: '#fbcfe8', label: 'Ma Hồng Pastel' },
    { hex: '#a7f3d0', label: 'Ma Xanh Bạc Hà' }
  ],
  chibi_boy: [
    { hex: '#3b82f6', label: 'Áo Xanh Dương' },
    { hex: '#10b981', label: 'Áo Xanh Lá' },
    { hex: '#f97316', label: 'Áo Cam Năng Động' },
    { hex: '#ef4444', label: 'Áo Đỏ Cá Tính' },
    { hex: '#6366f1', label: 'Áo Tím Chàm' }
  ],
  chibi_girl: [
    { hex: '#f472b6', label: 'Váy Hồng Dâu' },
    { hex: '#c084fc', label: 'Váy Tím Mộng' },
    { hex: '#fb7185', label: 'Váy Đỏ San Hô' },
    { hex: '#38bdf8', label: 'Váy Xanh Mây' },
    { hex: '#facc15', label: 'Váy Vàng Nắng' }
  ],
  bean: [
    { hex: '#ffaaa5', label: 'Hồng Đào' },
    { hex: '#a8e6cf', label: 'Bạc Hà' },
    { hex: '#ffd3b6', label: 'Vàng Bơ' },
    { hex: '#c5a3ff', label: 'Tím Mộng' },
    { hex: '#a0c4ff', label: 'Xanh Mây' },
    { hex: '#ff9f43', label: 'Cam Cà Rốt' }
  ]
};

export function resolveSpeciesColor(species, rawColor) {
  const palette = SPECIES_COLOR_PALETTES[species] || SPECIES_COLOR_PALETTES.bean;
  if (rawColor) {
    const norm = String(rawColor).trim().toLowerCase();
    const match = palette.find((c) => c.hex.toLowerCase() === norm);
    if (match) return match.hex;
  }
  return palette[0].hex;
}

export class CozyCharacter {
  constructor(options = {}) {
    this.id = options.id || 'player';
    this.name = options.name || 'Bạn nhỏ';
    this.color = options.color || '#ffaaa5';
    this.accessory = options.accessory || 'sprout';
    this.isSelf = options.isSelf || false;

    // Cozy chibi scale tuned for chairs, desks, campfire logs, piers & Parkour
    this.characterScale = options.scale || 0.68;

    // Detect Species / Style from options
    this.species = this.resolveSpecies(options);
    this.gender = options.gender || (this.species === 'chibi_girl' ? 'female' : 'male');
    this.outfitType = options.outfitType || this.species;
    this.avatarModel = options.avatarModel || this.species;

    this.group = new THREE.Group();
    this.group.position.set(options.x || 0, options.y || 0, options.z || 0);
    this.group.rotation.y = options.rotation || 0;

    // Movement & state variables
    this.targetPos = new THREE.Vector3(options.x || 0, options.y || 0, options.z || 0);
    this.targetRot = options.rotation || 0;
    this.isMoving = false;
    this.isSprinting = false;
    this.isSitting = false;
    this.isTyping = false;
    this.isAtDesk = false;
    this.isJumping = false;
    this.isInWater = false;
    this.externalPhysics = false;
    this.jumpVelocity = 0;
    this.gravity = -24;
    this.floorY = options.y || 0;
    this.sitY = undefined;
    this.sitType = 'chair';
    this.sitStyle = 'chair';
    this.swingAngle = 0;

    this.walkAnimTime = Math.random() * 10;
    this.idleTime = Math.random() * 10;
    this.blinkTimer = 2 + Math.random() * 3;
    this.isBlinking = false;

    // Emote states
    this.isWaving = false;
    this.waveTimer = 0;

    // Fishing states & Rod Skin
    this.isFishing = false;
    this.rodSkin = options.rodSkin || 'bamboo';
    this.isCastingAnim = false;
    this.castTimer = 0;
    this.castDuration = 0.52;
    this.isJerkingAnim = false;
    this.jerkTimer = 0;
    this.jerkDuration = 0.40;
    this.isFinalJerk = false;
    this.isReelingTension = false;
    this.isFishingStruggling = false;
    this.struggleTension = 'TIRED';
    this.reelPullTimer = 0;
    this.caughtFishGroup = null;
    this.caughtFishTimer = 0;
    this.caughtFishTail = null;
    this.sparklePoints = null;
    this.hasReleasedBobber = false;
    this.onReleaseBobber = null;
    this.onCastComplete = null;
    this.onJerkComplete = null;

    // Rig handles
    this.modelGroup = null;
    this.torsoGroup = null;
    this.headGroup = null;
    this.leftArmPivot = null;
    this.rightArmPivot = null;
    this.leftLegPivot = null;
    this.rightLegPivot = null;
    this.leftWingPivot = null;
    this.rightWingPivot = null;
    this.earPivotL = null;
    this.earPivotR = null;
    this.tailPivot = null;
    this.floatingOrb = null;
    this.ghostSkirt = null;
    this.headTopY = 0.36;
    this.rodGroup = null;
    this.rodTipAnchor = null;
    this.accessoryGroup = null;
    this.leftEye = null;
    this.rightEye = null;
    this.bodyMesh = null;

    this.isModelLoaded = true;

    // Build full sculpted 3D model + UI sprites
    this.buildMesh();
    this.buildNameTag();
    this.buildChatBubble();
    this.buildFocusIndicator();
    this.buildVoiceIndicator();
  }

  resolveSpecies(options) {
    const raw = (options.species || options.outfitType || options.avatarModel || '').toLowerCase();
    if (raw.includes('fox') || raw === 'cao') return 'fox';
    if (raw.includes('panda')) return 'panda';
    if (raw.includes('dragon') || raw === 'rong') return 'dragon';
    if (raw.includes('unicorn') || raw === 'kylan') return 'unicorn';
    if (raw.includes('astronaut') || raw.includes('robot')) return 'astronaut';
    if (raw.includes('ninja')) return 'ninja';
    if (raw.includes('wizard') || raw.includes('mage')) return 'wizard';
    if (raw.includes('shark') || raw === 'camap') return 'shark';
    if (raw.includes('ghost') || raw === 'ma') return 'ghost';
    if (raw.includes('cat') || raw === 'meo') return 'cat';
    if (raw.includes('dog') || raw.includes('shiba') || raw === 'cun') return 'dog';
    if (raw.includes('bear') || raw === 'gau') return 'bear';
    if (raw.includes('bunny') || raw.includes('rabbit') || raw === 'tho') return 'bunny';
    if (raw.includes('frog') || raw === 'ech') return 'frog';
    if (raw.includes('penguin') || raw === 'canhcut') return 'penguin';
    if (raw.includes('chibi_girl') || raw === 'female' || raw.includes('shino') || raw.includes('victoria') || raw.includes('darkness') || raw.includes('sample_a') || raw.includes('sample_b')) {
      return 'chibi_girl';
    }
    if (raw.includes('chibi_boy') || raw === 'male' || raw.includes('sample_c')) {
      return 'chibi_boy';
    }
    return 'bean';
  }

  // Helper: quick mesh creation with shadows
  mk(geo, mat, cast = true) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = false;
    return m;
  }

  // Helper: standard glossy expressive eyes + blush + optional smile
  buildStandardEyes(parent, opts = {}) {
    const eyeY = opts.eyeY ?? 0.04;
    const eyeX = opts.eyeX ?? 0.145;
    const eyeZ = opts.eyeZ ?? 0.315;
    const eyeR = opts.eyeR ?? 0.052;
    const eyeColor = opts.eyeColor ?? 0x1c1917;
    const emissive = opts.emissive ?? false;

    const eyeMat = emissive
      ? new THREE.MeshBasicMaterial({ color: eyeColor })
      : new THREE.MeshStandardMaterial({ color: eyeColor, roughness: 0.12, metalness: 0.1 });
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const eyeGeo = new THREE.SphereGeometry(eyeR, 12, 12);
    eyeGeo.scale(0.95, 1.12, 0.72);

    this.leftEye = this.mk(eyeGeo, eyeMat, false);
    this.leftEye.position.set(-eyeX, eyeY, eyeZ);
    parent.add(this.leftEye);

    this.rightEye = this.mk(eyeGeo, eyeMat, false);
    this.rightEye.position.set(eyeX, eyeY, eyeZ);
    parent.add(this.rightEye);

    if (!emissive) {
      const spGeo = new THREE.SphereGeometry(eyeR * 0.36, 8, 8);
      const sp2Geo = new THREE.SphereGeometry(eyeR * 0.18, 6, 6);
      [this.leftEye, this.rightEye].forEach((eye) => {
        const sp = new THREE.Mesh(spGeo, sparkMat);
        sp.position.set(-eyeR * 0.25, eyeR * 0.32, eyeR * 0.56);
        eye.add(sp);
        const sp2 = new THREE.Mesh(sp2Geo, sparkMat);
        sp2.position.set(eyeR * 0.26, -eyeR * 0.22, eyeR * 0.52);
        eye.add(sp2);
      });
    }

    if (opts.blush !== false) {
      const blushGeo = new THREE.SphereGeometry(0.056, 10, 8);
      blushGeo.scale(1.25, 0.58, 0.28);
      const blushMat = new THREE.MeshBasicMaterial({
        color: opts.blushColor ?? 0xff7b9c,
        transparent: true,
        opacity: 0.72
      });
      [-1, 1].forEach((s) => {
        const bl = new THREE.Mesh(blushGeo, blushMat);
        bl.position.set(s * (eyeX + 0.085), eyeY - 0.08, eyeZ - 0.025);
        parent.add(bl);
      });
    }

    if (opts.smile !== false) {
      const smileMat = new THREE.MeshBasicMaterial({ color: 0x3b2621 });
      const smile = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.009, 6, 12, Math.PI), smileMat);
      smile.rotation.z = Math.PI;
      smile.position.set(0, eyeY - 0.075, eyeZ + 0.01);
      parent.add(smile);
    }
  }

  // Helper: articulated limb (arm or leg) with optional cuff/paw/shoe
  buildArm(pivot, opts = {}) {
    const len = opts.len ?? 0.28;
    const rTop = opts.rTop ?? 0.078;
    const rBot = opts.rBot ?? 0.068;
    const armMat = opts.armMat;
    const pawMat = opts.pawMat || armMat;
    const style = opts.style || 'paw';

    if (style === 'flipper') {
      // Sleek curved penguin/shark flipper
      const flipGeo = new THREE.SphereGeometry(0.11, 12, 10);
      flipGeo.scale(0.55, 1.75, 0.95);
      const flip = this.mk(flipGeo, armMat);
      flip.position.set(0, -0.15, 0.01);
      pivot.add(flip);
      return;
    }

    const upper = this.mk(new THREE.CylinderGeometry(rTop, rBot, len, 10), armMat);
    upper.position.y = -len * 0.45;
    pivot.add(upper);

    // Rounded shoulder cap
    const shCap = this.mk(new THREE.SphereGeometry(rTop * 1.02, 10, 8), armMat);
    pivot.add(shCap);

    // Optional sleeve cuff / wrist band
    if (opts.cuffMat) {
      const cuff = this.mk(new THREE.CylinderGeometry(rBot * 1.18, rBot * 1.24, 0.055, 10), opts.cuffMat);
      cuff.position.y = -len * 0.78;
      pivot.add(cuff);
    }

    // Cute rounded paw / hand
    const pawGeo = new THREE.SphereGeometry(rBot * 1.18, 10, 8);
    pawGeo.scale(1.05, 0.92, 1.15);
    const paw = this.mk(pawGeo, pawMat);
    paw.position.set(0, -len * 0.92, 0.02);
    pivot.add(paw);
  }

  buildLeg(pivot, opts = {}) {
    const legMat = opts.legMat;
    const footMat = opts.footMat || legMat;
    const style = opts.style || 'paw';

    // Thigh/leg cylinder from y=0 down to y=-0.22
    const leg = this.mk(new THREE.CylinderGeometry(0.095, 0.082, 0.21, 10), legMat);
    leg.position.y = -0.105;
    pivot.add(leg);

    if (style === 'webbed') {
      // Cute wide webbed foot (Frog / Penguin)
      const footGeo = new THREE.SphereGeometry(0.105, 10, 8);
      footGeo.scale(1.2, 0.42, 1.55);
      const foot = this.mk(footGeo, footMat);
      foot.position.set(0, -0.24, 0.06);
      pivot.add(foot);
    } else if (style === 'boot') {
      // Chunky Astronaut / Ninja / Wizard boot
      const boot = this.mk(new THREE.BoxGeometry(0.18, 0.13, 0.25), footMat);
      boot.position.set(0, -0.22, 0.04);
      pivot.add(boot);
      if (opts.soleMat) {
        const sole = this.mk(new THREE.BoxGeometry(0.19, 0.04, 0.26), opts.soleMat);
        sole.position.set(0, -0.27, 0.04);
        pivot.add(sole);
      }
    } else if (style === 'sneaker') {
      // Cute chibi sneaker
      const shoeGeo = new THREE.SphereGeometry(0.105, 10, 8);
      shoeGeo.scale(1.0, 0.65, 1.48);
      const shoe = this.mk(shoeGeo, footMat);
      shoe.position.set(0, -0.23, 0.05);
      pivot.add(shoe);
      const soleGeo = new THREE.CylinderGeometry(0.095, 0.10, 0.035, 10);
      soleGeo.scale(1.0, 1.0, 1.45);
      const sole = this.mk(soleGeo, new THREE.MeshToonMaterial({ color: 0xffffff }));
      sole.position.set(0, -0.27, 0.05);
      pivot.add(sole);
    } else {
      // Plush rounded animal paw
      const pawGeo = new THREE.SphereGeometry(0.105, 10, 8);
      pawGeo.scale(1.05, 0.62, 1.38);
      const paw = this.mk(pawGeo, footMat);
      paw.position.set(0, -0.23, 0.05);
      pivot.add(paw);
    }
  }

  buildMesh() {
    // Preserve active fishing rod state if rebuilding mid-session
    const wasFishing = this.isFishing;
    if (this.caughtFishGroup && this.modelGroup) {
      this._disposeObject3D(this.caughtFishGroup);
      this.modelGroup.remove(this.caughtFishGroup);
      this.caughtFishGroup = null;
      this.caughtFishTail = null;
      this.sparklePoints = null;
    }
    if (this.modelGroup) {
      this._disposeObject3D(this.modelGroup);
      this.group.remove(this.modelGroup);
    }
    this.rodGroup = null;
    this.rodTipAnchor = null;

    this.modelGroup = new THREE.Group();
    this.modelGroup.scale.setScalar(this.characterScale);
    this.group.add(this.modelGroup);

    // Core articulated hierarchy
    this.torsoGroup = new THREE.Group();
    this.torsoGroup.position.set(0, 0.50, 0);
    this.modelGroup.add(this.torsoGroup);

    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.50, 0);
    this.torsoGroup.add(this.headGroup);

    this.leftArmPivot = new THREE.Group();
    this.leftArmPivot.position.set(-0.29, 0.16, 0.02);
    this.torsoGroup.add(this.leftArmPivot);

    this.rightArmPivot = new THREE.Group();
    this.rightArmPivot.position.set(0.29, 0.16, 0.02);
    this.torsoGroup.add(this.rightArmPivot);

    this.leftLegPivot = new THREE.Group();
    this.leftLegPivot.position.set(-0.145, 0.28, 0);
    this.modelGroup.add(this.leftLegPivot);

    this.rightLegPivot = new THREE.Group();
    this.rightLegPivot.position.set(0.145, 0.28, 0);
    this.modelGroup.add(this.rightLegPivot);

    this.leftWingPivot = null;
    this.rightWingPivot = null;
    this.earPivotL = null;
    this.earPivotR = null;
    this.tailPivot = null;
    this.floatingOrb = null;
    this.ghostSkirt = null;
    this.leftEye = null;
    this.rightEye = null;
    this.headTopY = 0.36;

    // Build bespoke sculpted species anatomy!
    this.buildSpeciesAnatomy();

    // Build Head Accessory cleanly mounted on headGroup
    this.buildAccessory();

    // Soft Ground Shadow Blob
    if (!this.shadowMesh) {
      const shadowGeo = new THREE.CircleGeometry(0.32, 16);
      const shadowMat = new THREE.MeshBasicMaterial({
        color: 0x1a2e22,
        transparent: true,
        opacity: 0.26,
        depthWrite: false
      });
      this.shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
      this.shadowMesh.rotation.x = -Math.PI / 2;
      this.shadowMesh.position.y = 0.02;
      this.group.add(this.shadowMesh);
    }

    if (wasFishing) {
      this.setFishing(true);
    }
  }

  // Compatibility alias (called by updateAppearance)
  buildSpeciesMesh() {
    this.buildMesh();
  }

  buildSpeciesAnatomy() {
    const resolvedHex = resolveSpeciesColor(this.species, this.color);
    const userCol = new THREE.Color(resolvedHex);
    const userMat = new THREE.MeshToonMaterial({ color: userCol });
    const whiteMat = new THREE.MeshToonMaterial({ color: 0xffffff });
    const creamMat = new THREE.MeshToonMaterial({ color: 0xfff6e5 });
    const pinkMat = new THREE.MeshToonMaterial({ color: 0xffa8c5 });
    const darkMat = new THREE.MeshToonMaterial({ color: 0x1e293b });
    const blackMat = new THREE.MeshBasicMaterial({ color: 0x1c1917 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.65, roughness: 0.25 });
    const redMat = new THREE.MeshToonMaterial({ color: 0xef4444 });
    const skinMat = new THREE.MeshToonMaterial({ color: 0xffdfc4 });

    // Helper for standard cute pear-shaped chibi torso
    const addPearTorso = (coatMat, bellyMat = null, collarMat = null) => {
      const tGeo = new THREE.SphereGeometry(0.30, 16, 14);
      tGeo.scale(0.96, 1.06, 0.88);
      const torso = this.mk(tGeo, coatMat);
      torso.position.y = -0.02;
      this.torsoGroup.add(torso);
      this.bodyMesh = torso;

      if (bellyMat) {
        const bGeo = new THREE.SphereGeometry(0.21, 14, 12);
        bGeo.scale(0.95, 1.05, 0.45);
        const belly = this.mk(bGeo, bellyMat, false);
        belly.position.set(0, -0.04, 0.21);
        this.torsoGroup.add(belly);
      }

      if (collarMat) {
        const collar = this.mk(new THREE.TorusGeometry(0.19, 0.045, 8, 18), collarMat);
        collar.rotation.x = Math.PI / 2;
        collar.position.y = 0.23;
        this.torsoGroup.add(collar);
      }
      return torso;
    };

    switch (this.species) {
      // =====================================================================
      // 1. 🐱 MÈO CON (Sculpted Feline Chibi + Bell Collar + Swishing Tail)
      // =====================================================================
      case 'cat': {
        addPearTorso(userMat, creamMat, redMat);
        // Golden bell on collar
        const bell = this.mk(new THREE.SphereGeometry(0.055, 10, 10), goldMat);
        bell.position.set(0, 0.20, 0.22);
        this.torsoGroup.add(bell);

        // Wide cute feline head
        const headGeo = new THREE.SphereGeometry(0.35, 18, 14);
        headGeo.scale(1.12, 0.94, 0.98);
        this.headGroup.add(this.mk(headGeo, userMat));
        this.headTopY = 0.34;

        // Articulated pointy cat ears with pink inner
        [-1, 1].forEach((s) => {
          const ep = new THREE.Group();
          ep.position.set(s * 0.24, 0.25, 0.02);
          ep.rotation.z = -s * 0.28;
          const ear = this.mk(new THREE.ConeGeometry(0.145, 0.27, 4), userMat);
          ear.position.y = 0.10;
          ep.add(ear);
          const inner = this.mk(new THREE.ConeGeometry(0.085, 0.18, 4), pinkMat, false);
          inner.position.set(0, 0.09, 0.04);
          ep.add(inner);
          this.headGroup.add(ep);
          if (s < 0) this.earPivotL = ep; else this.earPivotR = ep;
        });

        // Cute cream muzzle + pink triangle nose + whiskers
        const muz = this.mk(new THREE.SphereGeometry(0.11, 10, 8), creamMat, false);
        muz.scale.set(1.25, 0.72, 0.85);
        muz.position.set(0, -0.06, 0.31);
        this.headGroup.add(muz);
        const nose = this.mk(new THREE.ConeGeometry(0.032, 0.035, 3), pinkMat, false);
        nose.rotation.x = Math.PI;
        nose.position.set(0, -0.035, 0.39);
        this.headGroup.add(nose);

        // Forehead tabby stripes
        const stripeMat = new THREE.MeshToonMaterial({ color: userCol.clone().multiplyScalar(0.72) });
        [-0.065, 0, 0.065].forEach((sx, idx) => {
          const st = this.mk(new THREE.BoxGeometry(0.028, idx === 1 ? 0.11 : 0.085, 0.03), stripeMat, false);
          st.position.set(sx, 0.22, 0.29);
          st.rotation.x = -0.32;
          this.headGroup.add(st);
        });

        // Whiskers
        const wGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.20, 4);
        wGeo.rotateZ(Math.PI / 2);
        const wMat = new THREE.MeshBasicMaterial({ color: 0x3f3f46 });
        [-1, 1].forEach((s) => {
          [-0.04, -0.09].forEach((wy, wi) => {
            const w = new THREE.Mesh(wGeo, wMat);
            w.position.set(s * 0.30, wy, 0.28);
            w.rotation.z = s * (wi === 0 ? 0.14 : -0.14);
            this.headGroup.add(w);
          });
        });

        this.buildStandardEyes(this.headGroup, { eyeY: 0.04, eyeX: 0.15, eyeZ: 0.31 });
        this.buildArm(this.leftArmPivot, { armMat: userMat, pawMat: creamMat });
        this.buildArm(this.rightArmPivot, { armMat: userMat, pawMat: creamMat });
        this.buildLeg(this.leftLegPivot, { legMat: userMat, footMat: creamMat });
        this.buildLeg(this.rightLegPivot, { legMat: userMat, footMat: creamMat });

        // Curved animated cat tail
        this.tailPivot = new THREE.Group();
        this.tailPivot.position.set(0, -0.14, -0.24);
        const t1 = this.mk(new THREE.CylinderGeometry(0.045, 0.055, 0.36, 8), userMat);
        t1.position.set(0, 0.10, -0.14);
        t1.rotation.x = -0.78;
        this.tailPivot.add(t1);
        const tTip = this.mk(new THREE.SphereGeometry(0.055, 8, 8), creamMat);
        tTip.position.set(0, 0.24, -0.27);
        this.tailPivot.add(tTip);
        this.torsoGroup.add(this.tailPivot);
        break;
      }

      // =====================================================================
      // 2. 🐶 CÚN SHIBA / CORGI (Sculpted Snout, Tongue, Fluffy Ruff & Tail)
      // =====================================================================
      case 'dog': {
        const shibaMat = userMat;
        addPearTorso(shibaMat, whiteMat, redMat);
        const tag = this.mk(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 10), goldMat);
        tag.rotation.x = Math.PI / 2;
        tag.position.set(0, 0.19, 0.23);
        this.torsoGroup.add(tag);

        // Fluffy white chest ruff
        const ruff = this.mk(new THREE.SphereGeometry(0.18, 12, 10), whiteMat);
        ruff.scale.set(1.25, 0.72, 0.72);
        ruff.position.set(0, 0.14, 0.18);
        this.torsoGroup.add(ruff);

        // Dog head + white cheek mask
        const hGeo = new THREE.SphereGeometry(0.35, 16, 14);
        hGeo.scale(1.06, 0.96, 1.0);
        this.headGroup.add(this.mk(hGeo, shibaMat));
        this.headTopY = 0.34;

        // Protruding sculpted white snout
        const snout = this.mk(new THREE.SphereGeometry(0.155, 12, 10), whiteMat);
        snout.scale.set(1.22, 0.85, 1.15);
        snout.position.set(0, -0.08, 0.30);
        this.headGroup.add(snout);

        const nose = this.mk(new THREE.SphereGeometry(0.048, 8, 8), blackMat, false);
        nose.scale.set(1.2, 0.85, 0.9);
        nose.position.set(0, -0.03, 0.46);
        this.headGroup.add(nose);

        // Happy pink tongue!
        const tongue = this.mk(new THREE.SphereGeometry(0.042, 8, 8), pinkMat, false);
        tongue.scale.set(0.95, 1.25, 0.45);
        tongue.position.set(0, -0.14, 0.42);
        tongue.rotation.x = 0.25;
        this.headGroup.add(tongue);

        // Big perky Shiba/Corgi ears
        [-1, 1].forEach((s) => {
          const ep = new THREE.Group();
          ep.position.set(s * 0.24, 0.24, 0.02);
          ep.rotation.z = -s * 0.30;
          const ear = this.mk(new THREE.ConeGeometry(0.14, 0.30, 4), shibaMat);
          ear.position.y = 0.12;
          ep.add(ear);
          const inner = this.mk(new THREE.ConeGeometry(0.08, 0.20, 4), creamMat, false);
          inner.position.set(0, 0.10, 0.04);
          ep.add(inner);
          this.headGroup.add(ep);
          if (s < 0) this.earPivotL = ep; else this.earPivotR = ep;
        });

        // Cute white Shiba eyebrows!
        [-0.14, 0.14].forEach((bx) => {
          const brow = this.mk(new THREE.SphereGeometry(0.034, 8, 8), whiteMat, false);
          brow.scale.set(1.2, 0.7, 0.5);
          brow.position.set(bx, 0.15, 0.32);
          this.headGroup.add(brow);
        });

        this.buildStandardEyes(this.headGroup, { eyeY: 0.05, eyeX: 0.15, eyeZ: 0.31, smile: false });
        this.buildArm(this.leftArmPivot, { armMat: shibaMat, pawMat: whiteMat });
        this.buildArm(this.rightArmPivot, { armMat: shibaMat, pawMat: whiteMat });
        this.buildLeg(this.leftLegPivot, { legMat: shibaMat, footMat: whiteMat });
        this.buildLeg(this.rightLegPivot, { legMat: shibaMat, footMat: whiteMat });

        // Fluffy curled Shiba tail
        this.tailPivot = new THREE.Group();
        this.tailPivot.position.set(0, -0.12, -0.25);
        const tail = this.mk(new THREE.TorusGeometry(0.12, 0.062, 8, 14, Math.PI * 1.45), shibaMat);
        tail.rotation.y = Math.PI / 2;
        tail.position.set(0, 0.12, -0.06);
        this.tailPivot.add(tail);
        this.torsoGroup.add(this.tailPivot);
        break;
      }

      // =====================================================================
      // 3. 🐻 GẤU NÂU TEDDY (Plush Teddy Head, Oval Muzzle, Cozy Bandana)
      // =====================================================================
      case 'bear': {
        const bearMat = userMat;
        const bearDark = new THREE.MeshToonMaterial({ color: userCol.clone().multiplyScalar(0.56) });
        addPearTorso(bearMat, creamMat, redMat);
        // Cute front bandana triangle
        const bandana = this.mk(new THREE.ConeGeometry(0.16, 0.18, 3), redMat);
        bandana.rotation.x = Math.PI;
        bandana.position.set(0, 0.13, 0.24);
        this.torsoGroup.add(bandana);

        // Chubby round teddy head
        const hGeo = new THREE.SphereGeometry(0.36, 18, 14);
        hGeo.scale(1.08, 0.98, 0.98);
        this.headGroup.add(this.mk(hGeo, bearMat));
        this.headTopY = 0.36;

        // Round plush bear ears
        [-1, 1].forEach((s) => {
          const ep = new THREE.Group();
          ep.position.set(s * 0.27, 0.26, -0.02);
          const ear = this.mk(new THREE.SphereGeometry(0.135, 12, 10), bearMat);
          ear.scale.set(1, 1, 0.62);
          ep.add(ear);
          const inner = this.mk(new THREE.SphereGeometry(0.075, 10, 8), creamMat, false);
          inner.position.set(0, 0, 0.06);
          ep.add(inner);
          this.headGroup.add(ep);
          if (s < 0) this.earPivotL = ep; else this.earPivotR = ep;
        });

        // Oval cream teddy muzzle + chocolate nose
        const muz = this.mk(new THREE.SphereGeometry(0.14, 12, 10), creamMat);
        muz.scale.set(1.22, 0.92, 0.95);
        muz.position.set(0, -0.07, 0.31);
        this.headGroup.add(muz);
        const nose = this.mk(new THREE.SphereGeometry(0.052, 8, 8), bearDark, false);
        nose.scale.set(1.25, 0.85, 0.85);
        nose.position.set(0, -0.02, 0.43);
        this.headGroup.add(nose);

        this.buildStandardEyes(this.headGroup, { eyeY: 0.06, eyeX: 0.155, eyeZ: 0.315, smile: false });
        this.buildArm(this.leftArmPivot, { armMat: bearMat, pawMat: creamMat, rTop: 0.088, rBot: 0.08 });
        this.buildArm(this.rightArmPivot, { armMat: bearMat, pawMat: creamMat, rTop: 0.088, rBot: 0.08 });
        this.buildLeg(this.leftLegPivot, { legMat: bearMat, footMat: creamMat });
        this.buildLeg(this.rightLegPivot, { legMat: bearMat, footMat: creamMat });

        this.tailPivot = new THREE.Group();
        this.tailPivot.position.set(0, -0.14, -0.26);
        this.tailPivot.add(this.mk(new THREE.SphereGeometry(0.095, 10, 8), bearMat));
        this.torsoGroup.add(this.tailPivot);
        break;
      }

      // =====================================================================
      // 4. 🐰 THỎ BÔNG (Tall Bouncing Ears, Fluffy Cheeks, Ribbon & Cotton Tail)
      // =====================================================================
      case 'bunny': {
        const bunnyCoat = userMat;
        addPearTorso(bunnyCoat, pinkMat, pinkMat);
        // Cute bow tie at neck
        [-0.07, 0.07].forEach((bx) => {
          const wing = this.mk(new THREE.ConeGeometry(0.06, 0.10, 4), pinkMat);
          wing.rotation.z = bx < 0 ? -Math.PI / 2 : Math.PI / 2;
          wing.position.set(bx, 0.21, 0.22);
          this.torsoGroup.add(wing);
        });

        const hGeo = new THREE.SphereGeometry(0.35, 18, 14);
        hGeo.scale(1.06, 0.96, 0.98);
        this.headGroup.add(this.mk(hGeo, bunnyCoat));
        this.headTopY = 0.34;

        // Tall articulated rabbit ears that bounce!
        [-1, 1].forEach((s) => {
          const ep = new THREE.Group();
          ep.position.set(s * 0.145, 0.30, -0.02);
          ep.rotation.z = -s * 0.14;
          const ear = this.mk(new THREE.CapsuleGeometry(0.075, 0.34, 6, 10), bunnyCoat);
          ear.scale.set(1.0, 1.0, 0.62);
          ear.position.y = 0.24;
          ep.add(ear);
          const inner = this.mk(new THREE.CapsuleGeometry(0.042, 0.26, 4, 8), pinkMat, false);
          inner.scale.set(1.0, 1.0, 0.45);
          inner.position.set(0, 0.22, 0.035);
          ep.add(inner);
          this.headGroup.add(ep);
          if (s < 0) this.earPivotL = ep; else this.earPivotR = ep;
        });

        // Tiny pink button nose + cute white buck tooth
        const nose = this.mk(new THREE.SphereGeometry(0.034, 8, 8), pinkMat, false);
        nose.scale.set(1.25, 0.85, 0.85);
        nose.position.set(0, -0.02, 0.36);
        this.headGroup.add(nose);
        const tooth = this.mk(new THREE.BoxGeometry(0.045, 0.04, 0.02), whiteMat, false);
        tooth.position.set(0, -0.085, 0.35);
        this.headGroup.add(tooth);

        this.buildStandardEyes(this.headGroup, { eyeY: 0.05, eyeX: 0.145, eyeZ: 0.315, smile: false });
        this.buildArm(this.leftArmPivot, { armMat: bunnyCoat, pawMat: pinkMat });
        this.buildArm(this.rightArmPivot, { armMat: bunnyCoat, pawMat: pinkMat });
        this.buildLeg(this.leftLegPivot, { legMat: bunnyCoat, footMat: pinkMat });
        this.buildLeg(this.rightLegPivot, { legMat: bunnyCoat, footMat: pinkMat });

        // Big fluffy cotton pom-pom tail
        this.tailPivot = new THREE.Group();
        this.tailPivot.position.set(0, -0.14, -0.27);
        this.tailPivot.add(this.mk(new THREE.SphereGeometry(0.14, 12, 10), whiteMat));
        this.torsoGroup.add(this.tailPivot);
        break;
      }

      // =====================================================================
      // 5. 🐸 ẾCH XANH KEROPPI (Wide Head, Twin Pop-Up Top Eyes, Webbed Feet)
      // =====================================================================
      case 'frog': {
        const frogGreen = userMat;
        const frogBelly = new THREE.MeshToonMaterial({ color: userCol.clone().lerp(new THREE.Color(0xf8fae0), 0.72) });
        addPearTorso(frogGreen, frogBelly, goldMat);

        // Wide Keroppi frog head
        const hGeo = new THREE.SphereGeometry(0.36, 18, 14);
        hGeo.scale(1.18, 0.80, 0.96);
        this.headGroup.add(this.mk(hGeo, frogGreen));
        this.headTopY = 0.34;

        // Twin BIG pop-up frog eyes ON TOP of the head!
        const whiteEyeMat = new THREE.MeshToonMaterial({ color: 0xffffff });
        const pupilMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
        [-1, 1].forEach((s) => {
          const dome = this.mk(new THREE.SphereGeometry(0.155, 14, 12), frogGreen);
          dome.position.set(s * 0.21, 0.25, 0.08);
          this.headGroup.add(dome);
          const sclera = this.mk(new THREE.SphereGeometry(0.122, 12, 10), whiteEyeMat, false);
          sclera.position.set(0, 0.01, 0.065);
          dome.add(sclera);
          const pupil = this.mk(new THREE.SphereGeometry(0.068, 10, 10), pupilMat, false);
          pupil.position.set(0, 0.01, 0.095);
          sclera.add(pupil);
          const sp = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
          sp.position.set(-0.02, 0.025, 0.055);
          pupil.add(sp);
          if (s < 0) this.leftEye = pupil; else this.rightEye = pupil;
        });

        // Rosy blush ovals + big joyful frog smile
        const blushGeo = new THREE.SphereGeometry(0.072, 10, 8);
        blushGeo.scale(1.3, 0.65, 0.3);
        const blushMat = new THREE.MeshBasicMaterial({ color: 0xff758f, transparent: true, opacity: 0.85 });
        [-0.27, 0.27].forEach((bx) => {
          const bl = new THREE.Mesh(blushGeo, blushMat);
          bl.position.set(bx, -0.02, 0.30);
          this.headGroup.add(bl);
        });
        const wideSmile = new THREE.Mesh(
          new THREE.TorusGeometry(0.12, 0.014, 6, 16, Math.PI),
          new THREE.MeshBasicMaterial({ color: 0x1f3a18 })
        );
        wideSmile.rotation.z = Math.PI;
        wideSmile.position.set(0, 0.0, 0.34);
        this.headGroup.add(wideSmile);

        this.buildArm(this.leftArmPivot, { armMat: frogGreen, pawMat: frogGreen });
        this.buildArm(this.rightArmPivot, { armMat: frogGreen, pawMat: frogGreen });
        this.buildLeg(this.leftLegPivot, { legMat: frogGreen, footMat: frogGreen, style: 'webbed' });
        this.buildLeg(this.rightLegPivot, { legMat: frogGreen, footMat: frogGreen, style: 'webbed' });
        break;
      }

      // =====================================================================
      // 6. 🐧 CHIM CÁNH CỤT (Tuxedo Silhouette, Sculpted Beak, Flippers, Scarf)
      // =====================================================================
      case 'penguin': {
        const navyMat = userMat;
        const beakMat = new THREE.MeshToonMaterial({ color: 0xff9f1c });
        addPearTorso(navyMat, whiteMat, redMat);
        // Trailing cozy scarf end on front
        const scarfEnd = this.mk(new THREE.BoxGeometry(0.10, 0.22, 0.045), redMat);
        scarfEnd.position.set(0.12, 0.10, 0.23);
        scarfEnd.rotation.z = -0.18;
        this.torsoGroup.add(scarfEnd);

        // Sleek penguin head + white face mask
        const hGeo = new THREE.SphereGeometry(0.34, 18, 14);
        hGeo.scale(1.02, 0.98, 0.96);
        this.headGroup.add(this.mk(hGeo, navyMat));
        this.headTopY = 0.34;

        const faceMask = this.mk(new THREE.SphereGeometry(0.28, 14, 12), whiteMat, false);
        faceMask.scale.set(1.05, 0.92, 0.55);
        faceMask.position.set(0, -0.02, 0.17);
        this.headGroup.add(faceMask);

        // Sculpted 3D orange beak (upper + lower)
        const beak = this.mk(new THREE.ConeGeometry(0.088, 0.18, 6), beakMat);
        beak.rotation.x = Math.PI / 2;
        beak.scale.set(1.2, 1.0, 0.72);
        beak.position.set(0, -0.04, 0.37);
        this.headGroup.add(beak);

        this.buildStandardEyes(this.headGroup, { eyeY: 0.05, eyeX: 0.135, eyeZ: 0.305, smile: false });
        this.buildArm(this.leftArmPivot, { armMat: navyMat, style: 'flipper' });
        this.buildArm(this.rightArmPivot, { armMat: navyMat, style: 'flipper' });
        this.buildLeg(this.leftLegPivot, { legMat: navyMat, footMat: beakMat, style: 'webbed' });
        this.buildLeg(this.rightLegPivot, { legMat: navyMat, footMat: beakMat, style: 'webbed' });

        // Cute penguin stubby tail
        this.tailPivot = new THREE.Group();
        this.tailPivot.position.set(0, -0.16, -0.25);
        const pTail = this.mk(new THREE.ConeGeometry(0.09, 0.18, 5), navyMat);
        pTail.rotation.x = -Math.PI / 2.2;
        this.tailPivot.add(pTail);
        this.torsoGroup.add(this.tailPivot);
        break;
      }

      // =====================================================================
      // 7. 🦊 CÁO CỬU VĨ KITSUNE (Pointed Snout, Cheek Tufts, Triple Tails!)
      // =====================================================================
      case 'fox': {
        const foxOrange = userMat;
        const foxTip = new THREE.MeshToonMaterial({ color: 0x1e293b });
        addPearTorso(foxOrange, creamMat, redMat);
        // Shrine bell + ribbon
        const bell = this.mk(new THREE.SphereGeometry(0.052, 8, 8), goldMat);
        bell.position.set(0, 0.19, 0.22);
        this.torsoGroup.add(bell);

        // Sleek fox head + white cheek fur tufts!
        const hGeo = new THREE.SphereGeometry(0.34, 16, 14);
        hGeo.scale(1.14, 0.92, 1.0);
        this.headGroup.add(this.mk(hGeo, foxOrange));
        this.headTopY = 0.33;

        // Pointed fox snout + black tip nose
        const snout = this.mk(new THREE.ConeGeometry(0.145, 0.28, 8), creamMat);
        snout.rotation.x = Math.PI / 2;
        snout.scale.set(1.1, 1.0, 0.78);
        snout.position.set(0, -0.07, 0.35);
        this.headGroup.add(snout);
        const nose = this.mk(new THREE.SphereGeometry(0.038, 8, 8), blackMat, false);
        nose.position.set(0, -0.06, 0.49);
        this.headGroup.add(nose);

        // Fluffy white cheek fur spikes sticking out sides
        [-1, 1].forEach((s) => {
          const tuft = this.mk(new THREE.ConeGeometry(0.09, 0.20, 5), creamMat);
          tuft.rotation.z = -s * Math.PI / 2.1;
          tuft.position.set(s * 0.35, -0.08, 0.08);
          this.headGroup.add(tuft);
        });

        // Tall dark-tipped fox ears
        [-1, 1].forEach((s) => {
          const ep = new THREE.Group();
          ep.position.set(s * 0.23, 0.24, 0.0);
          ep.rotation.z = -s * 0.24;
          const ear = this.mk(new THREE.ConeGeometry(0.145, 0.38, 4), foxOrange);
          ear.position.y = 0.16;
          ep.add(ear);
          const tip = this.mk(new THREE.ConeGeometry(0.072, 0.16, 4), foxTip);
          tip.position.y = 0.28;
          ep.add(tip);
          const inner = this.mk(new THREE.ConeGeometry(0.075, 0.22, 4), creamMat, false);
          inner.position.set(0, 0.12, 0.045);
          ep.add(inner);
          this.headGroup.add(ep);
          if (s < 0) this.earPivotL = ep; else this.earPivotR = ep;
        });

        this.buildStandardEyes(this.headGroup, { eyeY: 0.04, eyeX: 0.15, eyeZ: 0.31, smile: false });
        this.buildArm(this.leftArmPivot, { armMat: foxOrange, pawMat: foxTip });
        this.buildArm(this.rightArmPivot, { armMat: foxOrange, pawMat: foxTip });
        this.buildLeg(this.leftLegPivot, { legMat: foxOrange, footMat: foxTip });
        this.buildLeg(this.rightLegPivot, { legMat: foxOrange, footMat: foxTip });

        // Lush triple-fan Kitsune tail with white tips!
        this.tailPivot = new THREE.Group();
        this.tailPivot.position.set(0, -0.14, -0.24);
        [-0.48, 0, 0.48].forEach((ang, idx) => {
          const tGroup = new THREE.Group();
          tGroup.rotation.set(-0.52, 0, -ang);
          const plume = this.mk(new THREE.SphereGeometry(0.13, 10, 8), foxOrange);
          plume.scale.set(0.75, 1.85, 0.75);
          plume.position.set(0, 0.22 + (idx === 1 ? 0.04 : 0), -0.06);
          tGroup.add(plume);
          const wTip = this.mk(new THREE.SphereGeometry(0.095, 8, 8), whiteMat);
          wTip.position.set(0, 0.42 + (idx === 1 ? 0.04 : 0), -0.06);
          tGroup.add(wTip);
          this.tailPivot.add(tGroup);
        });
        this.torsoGroup.add(this.tailPivot);
        break;
      }

      // =====================================================================
      // 8. 🐼 GẤU TRÚC KUNGFU (Crisp Black & White Coat, Eye Patches, Bamboo)
      // =====================================================================
      case 'panda': {
        const blackFur = userMat;
        addPearTorso(whiteMat, null, blackFur);
        // Iconic panda black shoulder band + martial red sash
        const yoke = this.mk(new THREE.CylinderGeometry(0.24, 0.29, 0.14, 14), blackFur);
        yoke.position.y = 0.14;
        this.torsoGroup.add(yoke);
        const sash = this.mk(new THREE.CylinderGeometry(0.295, 0.30, 0.085, 16), redMat);
        sash.position.y = -0.08;
        this.torsoGroup.add(sash);

        // Big round white panda head
        const hGeo = new THREE.SphereGeometry(0.36, 18, 14);
        hGeo.scale(1.09, 0.96, 0.98);
        this.headGroup.add(this.mk(hGeo, whiteMat));
        this.headTopY = 0.35;

        // Round jet-black panda ears
        [-1, 1].forEach((s) => {
          const ep = new THREE.Group();
          ep.position.set(s * 0.27, 0.27, -0.01);
          const ear = this.mk(new THREE.SphereGeometry(0.135, 12, 10), blackFur);
          ear.scale.set(1, 1, 0.65);
          ep.add(ear);
          this.headGroup.add(ep);
          if (s < 0) this.earPivotL = ep; else this.earPivotR = ep;
        });

        // Iconic tilted black eye patches
        [-1, 1].forEach((s) => {
          const patch = this.mk(new THREE.SphereGeometry(0.105, 10, 8), blackFur, false);
          patch.scale.set(1.12, 0.86, 0.35);
          patch.position.set(s * 0.155, 0.04, 0.30);
          patch.rotation.z = s * 0.26;
          this.headGroup.add(patch);
        });

        // Cute nose + bamboo stalk in mouth!
        const nose = this.mk(new THREE.SphereGeometry(0.045, 8, 8), blackFur, false);
        nose.scale.set(1.25, 0.85, 0.85);
        nose.position.set(0, -0.05, 0.36);
        this.headGroup.add(nose);
        const bamboo = this.mk(new THREE.CylinderGeometry(0.016, 0.018, 0.28, 6), new THREE.MeshToonMaterial({ color: 0x4ade80 }), false);
        bamboo.position.set(0.11, -0.10, 0.35);
        bamboo.rotation.z = -0.95;
        this.headGroup.add(bamboo);

        // Bright eyes on top of black patches
        this.buildStandardEyes(this.headGroup, { eyeY: 0.05, eyeX: 0.15, eyeZ: 0.33, eyeR: 0.044, blushColor: 0xff8fab });
        this.buildArm(this.leftArmPivot, { armMat: blackFur, pawMat: blackFur, rTop: 0.088, rBot: 0.078 });
        this.buildArm(this.rightArmPivot, { armMat: blackFur, pawMat: blackFur, rTop: 0.088, rBot: 0.078 });
        this.buildLeg(this.leftLegPivot, { legMat: blackFur, footMat: blackFur });
        this.buildLeg(this.rightLegPivot, { legMat: blackFur, footMat: blackFur });

        this.tailPivot = new THREE.Group();
        this.tailPivot.position.set(0, -0.14, -0.26);
        this.tailPivot.add(this.mk(new THREE.SphereGeometry(0.095, 10, 8), blackFur));
        this.torsoGroup.add(this.tailPivot);
        break;
      }

      // =====================================================================
      // 9. 🐉 RỒNG NHỎ THẦN THOẠI (Sculpted Dragon Snout, Horns, Flapping Wings & Spiked Tail!)
      // =====================================================================
      case 'dragon': {
        // Rich dragon scale color (uses emerald/crimson blend or user color!)
        const scaleMat = new THREE.MeshToonMaterial({ color: userCol });
        const scaleDark = new THREE.MeshToonMaterial({ color: userCol.clone().multiplyScalar(0.68) });
        const wingMembrane = new THREE.MeshToonMaterial({ color: 0xf97316, side: THREE.DoubleSide });
        const bellyScaleMat = new THREE.MeshToonMaterial({ color: 0xfef08a });

        addPearTorso(scaleMat, bellyScaleMat, null);
        // Horizontal belly scale ribs
        [-0.12, -0.04, 0.04, 0.12].forEach((ry) => {
          const rib = this.mk(new THREE.BoxGeometry(0.24, 0.022, 0.04), goldMat, false);
          rib.position.set(0, ry, 0.295);
          this.torsoGroup.add(rib);
        });

        // Sculpted dragon head + elongated dragon snout!
        const hGeo = new THREE.SphereGeometry(0.33, 16, 14);
        hGeo.scale(1.04, 0.94, 1.05);
        this.headGroup.add(this.mk(hGeo, scaleMat));
        this.headTopY = 0.34;

        const snout = this.mk(new THREE.BoxGeometry(0.28, 0.18, 0.24), scaleMat);
        snout.position.set(0, -0.07, 0.32);
        this.headGroup.add(snout);
        const snoutRound = this.mk(new THREE.SphereGeometry(0.135, 10, 8), scaleMat);
        snoutRound.scale.set(1.12, 0.78, 1.05);
        snoutRound.position.set(0, -0.06, 0.36);
        this.headGroup.add(snoutRound);

        // Cute twin dragon nostrils + tiny white fangs
        [-0.055, 0.055].forEach((nx) => {
          const nos = this.mk(new THREE.SphereGeometry(0.022, 6, 6), scaleDark, false);
          nos.position.set(nx, -0.01, 0.47);
          this.headGroup.add(nos);
          const fang = this.mk(new THREE.ConeGeometry(0.022, 0.055, 4), whiteMat, false);
          fang.rotation.x = Math.PI;
          fang.position.set(nx * 1.4, -0.145, 0.43);
          this.headGroup.add(fang);
        });

        // Swept-back curved golden dragon horns
        [-1, 1].forEach((s) => {
          const horn = this.mk(new THREE.ConeGeometry(0.068, 0.36, 7), goldMat);
          horn.position.set(s * 0.19, 0.32, -0.04);
          horn.rotation.set(-0.38, 0, -s * 0.28);
          this.headGroup.add(horn);
          // Cheek dragon frills
          const frill = this.mk(new THREE.ConeGeometry(0.055, 0.16, 4), goldMat);
          frill.rotation.z = -s * Math.PI / 2.3;
          frill.position.set(s * 0.33, -0.03, -0.02);
          this.headGroup.add(frill);
        });

        // Dorsal crest spikes along top of head
        [0, 1, 2].forEach((i) => {
          const sp = this.mk(new THREE.ConeGeometry(0.045, 0.13, 4), goldMat);
          sp.position.set(0, 0.31 - i * 0.10, -0.12 - i * 0.11);
          sp.rotation.x = -0.5 - i * 0.35;
          this.headGroup.add(sp);
        });

        // Articulated Bat-like Dragon Wings (flap when moving/jumping!)
        [-1, 1].forEach((s) => {
          const wp = new THREE.Group();
          wp.position.set(s * 0.18, 0.14, -0.22);
          // Wing bone spar
          const spar = this.mk(new THREE.CylinderGeometry(0.026, 0.032, 0.42, 6), scaleDark);
          spar.position.set(s * 0.18, 0.12, -0.06);
          spar.rotation.z = -s * 1.05;
          wp.add(spar);
          // Sculpted wing membrane triangle
          const wingShape = new THREE.Shape();
          wingShape.moveTo(0, 0);
          wingShape.lineTo(s * 0.46, 0.28);
          wingShape.lineTo(s * 0.38, -0.18);
          wingShape.lineTo(s * 0.18, -0.08);
          wingShape.lineTo(0, -0.22);
          wingShape.closePath();
          const wMesh = this.mk(new THREE.ShapeGeometry(wingShape), wingMembrane);
          wMesh.position.set(0, 0.04, -0.04);
          wMesh.rotation.y = -s * 0.38;
          wp.add(wMesh);
          this.torsoGroup.add(wp);
          if (s < 0) this.leftWingPivot = wp; else this.rightWingPivot = wp;
        });

        this.buildStandardEyes(this.headGroup, { eyeY: 0.08, eyeX: 0.15, eyeZ: 0.31, smile: false });
        this.buildArm(this.leftArmPivot, { armMat: scaleMat, pawMat: goldMat });
        this.buildArm(this.rightArmPivot, { armMat: scaleMat, pawMat: goldMat });
        this.buildLeg(this.leftLegPivot, { legMat: scaleMat, footMat: goldMat });
        this.buildLeg(this.rightLegPivot, { legMat: scaleMat, footMat: goldMat });

        // Long spiked dragon tail with golden spade tip!
        this.tailPivot = new THREE.Group();
        this.tailPivot.position.set(0, -0.14, -0.24);
        const tStem = this.mk(new THREE.ConeGeometry(0.11, 0.62, 7), scaleMat);
        tStem.rotation.x = -Math.PI / 2.3;
        tStem.position.set(0, 0.05, -0.26);
        this.tailPivot.add(tStem);
        const spade = this.mk(new THREE.ConeGeometry(0.10, 0.20, 4), goldMat);
        spade.scale.set(1.2, 1.0, 0.4);
        spade.rotation.x = -Math.PI / 2.2;
        spade.position.set(0, 0.12, -0.56);
        this.tailPivot.add(spade);
        this.torsoGroup.add(this.tailPivot);
        break;
      }

      // =====================================================================
      // 10. 🦄 KỲ LÂN CẦU VỒNG (Equine Muzzle, Spiral Horn, Rainbow Mane & Pegasus Wings!)
      // =====================================================================
      case 'unicorn': {
        const ponyWhite = userMat;
        const hornGold = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.28, metalness: 0.72, roughness: 0.2 });
        const pastelPink = new THREE.MeshToonMaterial({ color: 0xf472b6 });

        addPearTorso(ponyWhite, pastelPink, hornGold);

        // Sculpted pony head + cute equine muzzle
        const hGeo = new THREE.SphereGeometry(0.34, 16, 14);
        hGeo.scale(1.02, 0.98, 1.04);
        this.headGroup.add(this.mk(hGeo, ponyWhite));
        this.headTopY = 0.35;

        const muz = this.mk(new THREE.SphereGeometry(0.145, 12, 10), new THREE.MeshToonMaterial({ color: 0xffe4f1 }));
        muz.scale.set(1.08, 0.85, 1.18);
        muz.position.set(0, -0.07, 0.32);
        this.headGroup.add(muz);

        // Spiraled golden unicorn horn
        const horn = this.mk(new THREE.ConeGeometry(0.062, 0.44, 8), hornGold);
        horn.position.set(0, 0.38, 0.16);
        horn.rotation.x = 0.42;
        this.headGroup.add(horn);

        // Perky pony ears
        [-1, 1].forEach((s) => {
          const ep = new THREE.Group();
          ep.position.set(s * 0.21, 0.27, 0.02);
          ep.rotation.z = -s * 0.25;
          const ear = this.mk(new THREE.ConeGeometry(0.09, 0.24, 5), ponyWhite);
          ear.position.y = 0.09;
          ep.add(ear);
          this.headGroup.add(ep);
          if (s < 0) this.earPivotL = ep; else this.earPivotR = ep;
        });

        // Cascading 5-color rainbow mane!
        const rainbow = [0xf472b6, 0xfbbf24, 0x34d399, 0x38bdf8, 0xa855f7];
        rainbow.forEach((hex, i) => {
          const tuft = this.mk(new THREE.SphereGeometry(0.115 - i * 0.008, 10, 8), new THREE.MeshToonMaterial({ color: hex }));
          tuft.position.set(0, 0.28 - i * 0.12, -0.18 - i * 0.06);
          this.headGroup.add(tuft);
        });

        // Articulated Feathered Pegasus Wings!
        const wingMat = new THREE.MeshToonMaterial({ color: 0xfde2f3 });
        [-1, 1].forEach((s) => {
          const wp = new THREE.Group();
          wp.position.set(s * 0.20, 0.12, -0.22);
          for (let f = 0; f < 3; f++) {
            const feather = this.mk(new THREE.SphereGeometry(0.10 - f * 0.015, 8, 8), wingMat);
            feather.scale.set(1.85, 0.48, 0.6);
            feather.position.set(s * (0.18 + f * 0.05), 0.12 - f * 0.09, -0.05);
            feather.rotation.z = s * (0.35 - f * 0.22);
            wp.add(feather);
          }
          this.torsoGroup.add(wp);
          if (s < 0) this.leftWingPivot = wp; else this.rightWingPivot = wp;
        });

        this.buildStandardEyes(this.headGroup, { eyeY: 0.06, eyeX: 0.145, eyeZ: 0.31, smile: false });
        this.buildArm(this.leftArmPivot, { armMat: ponyWhite, pawMat: hornGold });
        this.buildArm(this.rightArmPivot, { armMat: ponyWhite, pawMat: hornGold });
        this.buildLeg(this.leftLegPivot, { legMat: ponyWhite, footMat: hornGold });
        this.buildLeg(this.rightLegPivot, { legMat: ponyWhite, footMat: hornGold });

        // Flowing rainbow tail
        this.tailPivot = new THREE.Group();
        this.tailPivot.position.set(0, -0.14, -0.25);
        [0xf472b6, 0x38bdf8, 0xfbbf24].forEach((hex, idx) => {
          const strand = this.mk(new THREE.SphereGeometry(0.105, 8, 8), new THREE.MeshToonMaterial({ color: hex }));
          strand.scale.set(0.85, 1.5, 0.85);
          strand.position.set((idx - 1) * 0.06, -0.02 - idx * 0.04, -0.12 - idx * 0.03);
          strand.rotation.x = 0.55;
          this.tailPivot.add(strand);
        });
        this.torsoGroup.add(this.tailPivot);
        break;
      }

      // =====================================================================
      // 11. 🦈 CÁ MẬP BÔNG (Ocean Blue-Grey Shark, Zigzag Teeth, Dorsal & Crescent Tail Fin!)
      // =====================================================================
      case 'shark': {
        const sharkBlue = userMat;
        const sharkDeep = new THREE.MeshToonMaterial({ color: userCol.clone().multiplyScalar(0.68) });
        addPearTorso(sharkBlue, whiteMat, null);

        // Dorsal Fin on back of torso
        const dorsal = this.mk(new THREE.ConeGeometry(0.13, 0.36, 4), sharkDeep);
        dorsal.scale.set(0.40, 1.0, 1.35);
        dorsal.position.set(0, 0.14, -0.28);
        dorsal.rotation.x = -0.58;
        this.torsoGroup.add(dorsal);

        // Sculpted rounded shark head with white lower jaw & cute zigzag teeth!
        const hGeo = new THREE.SphereGeometry(0.36, 18, 14);
        hGeo.scale(1.08, 0.96, 1.08);
        this.headGroup.add(this.mk(hGeo, sharkBlue));
        this.headTopY = 0.36;

        // Top head fin crest
        const headFin = this.mk(new THREE.ConeGeometry(0.11, 0.28, 4), sharkDeep);
        headFin.scale.set(0.38, 1.0, 1.35);
        headFin.position.set(0, 0.36, -0.06);
        headFin.rotation.x = -0.35;
        this.headGroup.add(headFin);

        // White chin/mouth cavity + cute tiny white zigzag teeth
        const jaw = this.mk(new THREE.SphereGeometry(0.24, 12, 10), whiteMat, false);
        jaw.scale.set(1.15, 0.55, 0.72);
        jaw.position.set(0, -0.13, 0.24);
        this.headGroup.add(jaw);
        for (let t = -2; t <= 2; t++) {
          const tooth = this.mk(new THREE.ConeGeometry(0.026, 0.065, 3), whiteMat, false);
          tooth.rotation.x = Math.PI;
          tooth.position.set(t * 0.052, -0.055, 0.37 - Math.abs(t) * 0.018);
          this.headGroup.add(tooth);
        }

        this.buildStandardEyes(this.headGroup, { eyeY: 0.06, eyeX: 0.16, eyeZ: 0.33, smile: false });
        this.buildArm(this.leftArmPivot, { armMat: sharkBlue, style: 'flipper' });
        this.buildArm(this.rightArmPivot, { armMat: sharkBlue, style: 'flipper' });
        this.buildLeg(this.leftLegPivot, { legMat: sharkBlue, footMat: whiteMat });
        this.buildLeg(this.rightLegPivot, { legMat: sharkBlue, footMat: whiteMat });

        // Sweeping Crescent Shark Tail Fin!
        this.tailPivot = new THREE.Group();
        this.tailPivot.position.set(0, -0.14, -0.25);
        const tStem = this.mk(new THREE.ConeGeometry(0.12, 0.42, 6), sharkBlue);
        tStem.rotation.x = -Math.PI / 2;
        tStem.position.set(0, 0, -0.18);
        this.tailPivot.add(tStem);
        const flukeTop = this.mk(new THREE.ConeGeometry(0.08, 0.28, 4), sharkDeep);
        flukeTop.scale.set(0.4, 1.0, 1.0);
        flukeTop.position.set(0, 0.12, -0.38);
        flukeTop.rotation.x = -0.55;
        this.tailPivot.add(flukeTop);
        const flukeBot = this.mk(new THREE.ConeGeometry(0.065, 0.22, 4), sharkDeep);
        flukeBot.scale.set(0.4, 1.0, 1.0);
        flukeBot.position.set(0, -0.09, -0.36);
        flukeBot.rotation.x = Math.PI + 0.55;
        this.tailPivot.add(flukeBot);
        this.torsoGroup.add(this.tailPivot);
        break;
      }

      // =====================================================================
      // 12. 🤖 PHI HÀNH GIA VŨ TRỤ (EVA Spacesuit, Glossy Visor w/ Glowing Eyes, Jetpack!)
      // =====================================================================
      case 'astronaut': {
        const suitWhite = userMat;
        const suitGrey = new THREE.MeshToonMaterial({ color: 0x94a3b8 });
        const stripeOrange = new THREE.MeshToonMaterial({ color: 0xf97316 });
        const visorMat = new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          emissive: 0x0284c7,
          emissiveIntensity: 0.35,
          metalness: 0.88,
          roughness: 0.12
        });

        // Chunky spacesuit torso + chest control panel
        addPearTorso(suitWhite, null, stripeOrange);
        const panel = this.mk(new THREE.BoxGeometry(0.24, 0.16, 0.08), suitGrey);
        panel.position.set(0, 0.02, 0.26);
        this.torsoGroup.add(panel);
        [0xef4444, 0x22c55e, 0x38bdf8].forEach((c, i) => {
          const btn = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), new THREE.MeshBasicMaterial({ color: c }));
          btn.position.set((i - 1) * 0.065, 0.02, 0.305);
          this.torsoGroup.add(btn);
        });

        // Bulky Twin-Thruster EVA Jetpack on back!
        const pack = this.mk(new THREE.BoxGeometry(0.40, 0.38, 0.20), suitGrey);
        pack.position.set(0, 0.02, -0.30);
        this.torsoGroup.add(pack);
        [-0.12, 0.12].forEach((tx) => {
          const noz = this.mk(new THREE.CylinderGeometry(0.055, 0.08, 0.12, 8), darkMat);
          noz.position.set(tx, -0.20, -0.31);
          this.torsoGroup.add(noz);
          const flame = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.14, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
          flame.rotation.x = Math.PI;
          flame.position.set(tx, -0.30, -0.31);
          this.torsoGroup.add(flame);
        });

        // Spherical space helmet + dark reflective visor + cute glowing LED eyes!
        const helmet = this.mk(new THREE.SphereGeometry(0.39, 18, 14), suitWhite);
        this.headGroup.add(helmet);
        this.headTopY = 0.40;

        const visor = this.mk(new THREE.SphereGeometry(0.35, 16, 12), visorMat, false);
        visor.scale.set(0.92, 0.78, 0.56);
        visor.position.set(0, 0.02, 0.22);
        this.headGroup.add(visor);

        // Cute glowing cyan digital eyes on the visor!
        this.buildStandardEyes(this.headGroup, {
          eyeY: 0.04, eyeX: 0.12, eyeZ: 0.415, eyeR: 0.045,
          eyeColor: 0x38bdf8, emissive: true, blush: false, smile: false
        });

        // Side ear comms + blinking antenna
        [-0.38, 0.38].forEach((cx) => {
          const earPod = this.mk(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 10), stripeOrange);
          earPod.rotation.z = Math.PI / 2;
          earPod.position.set(cx, 0.0, 0);
          this.headGroup.add(earPod);
        });
        const ant = this.mk(new THREE.CylinderGeometry(0.015, 0.018, 0.26, 6), suitGrey);
        ant.position.set(0.24, 0.42, 0);
        this.headGroup.add(ant);
        const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
        antTip.position.set(0.24, 0.56, 0);
        this.headGroup.add(antTip);

        this.buildArm(this.leftArmPivot, { armMat: suitWhite, pawMat: suitGrey, cuffMat: stripeOrange });
        this.buildArm(this.rightArmPivot, { armMat: suitWhite, pawMat: suitGrey, cuffMat: stripeOrange });
        this.buildLeg(this.leftLegPivot, { legMat: suitWhite, footMat: suitGrey, soleMat: stripeOrange, style: 'boot' });
        this.buildLeg(this.rightLegPivot, { legMat: suitWhite, footMat: suitGrey, soleMat: stripeOrange, style: 'boot' });
        break;
      }

      // =====================================================================
      // 13. 🥷 NINJA BÓNG ĐÊM (Shinobi Cowl, Forehead Plate, Flowing Scarf, Twin Katanas!)
      // =====================================================================
      case 'ninja': {
        const clothMat = userMat;
        const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.16 });

        addPearTorso(clothMat, null, redMat);
        // Golden belt sash
        const belt = this.mk(new THREE.CylinderGeometry(0.295, 0.30, 0.08, 16), goldMat);
        belt.position.y = -0.10;
        this.torsoGroup.add(belt);

        // Twin crossed katanas strapped across back!
        [-0.52, 0.52].forEach((ang) => {
          const sheath = this.mk(new THREE.CylinderGeometry(0.025, 0.025, 0.88, 6), darkMat);
          sheath.position.set(0, 0.10, -0.28);
          sheath.rotation.z = ang;
          const tsuba = this.mk(new THREE.BoxGeometry(0.11, 0.025, 0.05), goldMat);
          tsuba.position.y = 0.24;
          sheath.add(tsuba);
          const grip = this.mk(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 6), redMat);
          grip.position.y = 0.36;
          sheath.add(grip);
          this.torsoGroup.add(sheath);
        });

        // Shinobi hood head + skin eye-opening slit
        const hGeo = new THREE.SphereGeometry(0.35, 18, 14);
        this.headGroup.add(this.mk(hGeo, clothMat));
        this.headTopY = 0.36;

        const eyeBand = this.mk(new THREE.CylinderGeometry(0.354, 0.354, 0.15, 18, 1, false, -Math.PI * 0.34, Math.PI * 0.68), skinMat, false);
        eyeBand.position.y = 0.04;
        this.headGroup.add(eyeBand);

        // Crimson headband + metallic forehead plate
        const hBand = this.mk(new THREE.TorusGeometry(0.352, 0.042, 6, 20), redMat);
        hBand.rotation.x = Math.PI / 2;
        hBand.position.y = 0.15;
        this.headGroup.add(hBand);
        const plate = this.mk(new THREE.BoxGeometry(0.22, 0.095, 0.045), steelMat);
        plate.position.set(0, 0.15, 0.35);
        this.headGroup.add(plate);

        this.buildStandardEyes(this.headGroup, { eyeY: 0.04, eyeX: 0.13, eyeZ: 0.335, blush: false, smile: false });
        this.buildArm(this.leftArmPivot, { armMat: clothMat, pawMat: skinMat, cuffMat: redMat });
        this.buildArm(this.rightArmPivot, { armMat: clothMat, pawMat: skinMat, cuffMat: redMat });
        this.buildLeg(this.leftLegPivot, { legMat: clothMat, footMat: darkMat, style: 'boot' });
        this.buildLeg(this.rightLegPivot, { legMat: clothMat, footMat: darkMat, style: 'boot' });

        // Flowing crimson scarf tail animating behind!
        this.tailPivot = new THREE.Group();
        this.tailPivot.position.set(0, 0.18, -0.24);
        const sTail = this.mk(new THREE.BoxGeometry(0.14, 0.44, 0.035), redMat);
        sTail.position.set(0.08, -0.14, -0.14);
        sTail.rotation.x = 0.55;
        this.tailPivot.add(sTail);
        this.torsoGroup.add(this.tailPivot);
        break;
      }

      // =====================================================================
      // 14. 🧙 PHÁP SƯ TINH TÚ (Starry Pointed Hat, Flowing Arcane Robe, Orbiting Rune Orb!)
      // =====================================================================
      case 'wizard': {
        const robeBlue = userMat;
        const starGold = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.25, metalness: 0.7, roughness: 0.2 });

        // Flared velvet mage robe + golden hem + star cloak collar
        const robe = this.mk(new THREE.ConeGeometry(0.38, 0.66, 16), robeBlue);
        robe.position.y = -0.02;
        this.torsoGroup.add(robe);
        this.bodyMesh = robe;
        const hem = this.mk(new THREE.TorusGeometry(0.37, 0.032, 8, 20), starGold);
        hem.rotation.x = Math.PI / 2;
        hem.position.y = -0.34;
        this.torsoGroup.add(hem);
        const capeCollar = this.mk(new THREE.ConeGeometry(0.34, 0.20, 14, 1, true), new THREE.MeshToonMaterial({ color: userCol.clone().multiplyScalar(0.76) }));
        capeCollar.position.y = 0.20;
        this.torsoGroup.add(capeCollar);

        // Chibi head with mysterious shadowy face & bright glowing eyes
        const hGeo = new THREE.SphereGeometry(0.32, 16, 14);
        this.headGroup.add(this.mk(hGeo, new THREE.MeshToonMaterial({ color: 0x1e1b4b })));
        this.headTopY = 0.85;

        // Wide starry wizard hat!
        const brim = this.mk(new THREE.CylinderGeometry(0.58, 0.62, 0.055, 20), robeBlue);
        brim.position.y = 0.22;
        this.headGroup.add(brim);
        const hatBand = this.mk(new THREE.TorusGeometry(0.34, 0.04, 8, 18), starGold);
        hatBand.rotation.x = Math.PI / 2;
        hatBand.position.y = 0.27;
        this.headGroup.add(hatBand);
        const cone = this.mk(new THREE.ConeGeometry(0.36, 0.72, 14), robeBlue);
        cone.position.set(0, 0.58, -0.05);
        cone.rotation.x = -0.22;
        this.headGroup.add(cone);

        // Floating glowing arcane crystal orb orbiting shoulder!
        this.floatingOrb = new THREE.Group();
        this.floatingOrb.position.set(0.46, 0.24, 0.10);
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
        this.floatingOrb.add(crystal);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.015, 6, 16), starGold);
        ring.rotation.x = Math.PI / 2.5;
        this.floatingOrb.add(ring);
        this.torsoGroup.add(this.floatingOrb);

        this.buildStandardEyes(this.headGroup, {
          eyeY: 0.02, eyeX: 0.125, eyeZ: 0.30, eyeR: 0.05,
          eyeColor: 0xfef08a, emissive: true, blush: false, smile: false
        });
        this.buildArm(this.leftArmPivot, { armMat: robeBlue, pawMat: skinMat, cuffMat: starGold });
        this.buildArm(this.rightArmPivot, { armMat: robeBlue, pawMat: skinMat, cuffMat: starGold });
        this.buildLeg(this.leftLegPivot, { legMat: robeBlue, footMat: darkMat, style: 'boot' });
        this.buildLeg(this.rightLegPivot, { legMat: robeBlue, footMat: darkMat, style: 'boot' });
        break;
      }

      // =====================================================================
      // 15. 👻 BÓNG MA ĐÁNG YÊU (Floating Translucent Spectral Body, Scalloped Skirt & Halo!)
      // =====================================================================
      case 'ghost': {
        const ghostMat = new THREE.MeshToonMaterial({
          color: userCol,
          emissive: userCol.clone().multiplyScalar(0.45),
          emissiveIntensity: 0.24,
          transparent: true,
          opacity: 0.88
        });
        const auraMat = new THREE.MeshBasicMaterial({
          color: userCol,
          transparent: true,
          opacity: 0.25,
          side: THREE.DoubleSide
        });

        // Seamless floating spirit torso + scalloped ghost skirt (no solid legs!)
        const body = this.mk(new THREE.CylinderGeometry(0.24, 0.36, 0.52, 16), ghostMat);
        body.position.y = -0.02;
        this.torsoGroup.add(body);
        this.bodyMesh = body;

        this.ghostSkirt = new THREE.Group();
        this.ghostSkirt.position.y = -0.28;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const lobe = this.mk(new THREE.ConeGeometry(0.11, 0.20, 6), ghostMat, false);
          lobe.rotation.x = Math.PI;
          lobe.position.set(Math.cos(a) * 0.27, -0.06, Math.sin(a) * 0.27);
          this.ghostSkirt.add(lobe);
        }
        this.torsoGroup.add(this.ghostSkirt);

        // Soft glowing outer veil
        const veil = new THREE.Mesh(new THREE.SphereGeometry(0.44, 14, 12), auraMat);
        veil.scale.set(1.0, 1.25, 1.0);
        veil.position.y = 0.08;
        this.torsoGroup.add(veil);

        // Round cute ghost head + golden floating halo
        const hGeo = new THREE.SphereGeometry(0.35, 18, 14);
        this.headGroup.add(this.mk(hGeo, ghostMat));
        this.headTopY = 0.36;

        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(0.24, 0.032, 8, 20),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        halo.rotation.x = Math.PI / 2;
        halo.position.y = 0.48;
        this.headGroup.add(halo);

        // Playful mischievous ghost smile + tongue
        const tongue = this.mk(new THREE.SphereGeometry(0.045, 8, 8), pinkMat, false);
        tongue.scale.set(0.9, 1.3, 0.4);
        tongue.position.set(0.03, -0.10, 0.34);
        this.headGroup.add(tongue);

        this.buildStandardEyes(this.headGroup, {
          eyeY: 0.05, eyeX: 0.14, eyeZ: 0.32, eyeColor: 0x0f172a, blushColor: 0xf472b6, smile: false
        });
        this.buildArm(this.leftArmPivot, { armMat: ghostMat, pawMat: ghostMat, rTop: 0.072, rBot: 0.06 });
        this.buildArm(this.rightArmPivot, { armMat: ghostMat, pawMat: ghostMat, rTop: 0.072, rBot: 0.06 });
        // Hide leg meshes for ghost (hovers cleanly!)
        this.leftLegPivot.visible = false;
        this.rightLegPivot.visible = false;
        break;
      }

      // =====================================================================
      // 16. 👦 BÉ TRAI CHIBI (Spiky Layered Hair, Cozy Hoodie, Shorts & Sneakers!)
      // =====================================================================
      case 'chibi_boy': {
        const hairMat = new THREE.MeshToonMaterial({ color: 0x3b2417 });
        const shortsMat = new THREE.MeshToonMaterial({ color: 0x334155 });

        addPearTorso(userMat, null, whiteMat);
        // Hoodie strings & front pocket
        [-0.075, 0.075].forEach((sx) => {
          const str = this.mk(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6), whiteMat, false);
          str.position.set(sx, 0.11, 0.26);
          this.torsoGroup.add(str);
        });
        const pocket = this.mk(new THREE.BoxGeometry(0.24, 0.12, 0.06), new THREE.MeshToonMaterial({ color: userCol.clone().multiplyScalar(0.85) }), false);
        pocket.position.set(0, -0.10, 0.25);
        this.torsoGroup.add(pocket);

        // Chibi human head
        const hGeo = new THREE.SphereGeometry(0.35, 18, 14);
        this.headGroup.add(this.mk(hGeo, skinMat));
        this.headTopY = 0.37;

        // Cute small ears
        [-0.34, 0.34].forEach((ex) => {
          const ear = this.mk(new THREE.SphereGeometry(0.068, 8, 8), skinMat);
          ear.scale.set(0.6, 1.0, 0.8);
          ear.position.set(ex, 0.0, 0.0);
          this.headGroup.add(ear);
        });

        // Layered chibi boy hair cap + spiky bangs
        const hairCap = this.mk(new THREE.SphereGeometry(0.375, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
        hairCap.position.set(0, 0.02, -0.02);
        this.headGroup.add(hairCap);
        for (let i = -2; i <= 2; i++) {
          const bang = this.mk(new THREE.ConeGeometry(0.078, 0.21, 5), hairMat);
          bang.rotation.x = Math.PI - 0.18;
          bang.rotation.z = -i * 0.14;
          bang.position.set(i * 0.105, 0.18, 0.31);
          this.headGroup.add(bang);
        }
        // Cute ahoge hair tuft on top!
        const ahoge = this.mk(new THREE.ConeGeometry(0.045, 0.18, 5), hairMat);
        ahoge.position.set(0.04, 0.42, 0.0);
        ahoge.rotation.z = -0.35;
        this.headGroup.add(ahoge);

        this.buildStandardEyes(this.headGroup, { eyeY: 0.02, eyeX: 0.135, eyeZ: 0.32 });
        this.buildArm(this.leftArmPivot, { armMat: userMat, pawMat: skinMat, cuffMat: whiteMat });
        this.buildArm(this.rightArmPivot, { armMat: userMat, pawMat: skinMat, cuffMat: whiteMat });
        this.buildLeg(this.leftLegPivot, { legMat: shortsMat, footMat: userMat, style: 'sneaker' });
        this.buildLeg(this.rightLegPivot, { legMat: shortsMat, footMat: userMat, style: 'sneaker' });
        break;
      }

      // =====================================================================
      // 17. 👧 BÉ GÁI CHIBI (Fringe Bangs, Twin Buns w/ Ribbons, Flared Dress & Shoes!)
      // =====================================================================
      case 'chibi_girl': {
        const hairMat = new THREE.MeshToonMaterial({ color: 0x4e2d1c });

        // Cute flared pleated dress + white Peter Pan collar
        const dress = this.mk(new THREE.ConeGeometry(0.35, 0.58, 16), userMat);
        dress.position.y = -0.02;
        this.torsoGroup.add(dress);
        this.bodyMesh = dress;
        const collar = this.mk(new THREE.TorusGeometry(0.18, 0.045, 8, 16), whiteMat);
        collar.rotation.x = Math.PI / 2;
        collar.position.y = 0.23;
        this.torsoGroup.add(collar);
        const ribbonFront = this.mk(new THREE.BoxGeometry(0.12, 0.07, 0.04), pinkMat);
        ribbonFront.position.set(0, 0.21, 0.20);
        this.torsoGroup.add(ribbonFront);

        // Chibi head
        const hGeo = new THREE.SphereGeometry(0.35, 18, 14);
        this.headGroup.add(this.mk(hGeo, skinMat));
        this.headTopY = 0.37;

        // Hair cap + soft fringe bangs + twin cute buns with pink ribbons!
        const hairCap = this.mk(new THREE.SphereGeometry(0.375, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
        hairCap.position.set(0, 0.02, -0.02);
        this.headGroup.add(hairCap);
        for (let i = -3; i <= 3; i++) {
          const bang = this.mk(new THREE.ConeGeometry(0.064, 0.19, 5), hairMat);
          bang.rotation.x = Math.PI - 0.15;
          bang.rotation.z = -i * 0.09;
          bang.position.set(i * 0.078, 0.18, 0.315);
          this.headGroup.add(bang);
        }
        [-1, 1].forEach((s) => {
          const ep = new THREE.Group();
          ep.position.set(s * 0.34, 0.22, -0.06);
          const bun = this.mk(new THREE.SphereGeometry(0.145, 12, 10), hairMat);
          ep.add(bun);
          const rib = this.mk(new THREE.BoxGeometry(0.10, 0.07, 0.05), pinkMat);
          rib.position.set(-s * 0.08, 0.04, 0.09);
          ep.add(rib);
          this.headGroup.add(ep);
          if (s < 0) this.earPivotL = ep; else this.earPivotR = ep;
        });

        this.buildStandardEyes(this.headGroup, { eyeY: 0.02, eyeX: 0.135, eyeZ: 0.32, eyeR: 0.055 });
        this.buildArm(this.leftArmPivot, { armMat: userMat, pawMat: skinMat, cuffMat: whiteMat });
        this.buildArm(this.rightArmPivot, { armMat: userMat, pawMat: skinMat, cuffMat: whiteMat });
        this.buildLeg(this.leftLegPivot, { legMat: skinMat, footMat: userMat, style: 'sneaker' });
        this.buildLeg(this.rightLegPivot, { legMat: skinMat, footMat: userMat, style: 'sneaker' });
        break;
      }

      // =====================================================================
      // 18. 🍡 BÉ MOCHI / BEAN (Adorable Squishy Mochi Spirit w/ Articulated Limbs!)
      // =====================================================================
      case 'bean':
      default: {
        addPearTorso(userMat, creamMat, null);
        const hGeo = new THREE.SphereGeometry(0.36, 18, 14);
        hGeo.scale(1.10, 0.94, 0.98);
        this.headGroup.add(this.mk(hGeo, userMat));
        this.headTopY = 0.35;

        this.buildStandardEyes(this.headGroup, { eyeY: 0.03, eyeX: 0.145, eyeZ: 0.32 });
        this.buildArm(this.leftArmPivot, { armMat: userMat, pawMat: creamMat });
        this.buildArm(this.rightArmPivot, { armMat: userMat, pawMat: creamMat });
        this.buildLeg(this.leftLegPivot, { legMat: userMat, footMat: creamMat });
        this.buildLeg(this.rightLegPivot, { legMat: userMat, footMat: creamMat });
        break;
      }
    }
  }

  buildAccessory() {
    if (this.accessoryGroup) {
      this._disposeObject3D(this.accessoryGroup);
      if (this.accessoryGroup.parent) {
        this.accessoryGroup.parent.remove(this.accessoryGroup);
      }
    }

    this.accessoryGroup = new THREE.Group();
    // Mount cleanly right on top of the sculpted headGroup (follows head nods/tilts!)
    this.accessoryGroup.position.set(0, this.headTopY || 0.35, 0);
    if (this.headGroup) {
      this.headGroup.add(this.accessoryGroup);
    } else {
      this.modelGroup.add(this.accessoryGroup);
    }

    // Wizard already wears a tall hat, lift extra hat accessories gently or place on front
    switch (this.accessory) {
      case 'sprout': {
        const stemGeo = new THREE.CylinderGeometry(0.015, 0.022, 0.22, 6);
        const leafMat = new THREE.MeshToonMaterial({ color: 0x52b788 });
        const stem = new THREE.Mesh(stemGeo, leafMat);
        stem.position.y = 0.09;
        this.accessoryGroup.add(stem);

        const leafGeo = new THREE.SphereGeometry(0.085, 8, 8);
        leafGeo.scale(1.8, 0.35, 0.85);
        const leaf1 = new THREE.Mesh(leafGeo, leafMat);
        leaf1.position.set(0.11, 0.20, 0);
        leaf1.rotation.z = 0.38;
        this.accessoryGroup.add(leaf1);

        const leaf2 = new THREE.Mesh(leafGeo, leafMat);
        leaf2.position.set(-0.11, 0.18, 0);
        leaf2.rotation.z = -0.42;
        this.accessoryGroup.add(leaf2);
        break;
      }

      case 'cat': {
        if (this.species !== 'cat') {
          const earGeo = new THREE.ConeGeometry(0.13, 0.24, 4);
          const earColorHex = resolveSpeciesColor(this.species, this.color);
          const earMat = new THREE.MeshToonMaterial({ color: new THREE.Color(earColorHex) });
          const innerMat = new THREE.MeshBasicMaterial({ color: 0xffafcc });
          [-1, 1].forEach((s) => {
            const ear = new THREE.Mesh(earGeo, earMat);
            ear.position.set(s * 0.22, 0.04, 0.02);
            ear.rotation.z = -s * 0.32;
            const inner = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.16, 4), innerMat);
            inner.position.set(0, 0.01, 0.035);
            ear.add(inner);
            this.accessoryGroup.add(ear);
          });
        }
        break;
      }

      case 'mushroom': {
        const capGeo = new THREE.SphereGeometry(0.32, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
        const cap = new THREE.Mesh(capGeo, new THREE.MeshToonMaterial({ color: 0xff4d6d }));
        cap.position.set(0.03, 0.0, 0);
        cap.rotation.z = -0.18;
        this.accessoryGroup.add(cap);
        const spotMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        [[0, 0.24, 0.11], [-0.19, 0.14, 0.05], [0.19, 0.14, 0.05], [0, 0.19, -0.13]].forEach(([x, y, z]) => {
          const sp = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), spotMat);
          sp.position.set(x, y, z);
          cap.add(sp);
        });
        break;
      }

      case 'flower': {
        const flowerGroup = new THREE.Group();
        flowerGroup.position.set(0.22, 0.0, 0.08);
        flowerGroup.rotation.set(0.2, 0, -0.35);
        this.accessoryGroup.add(flowerGroup);
        const center = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), new THREE.MeshToonMaterial({ color: 0xffd166 }));
        flowerGroup.add(center);
        const petalMat = new THREE.MeshToonMaterial({ color: 0xffffff });
        for (let i = 0; i < 6; i++) {
          const pGeo = new THREE.SphereGeometry(0.055, 8, 8);
          pGeo.scale(1.6, 0.4, 0.85);
          const p = new THREE.Mesh(pGeo, petalMat);
          const a = (i / 6) * Math.PI * 2;
          p.position.set(Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0);
          p.rotation.z = a;
          center.add(p);
        }
        break;
      }

      case 'frog': {
        if (this.species !== 'frog') {
          const baseMat = new THREE.MeshToonMaterial({ color: 0x70c030 });
          const pMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
          [-0.19, 0.19].forEach((x) => {
            const b = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 10), baseMat);
            b.position.set(x, 0.02, 0.06);
            const p = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 8), pMat);
            p.position.set(0, 0.01, 0.085);
            b.add(p);
            this.accessoryGroup.add(b);
          });
        }
        break;
      }

      case 'crown': {
        const crownGroup = new THREE.Group();
        crownGroup.position.set(0, 0.02, 0);
        this.accessoryGroup.add(crownGroup);
        const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.72, roughness: 0.22 });
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.19, 0.11, 16, 1, true), goldMat);
        ring.position.y = 0.05;
        crownGroup.add(ring);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.15, 4), goldMat);
          sp.position.set(Math.cos(a) * 0.20, 0.16, Math.sin(a) * 0.20);
          crownGroup.add(sp);
          const gem = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xe74c3c : 0x38bdf8 }));
          gem.position.set(Math.cos(a) * 0.20, 0.23, Math.sin(a) * 0.20);
          crownGroup.add(gem);
        }
        break;
      }

      case 'glasses': {
        // Mounted at eye level relative to headGroup!
        const glassesGroup = new THREE.Group();
        glassesGroup.position.set(0, -(this.headTopY || 0.35) + 0.04, 0.36);
        this.accessoryGroup.add(glassesGroup);
        const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.3 });
        const lensMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.32 });
        [-0.14, 0.14].forEach((gx) => {
          const rim = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.015, 8, 18), frameMat);
          rim.position.x = gx;
          glassesGroup.add(rim);
          const lens = new THREE.Mesh(new THREE.CircleGeometry(0.082, 16), lensMat);
          lens.position.set(gx, 0, -0.005);
          glassesGroup.add(lens);
        });
        const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.018, 0.018), frameMat);
        glassesGroup.add(bridge);
        break;
      }

      case 'gradcap':
      case 'grad_cap': {
        const capGroup = new THREE.Group();
        capGroup.position.set(0, 0.02, 0);
        this.accessoryGroup.add(capGroup);
        const capMat = new THREE.MeshToonMaterial({ color: 0x1e272e });
        const goldMat = new THREE.MeshToonMaterial({ color: 0xf1c40f });
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.10, 14), capMat);
        base.position.y = 0.04;
        capGroup.add(base);
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.028, 0.56), capMat);
        board.position.y = 0.10;
        board.rotation.y = Math.PI / 4;
        capGroup.add(board);
        const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 8), goldMat);
        tassel.position.set(-0.28, -0.02, 0.08);
        capGroup.add(tassel);
        break;
      }

      case 'lightbulb': {
        const bulbGroup = new THREE.Group();
        bulbGroup.position.set(0, 0.12, 0);
        this.accessoryGroup.add(bulbGroup);
        const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), new THREE.MeshBasicMaterial({ color: 0xfffa65, transparent: true, opacity: 0.92 }));
        sphere.position.y = 0.14;
        bulbGroup.add(sphere);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.08, 10), new THREE.MeshToonMaterial({ color: 0x64748b }));
        base.position.y = 0.03;
        bulbGroup.add(base);
        break;
      }

      case 'none':
      default:
        break;
    }
  }

  buildNameTag() {
    if (this.nameTagSprite) {
      this._disposeObject3D(this.nameTagSprite);
      this.group.remove(this.nameTagSprite);
      this.nameTagSprite = null;
    }
    if (this.nameTagTexture) {
      this.nameTagTexture.dispose();
      this.nameTagTexture = null;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = 'rgba(20, 24, 28, 0.68)';
    this.roundRect(ctx, 10, 12, 236, 40, 18, true, false);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.name, 128, 32);

    const texture = new THREE.CanvasTexture(canvas);
    this.nameTagTexture = texture;
    const spriteMat = new THREE.SpriteMaterial({ map: texture, depthTest: false, depthWrite: false });
    this.nameTagSprite = new THREE.Sprite(spriteMat);
    this.nameTagSprite.scale.set(1.15, 0.29, 1);
    this.nameTagSprite.position.set(0, 1.54, 0);
    this.group.add(this.nameTagSprite);
  }

  buildVoiceIndicator() {
    if (this.voiceSprite) {
      this._disposeObject3D(this.voiceSprite);
      this.group.remove(this.voiceSprite);
      this.voiceSprite = null;
    }
    if (this.voiceTexture) {
      this.voiceTexture.dispose();
      this.voiceTexture = null;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#2ed573';
    ctx.beginPath();
    ctx.arc(32, 32, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '30px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🔊', 32, 34);

    const tex = new THREE.CanvasTexture(canvas);
    this.voiceTexture = tex;
    const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false });
    this.voiceSprite = new THREE.Sprite(mat);
    this.voiceSprite.scale.set(0.28, 0.28, 1);
    this.voiceSprite.position.set(0, 1.88, 0);
    this.voiceSprite.visible = false;
    this.group.add(this.voiceSprite);
  }

  setSpeaking(isSpeaking) {
    if (this.voiceSprite) {
      this.voiceSprite.visible = isSpeaking;
    }
  }

  buildFocusIndicator() {
    if (this.focusSprite) {
      this.group.remove(this.focusSprite);
      if (this.focusSprite.material) {
        this.focusSprite.material.map?.dispose?.();
        this.focusSprite.material.dispose?.();
      }
      this.focusSprite = null;
    }
    this.focusCanvas = document.createElement('canvas');
    this.focusCanvas.width = 280;
    this.focusCanvas.height = 56;
    this.focusTexture = new THREE.CanvasTexture(this.focusCanvas);
    const mat = new THREE.SpriteMaterial({ map: this.focusTexture, transparent: true, depthTest: false, depthWrite: false });
    this.focusSprite = new THREE.Sprite(mat);
    this.focusSprite.scale.set(1.25, 0.25, 1);
    this.focusSprite.position.set(0, 1.78, 0);
    this.focusSprite.visible = false;
    this.group.add(this.focusSprite);
  }

  setFocusStatus(statusText) {
    if (!this.focusSprite) return;
    if (!statusText) {
      this.focusSprite.visible = false;
      return;
    }
    const ctx = this.focusCanvas.getContext('2d');
    ctx.clearRect(0, 0, 280, 56);
    ctx.fillStyle = 'rgba(231, 76, 60, 0.92)';
    this.roundRect(ctx, 8, 8, 264, 40, 20, true, false);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(statusText, 140, 28);
    this.focusTexture.needsUpdate = true;
    this.focusSprite.visible = true;
  }

  buildChatBubble() {
    this.bubbleCanvas = document.createElement('canvas');
    this.bubbleCanvas.width = 320;
    this.bubbleCanvas.height = 100;
    this.bubbleTexture = new THREE.CanvasTexture(this.bubbleCanvas);

    const mat = new THREE.SpriteMaterial({ map: this.bubbleTexture, transparent: true, depthTest: false, depthWrite: false });
    this.bubbleSprite = new THREE.Sprite(mat);
    this.bubbleSprite.scale.set(1.5, 0.47, 1);
    this.bubbleSprite.position.set(0, 1.98, 0);
    this.bubbleSprite.renderOrder = 999;
    this.bubbleSprite.visible = false;
    this.group.add(this.bubbleSprite);

    this.bubbleTimer = 0;
  }

  showBubble(text, isEmote = false) {
    const ctx = this.bubbleCanvas.getContext('2d');
    ctx.clearRect(0, 0, 320, 100);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    this.roundRect(ctx, 10, 10, 300, 72, 24, true, false);

    ctx.beginPath();
    ctx.moveTo(148, 82);
    ctx.lineTo(160, 96);
    ctx.lineTo(172, 82);
    ctx.closePath();
    ctx.fill();

    if (isEmote) {
      ctx.font = '48px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 160, 48);
    } else {
      ctx.fillStyle = '#2d3436';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (text.length > 20) text = text.slice(0, 18) + '...';
      ctx.fillText(text, 160, 48);
    }

    this.bubbleTexture.needsUpdate = true;
    this.bubbleSprite.visible = true;
    this.bubbleSprite.material.opacity = 1.0;
    this.bubbleTimer = isEmote ? 3.5 : 5.0;
  }

  roundRect(ctx, x, y, width, height, radius, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
  }

  updateAppearance(color, accessory, displayName, options = {}) {
    let needsMeshRebuild = false;

    if (options && (options.species || options.outfitType || options.avatarModel || options.gender)) {
      const newSpecies = this.resolveSpecies(options);
      if (newSpecies !== this.species) {
        this.species = newSpecies;
        this.gender = options.gender || (newSpecies === 'chibi_girl' ? 'female' : 'male');
        this.outfitType = options.outfitType || newSpecies;
        this.avatarModel = options.avatarModel || newSpecies;
        needsMeshRebuild = true;
      }
    }

    const nextColor = resolveSpeciesColor(this.species, color || this.color);
    if (nextColor && nextColor !== this.color) {
      this.color = nextColor;
      needsMeshRebuild = true;
    }

    if (accessory !== undefined && accessory !== this.accessory) {
      this.accessory = accessory;
      if (!needsMeshRebuild) this.buildAccessory();
    }

    if (displayName && displayName !== this.name) {
      this.name = displayName;
      this.buildNameTag();
    }

    if (needsMeshRebuild) {
      this.buildMesh();
    }
  }

  jump(strength = 8.5) {
    if (!this.isJumping) {
      this.isJumping = true;
      this.jumpVelocity = strength;
    }
  }

  playWaveAnimation() {
    this.isWaving = true;
    this.waveTimer = 2.2;
    this.showBubble('👋', true);
  }

  setRodSkin(skinId = 'bamboo') {
    this.rodSkin = skinId || 'bamboo';
    if (this.isFishing && this.rodGroup) {
      this._disposeObject3D(this.rodGroup);
      if (this.rodGroup.parent) this.rodGroup.parent.remove(this.rodGroup);
      this.rodGroup = null;
      this.rodMidPivot = null;
      this.rodTipPivot = null;
      this.rodReelCrank = null;
      this.rodTipAnchor = null;
      this.setFishing(true);
    }
  }

  _disposeObject3D(obj) {
    if (!obj) return;
    obj.traverse((child) => {
      if (child.geometry && typeof child.geometry.dispose === 'function') {
        child.geometry.dispose();
      }
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if (!m) return;
          if (m.map && typeof m.map.dispose === 'function') m.map.dispose();
          if (typeof m.dispose === 'function') m.dispose();
        });
      }
    });
  }

  setFishing(isFishing) {
    this.isFishing = isFishing;
    if (isFishing) {
      if (!this.rodGroup) {
        this.rodGroup = new THREE.Group();

        // 6 Premium 3D Fishing Rod Skin Palettes (plus legacy aliases)
        const skinConfigs = {
          bamboo:      { handle: 0x9c6644, shaft: 0xd97706, trim: 0xf59e0b, reel: 0x1f2937, spool: 0x0284c7, tip: 0xef4444, glow: null },
          sakura:      { handle: 0xfdf2f8, shaft: 0xf472b6, trim: 0xf9a8d4, reel: 0xdb2777, spool: 0xfef08a, tip: 0xffd1e8, glow: 0xf472b6 },
          coral:       { handle: 0x0f766e, shaft: 0x06b6d4, trim: 0x67e8f9, reel: 0x0e7490, spool: 0x5eead4, tip: 0x2dd4bf, glow: 0x22d3ee },
          thunder:     { handle: 0x1e1b4b, shaft: 0x4f46e5, trim: 0xfacc15, reel: 0x312e81, spool: 0x38bdf8, tip: 0x38bdf8, glow: 0x60a5fa },
          phoenix:     { handle: 0x7f1d1d, shaft: 0xef4444, trim: 0xf59e0b, reel: 0xb91c1c, spool: 0xfde047, tip: 0xf97316, glow: 0xf97316 },
          celestial:   { handle: 0xf8fafc, shaft: 0xfef08a, trim: 0xf59e0b, reel: 0x6366f1, spool: 0x38bdf8, tip: 0xffffff, glow: 0xfde047 },
          gold_dragon: { handle: 0x78350f, shaft: 0xf59e0b, trim: 0xfef08a, reel: 0xb45309, spool: 0xfde047, tip: 0xfef08a, glow: 0xf59e0b },
          starlight:   { handle: 0x1e1b4b, shaft: 0x818cf8, trim: 0xe0e7ff, reel: 0x4338ca, spool: 0x67e8f9, tip: 0xffffff, glow: 0x818cf8 }
        };
        const cfg = skinConfigs[this.rodSkin] || skinConfigs.bamboo;

        // 1. Ergonomic Two-Handed Handle
        const handleMat = new THREE.MeshStandardMaterial({ color: cfg.handle, roughness: 0.52 });
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.48, 12), handleMat);
        handle.position.y = 0.22;
        handle.castShadow = true;
        this.rodGroup.add(handle);

        const trimMat = new THREE.MeshStandardMaterial({ color: cfg.trim, metalness: 0.82, roughness: 0.22 });
        [0.02, 0.42].forEach((ry) => {
          const rMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.024, 12), trimMat);
          rMesh.position.y = ry;
          this.rodGroup.add(rMesh);
        });

        // 2. Spinning Reel, Spool & Animated Crank
        const reelGroup = new THREE.Group();
        reelGroup.position.set(0.062, 0.34, 0);
        reelGroup.add(new THREE.Mesh(
          new THREE.SphereGeometry(0.052, 10, 10),
          new THREE.MeshStandardMaterial({ color: cfg.reel, metalness: 0.8, roughness: 0.22 })
        ));
        const spoolGeo = new THREE.CylinderGeometry(0.044, 0.044, 0.062, 12);
        spoolGeo.rotateZ(Math.PI / 2);
        const spool = new THREE.Mesh(spoolGeo, new THREE.MeshStandardMaterial({ color: cfg.spool, metalness: 0.55 }));
        spool.position.set(0.036, 0, 0);
        reelGroup.add(spool);

        this.rodReelCrank = new THREE.Group();
        this.rodReelCrank.position.set(0.072, 0, 0);
        const crankArm = new THREE.Mesh(
          new THREE.CylinderGeometry(0.009, 0.009, 0.072, 6),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92 })
        );
        crankArm.position.y = 0.032;
        const crankKnob = new THREE.Mesh(
          new THREE.SphereGeometry(0.018, 6, 6),
          new THREE.MeshStandardMaterial({ color: cfg.trim, roughness: 0.35 })
        );
        crankKnob.position.set(0.02, 0.068, 0);
        this.rodReelCrank.add(crankArm, crankKnob);
        reelGroup.add(this.rodReelCrank);
        this.rodGroup.add(reelGroup);

        // 3. Articulated 3-Segment Flexible Rod Shaft (Butt -> Mid -> Tip) for realistic parabolic bending!
        const shaftMat = new THREE.MeshStandardMaterial({
          color: cfg.shaft,
          emissive: cfg.glow ? cfg.glow : 0x000000,
          emissiveIntensity: cfg.glow ? 0.28 : 0.0,
          metalness: this.rodSkin === 'bamboo' ? 0.1 : 0.42,
          roughness: 0.30
        });
        const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.026, 0.72, 10), shaftMat);
        seg1.position.y = 0.44 + 0.36;
        seg1.castShadow = true;
        this.rodGroup.add(seg1);

        const g1Geo = new THREE.TorusGeometry(0.027, 0.0045, 6, 12);
        g1Geo.rotateX(Math.PI / 2);
        const g1 = new THREE.Mesh(g1Geo, trimMat);
        g1.position.set(0.022, 0.95, 0);
        this.rodGroup.add(g1);

        // Mid flexible pivot at y = 1.16
        this.rodMidPivot = new THREE.Group();
        this.rodMidPivot.position.set(0, 1.16, 0);
        const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.021, 0.72, 10), shaftMat);
        seg2.position.y = 0.36;
        seg2.castShadow = true;
        this.rodMidPivot.add(seg2);

        const g2Geo = new THREE.TorusGeometry(0.023, 0.004, 6, 12);
        g2Geo.rotateX(Math.PI / 2);
        const g2 = new THREE.Mesh(g2Geo, trimMat);
        g2.position.set(0.019, 0.56, 0);
        this.rodMidPivot.add(g2);
        this.rodGroup.add(this.rodMidPivot);

        // Tip flexible pivot at y = 0.72 relative to rodMidPivot (total y = 1.88..2.60)
        this.rodTipPivot = new THREE.Group();
        this.rodTipPivot.position.set(0, 0.72, 0);
        const seg3 = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.015, 0.72, 8), shaftMat);
        seg3.position.y = 0.36;
        seg3.castShadow = true;
        this.rodTipPivot.add(seg3);

        const g3Geo = new THREE.TorusGeometry(0.018, 0.0035, 6, 12);
        g3Geo.rotateX(Math.PI / 2);
        const g3 = new THREE.Mesh(g3Geo, trimMat);
        g3.position.set(0.015, 0.48, 0);
        this.rodTipPivot.add(g3);
        this.rodMidPivot.add(this.rodTipPivot);

        // Skin-specific 3D Ornaments
        if (this.rodSkin === 'sakura') {
          for (let p = 0; p < 5; p++) {
            const a = (p / 5) * Math.PI * 2;
            const petal = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffb7d5 }));
            petal.scale.set(1.2, 0.4, 0.8);
            petal.position.set(Math.cos(a) * 0.06, 0.56, Math.sin(a) * 0.06);
            this.rodGroup.add(petal);
          }
        } else if (this.rodSkin === 'thunder') {
          for (let c = 0; c < 3; c++) {
            const coil = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.01, 6, 14), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
            coil.position.set(0, 0.75 + c * 0.14, 0);
            coil.rotation.x = Math.PI / 2 + 0.35;
            this.rodGroup.add(coil);
          }
        } else if (this.rodSkin === 'phoenix' || this.rodSkin === 'gold_dragon') {
          const flame = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.24, 6), new THREE.MeshBasicMaterial({ color: cfg.glow || 0xf97316 }));
          flame.position.set(0, 0.58, 0);
          this.rodGroup.add(flame);
        } else if (this.rodSkin === 'celestial' || this.rodSkin === 'starlight') {
          const starOrn = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), new THREE.MeshBasicMaterial({ color: cfg.trim }));
          starOrn.position.set(0, 0.72, 0);
          this.rodTipPivot.add(starOrn);
          const halo = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 6, 16), new THREE.MeshBasicMaterial({ color: cfg.spool }));
          halo.position.set(0, 0.72, 0);
          halo.rotation.x = Math.PI / 2.5;
          this.rodTipPivot.add(halo);
        }

        // 4. Rod Tip Anchor & Glowing Tip Gem (attached to flexing tip pivot!)
        this.rodTipAnchor = new THREE.Object3D();
        this.rodTipAnchor.position.set(0.01, 0.72, 0);
        this.rodTipPivot.add(this.rodTipAnchor);

        const tipBead = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), new THREE.MeshBasicMaterial({ color: cfg.tip }));
        tipBead.position.set(0.01, 0.72, 0);
        this.rodTipPivot.add(tipBead);

        // Mounted cleanly to torsoGroup angled forward & slightly right over the water
        this.rodGroup.position.set(0.08, 0.04, 0.28);
        this.rodGroup.rotation.set(1.02, -0.10, -0.06);
        this.torsoGroup.add(this.rodGroup);
        this.rodTensionAmount = 0;
        this.isActivelyReeling = false;
      }
    } else {
      if (this.rodGroup) {
        this._disposeObject3D(this.rodGroup);
        if (this.rodGroup.parent) this.rodGroup.parent.remove(this.rodGroup);
        this.rodGroup = null;
        this.rodMidPivot = null;
        this.rodTipPivot = null;
        this.rodReelCrank = null;
        this.rodTipAnchor = null;
      }
      this.isCastingAnim = false;
      this.isJerkingAnim = false;
      this.isReelingTension = false;
      this.isFishingStruggling = false;
      this.rodTensionAmount = 0;
      this.isActivelyReeling = false;
    }
  }

  setRodTension(tension01 = 0, isActivelyReeling = false) {
    this.rodTensionAmount = Math.max(0, Math.min(1, Number(tension01) || 0));
    this.isActivelyReeling = Boolean(isActivelyReeling);
  }

  getRodTipWorldPosition(vec) {
    if (this.rodTipAnchor) {
      return this.rodTipAnchor.getWorldPosition(vec);
    }
    return this.group.getWorldPosition(vec);
  }

  getRodTipPosition(vec) {
    return this.getRodTipWorldPosition(vec);
  }

  bendRod(isTension) {
    this.isReelingTension = isTension;
  }

  triggerReelPull() {
    this.reelPullTimer = 0.24;
  }

  setStruggling(isStruggling, tension = 'TIRED', isHeavy = false) {
    this.isFishingStruggling = isStruggling;
    this.struggleTension = tension;
    this.isHeavyStruggle = !!isHeavy;
    this.isReelingTension = isStruggling;
    if (!isStruggling) this.reelPullTimer = 0;
  }

  playCastAnimation(onReleaseBobber, onComplete) {
    if (!this.rodGroup) {
      this.setFishing(true);
    }
    this.isCastingAnim = true;
    this.castTimer = 0;
    this.hasReleasedBobber = false;
    this.onReleaseBobber = onReleaseBobber;
    this.onCastComplete = onComplete;
  }

  playJerkAnimation(isFinal = false, onComplete = null) {
    this.isJerkingAnim = true;
    this.jerkTimer = 0;
    this.jerkDuration = 0.40;
    this.isFinalJerk = isFinal;
    this.onJerkComplete = onComplete;
  }

  playDigAnimation(onComplete) {
    if (onComplete) onComplete();
  }

  showCaughtFish3D(fishData = {}) {
    if (this.caughtFishGroup) {
      this._disposeObject3D(this.caughtFishGroup);
      this.modelGroup.remove(this.caughtFishGroup);
      this.caughtFishGroup = null;
    }

    const fishGroup = new THREE.Group();
    fishGroup.position.set(0, 1.62, 0.16);

    if (window.game && window.game.world && window.game.world.create3DFishModel) {
      const fishModel = window.game.world.create3DFishModel(fishData);
      fishGroup.add(fishModel.group);
      this.caughtFishTail = fishModel.tailMesh;
    } else {
      const fishColor = fishData.color || '#ff9f43';
      const bodyGeo = new THREE.SphereGeometry(0.18, 12, 10);
      bodyGeo.scale(1.7, 1.0, 0.5);
      const bodyMat = new THREE.MeshToonMaterial({ color: new THREE.Color(fishColor) });
      fishGroup.add(new THREE.Mesh(bodyGeo, bodyMat));
      const tailGeo = new THREE.ConeGeometry(0.14, 0.26, 4);
      tailGeo.rotateZ(Math.PI / 2);
      this.caughtFishTail = new THREE.Mesh(tailGeo, bodyMat);
      this.caughtFishTail.position.set(-0.30, 0, 0);
      fishGroup.add(this.caughtFishTail);
    }

    this.modelGroup.add(fishGroup);

    const sparkCount = 18;
    const sparkGeo = new THREE.BufferGeometry();
    const sparkPos = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      sparkPos[i * 3] = (Math.random() - 0.5) * 1.2;
      sparkPos[i * 3 + 1] = (Math.random() - 0.5) * 1.2;
      sparkPos[i * 3 + 2] = (Math.random() - 0.5) * 1.2;
    }
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    this.sparklePoints = new THREE.Points(
      sparkGeo,
      new THREE.PointsMaterial({ color: 0xffd32a, size: 0.10, transparent: true, opacity: 0.95 })
    );
    fishGroup.add(this.sparklePoints);

    this.caughtFishGroup = fishGroup;
    this.caughtFishTimer = 18.0;
    this.jump(6.5);
  }

  // =========================================================================
  // UNIFIED ARTICULATED ANIMATION ENGINE
  // Drives Torso, Head, Arms, Legs, Ears, Wings, Tail, Ghost Hover & Fishing!
  // =========================================================================
  update(delta) {
    if (!delta || delta > 0.1) delta = 0.016;
    this.idleTime += delta;

    // 1. Jump Physics & Ground Snapping (local player only; remote players sync targetPos cleanly including altitude!)
    if (this.isSelf && !this.externalPhysics) {
      let targetFloorY = this.floorY || 0;
      if (this.isSitting && this.sitY !== undefined) {
        targetFloorY = this.sitY;
      }

      if (this.isJumping) {
        this.group.position.y += this.jumpVelocity * delta;
        this.jumpVelocity += this.gravity * delta;
        if (this.group.position.y <= targetFloorY) {
          this.group.position.y = targetFloorY;
          this.isJumping = false;
          this.jumpVelocity = 0;
        }
      } else {
        if (this.group.position.y > targetFloorY) {
          this.group.position.y = Math.max(targetFloorY, this.group.position.y - 16 * delta);
        } else if (this.group.position.y < targetFloorY) {
          const gap = targetFloorY - this.group.position.y;
          if (gap <= 0.30) {
            this.group.position.y = targetFloorY;
          } else {
            this.group.position.y = Math.min(targetFloorY, this.group.position.y + 18 * delta);
          }
        }
      }
    }

    // 2. Chat Bubble Timer
    if (this.bubbleTimer > 0) {
      this.bubbleTimer -= delta;
      if (this.bubbleTimer <= 0) {
        this.bubbleSprite.visible = false;
      } else if (this.bubbleTimer < 0.6) {
        this.bubbleSprite.material.opacity = this.bubbleTimer / 0.6;
      }
    }

    // 3. Natural Eye Blinking (frame-driven so rebuild/destroy never races with setTimeout)
    if (this._blinkOpenTimer > 0) {
      this._blinkOpenTimer -= delta;
      if (this._blinkOpenTimer <= 0 && this.leftEye && this.rightEye) {
        this.leftEye.scale.y = 1.0;
        this.rightEye.scale.y = 1.0;
      }
    } else {
      this.blinkTimer -= delta;
      if (this.blinkTimer <= 0 && this.leftEye && this.rightEye) {
        this.leftEye.scale.y = 0.12;
        this.rightEye.scale.y = 0.12;
        this._blinkOpenTimer = 0.12;
        this.blinkTimer = 2.4 + Math.random() * 3.8;
      }
    }

    // 4. Remote Player Smoothing (FPS-independent exponential interpolation + anti-stuck-leg idle guard)
    if (!this.isSelf) {
      const dtSmooth = Math.min(delta || 0.016, 0.05);
      const posAlpha = 1 - Math.exp(-16 * dtSmooth);
      if (this.group.position.distanceToSquared(this.targetPos) > 36) {
        this.group.position.copy(this.targetPos);
      } else {
        this.group.position.lerp(this.targetPos, posAlpha);
      }
      const rotAlpha = 1 - Math.exp(-16 * dtSmooth);
      let diff = this.targetRot - this.group.rotation.y;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      this.group.rotation.y += diff * rotAlpha;

      const remDistSq = this.group.position.distanceToSquared(this.targetPos);
      if (this.isMoving && remDistSq < 0.0005 && (performance.now() - (this._lastNetMoveAt || 0) > 160)) {
        this.isMoving = false;
        this.isSprinting = false;
      }
    }

    // Orbiting wizard crystal & ghost skirt sway
    if (this.floatingOrb) {
      this.floatingOrb.position.set(
        Math.cos(this.idleTime * 2.2) * 0.46,
        0.24 + Math.sin(this.idleTime * 3.4) * 0.06,
        Math.sin(this.idleTime * 2.2) * 0.28 + 0.08
      );
      this.floatingOrb.rotation.y += delta * 2.4;
    }
    if (this.ghostSkirt) {
      this.ghostSkirt.rotation.y = Math.sin(this.idleTime * 2.2) * 0.18;
    }

    // Base hover offset for Ghost vs solid grounded feet (y=0)
    const isGhost = (this.species === 'ghost');
    const baseY = isGhost ? (0.14 + Math.sin(this.idleTime * 3.2) * 0.055) : 0.0;

    // Target pose variables (smoothly interpolated for AAA polish!)
    let targetModelY = baseY;
    let targetModelRoll = 0;
    let targetTorsoPitch = 0;
    let targetTorsoYaw = 0;
    let targetHeadPitch = 0;
    let targetHeadRoll = 0;

    let lArmX = 0, lArmY = 0, lArmZ = -0.15;
    let rArmX = 0, rArmY = 0, rArmZ = 0.15;
    let lLegX = 0, lLegZ = 0;
    let rLegX = 0, rLegZ = 0;
    let wingFlap = Math.sin(this.idleTime * 2.6) * 0.12;
    let tailWag = Math.sin(this.idleTime * 3.0) * 0.22;
    let earBounce = Math.sin(this.idleTime * 2.2) * 0.04;

    // 5. LOCOMOTION / AIR / SITTING / FISHING / EMOTE POSES
    const isAirborne = this.isJumping && !this.isSitting;

    if (isAirborne) {
      // Joyful mid-air jump pose!
      lArmX = -2.35; lArmZ = 0.48;
      rArmX = -2.35; rArmZ = -0.48;
      lLegX = 0.42;
      rLegX = -0.35;
      targetTorsoPitch = 0.10;
      targetHeadPitch = -0.12;
      wingFlap = Math.sin(this.idleTime * 22.0) * 0.65;
      earBounce = -0.32;
      tailWag = Math.sin(this.idleTime * 14.0) * 0.45;
    } else if (this.isMoving) {
      const strideSpeed = this.isSprinting ? 16.5 : 11.8;
      this.walkAnimTime += delta * strideSpeed;
      const s = Math.sin(this.walkAnimTime);
      const c = Math.cos(this.walkAnimTime);
      const amp = this.isSprinting ? 0.92 : 0.68;

      // Bouncy Animal Crossing / Party Animals stride!
      targetModelY = baseY + Math.abs(s) * (this.isSprinting ? 0.11 : 0.075);
      targetModelRoll = s * (this.isSprinting ? 0.10 : 0.07);
      targetTorsoPitch = this.isSprinting ? 0.18 : 0.08;
      targetTorsoYaw = -s * 0.12;
      targetHeadPitch = -0.05;
      targetHeadRoll = -s * 0.06;

      // Articulated hip & shoulder swing (opposite arm & leg!)
      lLegX = s * amp;
      rLegX = -s * amp;
      lArmX = -s * amp * 0.95; lArmZ = -0.18;
      rArmX = s * amp * 0.95;  rArmZ = 0.18;

      // Expressive secondary motion (ears bounce, wings flutter, tail wags!)
      earBounce = -0.14 + Math.abs(c) * 0.22;
      wingFlap = 0.15 + Math.sin(this.walkAnimTime * 1.4) * 0.34;
      tailWag = s * 0.52;

      if (this.shadowMesh) {
        this.shadowMesh.scale.setScalar(0.94 + Math.abs(c) * 0.08);
      }

      if (this.caughtFishGroup && this.caughtFishTimer > 2.0) {
        this.caughtFishTimer = 0.4;
      }
    } else if (this.isSitting) {
      const isGroundSit = (this.sitType === 'ground' || this.sitStyle === 'cross_legged' || (this.sitY !== undefined && this.sitY < 0.25));
      if (isGroundSit) {
        targetModelY = -0.14;
        lLegX = -1.42; lLegZ = -0.36;
        rLegX = -1.42; rLegZ = 0.36;
        lArmX = -0.40; lArmZ = -0.18;
        rArmX = -0.40; rArmZ = 0.18;
      } else if (this.sitStyle === 'swing') {
        targetModelY = -0.10;
        const sa = this.swingAngle || 0;
        targetTorsoPitch = sa * 0.85;
        // Hands reaching out to grip swing ropes, legs kicking joyfully!
        lArmX = -0.75; lArmZ = -0.42;
        rArmX = -0.75; rArmZ = 0.42;
        lLegX = -1.12 + sa * 0.85;
        rLegX = -1.12 + sa * 0.85;
      } else if (this.sitStyle === 'sofa') {
        // Cozy relaxed velvet sofa lounge pose (sinks softly into cushion, leans gently back!)
        targetModelY = -0.13;
        targetTorsoPitch = -0.10 + Math.sin(this.idleTime * 1.6) * 0.015;
        targetHeadPitch = -0.02;
        targetHeadRoll = Math.sin(this.idleTime * 1.1) * 0.04;
        lLegX = -1.15; lLegZ = -0.14;
        rLegX = -1.15; rLegZ = 0.14;
        lArmX = -0.42; lArmZ = -0.26;
        rArmX = -0.42; rArmZ = 0.26;
      } else if (this.sitStyle === 'barstool') {
        // Perched cafe barstool pose (legs dangle naturally down — never clip into counter!)
        targetModelY = -0.115;
        targetTorsoPitch = 0.05;
        targetHeadPitch = 0.03;
        lLegX = -0.62; lLegZ = -0.08;
        rLegX = -0.62; rLegZ = 0.08;
        const sip = Math.sin(this.idleTime * 1.8) * 0.04;
        lArmX = -0.76 + sip; lArmZ = 0.14;
        rArmX = -0.76 - sip; rArmZ = -0.14;
      } else if (this.isTyping || this.isAtDesk) {
        // Seated desk study pose: lean gently forward and raise arms to desk height so paws physically touch & tap the keyboard!
        targetModelY = -0.095;
        targetTorsoPitch = 0.22;
        targetHeadPitch = 0.08;
        lLegX = -1.04; lLegZ = -0.06;
        rLegX = -1.04; rLegZ = 0.06;
        const tap = Math.sin(this.idleTime * 14.0) * 0.10;
        lArmX = -1.56 + tap; lArmY = 0; lArmZ = 0.36;
        rArmX = -1.56 - tap; rArmY = 0; rArmZ = -0.36;
      } else {
        // Standard Chair / Bench / Dock sitting (pelvis flush on seat surface!)
        targetModelY = -0.115;
        targetTorsoPitch = -0.03;
        lLegX = -1.08; lLegZ = -0.08;
        rLegX = -1.08; rLegZ = 0.08;
        lArmX = -0.34; lArmZ = -0.20;
        rArmX = -0.34; rArmZ = 0.20;
      }
    } else {
      // Standing Idle breathing
      const breathe = Math.sin(this.idleTime * 2.4) * 0.018;
      targetModelY = baseY + breathe;
      lArmZ = -0.15 - Math.sin(this.idleTime * 2.4) * 0.03;
      rArmZ = 0.15 + Math.sin(this.idleTime * 2.4) * 0.03;

      // Victory cheer arms when holding up a newly caught 3D fish!
      if (this.caughtFishGroup && this.caughtFishTimer > 0.4) {
        lArmX = -2.65; lArmZ = 0.36;
        rArmX = -2.65; rArmZ = -0.36;
        targetHeadPitch = -0.14;
        wingFlap = Math.sin(this.idleTime * 14.0) * 0.50;
        tailWag = Math.sin(this.idleTime * 10.0) * 0.55;
      } else if (this.isWaving) {
        this.waveTimer -= delta;
        if (this.waveTimer <= 0) this.isWaving = false;
        rArmX = -2.55;
        rArmZ = -0.45 + Math.sin(this.idleTime * 14.0) * 0.42;
        targetHeadRoll = 0.14;
      }
    }

    // 6. FULL RE-ENGINEERED TWO-HANDED FISHING KINEMATICS WITH REALISTIC PARABOLIC ROD FLEX!
    if (this.isFishing && this.rodGroup) {
      // Keep seated legs cleanly perched when fishing from the pier bench!
      if (!this.isSitting) {
        lLegX = -0.22;
        rLegX = 0.24;
      }
      let targetMidBend = 0.04;
      let targetTipBend = 0.06;
      let targetTipSide = 0.0;

      if (this.isCastingAnim) {
        this.castTimer += delta;
        if (this.castTimer < 0.25) {
          // Wind-up: raise rod angled cleanly to the side/over-shoulder (never clips through head!)
          const t = this.castTimer / 0.25;
          targetTorsoPitch = THREE.MathUtils.lerp(0.05, -0.18, t);
          targetHeadPitch = THREE.MathUtils.lerp(0.05, -0.12, t);
          lArmX = THREE.MathUtils.lerp(-1.22, -2.55, t);
          rArmX = THREE.MathUtils.lerp(-1.22, -2.55, t);
          lArmY = 0; rArmY = 0;
          lArmZ = THREE.MathUtils.lerp(0.70, 0.38, t);
          rArmZ = THREE.MathUtils.lerp(-0.70, -0.38, t);
          this.rodGroup.position.set(THREE.MathUtils.lerp(0.08, 0.22, t), THREE.MathUtils.lerp(0.04, 0.26, t), THREE.MathUtils.lerp(0.28, 0.14, t));
          this.rodGroup.rotation.set(THREE.MathUtils.lerp(1.02, -0.25, t), -0.14, -0.16 * t);
          targetMidBend = -0.14 * t;
          targetTipBend = -0.24 * t;
        } else if (this.castTimer < this.castDuration) {
          // Powerful Forward Whip out over the water!
          const t = (this.castTimer - 0.25) / (this.castDuration - 0.25);
          const ease = t * t;
          targetTorsoPitch = THREE.MathUtils.lerp(-0.18, 0.20, ease);
          targetHeadPitch = THREE.MathUtils.lerp(-0.12, 0.12, ease);
          lArmX = THREE.MathUtils.lerp(-2.55, -0.98, ease);
          rArmX = THREE.MathUtils.lerp(-2.55, -0.98, ease);
          lArmY = 0; rArmY = 0;
          lArmZ = THREE.MathUtils.lerp(0.38, 0.70, ease);
          rArmZ = THREE.MathUtils.lerp(-0.38, -0.70, ease);
          this.rodGroup.position.set(THREE.MathUtils.lerp(0.22, 0.08, ease), THREE.MathUtils.lerp(0.26, 0.02, ease), THREE.MathUtils.lerp(0.14, 0.30, ease));
          this.rodGroup.rotation.set(THREE.MathUtils.lerp(-0.25, 1.18, ease), -0.10, -0.06);
          targetMidBend = Math.sin(t * Math.PI) * 0.22;
          targetTipBend = Math.sin(t * Math.PI) * 0.38;
          if (!this.hasReleasedBobber && this.onReleaseBobber) {
            this.hasReleasedBobber = true;
            this.onReleaseBobber();
          }
        } else {
          this.isCastingAnim = false;
          this.rodGroup.position.set(0.08, 0.04, 0.28);
          this.rodGroup.rotation.set(1.02, -0.10, -0.06);
          if (this.onCastComplete) {
            this.onCastComplete();
            this.onCastComplete = null;
          }
        }
      } else if (this.isJerkingAnim) {
        this.jerkTimer += delta;
        const t = Math.min(1.0, this.jerkTimer / this.jerkDuration);
        if (t < 0.36) {
          // Crisp hook-set pull upward while rod ALWAYS stays angled forward over water!
          const p = 1 - Math.pow(1 - (t / 0.36), 3);
          targetTorsoPitch = THREE.MathUtils.lerp(-0.08, -0.26, p);
          targetHeadPitch = -0.10;
          lLegX = -0.28; rLegX = 0.30;
          lArmX = THREE.MathUtils.lerp(-1.22, -1.68, p);
          rArmX = THREE.MathUtils.lerp(-1.22, -1.68, p);
          lArmY = 0; rArmY = 0; lArmZ = 0.68; rArmZ = -0.68;
          this.rodGroup.position.set(0.12, THREE.MathUtils.lerp(0.04, 0.14, p), THREE.MathUtils.lerp(0.28, 0.22, p));
          this.rodGroup.rotation.set(THREE.MathUtils.lerp(1.02, 0.56, p), -0.14, -0.08);
          targetMidBend = 0.28 * p;
          targetTipBend = 0.52 * p;
        } else {
          // Smooth settle into braced tension
          const p2 = (t - 0.36) / 0.64;
          const ease2 = 1 - Math.pow(1 - p2, 2);
          targetTorsoPitch = THREE.MathUtils.lerp(-0.26, -0.20, ease2);
          targetHeadPitch = -0.06;
          lLegX = -0.28; rLegX = 0.30;
          lArmX = THREE.MathUtils.lerp(-1.68, -1.34, ease2);
          rArmX = THREE.MathUtils.lerp(-1.68, -1.34, ease2);
          lArmY = 0; rArmY = 0; lArmZ = 0.70; rArmZ = -0.70;
          this.rodGroup.position.set(0.10, THREE.MathUtils.lerp(0.14, 0.06, ease2), THREE.MathUtils.lerp(0.22, 0.26, ease2));
          this.rodGroup.rotation.set(THREE.MathUtils.lerp(0.56, 0.86, ease2), -0.10, -0.06);
          targetMidBend = THREE.MathUtils.lerp(0.28, 0.22, ease2);
          targetTipBend = THREE.MathUtils.lerp(0.52, 0.42, ease2);
        }
        if (this.jerkTimer >= this.jerkDuration) {
          this.isJerkingAnim = false;
          if (this.isFinalJerk === 'land') {
            this.isReelingTension = false;
          }
          if (this.onJerkComplete) {
            this.onJerkComplete();
            this.onJerkComplete = null;
          }
        }
      } else if (this.isFishingStruggling || this.isReelingTension) {
        const isFrenzy = (this.struggleTension === 'FRENZY');
        const heavyBoost = this.isHeavyStruggle ? 1.28 : 1.0;
        const tension01 = Math.max(isFrenzy ? 0.68 : 0.32, this.rodTensionAmount || 0);
        if (this.reelPullTimer > 0) {
          this.reelPullTimer = Math.max(0, this.reelPullTimer - delta);
        }
        const pullWave = this.reelPullTimer > 0 ? Math.sin((this.reelPullTimer / 0.24) * Math.PI) : 0;
        const swayFreq = isFrenzy ? 13.5 : 6.0;
        const swayAmp = (isFrenzy ? 0.065 : 0.032) * heavyBoost;
        const sideFight = Math.sin(this.idleTime * (isFrenzy ? 8.2 : 3.4)) * (isFrenzy ? 0.18 : 0.07) * heavyBoost;

        // Lean back dramatically to brace against the fish, while rod bends FORWARD toward water!
        targetTorsoPitch = -0.22 - tension01 * 0.16 - pullWave * 0.14 + Math.sin(this.idleTime * swayFreq) * swayAmp;
        targetTorsoYaw = sideFight * 0.65;
        targetHeadPitch = -0.04 - pullWave * 0.05;
        lArmX = -1.32 - pullWave * 0.22 + Math.sin(this.idleTime * swayFreq) * 0.05;
        rArmX = -1.32 - pullWave * 0.22 + (this.isActivelyReeling ? Math.sin(this.idleTime * 22.0) * 0.14 : 0);
        lArmY = 0; rArmY = 0; lArmZ = 0.70; rArmZ = -0.70;
        lLegX = -0.34; rLegX = 0.36;
        wingFlap = Math.sin(this.idleTime * 10.5) * 0.24 * heavyBoost;

        this.rodGroup.position.set(0.10 + sideFight * 0.08, 0.06 + pullWave * 0.07, 0.25 - pullWave * 0.04);
        this.rodGroup.rotation.set(
          (isFrenzy ? 0.86 : 0.76) - pullWave * 0.20 + Math.sin(this.idleTime * swayFreq) * (isFrenzy ? 0.07 : 0.03),
          -0.08 + sideFight * 0.55,
          -0.06 + sideFight * 0.7
        );

        // Parabolic 3-segment rod bend — bends deeply toward the water under heavy tension!
        targetMidBend = 0.18 + tension01 * 0.36 * heavyBoost + pullWave * 0.12 + Math.sin(this.idleTime * swayFreq) * (isFrenzy ? 0.08 : 0.03);
        targetTipBend = 0.32 + tension01 * 0.56 * heavyBoost + pullWave * 0.18 + Math.sin(this.idleTime * swayFreq * 1.25) * (isFrenzy ? 0.14 : 0.05);
        targetTipSide = sideFight * 1.35;

        // Spin reel crank visually when actively reeling!
        if (this.rodReelCrank) {
          const crankSpeed = this.isActivelyReeling ? 22.0 : (pullWave > 0 ? 18.0 : (isFrenzy ? -10.0 : 2.5));
          this.rodReelCrank.rotation.x += delta * crankSpeed;
        }
      } else {
        // Relaxed Two-Handed Fishing Hold (clearly pointing forward over water!)
        targetTorsoPitch = 0.06;
        targetHeadPitch = 0.10;
        lArmX = -1.22; lArmY = 0; lArmZ = 0.72;
        rArmX = -1.22; rArmY = 0; rArmZ = -0.72;
        this.rodGroup.position.set(0.08, 0.04, 0.28);
        this.rodGroup.rotation.set(1.02 + Math.sin(this.idleTime * 2.2) * 0.025, -0.10, -0.06);
        targetMidBend = 0.06 + Math.sin(this.idleTime * 2.2) * 0.015;
        targetTipBend = 0.10 + Math.sin(this.idleTime * 2.2) * 0.025;
      }

      // Apply smooth parabolic flex to mid & tip segments!
      if (this.rodMidPivot) {
        this.rodMidPivot.rotation.x = THREE.MathUtils.lerp(this.rodMidPivot.rotation.x, targetMidBend, 0.28);
        this.rodMidPivot.rotation.z = THREE.MathUtils.lerp(this.rodMidPivot.rotation.z, targetTipSide * 0.45, 0.24);
      }
      if (this.rodTipPivot) {
        this.rodTipPivot.rotation.x = THREE.MathUtils.lerp(this.rodTipPivot.rotation.x, targetTipBend, 0.30);
        this.rodTipPivot.rotation.z = THREE.MathUtils.lerp(this.rodTipPivot.rotation.z, targetTipSide, 0.26);
      }
    }

    // Hide ground shadow blob while perched on an elevated chair/sofa/stool (prevents dark disc floating on cushion!)
    const isGroundSit = (this.sitType === 'ground' || this.sitStyle === 'cross_legged' || (this.sitY !== undefined && this.sitY < 0.25));
    if (this.shadowMesh) {
      const elevatedSit = this.isSitting && !isGroundSit;
      this.shadowMesh.visible = !elevatedSit;
    }

    // Apply smooth skeletal interpolation
    const lerpRate = (this.isCastingAnim || this.isJerkingAnim) ? 0.45 : 0.22;
    this.modelGroup.position.y = THREE.MathUtils.lerp(this.modelGroup.position.y, targetModelY, lerpRate);
    this.modelGroup.rotation.z = THREE.MathUtils.lerp(this.modelGroup.rotation.z, targetModelRoll, lerpRate);
    if (!this.externalPitchControl) {
      this.modelGroup.rotation.x = THREE.MathUtils.lerp(this.modelGroup.rotation.x, 0, lerpRate);
    }
    if (this.nameTagSprite) {
      const targetTagY = this.isSitting ? (isGroundSit ? 1.20 : 1.28) : 1.48;
      this.nameTagSprite.position.y = THREE.MathUtils.lerp(this.nameTagSprite.position.y, targetTagY, lerpRate);
    }

    if (this.torsoGroup) {
      this.torsoGroup.rotation.x = THREE.MathUtils.lerp(this.torsoGroup.rotation.x, targetTorsoPitch, lerpRate);
      this.torsoGroup.rotation.y = THREE.MathUtils.lerp(this.torsoGroup.rotation.y, targetTorsoYaw, lerpRate);
    }
    if (this.headGroup) {
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, targetHeadPitch, lerpRate);
      this.headGroup.rotation.z = THREE.MathUtils.lerp(this.headGroup.rotation.z, targetHeadRoll, lerpRate);
    }
    if (this.leftArmPivot && this.rightArmPivot) {
      const targetArmZ = (this.isSitting && (this.isTyping || this.isAtDesk)) ? 0.09 : 0.02;
      this.leftArmPivot.position.z = THREE.MathUtils.lerp(this.leftArmPivot.position.z, targetArmZ, lerpRate);
      this.rightArmPivot.position.z = THREE.MathUtils.lerp(this.rightArmPivot.position.z, targetArmZ, lerpRate);
      this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.leftArmPivot.rotation.x, lArmX, lerpRate);
      this.leftArmPivot.rotation.y = THREE.MathUtils.lerp(this.leftArmPivot.rotation.y, lArmY, lerpRate);
      this.leftArmPivot.rotation.z = THREE.MathUtils.lerp(this.leftArmPivot.rotation.z, lArmZ, lerpRate);
      this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.rightArmPivot.rotation.x, rArmX, lerpRate);
      this.rightArmPivot.rotation.y = THREE.MathUtils.lerp(this.rightArmPivot.rotation.y, rArmY, lerpRate);
      this.rightArmPivot.rotation.z = THREE.MathUtils.lerp(this.rightArmPivot.rotation.z, rArmZ, lerpRate);
    }
    if (this.leftLegPivot && this.rightLegPivot) {
      this.leftLegPivot.rotation.x = THREE.MathUtils.lerp(this.leftLegPivot.rotation.x, lLegX, lerpRate);
      this.leftLegPivot.rotation.z = THREE.MathUtils.lerp(this.leftLegPivot.rotation.z, lLegZ, lerpRate);
      this.rightLegPivot.rotation.x = THREE.MathUtils.lerp(this.rightLegPivot.rotation.x, rLegX, lerpRate);
      this.rightLegPivot.rotation.z = THREE.MathUtils.lerp(this.rightLegPivot.rotation.z, rLegZ, lerpRate);
    }
    if (this.leftWingPivot && this.rightWingPivot) {
      this.leftWingPivot.rotation.y = THREE.MathUtils.lerp(this.leftWingPivot.rotation.y, wingFlap, 0.25);
      this.rightWingPivot.rotation.y = THREE.MathUtils.lerp(this.rightWingPivot.rotation.y, -wingFlap, 0.25);
    }
    if (this.tailPivot) {
      this.tailPivot.rotation.y = THREE.MathUtils.lerp(this.tailPivot.rotation.y, tailWag, 0.25);
    }
    if (this.earPivotL && this.earPivotR) {
      this.earPivotL.rotation.x = THREE.MathUtils.lerp(this.earPivotL.rotation.x, earBounce, 0.22);
      this.earPivotR.rotation.x = THREE.MathUtils.lerp(this.earPivotR.rotation.x, earBounce, 0.22);
    }

    // 7. Held 3D Fish Animation
    if (this.caughtFishGroup) {
      if (this.caughtFishTimer > 0) {
        this.caughtFishTimer -= delta;
        this.caughtFishGroup.position.y = 1.62 + Math.sin(this.idleTime * 7.5) * 0.06;
        this.caughtFishGroup.rotation.y = Math.sin(this.idleTime * 3.5) * 0.22;
        if (this.caughtFishTail) {
          this.caughtFishTail.rotation.y = Math.sin(this.idleTime * 26) * 0.5;
        }
        if (this.sparklePoints) {
          this.sparklePoints.rotation.y += delta * 2.2;
        }
        if (this.caughtFishTimer < 0.4) {
          const s = Math.max(0.01, this.caughtFishTimer / 0.4);
          this.caughtFishGroup.scale.setScalar(s);
        }
      } else {
        this._disposeObject3D(this.caughtFishGroup);
        this.modelGroup.remove(this.caughtFishGroup);
        this.caughtFishGroup = null;
        this.caughtFishTail = null;
        this.sparklePoints = null;
      }
    }
  }

  destroy() {
    if (this.caughtFishGroup && this.modelGroup) {
      this._disposeObject3D(this.caughtFishGroup);
      this.modelGroup.remove(this.caughtFishGroup);
      this.caughtFishGroup = null;
    }
    if (this.rodGroup) {
      this._disposeObject3D(this.rodGroup);
      if (this.rodGroup.parent) this.rodGroup.parent.remove(this.rodGroup);
      this.rodGroup = null;
    }
    ['nameTagTexture', 'bubbleTexture', 'focusTexture', 'voiceTexture'].forEach((k) => {
      if (this[k] && typeof this[k].dispose === 'function') {
        this[k].dispose();
        this[k] = null;
      }
    });
    if (this.group) {
      this._disposeObject3D(this.group);
      if (this.group.parent) {
        this.group.parent.remove(this.group);
      }
    }
  }
}
