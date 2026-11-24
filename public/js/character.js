import * as THREE from '/three/build/three.module.js';

// =========================================================================
// STYLIZED HUMANOID 3D CHARACTER (Sinh Viên Trẻ Trung & Đáng Yêu)
// =========================================================================
export class CozyCharacter {
  constructor(options = {}) {
    this.id = options.id || 'player';
    this.name = options.name || 'Bạn nhỏ';
    this.isSelf = options.isSelf || false;

    // Customization & Appearance
    this.color = options.color || '#2b5c8f'; // Primary outfit color
    this.accessory = options.accessory || 'glasses';
    this.skinColor = options.skinColor || '#ffd8c9';
    this.hairStyle = options.hairStyle || 'short_part'; // 'short_part', 'messy_anime', 'bob_cut', 'ponytail', 'curly'
    this.hairColor = options.hairColor || '#33221a';
    this.outfitType = options.outfitType || 'student_uniform'; // 'student_uniform', 'cozy_hoodie', 'casual_shirt', 'varsity_jacket'
    this.outfitColor = options.outfitColor || this.color || '#2b5c8f';
    this.pantsColor = options.pantsColor || '#2c3e50';
    this.shoeColor = options.shoeColor || '#ffffff';

    this.group = new THREE.Group();
    this.group.position.set(options.x || 0, options.y || 0, options.z || 0);
    this.group.rotation.y = options.rotation || 0;

    // Movement & State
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
    this.blinkTimer = 2 + Math.random() * 3;

    // Shared Materials
    this.skinMat = new THREE.MeshToonMaterial({ color: new THREE.Color(this.skinColor), roughness: 0.5 });
    this.hairMat = new THREE.MeshToonMaterial({ color: new THREE.Color(this.hairColor), roughness: 0.6 });
    this.outfitMat = new THREE.MeshToonMaterial({ color: new THREE.Color(this.outfitColor), roughness: 0.5 });
    this.pantsMat = new THREE.MeshToonMaterial({ color: new THREE.Color(this.pantsColor), roughness: 0.6 });
    this.shoeMat = new THREE.MeshToonMaterial({ color: new THREE.Color(this.shoeColor), roughness: 0.4 });
    this.whiteMat = new THREE.MeshToonMaterial({ color: 0xffffff, roughness: 0.3 });
    this.blackMat = new THREE.MeshBasicMaterial({ color: 0x1e272e });

    // Build the visual model
    this.buildMesh();
    this.buildNameTag();
    this.buildChatBubble();
    this.buildFocusIndicator();
  }

  buildMesh() {
    this.modelGroup = new THREE.Group();
    this.group.add(this.modelGroup);

    // ----------------------------------------------------
    // 1. LEGS & FEET (Hips, Thighs, Shins, Sneakers)
    // ----------------------------------------------------
    this.pelvisGroup = new THREE.Group();
    this.pelvisGroup.position.set(0, 0.54, 0);
    this.modelGroup.add(this.pelvisGroup);

    // Pelvis / Waistband mesh
    const pelvisGeo = new THREE.CylinderGeometry(0.18, 0.16, 0.14, 16);
    this.pelvisMesh = new THREE.Mesh(pelvisGeo, this.pantsMat);
    this.pelvisMesh.castShadow = true;
    this.pelvisGroup.add(this.pelvisMesh);

    // Left Leg Group
    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.11, 0.48, 0);
    this.modelGroup.add(this.leftLeg);

    const legGeo = new THREE.CylinderGeometry(0.062, 0.055, 0.36, 12);
    legGeo.translate(0, -0.18, 0);
    this.leftLegMesh = new THREE.Mesh(legGeo, this.pantsMat);
    this.leftLegMesh.castShadow = true;
    this.leftLeg.add(this.leftLegMesh);

    // Left Sneaker
    this.leftFoot = this.createSneaker();
    this.leftFoot.position.set(0, -0.36, 0.04);
    this.leftLeg.add(this.leftFoot);

    // Right Leg Group
    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.11, 0.48, 0);
    this.modelGroup.add(this.rightLeg);

    this.rightLegMesh = new THREE.Mesh(legGeo, this.pantsMat);
    this.rightLegMesh.castShadow = true;
    this.rightLeg.add(this.rightLegMesh);

    // Right Sneaker
    this.rightFoot = this.createSneaker();
    this.rightFoot.position.set(0, -0.36, 0.04);
    this.rightLeg.add(this.rightFoot);

    // ----------------------------------------------------
    // 2. TORSO & OUTFIT (Humanoid Body + Customizable Clothes)
    // ----------------------------------------------------
    this.torsoGroup = new THREE.Group();
    this.torsoGroup.position.set(0, 0.60, 0);
    this.modelGroup.add(this.torsoGroup);

    this.buildOutfit();

    // ----------------------------------------------------
    // 3. ARMS & HANDS
    // ----------------------------------------------------
    // Left Arm Group (pivots at shoulder)
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.21, 0.88, 0);
    this.modelGroup.add(this.leftArm);

    const sleeveGeo = new THREE.CylinderGeometry(0.055, 0.05, 0.22, 10);
    sleeveGeo.translate(0, -0.10, 0);
    this.leftSleeve = new THREE.Mesh(sleeveGeo, this.outfitMat);
    this.leftSleeve.castShadow = true;
    this.leftArm.add(this.leftSleeve);

    const forearmGeo = new THREE.CylinderGeometry(0.045, 0.042, 0.16, 10);
    forearmGeo.translate(0, -0.26, 0);
    this.leftForearm = new THREE.Mesh(forearmGeo, this.skinMat);
    this.leftForearm.castShadow = true;
    this.leftArm.add(this.leftForearm);

    // Left Hand (Cute stylized palm/fingers)
    const handGeo = new THREE.SphereGeometry(0.055, 10, 10);
    handGeo.scale(1, 1.1, 0.85);
    this.leftHand = new THREE.Mesh(handGeo, this.skinMat);
    this.leftHand.position.set(0, -0.36, 0.01);
    this.leftHand.castShadow = true;
    this.leftArm.add(this.leftHand);

    // Right Arm Group (pivots at shoulder)
    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.21, 0.88, 0);
    this.modelGroup.add(this.rightArm);

    this.rightSleeve = new THREE.Mesh(sleeveGeo, this.outfitMat);
    this.rightSleeve.castShadow = true;
    this.rightArm.add(this.rightSleeve);

    this.rightForearm = new THREE.Mesh(forearmGeo, this.skinMat);
    this.rightForearm.castShadow = true;
    this.rightArm.add(this.rightForearm);

    this.rightHand = new THREE.Mesh(handGeo, this.skinMat);
    this.rightHand.position.set(0, -0.36, 0.01);
    this.rightHand.castShadow = true;
    this.rightArm.add(this.rightHand);

    // ----------------------------------------------------
    // 4. HEAD, CUTE ANIME FACE & HAIRSTYLE
    // ----------------------------------------------------
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.98, 0);
    this.modelGroup.add(this.headGroup);

    // Neck
    const neckGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.12, 12);
    const neckMesh = new THREE.Mesh(neckGeo, this.skinMat);
    neckMesh.position.set(0, 0.04, 0);
    this.headGroup.add(neckMesh);

    // Rounded Stylized Anime Head
    const headGeo = new THREE.SphereGeometry(0.21, 20, 18);
    headGeo.scale(1.0, 1.06, 0.96);
    this.headMesh = new THREE.Mesh(headGeo, this.skinMat);
    this.headMesh.position.set(0, 0.22, 0);
    this.headMesh.castShadow = true;
    this.headGroup.add(this.headMesh);

    // Face details
    this.faceGroup = new THREE.Group();
    this.faceGroup.position.set(0, 0.22, 0.19);
    this.headGroup.add(this.faceGroup);

    // Eyes (Expressive shiny anime eyes)
    const eyeGeo = new THREE.SphereGeometry(0.038, 12, 12);
    eyeGeo.scale(1, 1.25, 0.4);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1f2421 });

    this.leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    this.leftEye.position.set(-0.082, 0.01, 0.01);
    this.faceGroup.add(this.leftEye);

    this.rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    this.rightEye.position.set(0.082, 0.01, 0.01);
    this.faceGroup.add(this.rightEye);

    // Eye Sparkles
    const sparkGeo = new THREE.SphereGeometry(0.014, 8, 8);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const lSparkle = new THREE.Mesh(sparkGeo, sparkMat);
    lSparkle.position.set(-0.01, 0.015, 0.02);
    this.leftEye.add(lSparkle);

    const rSparkle = new THREE.Mesh(sparkGeo, sparkMat);
    rSparkle.position.set(-0.01, 0.015, 0.02);
    this.rightEye.add(rSparkle);

    // Eyebrows
    const browGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.055, 6);
    browGeo.rotateZ(Math.PI / 2);
    const browMat = new THREE.MeshBasicMaterial({ color: 0x2c2420 });

    const lBrow = new THREE.Mesh(browGeo, browMat);
    lBrow.position.set(-0.082, 0.065, 0.01);
    lBrow.rotation.z = 0.08;
    this.faceGroup.add(lBrow);

    const rBrow = new THREE.Mesh(browGeo, browMat);
    rBrow.position.set(0.082, 0.065, 0.01);
    rBrow.rotation.z = -0.08;
    this.faceGroup.add(rBrow);

    // Rosy Cheeks
    const blushGeo = new THREE.SphereGeometry(0.045, 10, 8);
    blushGeo.scale(1.2, 0.6, 0.2);
    const blushMat = new THREE.MeshBasicMaterial({ color: 0xff7b90, transparent: true, opacity: 0.75 });

    const lBlush = new THREE.Mesh(blushGeo, blushMat);
    lBlush.position.set(-0.13, -0.04, 0);
    this.faceGroup.add(lBlush);

    const rBlush = new THREE.Mesh(blushGeo, blushMat);
    rBlush.position.set(0.13, -0.04, 0);
    this.faceGroup.add(rBlush);

    // Cute Gentle Smile
    const mouthGeo = new THREE.TorusGeometry(0.024, 0.006, 6, 12, Math.PI);
    const mouthMat = new THREE.MeshBasicMaterial({ color: 0x633a34 });
    const mouth = new THREE.Mesh(mouthGeo, mouthMat);
    mouth.position.set(0, -0.045, 0.01);
    mouth.rotation.x = Math.PI;
    this.faceGroup.add(mouth);

    // Hairstyle
    this.buildHairstyle();

    // ----------------------------------------------------
    // 5. HEAD ACCESSORY (Positioned on top of Humanoid Head)
    // ----------------------------------------------------
    this.buildAccessory();

    // ----------------------------------------------------
    // 6. SOFT DYNAMIC SHADOW
    // ----------------------------------------------------
    const shadowGeo = new THREE.CircleGeometry(0.38, 16);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x111e18,
      transparent: true,
      opacity: 0.3,
      depthWrite: false
    });
    this.shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.y = 0.02;
    this.group.add(this.shadowMesh);
  }

  // Create cute 3D Sneaker with white sole and shoelace accents
  createSneaker() {
    const sneakerGroup = new THREE.Group();

    // Rubber Sole
    const soleGeo = new THREE.BoxGeometry(0.12, 0.04, 0.22);
    const soleMesh = new THREE.Mesh(soleGeo, this.whiteMat);
    soleMesh.position.y = 0.02;
    soleMesh.castShadow = true;
    sneakerGroup.add(soleMesh);

    // Shoe Body
    const shoeGeo = new THREE.BoxGeometry(0.115, 0.075, 0.20);
    const shoeMesh = new THREE.Mesh(shoeGeo, this.shoeMat);
    shoeMesh.position.set(0, 0.07, -0.01);
    shoeMesh.castShadow = true;
    sneakerGroup.add(shoeMesh);

    // Toe Cap
    const toeGeo = new THREE.SphereGeometry(0.058, 10, 8);
    toeGeo.scale(1.0, 0.65, 1.1);
    const toeMesh = new THREE.Mesh(toeGeo, this.whiteMat);
    toeMesh.position.set(0, 0.05, 0.07);
    sneakerGroup.add(toeMesh);

    return sneakerGroup;
  }

  // Build Customizable Student Outfits
  buildOutfit() {
    if (this.outfitMeshGroup) {
      this.torsoGroup.remove(this.outfitMeshGroup);
    }
    this.outfitMeshGroup = new THREE.Group();
    this.torsoGroup.add(this.outfitMeshGroup);

    // Base Torso Chest & Waist
    const chestGeo = new THREE.CylinderGeometry(0.175, 0.165, 0.34, 16);
    chestGeo.translate(0, 0.18, 0);
    this.chestMesh = new THREE.Mesh(chestGeo, this.outfitMat);
    this.chestMesh.castShadow = true;
    this.outfitMeshGroup.add(this.chestMesh);

    switch (this.outfitType) {
      case 'student_uniform': {
        // Áo thun sinh viên DTU: Polo collar trắng + Viền cổ + Logo DTU mini trên ngực
        const collarGeo = new THREE.TorusGeometry(0.10, 0.022, 8, 16, Math.PI * 1.5);
        const collar = new THREE.Mesh(collarGeo, this.whiteMat);
        collar.position.set(0, 0.34, 0.03);
        collar.rotation.x = Math.PI / 2.2;
        this.outfitMeshGroup.add(collar);

        // DTU Gold/Crimson Crest badge on left chest
        const badgeGeo = new THREE.BoxGeometry(0.035, 0.045, 0.015);
        const badgeMat = new THREE.MeshToonMaterial({ color: 0x9e1b32 }); // DTU Crimson
        const badge = new THREE.Mesh(badgeGeo, badgeMat);
        badge.position.set(-0.08, 0.26, 0.16);
        this.outfitMeshGroup.add(badge);

        const goldPinGeo = new THREE.SphereGeometry(0.01, 6, 6);
        const goldPinMat = new THREE.MeshBasicMaterial({ color: 0xf1c40f });
        const goldPin = new THREE.Mesh(goldPinGeo, goldPinMat);
        goldPin.position.set(0, 0, 0.01);
        badge.add(goldPin);
        break;
      }
      case 'cozy_hoodie': {
        // Áo hoodie ấm cúng: Túi kangaroo phía trước + Mũ trùm vải dày sau lưng
        const pocketGeo = new THREE.BoxGeometry(0.19, 0.11, 0.04);
        const pocket = new THREE.Mesh(pocketGeo, this.outfitMat);
        pocket.position.set(0, 0.12, 0.155);
        pocket.rotation.x = -0.06;
        this.outfitMeshGroup.add(pocket);

        // Folded hood on upper back
        const hoodGeo = new THREE.SphereGeometry(0.14, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6);
        hoodGeo.scale(1.2, 0.7, 0.9);
        const hood = new THREE.Mesh(hoodGeo, this.outfitMat);
        hood.position.set(0, 0.32, -0.11);
        hood.rotation.x = 0.55;
        this.outfitMeshGroup.add(hood);
        break;
      }
      case 'casual_shirt': {
        // Áo sơ mi sinh viên thanh lịch: Hàng nút cúc áo + Cổ áo bẻ
        const placketGeo = new THREE.BoxGeometry(0.026, 0.32, 0.015);
        const placketMat = new THREE.MeshToonMaterial({ color: 0xffffff });
        const placket = new THREE.Mesh(placketGeo, placketMat);
        placket.position.set(0, 0.18, 0.165);
        this.outfitMeshGroup.add(placket);

        // 3 Tiny Pearlescent Buttons
        for (let i = 0; i < 3; i++) {
          const btnGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.008, 8);
          btnGeo.rotateX(Math.PI / 2);
          const btn = new THREE.Mesh(btnGeo, this.whiteMat);
          btn.position.set(0, 0.08 + i * 0.09, 0.175);
          this.outfitMeshGroup.add(btn);
        }
        break;
      }
      case 'varsity_jacket': {
        // Áo khoác bomber bóng chày 2 tông màu: Viền bo thun ở cổ & thắt lưng
        const hemGeo = new THREE.CylinderGeometry(0.168, 0.168, 0.04, 16);
        const hem = new THREE.Mesh(hemGeo, this.whiteMat);
        hem.position.set(0, 0.02, 0);
        this.outfitMeshGroup.add(hem);

        // Front zip strip
        const zipGeo = new THREE.BoxGeometry(0.015, 0.32, 0.015);
        const zipMat = new THREE.MeshBasicMaterial({ color: 0xdfe6e9 });
        const zip = new THREE.Mesh(zipGeo, zipMat);
        zip.position.set(0, 0.18, 0.165);
        this.outfitMeshGroup.add(zip);
        break;
      }
    }
  }

  // Build Procedural Stylized Hairstyles
  buildHairstyle() {
    if (this.hairMeshGroup) {
      this.headGroup.remove(this.hairMeshGroup);
    }
    this.hairMeshGroup = new THREE.Group();
    this.hairMeshGroup.position.set(0, 0.22, 0);
    this.headGroup.add(this.hairMeshGroup);

    switch (this.hairStyle) {
      case 'short_part': {
        // Tóc rẽ ngôi chuẩn nam sinh / sinh viên thanh lịch (K-Pop style)
        // Main hair volume helmet
        const skullHairGeo = new THREE.SphereGeometry(0.222, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.58);
        skullHairGeo.scale(1.02, 1.05, 1.02);
        const skullHair = new THREE.Mesh(skullHairGeo, this.hairMat);
        skullHair.position.set(0, 0.03, -0.01);
        this.hairMeshGroup.add(skullHair);

        // Left swept fringe / bangs
        const bangGeo1 = new THREE.ConeGeometry(0.065, 0.16, 5);
        bangGeo1.rotateZ(0.65);
        bangGeo1.rotateX(-0.35);
        const b1 = new THREE.Mesh(bangGeo1, this.hairMat);
        b1.position.set(-0.08, 0.13, 0.17);
        this.hairMeshGroup.add(b1);

        // Right side bang
        const bangGeo2 = new THREE.ConeGeometry(0.055, 0.13, 5);
        bangGeo2.rotateZ(-0.75);
        bangGeo2.rotateX(-0.3);
        const b2 = new THREE.Mesh(bangGeo2, this.hairMat);
        b2.position.set(0.09, 0.14, 0.16);
        this.hairMeshGroup.add(b2);

        // Sideburns
        const sbGeo = new THREE.BoxGeometry(0.03, 0.12, 0.05);
        const sbL = new THREE.Mesh(sbGeo, this.hairMat);
        sbL.position.set(-0.21, -0.02, 0.03);
        this.hairMeshGroup.add(sbL);
        const sbR = new THREE.Mesh(sbGeo, this.hairMat);
        sbR.position.set(0.21, -0.02, 0.03);
        this.hairMeshGroup.add(sbR);
        break;
      }
      case 'messy_anime': {
        // Tóc layer bồng bềnh cá tính có lọn tóc nhọn tạo điểm nhấn
        const capGeo = new THREE.SphereGeometry(0.225, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6);
        const cap = new THREE.Mesh(capGeo, this.hairMat);
        cap.position.set(0, 0.03, -0.01);
        this.hairMeshGroup.add(cap);

        // 7 layered spikes across crown and forehead
        const angles = [-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9];
        angles.forEach((ang, idx) => {
          const spikeGeo = new THREE.ConeGeometry(0.055, 0.18, 4);
          spikeGeo.rotateZ(ang * 0.8);
          spikeGeo.rotateX(-0.4);
          const spike = new THREE.Mesh(spikeGeo, this.hairMat);
          spike.position.set(Math.sin(ang) * 0.14, 0.14 - Math.abs(ang) * 0.04, 0.15 + (idx % 2) * 0.03);
          this.hairMeshGroup.add(spike);
        });
        break;
      }
      case 'bob_cut': {
        // Tóc ngắn ngang vai ôm mặt nữ tính dễ thương
        const bobCap = new THREE.SphereGeometry(0.225, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
        const bCap = new THREE.Mesh(bobCap, this.hairMat);
        bCap.position.set(0, 0.04, -0.01);
        this.hairMeshGroup.add(bCap);

        // Curving side flaps
        const flapGeo = new THREE.CylinderGeometry(0.22, 0.24, 0.24, 16, 1, true, -Math.PI * 0.45, Math.PI * 0.9);
        const flap = new THREE.Mesh(flapGeo, this.hairMat);
        flap.position.set(0, -0.04, 0);
        this.hairMeshGroup.add(flap);

        // Straight neat front bangs
        const bangGeo = new THREE.BoxGeometry(0.22, 0.08, 0.04);
        const bang = new THREE.Mesh(bangGeo, this.hairMat);
        bang.position.set(0, 0.11, 0.19);
        this.hairMeshGroup.add(bang);
        break;
      }
      case 'ponytail': {
        // Tóc đuôi ngựa buộc cao năng động
        const ptCap = new THREE.SphereGeometry(0.225, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.6);
        const cap = new THREE.Mesh(ptCap, this.hairMat);
        cap.position.set(0, 0.03, -0.01);
        this.hairMeshGroup.add(cap);

        // High Ponytail Ribbon Tie
        const tieGeo = new THREE.TorusGeometry(0.04, 0.018, 6, 12);
        const tieMat = new THREE.MeshToonMaterial({ color: 0xff6b81 });
        const tie = new THREE.Mesh(tieGeo, tieMat);
        tie.position.set(0, 0.14, -0.22);
        this.hairMeshGroup.add(tie);

        // Bouncy ponytail hanging down
        const tailGeo = new THREE.CylinderGeometry(0.045, 0.075, 0.32, 10);
        tailGeo.translate(0, -0.16, 0);
        const tail = new THREE.Mesh(tailGeo, this.hairMat);
        tail.position.set(0, 0.14, -0.23);
        tail.rotation.x = -0.4;
        this.hairMeshGroup.add(tail);
        break;
      }
      case 'curly': {
        // Tóc xoăn lãng tử bồng bềnh
        const curlsCap = new THREE.SphereGeometry(0.22, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
        this.hairMeshGroup.add(new THREE.Mesh(curlsCap, this.hairMat));

        // Multiple cute puffy round curls
        for (let i = 0; i < 10; i++) {
          const curlGeo = new THREE.SphereGeometry(0.07, 8, 8);
          const curl = new THREE.Mesh(curlGeo, this.hairMat);
          const ang = (i / 10) * Math.PI * 2;
          curl.position.set(Math.cos(ang) * 0.17, 0.12 + (i % 2) * 0.04, Math.sin(ang) * 0.16);
          this.hairMeshGroup.add(curl);
        }
        break;
      }
    }
  }

  // ----------------------------------------------------
  // ACCESSORIES (Positioned accurately on Humanoid Head)
  // ----------------------------------------------------
  buildAccessory() {
    if (this.accessoryGroup) {
      this.headGroup.remove(this.accessoryGroup);
    }
    this.accessoryGroup = new THREE.Group();
    // Head center is at y = 0.22, head top is at y = 0.44
    this.accessoryGroup.position.set(0, 0.44, 0);
    this.headGroup.add(this.accessoryGroup);

    switch (this.accessory) {
      case 'glasses': {
        // Academic Glasses resting squarely over eyes on face
        const glassesGroup = new THREE.Group();
        glassesGroup.position.set(0, -0.21, 0.21);
        this.accessoryGroup.add(glassesGroup);

        const frameMat = new THREE.MeshToonMaterial({ color: 0x1e272e });
        const lensMat = new THREE.MeshBasicMaterial({ color: 0xdff9fb, transparent: true, opacity: 0.55 });

        // Left & Right Rim
        const rimGeo = new THREE.TorusGeometry(0.055, 0.01, 8, 16);
        const lRim = new THREE.Mesh(rimGeo, frameMat);
        lRim.position.set(-0.082, 0, 0);
        glassesGroup.add(lRim);

        const lensGeo = new THREE.CircleGeometry(0.05, 16);
        const lLens = new THREE.Mesh(lensGeo, lensMat);
        lLens.position.set(-0.082, 0, 0.005);
        glassesGroup.add(lLens);

        const rRim = new THREE.Mesh(rimGeo, frameMat);
        rRim.position.set(0.082, 0, 0);
        glassesGroup.add(rRim);

        const rLens = new THREE.Mesh(lensGeo, lensMat);
        rLens.position.set(0.082, 0, 0.005);
        glassesGroup.add(rLens);

        // Bridge
        const bridgeGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.06, 6);
        bridgeGeo.rotateZ(Math.PI / 2);
        const bridge = new THREE.Mesh(bridgeGeo, frameMat);
        bridge.position.set(0, 0.01, 0);
        glassesGroup.add(bridge);
        break;
      }
      case 'gradcap': {
        // Classic Academic Mortarboard Graduation Cap
        const capGroup = new THREE.Group();
        capGroup.position.set(0, 0.02, 0);
        this.accessoryGroup.add(capGroup);

        const capMat = new THREE.MeshToonMaterial({ color: 0x1e272e });
        const skullGeo = new THREE.CylinderGeometry(0.18, 0.20, 0.09, 16);
        const skull = new THREE.Mesh(skullGeo, capMat);
        skull.position.y = 0.045;
        capGroup.add(skull);

        // Square Board
        const boardGeo = new THREE.BoxGeometry(0.48, 0.025, 0.48);
        const board = new THREE.Mesh(boardGeo, capMat);
        board.position.y = 0.10;
        board.rotation.y = Math.PI / 4;
        capGroup.add(board);

        // Golden Button & Tassel
        const goldMat = new THREE.MeshToonMaterial({ color: 0xf1c40f });
        const btnGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.015, 8);
        const btn = new THREE.Mesh(btnGeo, goldMat);
        btn.position.y = 0.115;
        capGroup.add(btn);

        const cordGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.18, 4);
        const cord = new THREE.Mesh(cordGeo, goldMat);
        cord.position.set(-0.16, 0.04, 0.08);
        cord.rotation.z = 0.45;
        capGroup.add(cord);

        const tasselGeo = new THREE.ConeGeometry(0.028, 0.08, 8);
        const tassel = new THREE.Mesh(tasselGeo, goldMat);
        tassel.position.set(-0.22, -0.04, 0.08);
        capGroup.add(tassel);
        break;
      }
      case 'lightbulb': {
        // Glowing Wisdom Bulb / Eureka Idea Halo hovering softly
        const bulbGroup = new THREE.Group();
        bulbGroup.position.set(0, 0.14, 0);
        this.accessoryGroup.add(bulbGroup);

        const glassMat = new THREE.MeshBasicMaterial({ color: 0xfffa65, transparent: true, opacity: 0.9 });
        const sphereGeo = new THREE.SphereGeometry(0.12, 14, 12);
        const sphere = new THREE.Mesh(sphereGeo, glassMat);
        sphere.position.y = 0.12;
        bulbGroup.add(sphere);

        const baseMat = new THREE.MeshToonMaterial({ color: 0x718093 });
        const baseGeo = new THREE.CylinderGeometry(0.05, 0.04, 0.06, 10);
        const base = new THREE.Mesh(baseGeo, baseMat);
        base.position.y = 0.03;
        bulbGroup.add(base);

        const haloGeo = new THREE.RingGeometry(0.18, 0.22, 24);
        const haloMat = new THREE.MeshBasicMaterial({ color: 0xfffa65, side: THREE.DoubleSide, transparent: true, opacity: 0.6 });
        const halo = new THREE.Mesh(haloGeo, haloMat);
        halo.position.y = 0.12;
        halo.rotation.x = Math.PI / 2;
        bulbGroup.add(halo);
        break;
      }
      case 'cat': {
        // Cute Pointy Cat Ears
        const earGeo = new THREE.ConeGeometry(0.10, 0.18, 4);
        const earMat = new THREE.MeshToonMaterial({ color: new THREE.Color(this.hairColor) });
        const innerEarGeo = new THREE.ConeGeometry(0.06, 0.12, 4);
        const innerEarMat = new THREE.MeshBasicMaterial({ color: 0xffafcc });

        // Left Ear
        const leftEar = new THREE.Mesh(earGeo, earMat);
        leftEar.position.set(-0.16, 0.02, 0.02);
        leftEar.rotation.set(-0.1, 0, 0.35);
        const leftInner = new THREE.Mesh(innerEarGeo, innerEarMat);
        leftInner.position.set(0, 0.01, 0.02);
        leftEar.add(leftInner);
        this.accessoryGroup.add(leftEar);

        // Right Ear
        const rightEar = new THREE.Mesh(earGeo, earMat);
        rightEar.position.set(0.16, 0.02, 0.02);
        rightEar.rotation.set(-0.1, 0, -0.35);
        const rightInner = new THREE.Mesh(innerEarGeo, innerEarMat);
        rightInner.position.set(0, 0.01, 0.02);
        rightEar.add(rightInner);
        this.accessoryGroup.add(rightEar);
        break;
      }
      case 'crown': {
        // Royal Golden Crown with sparkling jewels
        const crownGroup = new THREE.Group();
        crownGroup.position.set(0, 0.04, 0);
        this.accessoryGroup.add(crownGroup);

        const goldMat = new THREE.MeshToonMaterial({ color: 0xf1c40f });
        const ringGeo = new THREE.CylinderGeometry(0.16, 0.15, 0.08, 16, 1, true);
        const ring = new THREE.Mesh(ringGeo, goldMat);
        ring.position.y = 0.04;
        crownGroup.add(ring);

        for (let i = 0; i < 5; i++) {
          const spikeGeo = new THREE.ConeGeometry(0.045, 0.11, 4);
          const spike = new THREE.Mesh(spikeGeo, goldMat);
          const ang = (i / 5) * Math.PI * 2;
          spike.position.set(Math.cos(ang) * 0.15, 0.12, Math.sin(ang) * 0.15);
          crownGroup.add(spike);

          const gemGeo = new THREE.SphereGeometry(0.018, 6, 6);
          const gemMat = new THREE.MeshBasicMaterial({ color: (i % 2 === 0) ? 0xe74c3c : 0x00d2d3 });
          const gem = new THREE.Mesh(gemGeo, gemMat);
          gem.position.set(Math.cos(ang) * 0.15, 0.18, Math.sin(ang) * 0.15);
          crownGroup.add(gem);
        }
        break;
      }
      case 'sprout': {
        // Cute Green Plant Sprout
        const stemGeo = new THREE.CylinderGeometry(0.02, 0.025, 0.16, 8);
        const stemMat = new THREE.MeshToonMaterial({ color: 0x52b788 });
        const stem = new THREE.Mesh(stemGeo, stemMat);
        stem.position.y = 0.08;
        this.accessoryGroup.add(stem);

        const leafGeo = new THREE.SphereGeometry(0.08, 8, 8);
        leafGeo.scale(1.7, 0.35, 0.9);
        const leafMat = new THREE.MeshToonMaterial({ color: 0x74c69d });

        const l1 = new THREE.Mesh(leafGeo, leafMat);
        l1.position.set(-0.11, 0.14, 0);
        l1.rotation.z = 0.45;
        this.accessoryGroup.add(l1);

        const l2 = new THREE.Mesh(leafGeo, leafMat);
        l2.position.set(0.11, 0.14, 0);
        l2.rotation.z = -0.45;
        this.accessoryGroup.add(l2);
        break;
      }
      case 'mushroom': {
        // Red mushroom cap with white spots
        const capGeo = new THREE.SphereGeometry(0.26, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
        const capMat = new THREE.MeshToonMaterial({ color: 0xff4d6d });
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.set(0.03, 0.03, 0);
        cap.rotation.z = -0.2;
        this.accessoryGroup.add(cap);
        break;
      }
      case 'flower': {
        // Daisy Flower
        const flowerGroup = new THREE.Group();
        flowerGroup.position.set(0.16, 0.04, 0.06);
        flowerGroup.rotation.set(0.2, 0, -0.3);
        this.accessoryGroup.add(flowerGroup);

        const centerGeo = new THREE.SphereGeometry(0.065, 10, 10);
        const centerMat = new THREE.MeshToonMaterial({ color: 0xffd166 });
        flowerGroup.add(new THREE.Mesh(centerGeo, centerMat));
        break;
      }
      case 'frog': {
        // Cute Frog Eyeballs
        const eyeBaseGeo = new THREE.SphereGeometry(0.09, 12, 10);
        const eyeBaseMat = new THREE.MeshToonMaterial({ color: 0x70c030 });
        const pupilGeo = new THREE.SphereGeometry(0.045, 8, 8);
        const pupilMat = new THREE.MeshBasicMaterial({ color: 0x111111 });

        const lBase = new THREE.Mesh(eyeBaseGeo, eyeBaseMat);
        lBase.position.set(-0.14, 0.04, 0.05);
        const lP = new THREE.Mesh(pupilGeo, pupilMat);
        lP.position.set(0, 0.02, 0.06);
        lBase.add(lP);
        this.accessoryGroup.add(lBase);

        const rBase = new THREE.Mesh(eyeBaseGeo, eyeBaseMat);
        rBase.position.set(0.14, 0.04, 0.05);
        const rP = new THREE.Mesh(pupilGeo, pupilMat);
        rP.position.set(0, 0.02, 0.06);
        rBase.add(rP);
        this.accessoryGroup.add(rBase);
        break;
      }
    }
  }

  // ----------------------------------------------------
  // UI LABELS & INDICATORS (Nametag, Voice, Focus, Bubble)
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
    this.nameTagSprite.position.set(0, 1.82, 0);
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
    this.voiceSprite.position.set(0.85, 1.90, 0);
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
    this.focusCanvas.width = 280;
    this.focusCanvas.height = 64;
    this.focusCtx = this.focusCanvas.getContext('2d');

    this.focusTexture = new THREE.CanvasTexture(this.focusCanvas);
    this.focusTexture.minFilter = THREE.LinearFilter;

    const spriteMat = new THREE.SpriteMaterial({ map: this.focusTexture, transparent: true });
    this.focusSprite = new THREE.Sprite(spriteMat);
    this.focusSprite.scale.set(1.65, 0.38, 1);
    this.focusSprite.position.set(0, 2.22, 0);
    this.focusSprite.visible = false;
    this.group.add(this.focusSprite);
  }

  setFocusStatus(text) {
    if (!this.focusSprite || !this.focusCtx) return;
    if (!text) {
      this.focusSprite.visible = false;
      this.focusStatus = null;
      return;
    }
    this.focusStatus = text;
    const ctx = this.focusCtx;
    ctx.clearRect(0, 0, 280, 64);

    const grad = ctx.createLinearGradient(0, 0, 280, 0);
    grad.addColorStop(0, 'rgba(235, 77, 75, 0.95)');
    grad.addColorStop(1, 'rgba(240, 147, 43, 0.95)');
    ctx.fillStyle = grad;
    this.roundRect(ctx, 6, 8, 268, 48, 24, true, false);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    this.roundRect(ctx, 6, 8, 268, 48, 24, false, true);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px "Quicksand", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 140, 32);

    this.focusTexture.needsUpdate = true;
    this.focusSprite.visible = true;
  }

  buildChatBubble() {
    this.bubbleCanvas = document.createElement('canvas');
    this.bubbleCanvas.width = 320;
    this.bubbleCanvas.height = 160;
    this.bubbleCtx = this.bubbleCanvas.getContext('2d');

    this.bubbleTexture = new THREE.CanvasTexture(this.bubbleCanvas);
    this.bubbleTexture.minFilter = THREE.LinearFilter;

    const spriteMat = new THREE.SpriteMaterial({
      map: this.bubbleTexture,
      transparent: true,
      opacity: 0
    });
    this.bubbleSprite = new THREE.Sprite(spriteMat);
    this.bubbleSprite.scale.set(2.0, 1.0, 1);
    this.bubbleSprite.position.set(0, 2.50, 0);
    this.bubbleSprite.visible = false;
    this.group.add(this.bubbleSprite);

    this.bubbleTimer = 0;
  }

  showBubble(text, isEmote = false) {
    const ctx = this.bubbleCtx;
    ctx.clearRect(0, 0, 320, 160);

    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.15)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    this.roundRect(ctx, 16, 16, 288, 100, 24, true, false);
    ctx.shadowColor = 'transparent';

    ctx.beginPath();
    ctx.moveTo(140, 115);
    ctx.lineTo(160, 140);
    ctx.lineTo(180, 115);
    ctx.fill();

    if (isEmote) {
      ctx.fillStyle = '#d63031';
      ctx.font = text.length > 2 ? 'bold 36px "Segoe UI Emoji", sans-serif' : '56px "Segoe UI Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 160, 66);
    } else {
      ctx.fillStyle = '#2d3436';
      ctx.font = 'bold 22px "Quicksand", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (text.length > 18) {
        ctx.font = 'bold 18px "Quicksand", "Segoe UI", sans-serif';
      }
      ctx.fillText(text, 160, 66);
    }

    this.bubbleTexture.needsUpdate = true;
    this.bubbleSprite.material.opacity = 1.0;
    this.bubbleSprite.visible = true;
    this.bubbleTimer = 4.5;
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
  // APPEARANCE UPDATER (Supports dynamic outfit/hair changes)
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
    if (accessory) {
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
  }

  jump(strength = 8.5) {
    this.isJumping = true;
    this.jumpVelocity = strength;
  }

  // ----------------------------------------------------
  // FISHING SYSTEM INTEGRATION
  // ----------------------------------------------------
  setFishing(isFishing) {
    this.isFishing = isFishing;
    if (isFishing) {
      if (!this.rodGroup) {
        this.rodGroup = new THREE.Group();
        this.rodGroup.position.set(0.20, 0.65, 0.25);
        this.rodGroup.rotation.set(-0.35, 0.2, -0.1);

        const poleGeo = new THREE.CylinderGeometry(0.016, 0.032, 1.45, 8);
        const poleMat = new THREE.MeshToonMaterial({ color: 0xd4a373 });
        this.poleMesh = new THREE.Mesh(poleGeo, poleMat);
        this.poleMesh.position.set(0, 0.70, 0.2);
        this.poleMesh.rotation.x = 0.55;
        this.rodGroup.add(this.poleMesh);

        this.rodTipAnchor = new THREE.Object3D();
        this.rodTipAnchor.position.set(0, 0.72, 0);
        this.poleMesh.add(this.rodTipAnchor);

        const lineGeo = new THREE.CylinderGeometry(0.003, 0.003, 0.95, 4);
        const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        this.lineMesh = new THREE.Mesh(lineGeo, lineMat);
        this.lineMesh.position.set(0, 0.70, 0.85);
        this.rodGroup.add(this.lineMesh);

        this.modelGroup.add(this.rodGroup);
      }
    } else {
      if (this.rodGroup) {
        this.modelGroup.remove(this.rodGroup);
        this.rodGroup = null;
        this.rodTipAnchor = null;
      }
    }
  }

  getRodTipWorldPosition(vec) {
    if (this.rodTipAnchor) {
      this.rodTipAnchor.getWorldPosition(vec);
      return vec;
    }
    vec.copy(this.group.position).add(new THREE.Vector3(0, 1.4, 0.8));
    return vec;
  }

  bendRod(isTension) {
    this.isReelingTension = !!isTension;
    if (!this.rodGroup || !this.poleMesh) return;
    if (isTension) {
      this.rodGroup.rotation.x = -0.65;
      this.poleMesh.rotation.x = 0.85;
    } else {
      this.rodGroup.rotation.x = -0.35;
      this.poleMesh.rotation.x = 0.55;
    }
  }

  playCastAnimation(onReleaseBobber, onComplete) {
    this.setFishing(true);
    this.isCastingAnim = true;
    this.castTimer = 0;
    this.onReleaseBobber = onReleaseBobber;
    this.onCastComplete = onComplete;
    this.hasReleasedBobber = false;
  }

  playJerkAnimation(isFinal = false, onComplete = null) {
    this.setFishing(true);
    this.isJerkingAnim = true;
    this.isFinalJerk = isFinal;
    this.jerkTimer = 0;
    this.jerkDuration = isFinal ? 0.75 : 0.42;
    this.onJerkComplete = onComplete;
  }

  // ----------------------------------------------------
  // ANIMATION & PHYSICS TICK (Natural Humanoid Stride)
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

    // 3. Eye Blinking Animation
    this.blinkTimer -= delta;
    if (this.blinkTimer <= 0) {
      this.leftEye.scale.y = 0.1;
      this.rightEye.scale.y = 0.1;
      setTimeout(() => {
        if (this.leftEye && this.rightEye) {
          this.leftEye.scale.y = 1.25;
          this.rightEye.scale.y = 1.25;
        }
      }, 120);
      this.blinkTimer = 2.5 + Math.random() * 4;
    }

    // 4. Remote Player Interpolation
    if (!this.isSelf) {
      this.group.position.lerp(this.targetPos, 0.18);
      let diff = this.targetRot - this.group.rotation.y;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      this.group.rotation.y += diff * 0.2;
    }

    // 5. Walking & Humanoid Animation
    if (this.isMoving) {
      this.walkAnimTime += delta * 10;

      // Subtle hip & spine bounce
      const legStride = Math.sin(this.walkAnimTime);
      this.modelGroup.position.y = Math.abs(Math.sin(this.walkAnimTime)) * 0.05;
      this.modelGroup.rotation.z = legStride * 0.04;

      // Leg swing (Alternating gait)
      this.leftLeg.rotation.x = legStride * 0.65;
      this.rightLeg.rotation.x = -legStride * 0.65;

      // Arm swing (Opposite to leg for natural balance)
      if (!this.isFishing) {
        this.leftArm.rotation.x = -legStride * 0.55;
        this.rightArm.rotation.x = legStride * 0.55;
      }

      this.shadowMesh.scale.setScalar(0.96 + Math.sin(this.walkAnimTime * 2) * 0.04);
    } else {
      // Idle Breathing
      this.walkAnimTime += delta * 2.2;
      const breathe = Math.sin(this.walkAnimTime) * 0.02;

      this.modelGroup.rotation.z = THREE.MathUtils.lerp(this.modelGroup.rotation.z, 0, 0.15);

      if (this.isSitting) {
        // Humanoid Sitting Posture (Legs fold 90 deg forward over chair)
        this.modelGroup.position.y = (this.sitY && this.sitY > 0.1) ? -0.04 : -0.18;
        this.leftLeg.rotation.x = -Math.PI / 2.1;
        this.rightLeg.rotation.x = -Math.PI / 2.1;

        if (this.isTyping || this.isAtDesk) {
          // Hands resting & typing at study desk
          this.torsoGroup.rotation.x = THREE.MathUtils.lerp(this.torsoGroup.rotation.x, 0.12, 0.1);
          const typeTick = this.walkAnimTime * 12;
          this.leftArm.rotation.x = -1.15;
          this.rightArm.rotation.x = -1.15;
          this.leftArm.rotation.z = 0.25;
          this.rightArm.rotation.z = -0.25;
          this.leftHand.position.y = -0.36 + Math.sin(typeTick) * 0.02;
          this.rightHand.position.y = -0.36 + Math.cos(typeTick) * 0.02;
        } else {
          // Relaxed sitting with hands on thighs
          this.torsoGroup.rotation.x = THREE.MathUtils.lerp(this.torsoGroup.rotation.x, 0, 0.1);
          this.leftArm.rotation.x = -0.85;
          this.rightArm.rotation.x = -0.85;
          this.leftArm.rotation.z = 0.15;
          this.rightArm.rotation.z = -0.15;
        }
      } else {
        // Standing Idle
        this.modelGroup.position.y = breathe;
        this.torsoGroup.rotation.x = THREE.MathUtils.lerp(this.torsoGroup.rotation.x, 0, 0.1);
        this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0, 0.15);
        this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0, 0.15);

        if (!this.isFishing) {
          this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, breathe * 0.5, 0.1);
          this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, breathe * 0.5, 0.1);
          this.leftArm.rotation.z = 0.05;
          this.rightArm.rotation.z = -0.05;
        }
      }

      // Fishing Idle Rod Shake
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

    // 6. Fishing Cast & Jerk Animations
    if (this.isCastingAnim && this.rodGroup) {
      this.castTimer += delta;
      const t = this.castTimer;
      if (t < 0.22) {
        const p = t / 0.22;
        this.rodGroup.rotation.x = -0.35 - p * 0.75;
      } else if (t < 0.44) {
        const p = (t - 0.22) / 0.22;
        this.rodGroup.rotation.x = -1.1 + p * 1.35;
        if (!this.hasReleasedBobber && p > 0.4) {
          this.hasReleasedBobber = true;
          if (this.onReleaseBobber) this.onReleaseBobber();
        }
      } else if (t < 0.65) {
        const p = (t - 0.44) / 0.21;
        this.rodGroup.rotation.x = 0.25 - p * 0.60;
      } else {
        this.isCastingAnim = false;
        this.rodGroup.rotation.x = -0.35;
        if (this.onCastComplete) this.onCastComplete();
      }
    }

    if (this.isJerkingAnim && this.rodGroup) {
      this.jerkTimer += delta;
      const t = this.jerkTimer;
      const dur = this.jerkDuration;

      if (!this.isFinalJerk) {
        if (t < 0.12) {
          const p = t / 0.12;
          this.modelGroup.rotation.x = -p * 0.25;
          this.rodGroup.rotation.x = -0.65 - p * 0.85;
        } else if (t < dur) {
          const p = (t - 0.12) / (dur - 0.12);
          this.modelGroup.rotation.x = -0.25 + p * 0.25;
          this.rodGroup.rotation.x = -1.5 + p * 0.85 + Math.sin(t * 36) * 0.08;
        } else {
          this.isJerkingAnim = false;
          this.modelGroup.rotation.x = 0;
          this.rodGroup.rotation.x = -0.65;
          if (this.onJerkComplete) this.onJerkComplete();
        }
      } else {
        if (t < 0.25) {
          const p = t / 0.25;
          this.modelGroup.rotation.x = -p * 0.40;
          this.rodGroup.rotation.x = -0.65 - p * 1.25;
        } else if (t < dur) {
          const p = (t - 0.25) / (dur - 0.25);
          this.modelGroup.rotation.x = -0.40 + p * 0.40;
          this.rodGroup.rotation.x = -1.9 + p * 1.55;
        } else {
          this.isJerkingAnim = false;
          this.modelGroup.rotation.x = 0;
          this.rodGroup.rotation.x = -0.35;
          if (this.onJerkComplete) this.onJerkComplete();
        }
      }
    }
  }

  destroy() {
    this.setFishing(false);
    if (this.group.parent) {
      this.group.parent.remove(this.group);
    }
  }
}
