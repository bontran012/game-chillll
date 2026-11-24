// =========================================================================
// 100% HUMAN 3D STUDENT CHARACTER (Sinh Viên Đại Học Chuẩn Người 3D)
// Featuring Anatomical Knees (Sitting & Walking), High-Res Anime Face,
// Dynamic Blinking, Stylish Hair, and University Outfits
// =========================================================================

import * as THREE from '/three/build/three.module.js';

export class CozyCharacter {
  constructor(options = {}) {
    this.id = options.id || 'player';
    this.name = options.name || 'Bạn nhỏ';
    this.isSelf = options.isSelf || false;

    // Customization & Appearance (Human Anime Student)
    this.color = options.color || '#2b5c8f'; // Primary shirt/outfit color
    this.accessory = options.accessory || 'none'; // Default is 'none' (Natural Human)
    this.skinColor = options.skinColor || '#ffeedd'; // Glowing peachy anime porcelain skin
    this.hairStyle = options.hairStyle || 'short_part'; // 'short_part', 'korean_layer', 'bob_cut', 'ponytail', 'curly'
    this.hairColor = options.hairColor || '#2c2420'; // Natural dark brown/black hair
    this.outfitType = options.outfitType || 'student_uniform'; // 'student_uniform', 'cozy_hoodie', 'casual_shirt', 'varsity_jacket'
    this.outfitColor = options.outfitColor || this.color || '#2b5c8f';
    this.pantsColor = options.pantsColor || '#2c3e50'; // Denim / navy pants
    this.shoeColor = options.shoeColor || '#ffffff'; // White sneakers

    this.group = new THREE.Group();
    this.group.position.set(options.x || 0, options.y || 0, options.z || 0);
    this.group.rotation.y = options.rotation || 0;

    // Movement & Physics
    this.targetPos = new THREE.Vector3(options.x || 0, options.y || 0, options.z || 0);
    this.targetRot = options.rotation || 0;
    this.isMoving = false;
    this.isSitting = false;
    this.isTyping = false;
    this.isAtDesk = false;
    this.isJumping = false;
    this.jumpVelocity = 0;
    this.gravity = -24;
    this.walkAnimTime = Math.random() * 10;
    this.blinkTimer = 2.5 + Math.random() * 3;
    this.isBlinking = false;

    // Shared Materials
    this.skinMat = new THREE.MeshToonMaterial({ color: new THREE.Color(this.skinColor), roughness: 0.5 });
    this.hairMat = new THREE.MeshToonMaterial({ color: new THREE.Color(this.hairColor), roughness: 0.6 });
    this.outfitMat = new THREE.MeshToonMaterial({ color: new THREE.Color(this.outfitColor), roughness: 0.5 });
    this.pantsMat = new THREE.MeshToonMaterial({ color: new THREE.Color(this.pantsColor), roughness: 0.65 });
    this.shoeMat = new THREE.MeshToonMaterial({ color: new THREE.Color(this.shoeColor), roughness: 0.4 });
    this.whiteMat = new THREE.MeshToonMaterial({ color: 0xffffff, roughness: 0.35 });
    this.darkMat = new THREE.MeshBasicMaterial({ color: 0x222222 });

    // Build the 3D model
    this.buildMesh();
    this.buildNameTag();
    this.buildChatBubble();
    this.buildFocusIndicator();
  }

  buildMesh() {
    this.modelGroup = new THREE.Group();
    this.group.add(this.modelGroup);

    // ----------------------------------------------------
    // 1. PELVIS & LEGS WITH ARTICULATED KNEE JOINTS
    // ----------------------------------------------------
    this.pelvisGroup = new THREE.Group();
    this.pelvisGroup.position.set(0, 0.54, 0);
    this.modelGroup.add(this.pelvisGroup);

    // Human Hips & Waistband
    const pelvisGeo = new THREE.CylinderGeometry(0.155, 0.14, 0.14, 16);
    this.pelvisMesh = new THREE.Mesh(pelvisGeo, this.pantsMat);
    this.pelvisMesh.castShadow = true;
    this.pelvisGroup.add(this.pelvisMesh);

    // --- LEFT LEG (Thigh -> Knee -> Calf -> Sneaker) ---
    this.leftThigh = new THREE.Group();
    this.leftThigh.position.set(-0.092, 0.47, 0);
    this.modelGroup.add(this.leftThigh);
    this.leftLeg = this.leftThigh; // Alias

    const thighGeo = new THREE.CylinderGeometry(0.054, 0.046, 0.22, 12);
    thighGeo.translate(0, -0.11, 0);
    this.leftThighMesh = new THREE.Mesh(thighGeo, this.pantsMat);
    this.leftThighMesh.castShadow = true;
    this.leftThigh.add(this.leftThighMesh);

    // Left Knee & Calf
    this.leftCalf = new THREE.Group();
    this.leftCalf.position.set(0, -0.22, 0);
    this.leftThigh.add(this.leftCalf);

    const kneeGeo = new THREE.SphereGeometry(0.046, 10, 8);
    const lKnee = new THREE.Mesh(kneeGeo, this.pantsMat);
    this.leftCalf.add(lKnee);

    const calfGeo = new THREE.CylinderGeometry(0.046, 0.040, 0.21, 12);
    calfGeo.translate(0, -0.105, 0);
    this.leftCalfMesh = new THREE.Mesh(calfGeo, this.pantsMat);
    this.leftCalfMesh.castShadow = true;
    this.leftCalf.add(this.leftCalfMesh);

    // Left Sneaker
    this.leftFoot = this.createHumanSneaker();
    this.leftFoot.position.set(0, -0.21, 0.035);
    this.leftCalf.add(this.leftFoot);

    // --- RIGHT LEG (Thigh -> Knee -> Calf -> Sneaker) ---
    this.rightThigh = new THREE.Group();
    this.rightThigh.position.set(0.092, 0.47, 0);
    this.modelGroup.add(this.rightThigh);
    this.rightLeg = this.rightThigh; // Alias

    this.rightThighMesh = new THREE.Mesh(thighGeo, this.pantsMat);
    this.rightThighMesh.castShadow = true;
    this.rightThigh.add(this.rightThighMesh);

    this.rightCalf = new THREE.Group();
    this.rightCalf.position.set(0, -0.22, 0);
    this.rightThigh.add(this.rightCalf);

    const rKnee = new THREE.Mesh(kneeGeo, this.pantsMat);
    this.rightCalf.add(rKnee);

    this.rightCalfMesh = new THREE.Mesh(calfGeo, this.pantsMat);
    this.rightCalfMesh.castShadow = true;
    this.rightCalf.add(this.rightCalfMesh);

    // Right Sneaker
    this.rightFoot = this.createHumanSneaker();
    this.rightFoot.position.set(0, -0.21, 0.035);
    this.rightCalf.add(this.rightFoot);

    // ----------------------------------------------------
    // 2. TORSO & OUTFIT (Ngực, Eo, Trang Phục Sinh Viên)
    // ----------------------------------------------------
    this.torsoGroup = new THREE.Group();
    this.torsoGroup.position.set(0, 0.60, 0);
    this.modelGroup.add(this.torsoGroup);

    this.buildOutfit();

    // ----------------------------------------------------
    // 3. HUMAN ARMS & HANDS (Vai, Cánh Tay, Bàn Tay Người)
    // ----------------------------------------------------
    // Left Arm
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.21, 0.88, 0);
    this.modelGroup.add(this.leftArm);

    const sleeveGeo = new THREE.CylinderGeometry(0.050, 0.044, 0.20, 10);
    sleeveGeo.translate(0, -0.10, 0);
    this.leftSleeve = new THREE.Mesh(sleeveGeo, this.outfitMat);
    this.leftSleeve.castShadow = true;
    this.leftArm.add(this.leftSleeve);

    const forearmGeo = new THREE.CylinderGeometry(0.040, 0.036, 0.16, 10);
    forearmGeo.translate(0, -0.24, 0);
    this.leftForearm = new THREE.Mesh(forearmGeo, this.skinMat);
    this.leftForearm.castShadow = true;
    this.leftArm.add(this.leftForearm);

    this.leftHand = this.createHumanHand(true);
    this.leftHand.position.set(0, -0.33, 0.01);
    this.leftArm.add(this.leftHand);

    // Right Arm
    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.21, 0.88, 0);
    this.modelGroup.add(this.rightArm);

    this.rightSleeve = new THREE.Mesh(sleeveGeo, this.outfitMat);
    this.rightSleeve.castShadow = true;
    this.rightArm.add(this.rightSleeve);

    this.rightForearm = new THREE.Mesh(forearmGeo, this.skinMat);
    this.rightForearm.castShadow = true;
    this.rightArm.add(this.rightForearm);

    this.rightHand = this.createHumanHand(false);
    this.rightHand.position.set(0, -0.33, 0.01);
    this.rightArm.add(this.rightHand);

    // ----------------------------------------------------
    // 4. HUMAN HEAD, EARS & GORGEOUS ANIME FACE
    // ----------------------------------------------------
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.96, 0);
    this.modelGroup.add(this.headGroup);

    // Slender Human Neck
    const neckGeo = new THREE.CylinderGeometry(0.055, 0.062, 0.10, 12);
    const neckMesh = new THREE.Mesh(neckGeo, this.skinMat);
    neckMesh.position.set(0, 0.05, 0);
    this.headGroup.add(neckMesh);

    // Sculpted Anime Head Cranium
    const headGeo = new THREE.SphereGeometry(0.185, 24, 20);
    headGeo.scale(1.0, 1.05, 0.96);
    this.headMesh = new THREE.Mesh(headGeo, this.skinMat);
    this.headMesh.position.set(0, 0.22, 0);
    this.headMesh.castShadow = true;
    this.headGroup.add(this.headMesh);

    // Soft Cute Jawline / Chin Contour
    const chinGeo = new THREE.CylinderGeometry(0.135, 0.075, 0.10, 14);
    const chinMesh = new THREE.Mesh(chinGeo, this.skinMat);
    chinMesh.position.set(0, 0.12, 0.02);
    this.headGroup.add(chinMesh);

    // --- REALISTIC HUMAN EARS (Tai Người Hai Bên) ---
    const earGeo = new THREE.SphereGeometry(0.036, 10, 8);
    earGeo.scale(0.40, 1.25, 0.85);

    const leftEar = new THREE.Mesh(earGeo, this.skinMat);
    leftEar.position.set(-0.182, 0.21, 0.01);
    leftEar.rotation.set(0, -0.15, 0.1);
    this.headGroup.add(leftEar);

    const rightEar = new THREE.Mesh(earGeo, this.skinMat);
    rightEar.position.set(0.182, 0.21, 0.01);
    rightEar.rotation.set(0, 0.15, -0.1);
    this.headGroup.add(rightEar);

    // --- HIGH-RES ANIME FACE CANVAS (Gorgeous Eyes, Blush, Smile) ---
    this.buildAnimeFace();

    // --- STYLISH HUMAN HAIRSTYLE (Framing Face Without Blocking Eyes) ---
    this.buildHairstyle();

    // --- ACCESSORIES (Default is 'none') ---
    this.buildAccessory();

    // Ground Shadow Blob
    const shadowGeo = new THREE.CircleGeometry(0.35, 16);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x111e18,
      transparent: true,
      opacity: 0.28,
      depthWrite: false
    });
    this.shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.y = 0.02;
    this.group.add(this.shadowMesh);
  }

  // ----------------------------------------------------
  // GORGEOUS HIGH-RES ANIME FACE (Canvas Texture)
  // ----------------------------------------------------
  buildAnimeFace() {
    this.faceCanvas = document.createElement('canvas');
    this.faceCanvas.width = 512;
    this.faceCanvas.height = 512;
    this.faceTexture = new THREE.CanvasTexture(this.faceCanvas);
    this.faceTexture.flipY = true; // Natural Three.js mapping: Canvas Y=0 maps to top of face (V=1)
    this.faceTexture.generateMipmaps = true;
    this.faceTexture.minFilter = THREE.LinearMipmapLinearFilter;

    this.drawFaceTexture(false);

    // Curved cylinder segment that wraps smoothly around the front of the head (+Z forward)
    const faceGeo = new THREE.CylinderGeometry(0.188, 0.176, 0.24, 20, 1, true, -Math.PI * 0.35, Math.PI * 0.70);

    const faceMat = new THREE.MeshBasicMaterial({
      map: this.faceTexture,
      transparent: true,
      depthWrite: false
    });
    this.faceMesh = new THREE.Mesh(faceGeo, faceMat);
    this.faceMesh.position.set(0, 0.22, 0);
    this.headGroup.add(this.faceMesh);
  }

  drawFaceTexture(isBlinking = false) {
    if (!this.faceCanvas) return;
    const ctx = this.faceCanvas.getContext('2d');
    ctx.clearRect(0, 0, 512, 512);

    // 1. Soft Peachy-Pink Gradient Blush on Cheeks
    const drawBlush = (cx, cy) => {
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 42);
      grad.addColorStop(0, 'rgba(255, 120, 140, 0.50)');
      grad.addColorStop(0.65, 'rgba(255, 150, 170, 0.20)');
      grad.addColorStop(1, 'rgba(255, 150, 170, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, 42, 0, Math.PI * 2);
      ctx.fill();

      // Delicate anime blush stripes (///)
      ctx.strokeStyle = 'rgba(255, 80, 110, 0.60)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 13 - 9, cy - 7);
        ctx.lineTo(cx + i * 13 + 9, cy + 7);
        ctx.stroke();
      }
    };
    drawBlush(115, 290);
    drawBlush(397, 290);

    // 2. Eyebrows (Natural elegant anime arch cleanly on the upper forehead)
    const browColor = this.hairColor || '#2c2420';
    ctx.strokeStyle = browColor;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';

    // Left Eyebrow
    ctx.beginPath();
    ctx.moveTo(110, 142);
    ctx.quadraticCurveTo(152, 120, 195, 136);
    ctx.stroke();

    // Right Eyebrow
    ctx.beginPath();
    ctx.moveTo(402, 142);
    ctx.quadraticCurveTo(360, 120, 317, 136);
    ctx.stroke();

    // 3. Cute Subtle Nose Tip
    ctx.fillStyle = 'rgba(190, 100, 90, 0.40)';
    ctx.beginPath();
    ctx.ellipse(256, 305, 5, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4. Sweet Anime Smiling Mouth
    ctx.strokeStyle = '#a6384a';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(228, 362);
    ctx.quadraticCurveTo(256, 384, 284, 362);
    ctx.stroke();

    // Soft lip glow below smile
    ctx.fillStyle = 'rgba(255, 120, 140, 0.30)';
    ctx.beginPath();
    ctx.ellipse(256, 375, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 5. Expressive Anime Eyes (or Blinking Eyes)
    if (isBlinking) {
      // Cute happy anime blinking eyes ^_^
      ctx.strokeStyle = '#18141d';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';

      ctx.beginPath();
      ctx.arc(145, 230, 32, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(367, 230, 32, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else {
      const drawEye = (cx, cy, isLeft) => {
        const eyeW = 46;
        const eyeH = 60;

        ctx.save();
        // Eye White (Sclera)
        ctx.beginPath();
        ctx.ellipse(cx, cy, eyeW, eyeH, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();

        // Upper soft eyelid shadow
        ctx.fillStyle = 'rgba(215, 222, 235, 0.50)';
        ctx.beginPath();
        ctx.ellipse(cx, cy - 18, eyeW * 0.95, eyeH * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();

        // Beautiful Gradient Anime Iris
        const irisW = eyeW * 0.88;
        const irisH = eyeH * 0.92;
        const irisGrad = ctx.createLinearGradient(cx, cy - irisH, cx, cy + irisH);
        irisGrad.addColorStop(0, '#15141e');       // Deep dark top
        irisGrad.addColorStop(0.40, '#2e2632');    // Rich chocolate / violet
        irisGrad.addColorStop(0.80, '#8c4e5e');    // Warm glowing anime iris bottom
        irisGrad.addColorStop(1, '#be7486');

        ctx.beginPath();
        ctx.ellipse(cx, cy + 2, irisW, irisH, 0, 0, Math.PI * 2);
        ctx.fillStyle = irisGrad;
        ctx.fill();

        // Deep Centered Pupil
        ctx.beginPath();
        ctx.ellipse(cx, cy + 4, irisW * 0.52, irisH * 0.58, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#0c0a10';
        ctx.fill();

        // Inner glowing anime crescent ring
        ctx.strokeStyle = 'rgba(255, 175, 190, 0.60)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 8, irisW * 0.65, irisH * 0.45, 0, Math.PI * 0.2, Math.PI * 0.8);
        ctx.stroke();

        // Specular Highlights (Sparkles)
        // Primary big glossy highlight
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(cx - 13, cy - 15, 13, 17, -0.25, 0, Math.PI * 2);
        ctx.fill();

        // Secondary small highlight
        ctx.beginPath();
        ctx.arc(cx + 15, cy + 17, 7, 0, Math.PI * 2);
        ctx.fill();

        // Tiny twinkle dot
        ctx.beginPath();
        ctx.arc(cx - 7, cy + 22, 3.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // Elegant Anime Eyelashes
        ctx.strokeStyle = '#18141d';
        ctx.lineWidth = 7.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        const flip = isLeft ? 1 : -1;
        ctx.moveTo(cx - 46 * flip, cy - 8);
        ctx.quadraticCurveTo(cx - 10 * flip, cy - 62, cx + 50 * flip, cy - 12);
        ctx.stroke();

        // Outer corner flick
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx + 40 * flip, cy - 18);
        ctx.lineTo(cx + 56 * flip, cy - 28);
        ctx.stroke();

        // Lower eyelid subtle line
        ctx.strokeStyle = 'rgba(40, 30, 40, 0.35)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy + 18, 36, Math.PI * 0.25, Math.PI * 0.75);
        ctx.stroke();
      };

      drawEye(145, 230, true);
      drawEye(367, 230, false);
    }

    if (this.faceTexture) {
      this.faceTexture.needsUpdate = true;
    }
  }

  // Create Stylized Human Hand with Palm and Defined Thumb
  createHumanHand(isLeft = true) {
    const handGroup = new THREE.Group();

    // Palm
    const palmGeo = new THREE.BoxGeometry(0.062, 0.070, 0.042);
    const palm = new THREE.Mesh(palmGeo, this.skinMat);
    palm.castShadow = true;
    handGroup.add(palm);

    // Thumb
    const thumbGeo = new THREE.BoxGeometry(0.024, 0.032, 0.028);
    const thumb = new THREE.Mesh(thumbGeo, this.skinMat);
    thumb.position.set(isLeft ? 0.036 : -0.036, -0.01, 0.016);
    thumb.rotation.z = isLeft ? -0.3 : 0.3;
    handGroup.add(thumb);

    return handGroup;
  }

  // Create Modern Student Sneaker
  createHumanSneaker() {
    const sneakerGroup = new THREE.Group();

    // White Rubber Sole
    const soleGeo = new THREE.BoxGeometry(0.105, 0.032, 0.21);
    const soleMesh = new THREE.Mesh(soleGeo, this.whiteMat);
    soleMesh.position.y = 0.016;
    soleMesh.castShadow = true;
    sneakerGroup.add(soleMesh);

    // Shoe Body
    const shoeGeo = new THREE.BoxGeometry(0.100, 0.060, 0.19);
    const shoeMesh = new THREE.Mesh(shoeGeo, this.shoeMat);
    shoeMesh.position.set(0, 0.055, -0.01);
    shoeMesh.castShadow = true;
    sneakerGroup.add(shoeMesh);

    // Curved Toe Cap
    const toeGeo = new THREE.SphereGeometry(0.050, 10, 8);
    toeGeo.scale(1.0, 0.6, 1.1);
    const toeMesh = new THREE.Mesh(toeGeo, this.whiteMat);
    toeMesh.position.set(0, 0.042, 0.065);
    sneakerGroup.add(toeMesh);

    return sneakerGroup;
  }

  // Build Real Student Outfits (Áo Thun DTU Polo, Hoodie, Sơ Mi, Bomber)
  buildOutfit() {
    if (this.outfitMeshGroup) {
      this.torsoGroup.remove(this.outfitMeshGroup);
    }
    this.outfitMeshGroup = new THREE.Group();
    this.torsoGroup.add(this.outfitMeshGroup);

    // Chest & Waist Body with Natural Human Proportions
    const chestGeo = new THREE.CylinderGeometry(0.165, 0.148, 0.32, 16);
    chestGeo.translate(0, 0.16, 0);
    this.chestMesh = new THREE.Mesh(chestGeo, this.outfitMat);
    this.chestMesh.castShadow = true;
    this.outfitMeshGroup.add(this.chestMesh);

    switch (this.outfitType) {
      case 'student_uniform': {
        // Áo Polo Đồng Phục Sinh Viên DTU:
        // Cổ áo bẻ Polo màu trắng
        const collarGeo = new THREE.TorusGeometry(0.092, 0.018, 8, 16, Math.PI * 1.5);
        const collar = new THREE.Mesh(collarGeo, this.whiteMat);
        collar.position.set(0, 0.31, 0.025);
        collar.rotation.x = Math.PI / 2.2;
        this.outfitMeshGroup.add(collar);

        // Nẹp nút áo trước ngực màu trắng
        const placketGeo = new THREE.BoxGeometry(0.032, 0.14, 0.015);
        const placket = new THREE.Mesh(placketGeo, this.whiteMat);
        placket.position.set(0, 0.22, 0.155);
        this.outfitMeshGroup.add(placket);

        // Logo / Huy hiệu Đại Học Duy Tân thêu ngực trái (Đỏ đô & Vàng kim)
        const crestGeo = new THREE.BoxGeometry(0.038, 0.045, 0.012);
        const crestMat = new THREE.MeshBasicMaterial({ color: 0x8b0000 });
        const crest = new THREE.Mesh(crestGeo, crestMat);
        crest.position.set(-0.08, 0.21, 0.155);
        this.outfitMeshGroup.add(crest);

        const goldStar = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.015), new THREE.MeshBasicMaterial({ color: 0xf1c40f }));
        goldStar.position.set(-0.08, 0.21, 0.16);
        this.outfitMeshGroup.add(goldStar);
        break;
      }
      case 'cozy_hoodie': {
        // Áo Hoodie Ấm Áp Sinh Viên: Túi Kangaroo trước bụng và mũ hoodie sau lưng
        const pocketGeo = new THREE.BoxGeometry(0.18, 0.11, 0.05);
        const pocket = new THREE.Mesh(pocketGeo, this.outfitMat);
        pocket.position.set(0, 0.10, 0.145);
        pocket.rotation.x = -0.06;
        this.outfitMeshGroup.add(pocket);

        const hoodGeo = new THREE.SphereGeometry(0.12, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6);
        hoodGeo.scale(1.2, 0.7, 0.9);
        const hood = new THREE.Mesh(hoodGeo, this.outfitMat);
        hood.position.set(0, 0.29, -0.09);
        hood.rotation.x = 0.55;
        this.outfitMeshGroup.add(hood);
        break;
      }
      case 'casual_shirt': {
        // Áo Sơ Mi Sinh Viên: Nẹp cúc áo trắng và 3 nút áo
        const placketGeo = new THREE.BoxGeometry(0.024, 0.28, 0.015);
        const placket = new THREE.Mesh(placketGeo, this.whiteMat);
        placket.position.set(0, 0.16, 0.152);
        this.outfitMeshGroup.add(placket);

        for (let i = 0; i < 3; i++) {
          const btnGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.008, 8);
          btnGeo.rotateX(Math.PI / 2);
          const btn = new THREE.Mesh(btnGeo, this.whiteMat);
          btn.position.set(0, 0.07 + i * 0.08, 0.162);
          this.outfitMeshGroup.add(btn);
        }
        break;
      }
      case 'varsity_jacket': {
        // Áo Bomber Bóng Chày: Bo thun ở eo và sọc kéo khóa thể thao
        const hemGeo = new THREE.CylinderGeometry(0.155, 0.155, 0.038, 16);
        const hem = new THREE.Mesh(hemGeo, this.whiteMat);
        hem.position.set(0, 0.02, 0);
        this.outfitMeshGroup.add(hem);

        const zipGeo = new THREE.BoxGeometry(0.014, 0.28, 0.014);
        const zipMat = new THREE.MeshBasicMaterial({ color: 0xdfe6e9 });
        const zip = new THREE.Mesh(zipGeo, zipMat);
        zip.position.set(0, 0.16, 0.152);
        this.outfitMeshGroup.add(zip);
        break;
      }
    }
  }

  // Build Real Human Hairstyles (Tóc Người Trẻ Trung, Gọn Gàng, KHÔNG Che Mắt)
  buildHairstyle() {
    if (this.hairMeshGroup) {
      this.headGroup.remove(this.hairMeshGroup);
    }
    this.hairMeshGroup = new THREE.Group();
    this.hairMeshGroup.position.set(0, 0.22, 0);
    this.headGroup.add(this.hairMeshGroup);

    // Common Back & Sides Hair (Covers ONLY the rear hemisphere Z <= 0 down to neck, leaving front face 100% open)
    const backHairGeo = new THREE.SphereGeometry(0.196, 20, 16, Math.PI, Math.PI, 0, Math.PI * 0.70);
    const backHair = new THREE.Mesh(backHairGeo, this.hairMat);
    backHair.position.set(0, 0.02, -0.01);
    this.hairMeshGroup.add(backHair);

    // Upper Cranium Cap (Ends cleanly above forehead so forehead & eyes are 100% visible)
    const skullCapGeo = new THREE.SphereGeometry(0.196, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.35);
    const skullCap = new THREE.Mesh(skullCapGeo, this.hairMat);
    skullCap.position.set(0, 0.02, -0.01);
    this.hairMeshGroup.add(skullCap);

    // Sideburns in front of ears
    const sbGeo = new THREE.BoxGeometry(0.020, 0.09, 0.035);
    const sbL = new THREE.Mesh(sbGeo, this.hairMat);
    sbL.position.set(-0.180, -0.01, 0.03);
    this.hairMeshGroup.add(sbL);

    const sbR = new THREE.Mesh(sbGeo, this.hairMat);
    sbR.position.set(0.180, -0.01, 0.03);
    this.hairMeshGroup.add(sbR);

    switch (this.hairStyle) {
      case 'short_part': {
        // Tóc Rẽ Ngôi 7/3 Hàn Quốc / Nam Sinh DTU: Mái cong bồng bềnh sang 2 bên trên trán
        const b1 = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.11, 5), this.hairMat);
        b1.rotateZ(1.15);
        b1.rotateX(-0.15);
        b1.position.set(-0.060, 0.14, 0.13);
        this.hairMeshGroup.add(b1);

        const b2 = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.09, 5), this.hairMat);
        b2.rotateZ(-1.20);
        b2.rotateX(-0.12);
        b2.position.set(0.070, 0.14, 0.125);
        this.hairMeshGroup.add(b2);
        break;
      }
      case 'korean_layer': {
        // Tóc Tỉa Layer Bồng Bềnh Hàn Quốc
        const angles = [-0.65, -0.35, -0.05, 0.25, 0.55];
        angles.forEach((ang, idx) => {
          const spikeGeo = new THREE.ConeGeometry(0.044, 0.12, 4);
          spikeGeo.rotateZ(ang * 0.65);
          spikeGeo.rotateX(-0.30);
          const spike = new THREE.Mesh(spikeGeo, this.hairMat);
          spike.position.set(Math.sin(ang) * 0.11, 0.13 - Math.abs(ang) * 0.02, 0.135 + (idx % 2) * 0.02);
          this.hairMeshGroup.add(spike);
        });
        break;
      }
      case 'bob_cut': {
        // Tóc Bob Nữ Sinh Ngang Cằm Mềm Mại
        const flapGeo = new THREE.CylinderGeometry(0.192, 0.21, 0.20, 16, 1, true, -Math.PI * 0.35, Math.PI * 0.70);
        const flap = new THREE.Mesh(flapGeo, this.hairMat);
        flap.position.set(0, -0.04, 0);
        this.hairMeshGroup.add(flap);

        // Mái ngang uốn nhẹ trên chân mày
        const bang = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.030), this.hairMat);
        bang.position.set(0, 0.115, 0.155);
        this.hairMeshGroup.add(bang);
        break;
      }
      case 'ponytail': {
        // Tóc Cột Đuôi Ngựa Năng Động
        const tie = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.014, 6, 12), new THREE.MeshToonMaterial({ color: 0xff6b81 }));
        tie.position.set(0, 0.12, -0.18);
        this.hairMeshGroup.add(tie);

        const tailGeo = new THREE.CylinderGeometry(0.038, 0.060, 0.26, 10);
        tailGeo.translate(0, -0.13, 0);
        const tail = new THREE.Mesh(tailGeo, this.hairMat);
        tail.position.set(0, 0.12, -0.19);
        tail.rotation.x = -0.38;
        this.hairMeshGroup.add(tail);
        break;
      }
      case 'curly': {
        // Tóc Xoăn Lãng Tử
        for (let i = 0; i < 7; i++) {
          const curl = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), this.hairMat);
          const ang = (i / 7) * Math.PI * 2;
          curl.position.set(Math.cos(ang) * 0.14, 0.12 + (i % 2) * 0.03, Math.sin(ang) * 0.13);
          this.hairMeshGroup.add(curl);
        }
        break;
      }
    }
  }

  // ----------------------------------------------------
  // ACCESSORIES (Default is 'none' - Pure Human Student!)
  // ----------------------------------------------------
  buildAccessory() {
    if (this.accessoryGroup) {
      this.headGroup.remove(this.accessoryGroup);
    }

    // Default 'none': NO ACCESSORIES! Absolutely NO animal ears, NO plants on head!
    if (!this.accessory || this.accessory === 'none') {
      this.accessoryGroup = null;
      return;
    }

    this.accessoryGroup = new THREE.Group();
    this.accessoryGroup.position.set(0, 0.40, 0);
    this.headGroup.add(this.accessoryGroup);

    switch (this.accessory) {
      case 'glasses': {
        // Kính Cận Tri Thức Sinh Viên (Vừa vặn trên sống mũi và trước mắt)
        const glassesGroup = new THREE.Group();
        glassesGroup.position.set(0, -0.18, 0.185);
        this.accessoryGroup.add(glassesGroup);

        const frameMat = new THREE.MeshToonMaterial({ color: 0x1e272e });
        const lensMat = new THREE.MeshBasicMaterial({ color: 0xdff9fb, transparent: true, opacity: 0.5 });

        // Left & Right Rim
        const rimGeo = new THREE.TorusGeometry(0.046, 0.008, 8, 16);
        const lRim = new THREE.Mesh(rimGeo, frameMat);
        lRim.position.set(-0.072, 0, 0);
        glassesGroup.add(lRim);

        const lensGeo = new THREE.CircleGeometry(0.042, 16);
        const lLens = new THREE.Mesh(lensGeo, lensMat);
        lLens.position.set(-0.072, 0, 0.005);
        glassesGroup.add(lLens);

        const rRim = new THREE.Mesh(rimGeo, frameMat);
        rRim.position.set(0.072, 0, 0);
        glassesGroup.add(rRim);

        const rLens = new THREE.Mesh(lensGeo, lensMat);
        rLens.position.set(0.072, 0, 0.005);
        glassesGroup.add(rLens);

        // Cầu nối giữa sống mũi
        const bridgeGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.052, 6);
        bridgeGeo.rotateZ(Math.PI / 2);
        const bridge = new THREE.Mesh(bridgeGeo, frameMat);
        bridge.position.set(0, 0.01, 0);
        glassesGroup.add(bridge);
        break;
      }
      case 'gradcap': {
        // Mũ Cử Nhân Tốt Nghiệp DTU
        const capGroup = new THREE.Group();
        capGroup.position.set(0, 0.02, 0);
        this.accessoryGroup.add(capGroup);

        const capMat = new THREE.MeshToonMaterial({ color: 0x1e272e });
        const skullGeo = new THREE.CylinderGeometry(0.16, 0.18, 0.08, 16);
        const skull = new THREE.Mesh(skullGeo, capMat);
        skull.position.y = 0.04;
        capGroup.add(skull);

        const boardGeo = new THREE.BoxGeometry(0.42, 0.022, 0.42);
        const board = new THREE.Mesh(boardGeo, capMat);
        board.position.y = 0.09;
        board.rotation.y = Math.PI / 4;
        capGroup.add(board);

        const goldMat = new THREE.MeshToonMaterial({ color: 0xf1c40f });
        const btnGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.012, 8);
        const btn = new THREE.Mesh(btnGeo, goldMat);
        btn.position.y = 0.105;
        capGroup.add(btn);

        const cordGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.16, 4);
        const cord = new THREE.Mesh(cordGeo, goldMat);
        cord.position.set(-0.15, 0.03, 0.07);
        cord.rotation.z = 0.45;
        capGroup.add(cord);

        const tasselGeo = new THREE.ConeGeometry(0.024, 0.065, 8);
        const tassel = new THREE.Mesh(tasselGeo, goldMat);
        tassel.position.set(-0.20, -0.04, 0.07);
        capGroup.add(tassel);
        break;
      }
      case 'lightbulb': {
        // Bóng Đèn Ý Tưởng Sáng Tạo
        const bulbGroup = new THREE.Group();
        bulbGroup.position.set(0, 0.10, 0);
        this.accessoryGroup.add(bulbGroup);

        const glassMat = new THREE.MeshBasicMaterial({ color: 0xfffa65, transparent: true, opacity: 0.9 });
        const sphereGeo = new THREE.SphereGeometry(0.10, 14, 12);
        const sphere = new THREE.Mesh(sphereGeo, glassMat);
        sphere.position.y = 0.10;
        bulbGroup.add(sphere);

        const baseMat = new THREE.MeshToonMaterial({ color: 0x718093 });
        const baseGeo = new THREE.CylinderGeometry(0.042, 0.032, 0.050, 10);
        const base = new THREE.Mesh(baseGeo, baseMat);
        base.position.y = 0.022;
        bulbGroup.add(base);

        const haloGeo = new THREE.RingGeometry(0.15, 0.19, 24);
        const haloMat = new THREE.MeshBasicMaterial({ color: 0xfffa65, side: THREE.DoubleSide, transparent: true, opacity: 0.6 });
        const halo = new THREE.Mesh(haloGeo, haloMat);
        halo.position.y = 0.10;
        halo.rotation.x = Math.PI / 2;
        bulbGroup.add(halo);
        break;
      }
      case 'crown': {
        // Vương Miện Hoàng Gia Admin
        const crownGroup = new THREE.Group();
        crownGroup.position.set(0, 0.03, 0);
        this.accessoryGroup.add(crownGroup);

        const goldMat = new THREE.MeshToonMaterial({ color: 0xf1c40f });
        const ringGeo = new THREE.CylinderGeometry(0.15, 0.14, 0.065, 16, 1, true);
        const ring = new THREE.Mesh(ringGeo, goldMat);
        ring.position.y = 0.032;
        crownGroup.add(ring);

        for (let i = 0; i < 5; i++) {
          const spikeGeo = new THREE.ConeGeometry(0.038, 0.09, 4);
          const spike = new THREE.Mesh(spikeGeo, goldMat);
          const ang = (i / 5) * Math.PI * 2;
          spike.position.set(Math.cos(ang) * 0.135, 0.10, Math.sin(ang) * 0.135);
          crownGroup.add(spike);
        }
        break;
      }
    }
  }

  // ----------------------------------------------------
  // UI LABELS & INDICATORS
  // ----------------------------------------------------
  buildNameTag() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = 'rgba(25, 30, 45, 0.72)';
    this.roundRect(ctx, 10, 10, 236, 44, 22, true, false);

    ctx.fillStyle = this.isSelf ? '#ffeaa7' : '#ffffff';
    ctx.font = 'bold 24px "Quicksand", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((this.isSelf ? '★ ' : '') + this.name, 128, 32);

    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;

    const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true });
    this.nameTagSprite = new THREE.Sprite(spriteMat);
    this.nameTagSprite.scale.set(1.5, 0.38, 1);
    this.nameTagSprite.position.set(0, 1.78, 0);
    this.group.add(this.nameTagSprite);

    this.buildVoiceIndicator();
  }

  buildVoiceIndicator() {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#00b894';
    ctx.beginPath();
    ctx.arc(32, 32, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.font = '32px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🔊', 32, 34);

    const texture = new THREE.CanvasTexture(canvas);
    const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true });
    this.voiceSprite = new THREE.Sprite(spriteMat);
    this.voiceSprite.scale.set(0.38, 0.38, 1);
    this.voiceSprite.position.set(0.85, 1.85, 0);
    this.voiceSprite.visible = false;
    this.group.add(this.voiceSprite);
  }

  setSpeaking(isSpeaking) {
    if (this.voiceSprite) {
      this.voiceSprite.visible = isSpeaking;
    }
  }

  buildFocusIndicator() {
    this.focusCanvas = document.createElement('canvas');
    this.focusCanvas.width = 380;
    this.focusCanvas.height = 72;
    this.focusTexture = new THREE.CanvasTexture(this.focusCanvas);
    this.focusTexture.minFilter = THREE.LinearFilter;

    const spriteMat = new THREE.SpriteMaterial({ map: this.focusTexture, transparent: true });
    this.focusSprite = new THREE.Sprite(spriteMat);
    this.focusSprite.scale.set(1.9, 0.36, 1);
    this.focusSprite.position.set(0, 2.12, 0);
    this.focusSprite.visible = false;
    this.group.add(this.focusSprite);
  }

  setFocusStatus(statusText) {
    if (!statusText || !statusText.trim()) {
      if (this.focusSprite) this.focusSprite.visible = false;
      return;
    }
    const ctx = this.focusCanvas.getContext('2d');
    ctx.clearRect(0, 0, 380, 72);

    ctx.fillStyle = 'rgba(235, 77, 75, 0.90)';
    this.roundRect(ctx, 8, 8, 364, 56, 28, true, false);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    this.roundRect(ctx, 8, 8, 364, 56, 28, false, true);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px "Quicksand", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`🍅 ${statusText.substring(0, 20)}`, 190, 36);

    this.focusTexture.needsUpdate = true;
    this.focusSprite.visible = true;
  }

  buildChatBubble() {
    this.bubbleCanvas = document.createElement('canvas');
    this.bubbleCanvas.width = 512;
    this.bubbleCanvas.height = 128;
    this.bubbleTexture = new THREE.CanvasTexture(this.bubbleCanvas);
    this.bubbleTexture.minFilter = THREE.LinearFilter;

    const spriteMat = new THREE.SpriteMaterial({ map: this.bubbleTexture, transparent: true });
    this.bubbleSprite = new THREE.Sprite(spriteMat);
    this.bubbleSprite.scale.set(2.4, 0.6, 1);
    this.bubbleSprite.position.set(0, 2.35, 0);
    this.bubbleSprite.visible = false;
    this.group.add(this.bubbleSprite);

    this.bubbleTimer = 0;
  }

  showChatBubble(message) {
    const ctx = this.bubbleCanvas.getContext('2d');
    ctx.clearRect(0, 0, 512, 128);

    ctx.fillStyle = '#ffffff';
    this.roundRect(ctx, 10, 10, 492, 90, 20, true, false);

    ctx.beginPath();
    ctx.moveTo(236, 100);
    ctx.lineTo(256, 120);
    ctx.lineTo(276, 100);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#2d3436';
    ctx.lineWidth = 3;
    this.roundRect(ctx, 10, 10, 492, 90, 20, false, true);

    ctx.beginPath();
    ctx.moveTo(236, 100);
    ctx.lineTo(256, 120);
    ctx.lineTo(276, 100);
    ctx.stroke();

    ctx.fillStyle = '#2d3436';
    ctx.font = 'bold 26px "Quicksand", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let displayMsg = message;
    if (displayMsg.length > 25) {
      displayMsg = displayMsg.substring(0, 24) + '...';
    }
    ctx.fillText(displayMsg, 256, 55);

    this.bubbleTexture.needsUpdate = true;
    this.bubbleSprite.visible = true;
    this.bubbleSprite.material.opacity = 1;
    this.bubbleTimer = 4.5;
  }

  showEmote(emoji) {
    const ctx = this.bubbleCanvas.getContext('2d');
    ctx.clearRect(0, 0, 512, 128);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    this.roundRect(ctx, 166, 10, 180, 90, 25, true, false);

    ctx.beginPath();
    ctx.moveTo(240, 100);
    ctx.lineTo(256, 118);
    ctx.lineTo(272, 100);
    ctx.closePath();
    ctx.fill();

    ctx.font = '54px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 256, 55);

    this.bubbleTexture.needsUpdate = true;
    this.bubbleSprite.visible = true;
    this.bubbleSprite.material.opacity = 1;
    this.bubbleTimer = 3.0;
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

  // ----------------------------------------------------
  // APPEARANCE UPDATER
  // ----------------------------------------------------
  updateAppearance(color, accessory, displayName, extraOpts = {}) {
    let rebuildOutfit = false;
    let rebuildHair = false;

    if (color && color !== this.color) {
      this.color = color;
      this.outfitColor = color;
      this.outfitMat.color.set(color);
      rebuildOutfit = true;
    }
    if (accessory !== undefined && accessory !== this.accessory) {
      this.accessory = accessory;
      this.buildAccessory();
    }
    if (displayName && displayName !== this.name) {
      this.name = displayName;
      if (this.nameTagSprite) {
        this.group.remove(this.nameTagSprite);
      }
      this.buildNameTag();
    }

    if (extraOpts.outfitType && extraOpts.outfitType !== this.outfitType) {
      this.outfitType = extraOpts.outfitType;
      rebuildOutfit = true;
    }
    if (extraOpts.outfitColor && extraOpts.outfitColor !== this.outfitColor) {
      this.outfitColor = extraOpts.outfitColor;
      this.outfitMat.color.set(this.outfitColor);
      rebuildOutfit = true;
    }
    if (extraOpts.pantsColor && extraOpts.pantsColor !== this.pantsColor) {
      this.pantsColor = extraOpts.pantsColor;
      this.pantsMat.color.set(this.pantsColor);
    }
    if (extraOpts.skinColor && extraOpts.skinColor !== this.skinColor) {
      this.skinColor = extraOpts.skinColor;
      this.skinMat.color.set(this.skinColor);
    }
    if (extraOpts.hairStyle && extraOpts.hairStyle !== this.hairStyle) {
      this.hairStyle = extraOpts.hairStyle;
      rebuildHair = true;
    }
    if (extraOpts.hairColor && extraOpts.hairColor !== this.hairColor) {
      this.hairColor = extraOpts.hairColor;
      this.hairMat.color.set(this.hairColor);
      rebuildHair = true;
    }

    if (rebuildOutfit) this.buildOutfit();
    if (rebuildHair) this.buildHairstyle();
    this.drawFaceTexture(this.isBlinking);
  }

  jump(strength = 8.5) {
    this.isJumping = true;
    this.jumpVelocity = strength;
  }

  // ----------------------------------------------------
  // FISHING INTEGRATION
  // ----------------------------------------------------
  setFishing(isFishing) {
    this.isFishing = isFishing;
    if (isFishing) {
      if (!this.rodGroup) {
        this.rodGroup = new THREE.Group();
        this.rodGroup.position.set(0.18, 0.65, 0.22);
        this.rodGroup.rotation.set(-0.35, 0.2, -0.1);

        const poleGeo = new THREE.CylinderGeometry(0.015, 0.030, 1.45, 8);
        const poleMat = new THREE.MeshToonMaterial({ color: 0xd4a373 });
        this.poleMesh = new THREE.Mesh(poleGeo, poleMat);
        this.poleMesh.position.set(0, 0.72, 0);
        this.poleMesh.rotation.x = 0.45;
        this.rodGroup.add(this.poleMesh);

        const reelGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.052, 8);
        const reelMat = new THREE.MeshToonMaterial({ color: 0x2d3436 });
        const reel = new THREE.Mesh(reelGeo, reelMat);
        reel.position.set(0.05, 0.25, 0.1);
        reel.rotation.z = Math.PI / 2;
        this.rodGroup.add(reel);

        this.modelGroup.add(this.rodGroup);
      }
      this.rodGroup.visible = true;
    } else {
      if (this.rodGroup) {
        this.rodGroup.visible = false;
      }
    }
  }

  playCastAnimation() {
    this.isCastingAnim = true;
    this.castAnimTime = 0;
  }

  playFishJerkAnimation() {
    this.isJerkingAnim = true;
    this.jerkAnimTime = 0;
  }

  getRodTipPosition() {
    if (!this.rodGroup || !this.isFishing) return null;
    const localTip = new THREE.Vector3(0, 1.4, 0.6);
    this.rodGroup.localToWorld(localTip);
    return localTip;
  }

  // ----------------------------------------------------
  // ANIMATION & PHYSICS TICK (Natural Human Knees & Seating)
  // ----------------------------------------------------
  update(delta) {
    // 1. Jump Physics & Ground Height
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
        this.group.position.y = Math.max(targetFloorY, this.group.position.y - 14 * delta);
      } else if (this.group.position.y < targetFloorY) {
        this.group.position.y = Math.min(targetFloorY, this.group.position.y + 14 * delta);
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

    // 3. Dynamic Eye Blinking
    this.blinkTimer -= delta;
    if (this.blinkTimer <= 0) {
      this.isBlinking = true;
      this.drawFaceTexture(true);
      setTimeout(() => {
        this.isBlinking = false;
        this.drawFaceTexture(false);
      }, 140);
      this.blinkTimer = 3.0 + Math.random() * 4.0;
    }

    // 4. Remote Player Smoothing
    if (!this.isSelf) {
      this.group.position.lerp(this.targetPos, 0.18);
      let diff = this.targetRot - this.group.rotation.y;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      this.group.rotation.y += diff * 0.2;
    }

    // 5. Walking & Articulated Humanoid Movement
    if (this.isMoving) {
      this.walkAnimTime += delta * 10;

      const legStride = Math.sin(this.walkAnimTime);
      this.modelGroup.position.y = Math.abs(Math.sin(this.walkAnimTime)) * 0.045;
      this.modelGroup.rotation.z = legStride * 0.035;

      // Pelvis reset to normal standing
      this.pelvisGroup.position.y = 0.54;

      // Leg stride with natural knee bend (Knee flexes when leg swings forward)
      this.leftThigh.rotation.x = legStride * 0.60;
      this.leftCalf.rotation.x = Math.max(0, -legStride * 0.45);

      this.rightThigh.rotation.x = -legStride * 0.60;
      this.rightCalf.rotation.x = Math.max(0, legStride * 0.45);

      // Foot alignment
      this.leftFoot.rotation.x = 0;
      this.rightFoot.rotation.x = 0;

      // Arm swing (Opposite to leg motion for natural balance)
      if (!this.isFishing) {
        this.leftArm.rotation.x = -legStride * 0.50;
        this.rightArm.rotation.x = legStride * 0.50;
        this.leftArm.rotation.z = 0.06;
        this.rightArm.rotation.z = -0.06;
      }

      this.shadowMesh.scale.setScalar(0.96 + Math.sin(this.walkAnimTime * 2) * 0.04);
    } else {
      // Idle Breathing
      this.walkAnimTime += delta * 2.2;
      const breathe = Math.sin(this.walkAnimTime) * 0.016;

      this.modelGroup.rotation.z = THREE.MathUtils.lerp(this.modelGroup.rotation.z, 0, 0.15);

      if (this.isSitting) {
        // ----------------------------------------------------
        // ANATOMICALLY CORRECT SITTING POSTURE:
        // Pelvis rests snuggly ON the seat cushion (NO floating!).
        // Thighs extend horizontally forward across the seat.
        // Knees bend 90 degrees downward over the front cushion edge.
        // Calves hang vertically with sneakers resting flat.
        // ----------------------------------------------------
        const onChairOrBench = (this.sitY && this.sitY > 0.15);

        if (onChairOrBench) {
          // Bottom of pelvis rests directly at sitY (Seat cushion surface)
          this.modelGroup.position.y = -0.465;

          // Thighs fold 90 deg forward (horizontal across chair seat)
          this.leftThigh.rotation.set(-Math.PI / 2, 0, 0);
          this.rightThigh.rotation.set(-Math.PI / 2, 0, 0);

          // Knees bend 90 deg DOWNWARD (Calves hang vertically over edge)
          this.leftCalf.rotation.set(Math.PI / 2, 0, 0);
          this.rightCalf.rotation.set(Math.PI / 2, 0, 0);

          // Feet remain horizontal / flat
          this.leftFoot.rotation.set(0, 0, 0);
          this.rightFoot.rotation.set(0, 0, 0);
        } else {
          // Sitting on flat ground / grass / picnic blanket (Relaxed crossed/kneeling)
          this.modelGroup.position.y = -0.465;

          this.leftThigh.rotation.set(-Math.PI / 2.2, 0, 0.35);
          this.rightThigh.rotation.set(-Math.PI / 2.2, 0, -0.35);

          this.leftCalf.rotation.set(Math.PI / 1.3, -0.3, 0);
          this.rightCalf.rotation.set(Math.PI / 1.3, 0.3, 0);
        }

        if (this.isAtDesk) {
          // Writing/Typing at study desk workstation (Only when seated in front of a real desk & laptop!)
          this.torsoGroup.rotation.x = THREE.MathUtils.lerp(this.torsoGroup.rotation.x, 0.12, 0.1);
          if (this.isTyping) {
            const typeTick = this.walkAnimTime * 12;
            this.leftArm.rotation.set(-1.12, 0.1, 0.22);
            this.rightArm.rotation.set(-1.12, -0.1, -0.22);
            this.leftHand.position.y = -0.33 + Math.sin(typeTick) * 0.018;
            this.rightHand.position.y = -0.33 + Math.cos(typeTick) * 0.018;
          } else {
            // Seated at desk, hands resting naturally on table
            this.leftArm.rotation.set(-0.92, 0.08, 0.18);
            this.rightArm.rotation.set(-0.92, -0.08, -0.18);
            this.leftHand.position.y = -0.33;
            this.rightHand.position.y = -0.33;
          }
        } else {
          // Relaxed sitting on armchair / sofa / bench / floor (Hands resting peacefully in lap / by armrests)
          this.torsoGroup.rotation.x = THREE.MathUtils.lerp(this.torsoGroup.rotation.x, -0.06, 0.1);
          this.leftArm.rotation.set(-0.22, 0.06, 0.22);
          this.rightArm.rotation.set(-0.22, -0.06, -0.22);
          this.leftHand.position.y = -0.33;
          this.rightHand.position.y = -0.33;
        }
      } else {
        // Standing Idle (Legs straight, breathing)
        this.modelGroup.position.y = breathe;
        this.torsoGroup.rotation.x = THREE.MathUtils.lerp(this.torsoGroup.rotation.x, 0, 0.1);

        this.leftThigh.rotation.set(0, 0, 0);
        this.rightThigh.rotation.set(0, 0, 0);
        this.leftCalf.rotation.set(0, 0, 0);
        this.rightCalf.rotation.set(0, 0, 0);
        this.leftFoot.rotation.set(0, 0, 0);
        this.rightFoot.rotation.set(0, 0, 0);

        if (!this.isFishing) {
          this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, breathe * 0.5, 0.1);
          this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, breathe * 0.5, 0.1);
          this.leftArm.rotation.z = 0.06;
          this.rightArm.rotation.z = -0.06;
          this.leftHand.position.y = -0.33;
          this.rightHand.position.y = -0.33;
        }
      }

      // Fishing Idle
      if (this.isFishing && this.rodGroup && !this.isCastingAnim && !this.isJerkingAnim) {
        this.rightArm.rotation.x = -0.75;
        this.rightArm.rotation.y = 0.2;
        if (this.isReelingTension) {
          this.rodGroup.rotation.x = -0.65 + Math.sin(this.walkAnimTime * 32) * 0.08;
          this.rodGroup.rotation.z = -0.1 + Math.cos(this.walkAnimTime * 28) * 0.06;
        } else {
          this.rodGroup.rotation.x = -0.35 + Math.sin(this.walkAnimTime * 2.5) * 0.025;
        }
      }
    }

    // Cast Rod Keyframe Animation
    if (this.isCastingAnim && this.rodGroup) {
      this.castAnimTime += delta;
      if (this.castAnimTime < 0.25) {
        const p = this.castAnimTime / 0.25;
        this.rightArm.rotation.x = -0.75 - p * 0.8;
        this.rodGroup.rotation.x = -0.35 - p * 0.9;
      } else if (this.castAnimTime < 0.55) {
        const p = (this.castAnimTime - 0.25) / 0.3;
        this.rightArm.rotation.x = -1.55 + p * 1.35;
        this.rodGroup.rotation.x = -1.25 + p * 1.45;
      } else {
        this.isCastingAnim = false;
        this.rightArm.rotation.x = -0.75;
        this.rodGroup.rotation.x = -0.35;
      }
    }

    // Reeling Tension Jerk Animation
    if (this.isJerkingAnim && this.rodGroup) {
      this.jerkAnimTime += delta;
      const jerkPhase = Math.sin(this.jerkAnimTime * 25);
      this.rightArm.rotation.x = -0.85 + jerkPhase * 0.15;
      this.rodGroup.rotation.x = -0.55 + jerkPhase * 0.22;
      this.rodGroup.rotation.z = (Math.random() - 0.5) * 0.1;
      if (this.jerkAnimTime > 0.45) {
        this.isJerkingAnim = false;
      }
    }
  }
}
