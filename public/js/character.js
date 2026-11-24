import * as THREE from '/three/build/three.module.js';

// Procedural 3D Cozy Character
export class CozyCharacter {
  constructor(options = {}) {
    this.id = options.id || 'player';
    this.name = options.name || 'Bạn nhỏ';
    this.color = options.color || '#ffb7b2';
    this.accessory = options.accessory || 'sprout';
    this.isSelf = options.isSelf || false;

    this.group = new THREE.Group();
    this.group.position.set(options.x || 0, options.y || 0, options.z || 0);
    this.group.rotation.y = options.rotation || 0;

    // Movement & state variables
    this.targetPos = new THREE.Vector3(options.x || 0, options.y || 0, options.z || 0);
    this.targetRot = options.rotation || 0;
    this.isMoving = false;
    this.isSitting = false;
    this.isJumping = false;
    this.jumpVelocity = 0;
    this.gravity = -24;
    this.walkAnimTime = Math.random() * 10;
    this.blinkTimer = 2 + Math.random() * 3;

    // Build the visual model
    this.buildMesh();
    this.buildNameTag();
    this.buildChatBubble();
    this.buildFocusIndicator();
  }

  buildMesh() {
    this.modelGroup = new THREE.Group();
    this.group.add(this.modelGroup);

    // 1. Soft Rounded Body (Bean / Pill Shape)
    const bodyGeo = new THREE.CylinderGeometry(0.42, 0.44, 0.75, 18);
    const bodyMat = new THREE.MeshToonMaterial({
      color: new THREE.Color(this.color),
      roughness: 0.4,
    });
    this.bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    this.bodyMesh.position.y = 0.58;
    this.bodyMesh.castShadow = true;
    this.bodyMesh.receiveShadow = false;
    this.modelGroup.add(this.bodyMesh);

    // Head sphere on top of body for smooth capsule look
    const headTopGeo = new THREE.SphereGeometry(0.42, 18, 14);
    const headTopMesh = new THREE.Mesh(headTopGeo, bodyMat);
    headTopMesh.position.y = 0.38;
    this.bodyMesh.add(headTopMesh);

    // Bottom sphere
    const bottomGeo = new THREE.SphereGeometry(0.43, 18, 14);
    const bottomMesh = new THREE.Mesh(bottomGeo, bodyMat);
    bottomMesh.position.y = -0.36;
    this.bodyMesh.add(bottomMesh);

    // 2. Cute Face Details
    this.faceGroup = new THREE.Group();
    this.faceGroup.position.set(0, 0.65, 0.38);
    this.modelGroup.add(this.faceGroup);

    // Eyes
    const eyeGeo = new THREE.SphereGeometry(0.055, 12, 12);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x222222 });
    
    this.leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    this.leftEye.position.set(-0.16, 0.05, 0.05);
    this.faceGroup.add(this.leftEye);

    this.rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    this.rightEye.position.set(0.16, 0.05, 0.05);
    this.faceGroup.add(this.rightEye);

    // Eye Highlights (Shiny cute sparkle)
    const sparkleGeo = new THREE.SphereGeometry(0.02, 8, 8);
    const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    
    const leftSparkle = new THREE.Mesh(sparkleGeo, sparkleMat);
    leftSparkle.position.set(-0.015, 0.02, 0.04);
    this.leftEye.add(leftSparkle);

    const rightSparkle = new THREE.Mesh(sparkleGeo, sparkleMat);
    rightSparkle.position.set(-0.015, 0.02, 0.04);
    this.rightEye.add(rightSparkle);

    // Soft Blushing Cheeks (Pink oval)
    const blushGeo = new THREE.SphereGeometry(0.065, 10, 8);
    blushGeo.scale(1.2, 0.6, 0.3);
    const blushMat = new THREE.MeshBasicMaterial({ color: 0xff7b90, transparent: true, opacity: 0.8 });

    const leftBlush = new THREE.Mesh(blushGeo, blushMat);
    leftBlush.position.set(-0.25, -0.04, 0.02);
    this.faceGroup.add(leftBlush);

    const rightBlush = new THREE.Mesh(blushGeo, blushMat);
    rightBlush.position.set(0.25, -0.04, 0.02);
    this.faceGroup.add(rightBlush);

    // Cute Mouth (Tiny smile or dot)
    const mouthGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.05, 8);
    mouthGeo.rotateZ(Math.PI / 2);
    const mouthMat = new THREE.MeshBasicMaterial({ color: 0x332222 });
    const mouth = new THREE.Mesh(mouthGeo, mouthMat);
    mouth.position.set(0, -0.05, 0.06);
    this.faceGroup.add(mouth);

    // 3. Cute Feet (Little paws that waddle)
    const footGeo = new THREE.SphereGeometry(0.12, 12, 10);
    footGeo.scale(1, 0.6, 1.4);
    const footMat = new THREE.MeshToonMaterial({ color: 0xffffff });

    this.leftFoot = new THREE.Mesh(footGeo, footMat);
    this.leftFoot.position.set(-0.22, 0.08, 0.05);
    this.leftFoot.castShadow = true;
    this.modelGroup.add(this.leftFoot);

    this.rightFoot = new THREE.Mesh(footGeo, footMat);
    this.rightFoot.position.set(0.22, 0.08, 0.05);
    this.rightFoot.castShadow = true;
    this.modelGroup.add(this.rightFoot);

    // Cute Hands / Paws (For resting, waddling, and typing/writing at desks)
    const handGeo = new THREE.SphereGeometry(0.09, 12, 10);
    handGeo.scale(1.1, 0.7, 1.3);
    const handMat = new THREE.MeshToonMaterial({ color: 0xffffff });

    this.leftHand = new THREE.Mesh(handGeo, handMat);
    this.leftHand.position.set(-0.34, 0.46, 0.12);
    this.leftHand.castShadow = true;
    this.modelGroup.add(this.leftHand);

    this.rightHand = new THREE.Mesh(handGeo, handMat);
    this.rightHand.position.set(0.34, 0.46, 0.12);
    this.rightHand.castShadow = true;
    this.modelGroup.add(this.rightHand);

    // 4. Cute Head Accessory
    this.buildAccessory();

    // 5. Soft Ground Shadow Blob
    const shadowGeo = new THREE.CircleGeometry(0.48, 16);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x1a2e22,
      transparent: true,
      opacity: 0.28,
      depthWrite: false
    });
    this.shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.y = 0.02;
    this.group.add(this.shadowMesh);
  }

  buildAccessory() {
    this.accessoryGroup = new THREE.Group();
    // Head top is at y = 0.58 (body) + 0.38 (head center) + 0.42 (head radius) = 1.38
    this.accessoryGroup.position.set(0, 1.36, 0);
    this.modelGroup.add(this.accessoryGroup);

    switch (this.accessory) {
      case 'sprout': {
        // Green Sprout with stem and two broad cute leaves
        const stemGeo = new THREE.CylinderGeometry(0.03, 0.04, 0.24, 8);
        const stemMat = new THREE.MeshToonMaterial({ color: 0x52b788 });
        const stem = new THREE.Mesh(stemGeo, stemMat);
        stem.position.y = 0.12;
        this.accessoryGroup.add(stem);

        const leafGeo = new THREE.SphereGeometry(0.12, 8, 8);
        leafGeo.scale(1.8, 0.35, 0.9);
        const leafMat = new THREE.MeshToonMaterial({ color: 0x74c69d });
        
        const leaf1 = new THREE.Mesh(leafGeo, leafMat);
        leaf1.position.set(-0.16, 0.22, 0);
        leaf1.rotation.z = 0.5;
        this.accessoryGroup.add(leaf1);

        const leaf2 = new THREE.Mesh(leafGeo, leafMat);
        leaf2.position.set(0.16, 0.22, 0);
        leaf2.rotation.z = -0.5;
        this.accessoryGroup.add(leaf2);
        break;
      }
      case 'cat': {
        // Cute Pointy Cat Ears sitting on top sides of head
        const earGeo = new THREE.ConeGeometry(0.18, 0.32, 4);
        const earMat = new THREE.MeshToonMaterial({ color: new THREE.Color(this.color) });
        const innerEarGeo = new THREE.ConeGeometry(0.11, 0.22, 4);
        const innerEarMat = new THREE.MeshBasicMaterial({ color: 0xffafcc });

        // Left Ear
        const leftEar = new THREE.Mesh(earGeo, earMat);
        leftEar.position.set(-0.25, 0.06, 0.02);
        leftEar.rotation.set(-0.1, 0, 0.35);
        const leftInner = new THREE.Mesh(innerEarGeo, innerEarMat);
        leftInner.position.set(0, 0.02, 0.04);
        leftEar.add(leftInner);
        this.accessoryGroup.add(leftEar);

        // Right Ear
        const rightEar = new THREE.Mesh(earGeo, earMat);
        rightEar.position.set(0.25, 0.06, 0.02);
        rightEar.rotation.set(-0.1, 0, -0.35);
        const rightInner = new THREE.Mesh(innerEarGeo, innerEarMat);
        rightInner.position.set(0, 0.02, 0.04);
        rightEar.add(rightInner);
        this.accessoryGroup.add(rightEar);
        break;
      }
      case 'mushroom': {
        // Red mushroom cap with white spots tilted stylishly like a beret
        const capGeo = new THREE.SphereGeometry(0.36, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
        const capMat = new THREE.MeshToonMaterial({ color: 0xff4d6d });
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.set(0.04, 0.04, 0);
        cap.rotation.z = -0.22;
        this.accessoryGroup.add(cap);

        const spotGeo = new THREE.SphereGeometry(0.065, 8, 8);
        const spotMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        
        const spot1 = new THREE.Mesh(spotGeo, spotMat);
        spot1.position.set(0, 0.28, 0.12);
        cap.add(spot1);
        const spot2 = new THREE.Mesh(spotGeo, spotMat);
        spot2.position.set(-0.22, 0.16, 0.05);
        cap.add(spot2);
        const spot3 = new THREE.Mesh(spotGeo, spotMat);
        spot3.position.set(0.22, 0.16, 0.05);
        cap.add(spot3);
        const spot4 = new THREE.Mesh(spotGeo, spotMat);
        spot4.position.set(0, 0.22, -0.15);
        cap.add(spot4);
        break;
      }
      case 'flower': {
        // Daisy Flower perched on top-right of head
        const flowerGroup = new THREE.Group();
        flowerGroup.position.set(0.24, 0.05, 0.08);
        flowerGroup.rotation.set(0.2, 0, -0.3);
        this.accessoryGroup.add(flowerGroup);

        const centerGeo = new THREE.SphereGeometry(0.09, 10, 10);
        const centerMat = new THREE.MeshToonMaterial({ color: 0xffd166 });
        const center = new THREE.Mesh(centerGeo, centerMat);
        flowerGroup.add(center);

        const petalMat = new THREE.MeshToonMaterial({ color: 0xffffff });
        for (let i = 0; i < 6; i++) {
          const petalGeo = new THREE.SphereGeometry(0.06, 8, 8);
          petalGeo.scale(1.7, 0.4, 0.9);
          const petal = new THREE.Mesh(petalGeo, petalMat);
          const angle = (i / 6) * Math.PI * 2;
          petal.position.set(Math.cos(angle) * 0.12, Math.sin(angle) * 0.12, 0);
          petal.rotation.z = angle;
          center.add(petal);
        }
        break;
      }
      case 'frog': {
        // Cute Big Frog Eyeballs looking forward
        const eyeBaseGeo = new THREE.SphereGeometry(0.14, 12, 10);
        const eyeBaseMat = new THREE.MeshToonMaterial({ color: 0x70c030 });
        const pupilGeo = new THREE.SphereGeometry(0.07, 8, 8);
        const pupilMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
        const shineGeo = new THREE.SphereGeometry(0.025, 6, 6);
        const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

        // Left Eye
        const leftBase = new THREE.Mesh(eyeBaseGeo, eyeBaseMat);
        leftBase.position.set(-0.22, 0.06, 0.06);
        const leftP = new THREE.Mesh(pupilGeo, pupilMat);
        leftP.position.set(0, 0.02, 0.1);
        const leftS = new THREE.Mesh(shineGeo, shineMat);
        leftS.position.set(0.02, 0.02, 0.04);
        leftP.add(leftS);
        leftBase.add(leftP);
        this.accessoryGroup.add(leftBase);

        // Right Eye
        const rightBase = new THREE.Mesh(eyeBaseGeo, eyeBaseMat);
        rightBase.position.set(0.22, 0.06, 0.06);
        const rightP = new THREE.Mesh(pupilGeo, pupilMat);
        rightP.position.set(0, 0.02, 0.1);
        const rightS = new THREE.Mesh(shineGeo, shineMat);
        rightS.position.set(0.02, 0.02, 0.04);
        rightP.add(rightS);
        rightBase.add(rightP);
        this.accessoryGroup.add(rightBase);
        break;
      }
      case 'crown': {
        // Royal Golden Crown for Admin with sparkling gem tips
        const crownGroup = new THREE.Group();
        crownGroup.position.set(0, 0.08, 0);
        this.accessoryGroup.add(crownGroup);

        const ringGeo = new THREE.CylinderGeometry(0.24, 0.22, 0.12, 16, 1, true);
        const goldMat = new THREE.MeshToonMaterial({ color: 0xf1c40f });
        const ring = new THREE.Mesh(ringGeo, goldMat);
        ring.position.y = 0.06;
        crownGroup.add(ring);

        // 5 Crown spikes with points
        for (let i = 0; i < 5; i++) {
          const spikeGeo = new THREE.ConeGeometry(0.065, 0.16, 4);
          const spike = new THREE.Mesh(spikeGeo, goldMat);
          const angle = (i / 5) * Math.PI * 2;
          spike.position.set(Math.cos(angle) * 0.23, 0.18, Math.sin(angle) * 0.23);
          crownGroup.add(spike);

          // Sparkling gem tip
          const gemGeo = new THREE.SphereGeometry(0.025, 6, 6);
          const gemMat = new THREE.MeshBasicMaterial({ color: (i % 2 === 0) ? 0xe74c3c : 0x00d2d3 });
          const gem = new THREE.Mesh(gemGeo, gemMat);
          gem.position.set(Math.cos(angle) * 0.23, 0.26, Math.sin(angle) * 0.23);
          crownGroup.add(gem);
        }
        break;
      }
      case 'glasses': {
        // Round Golden/Black Academic Glasses on face
        const glassesGroup = new THREE.Group();
        glassesGroup.position.set(0, -0.68, 0.44);
        this.accessoryGroup.add(glassesGroup);

        const frameMat = new THREE.MeshToonMaterial({ color: 0x222f3e });
        const lensMat = new THREE.MeshBasicMaterial({ color: 0xdff9fb, transparent: true, opacity: 0.5 });

        // Left Rim & Lens
        const rimGeo = new THREE.TorusGeometry(0.09, 0.016, 8, 16);
        const lRim = new THREE.Mesh(rimGeo, frameMat);
        lRim.position.set(-0.16, 0, 0);
        glassesGroup.add(lRim);

        const lensGeo = new THREE.CircleGeometry(0.08, 16);
        const lLens = new THREE.Mesh(lensGeo, lensMat);
        lLens.position.set(-0.16, 0, 0.005);
        glassesGroup.add(lLens);

        // Right Rim & Lens
        const rRim = new THREE.Mesh(rimGeo, frameMat);
        rRim.position.set(0.16, 0, 0);
        glassesGroup.add(rRim);

        const rLens = new THREE.Mesh(lensGeo, lensMat);
        rLens.position.set(0.16, 0, 0.005);
        glassesGroup.add(rLens);

        // Center Bridge
        const bridgeGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.1, 6);
        bridgeGeo.rotateZ(Math.PI / 2);
        const bridge = new THREE.Mesh(bridgeGeo, frameMat);
        bridge.position.set(0, 0.02, 0);
        glassesGroup.add(bridge);
        break;
      }
      case 'gradcap': {
        // Classic Academic Mortarboard Graduation Cap
        const capGroup = new THREE.Group();
        capGroup.position.set(0, 0.04, 0);
        this.accessoryGroup.add(capGroup);

        const capMat = new THREE.MeshToonMaterial({ color: 0x1e272e });
        const skullGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.14, 16);
        const skull = new THREE.Mesh(skullGeo, capMat);
        skull.position.y = 0.07;
        capGroup.add(skull);

        // Square Board tilted slightly
        const boardGeo = new THREE.BoxGeometry(0.58, 0.035, 0.58);
        const board = new THREE.Mesh(boardGeo, capMat);
        board.position.y = 0.15;
        board.rotation.y = Math.PI / 4;
        board.rotation.z = -0.06;
        capGroup.add(board);

        // Golden Button & Tassel
        const goldMat = new THREE.MeshToonMaterial({ color: 0xfbc531 });
        const btnGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.02, 8);
        const btn = new THREE.Mesh(btnGeo, goldMat);
        btn.position.y = 0.17;
        capGroup.add(btn);

        // Tassel cord hanging off left side
        const cordGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.24, 4);
        const cord = new THREE.Mesh(cordGeo, goldMat);
        cord.position.set(-0.22, 0.08, 0.1);
        cord.rotation.z = 0.45;
        capGroup.add(cord);

        const tasselGeo = new THREE.ConeGeometry(0.035, 0.1, 8);
        const tassel = new THREE.Mesh(tasselGeo, goldMat);
        tassel.position.set(-0.30, -0.02, 0.1);
        capGroup.add(tassel);
        break;
      }
      case 'lightbulb': {
        // Glowing Wisdom Bulb / Eureka Idea Halo hovering softly
        const bulbGroup = new THREE.Group();
        bulbGroup.position.set(0, 0.18, 0);
        this.accessoryGroup.add(bulbGroup);

        // Glass Bulb sphere + cone base
        const glassMat = new THREE.MeshBasicMaterial({ color: 0xfffa65, transparent: true, opacity: 0.9 });
        const sphereGeo = new THREE.SphereGeometry(0.16, 14, 12);
        const sphere = new THREE.Mesh(sphereGeo, glassMat);
        sphere.position.y = 0.16;
        bulbGroup.add(sphere);

        // Base screw
        const baseMat = new THREE.MeshToonMaterial({ color: 0x718093 });
        const baseGeo = new THREE.CylinderGeometry(0.07, 0.06, 0.08, 10);
        const base = new THREE.Mesh(baseGeo, baseMat);
        base.position.y = 0.04;
        bulbGroup.add(base);

        // Filament inside
        const filMat = new THREE.MeshBasicMaterial({ color: 0xff9f1a });
        const filGeo = new THREE.TorusGeometry(0.06, 0.015, 6, 8, Math.PI);
        const fil = new THREE.Mesh(filGeo, filMat);
        fil.position.y = 0.16;
        fil.rotation.x = Math.PI / 2;
        bulbGroup.add(fil);

        // Radiant halo ring
        const haloGeo = new THREE.RingGeometry(0.24, 0.28, 24);
        const haloMat = new THREE.MeshBasicMaterial({ color: 0xfffa65, side: THREE.DoubleSide, transparent: true, opacity: 0.6 });
        const halo = new THREE.Mesh(haloGeo, haloMat);
        halo.position.y = 0.16;
        halo.rotation.x = Math.PI / 2;
        bulbGroup.add(halo);
        break;
      }
    }
  }

  buildNameTag() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    // Soft rounded pill background
    ctx.fillStyle = 'rgba(25, 30, 45, 0.65)';
    this.roundRect(ctx, 10, 10, 236, 44, 22, true, false);

    // Player text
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
    this.nameTagSprite.position.set(0, 1.95, 0);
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
    this.voiceSprite.scale.set(0.42, 0.42, 1);
    this.voiceSprite.position.set(0.85, 2.05, 0);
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
    this.focusSprite.position.set(0, 2.38, 0);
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

    // Glowing warm focus badge (tomato orange / gold gradient)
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
    this.bubbleSprite.position.set(0, 2.65, 0);
    this.bubbleSprite.visible = false;
    this.group.add(this.bubbleSprite);

    this.bubbleTimer = 0;
  }

  showBubble(text, isEmote = false) {
    const ctx = this.bubbleCtx;
    ctx.clearRect(0, 0, 320, 160);

    // Draw comic bubble with pointer
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.15)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    this.roundRect(ctx, 16, 16, 288, 100, 24, true, false);
    ctx.shadowColor = 'transparent';

    // Bubble pointer down
    ctx.beginPath();
    ctx.moveTo(140, 115);
    ctx.lineTo(160, 140);
    ctx.lineTo(180, 115);
    ctx.fill();

    // Content inside bubble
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
      
      // Wrap text if needed
      if (text.length > 18) {
        ctx.font = 'bold 18px "Quicksand", "Segoe UI", sans-serif';
      }
      ctx.fillText(text, 160, 66);
    }

    this.bubbleTexture.needsUpdate = true;
    this.bubbleSprite.material.opacity = 1.0;
    this.bubbleSprite.visible = true;
    this.bubbleTimer = 4.5; // display for 4.5 seconds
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

  updateAppearance(color, accessory, displayName) {
    if (color && color !== this.color) {
      this.color = color;
      if (this.bodyMesh && this.bodyMesh.material) {
        this.bodyMesh.material.color.set(color);
      }
    }

    if (accessory) {
      this.accessory = accessory;
    }

    // Always rebuild accessory so cat ears match new color or new accessory applies
    if (this.accessoryGroup) {
      this.modelGroup.remove(this.accessoryGroup);
    }
    this.buildAccessory();

    if (displayName && displayName !== this.name) {
      this.name = displayName;
      if (this.nameTagSprite) {
        this.group.remove(this.nameTagSprite);
      }
      this.buildNameTag();
    }
  }

  jump(strength = 8.5) {
    this.isJumping = true;
    this.jumpVelocity = strength;
  }

  setFishing(isFishing) {
    this.isFishing = isFishing;
    if (isFishing) {
      if (!this.rodGroup) {
        this.rodGroup = new THREE.Group();
        this.rodGroup.position.set(0.25, 0.45, 0.3);
        this.rodGroup.rotation.set(-0.35, 0.2, -0.1);

        // Bamboo pole
        const poleGeo = new THREE.CylinderGeometry(0.018, 0.035, 1.4, 8);
        const poleMat = new THREE.MeshToonMaterial({ color: 0xd4a373 });
        this.poleMesh = new THREE.Mesh(poleGeo, poleMat);
        this.poleMesh.position.set(0, 0.65, 0.2);
        this.poleMesh.rotation.x = 0.55;
        this.rodGroup.add(this.poleMesh);

        // Rod tip anchor for dynamic fishing line and splash calculations
        this.rodTipAnchor = new THREE.Object3D();
        this.rodTipAnchor.position.set(0, 0.7, 0);
        this.poleMesh.add(this.rodTipAnchor);

        // Fishing string
        const lineGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.9, 4);
        const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        this.lineMesh = new THREE.Mesh(lineGeo, lineMat);
        this.lineMesh.position.set(0, 0.65, 0.85);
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
    this.bendRod(true);
    this.isJerkingAnim = true;
    this.jerkTimer = 0;
    this.isFinalJerk = isFinal;
    this.jerkDuration = isFinal ? 0.65 : 0.36;
    this.onJerkComplete = onComplete;
  }

  playDigAnimation(onComplete) {
    this.isDiggingAnim = true;
    this.digTimer = 0;
    this.onDigComplete = onComplete;
  }

  showCaughtFish3D(fishData = {}) {
    this.setFishing(false);

    if (this.caughtFishGroup) {
      this.modelGroup.remove(this.caughtFishGroup);
      this.caughtFishGroup = null;
    }

    const fishGroup = new THREE.Group();
    // Held up high and proud in front of character like Animal Crossing!
    fishGroup.position.set(0, 1.48, 0.45);
    this.modelGroup.add(fishGroup);

    const name = fishData.name || '';
    let fishColor = 0xffa500;
    if (name.includes('Nemo')) fishColor = 0xff5400;
    else if (name.includes('Nóc')) fishColor = 0xffee32;
    else if (name.includes('Bạch Tuộc')) fishColor = 0xff70a6;
    else if (name.includes('Rùa')) fishColor = 0x52b788;
    else if (name.includes('Ngọc')) fishColor = 0x70d6ff;
    else if (name.includes('Thư')) fishColor = 0x06d6a0;

    if (name.includes('Thư')) {
      // Bottle mesh
      const botGeo = new THREE.CylinderGeometry(0.12, 0.13, 0.45, 8);
      const botMat = new THREE.MeshToonMaterial({ color: 0x83c5be, transparent: true, opacity: 0.85 });
      const bottle = new THREE.Mesh(botGeo, botMat);
      bottle.rotation.z = Math.PI / 4;
      fishGroup.add(bottle);
      const corkGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8);
      const cork = new THREE.Mesh(corkGeo, new THREE.MeshToonMaterial({ color: 0x9c6644 }));
      cork.position.set(-0.18, 0.18, 0);
      fishGroup.add(cork);
    } else {
      // 3D Fish Body - Plump, vibrant and cute!
      const bodyGeo = new THREE.SphereGeometry(0.3, 14, 12);
      bodyGeo.scale(1.9, 0.9, 0.6);
      const bodyMat = new THREE.MeshToonMaterial({ color: fishColor, roughness: 0.25 });
      const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
      fishGroup.add(bodyMesh);

      // Cute Big Fish Eyes
      const eyeGeo = new THREE.SphereGeometry(0.07, 8, 8);
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
      const lEye = new THREE.Mesh(eyeGeo, eyeMat);
      lEye.position.set(0.3, 0.1, 0.13);
      fishGroup.add(lEye);
      const rEye = new THREE.Mesh(eyeGeo, eyeMat);
      rEye.position.set(0.3, 0.1, -0.13);
      fishGroup.add(rEye);

      // Cute white catchlights in eyes
      const shineGeo = new THREE.SphereGeometry(0.024, 6, 6);
      const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const lShine = new THREE.Mesh(shineGeo, shineMat);
      lShine.position.set(0.34, 0.13, 0.15);
      fishGroup.add(lShine);
      const rShine = new THREE.Mesh(shineGeo, shineMat);
      rShine.position.set(0.34, 0.13, -0.11);
      fishGroup.add(rShine);

      // Flapping Tail
      const tailGeo = new THREE.ConeGeometry(0.22, 0.42, 4);
      tailGeo.rotateX(Math.PI / 2);
      const tailMesh = new THREE.Mesh(tailGeo, bodyMat);
      tailMesh.position.set(-0.55, 0, 0);
      fishGroup.add(tailMesh);
      this.caughtFishTail = tailMesh;

      // Dorsal Fin
      const finGeo = new THREE.ConeGeometry(0.1, 0.26, 4);
      const finMesh = new THREE.Mesh(finGeo, bodyMat);
      finMesh.position.set(0, 0.28, 0);
      fishGroup.add(finMesh);
    }

    // Sparkles circling the fish
    const sparkCount = 12;
    const sparkGeo = new THREE.BufferGeometry();
    const sparkPos = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      const a = (i / sparkCount) * Math.PI * 2;
      sparkPos[i * 3 + 0] = Math.cos(a) * 0.55;
      sparkPos[i * 3 + 1] = (Math.random() - 0.5) * 0.45;
      sparkPos[i * 3 + 2] = Math.sin(a) * 0.55;
    }
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xffd166,
      size: 0.18,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending
    });
    this.sparklePoints = new THREE.Points(sparkGeo, sparkMat);
    fishGroup.add(this.sparklePoints);

    this.caughtFishGroup = fishGroup;
    this.caughtFishTimer = 18.0; // Stay held while celebrating
  }

  update(delta) {
    // 1. Jump physics & Dynamic Ground Height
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

    // 2. Chat bubble timer fade
    if (this.bubbleTimer > 0) {
      this.bubbleTimer -= delta;
      if (this.bubbleTimer <= 0) {
        this.bubbleSprite.visible = false;
      } else if (this.bubbleTimer < 0.6) {
        this.bubbleSprite.material.opacity = this.bubbleTimer / 0.6;
      }
    }

    // 3. Eye blinking animation
    this.blinkTimer -= delta;
    if (this.blinkTimer <= 0) {
      this.leftEye.scale.y = 0.1;
      this.rightEye.scale.y = 0.1;
      setTimeout(() => {
        if (this.leftEye) {
          this.leftEye.scale.y = 1;
          this.rightEye.scale.y = 1;
        }
      }, 120);
      this.blinkTimer = 2.5 + Math.random() * 4;
    }

    // 4. Remote player position interpolation (smoothing)
    if (!this.isSelf) {
      this.group.position.lerp(this.targetPos, 0.18);
      // Smooth rotation
      let diff = this.targetRot - this.group.rotation.y;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      this.group.rotation.y += diff * 0.2;
    }

    // 5. Walking & Waddling Animation
    if (this.isMoving) {
      this.walkAnimTime += delta * 12;
      
      // Side-to-side body waddle (penguin style)
      this.modelGroup.rotation.z = Math.sin(this.walkAnimTime) * 0.14;
      this.modelGroup.position.y = Math.abs(Math.sin(this.walkAnimTime)) * 0.12;

      // Feet stepping motion
      this.leftFoot.position.z = Math.sin(this.walkAnimTime) * 0.18;
      this.rightFoot.position.z = -Math.sin(this.walkAnimTime) * 0.18;
      this.leftFoot.position.y = 0.08 + Math.max(0, -Math.cos(this.walkAnimTime)) * 0.1;
      this.rightFoot.position.y = 0.08 + Math.max(0, Math.cos(this.walkAnimTime)) * 0.1;

      // Hands swinging motion when walking
      if (this.leftHand && this.rightHand) {
        this.leftHand.position.set(-0.34, 0.46 - Math.sin(this.walkAnimTime) * 0.08, 0.12 - Math.sin(this.walkAnimTime) * 0.16);
        this.rightHand.position.set(0.34, 0.46 + Math.sin(this.walkAnimTime) * 0.08, 0.12 + Math.sin(this.walkAnimTime) * 0.16);
      }

      // Shadow squish
      this.shadowMesh.scale.setScalar(0.95 + Math.sin(this.walkAnimTime * 2) * 0.05);
    } else {
      // Idle breathing animation
      this.walkAnimTime += delta * 2.2;
      const breathe = Math.sin(this.walkAnimTime) * 0.025;

      if (!this.isCastingAnim && !this.isDiggingAnim && !this.isJerkingAnim) {
        this.modelGroup.position.y = breathe;
        this.modelGroup.rotation.z = THREE.MathUtils.lerp(this.modelGroup.rotation.z, 0, 0.15);
        this.leftFoot.position.set(-0.22, 0.08, 0.05);
        this.rightFoot.position.set(0.22, 0.08, 0.05);
      }

      if (this.isSitting) {
        // If sitting on elevated furniture (chair/bench/sofa), body sits naturally on cushion
        this.modelGroup.position.y = (this.sitY && this.sitY > 0.1) ? -0.06 : -0.22;
        this.leftFoot.position.set(-0.18, 0.10, 0.28);
        this.rightFoot.position.set(0.18, 0.10, 0.28);

        // If sitting at study desk or typing/writing:
        if (this.isTyping || this.isAtDesk) {
          this.modelGroup.rotation.x = THREE.MathUtils.lerp(this.modelGroup.rotation.x, 0.15, 0.1);
          if (this.leftHand && this.rightHand) {
            const typeSpeed = this.walkAnimTime * 12;
            this.leftHand.position.set(-0.16, 0.44 + Math.sin(typeSpeed) * 0.025, 0.44);
            this.rightHand.position.set(0.16, 0.44 + Math.cos(typeSpeed) * 0.025, 0.44);
          }
        } else {
          this.modelGroup.rotation.x = THREE.MathUtils.lerp(this.modelGroup.rotation.x, 0, 0.1);
          if (this.leftHand && this.rightHand) {
            this.leftHand.position.set(-0.30, 0.38, 0.24);
            this.rightHand.position.set(0.30, 0.38, 0.24);
          }
        }
      } else {
        this.modelGroup.rotation.x = THREE.MathUtils.lerp(this.modelGroup.rotation.x, 0, 0.1);
        if (this.leftHand && this.rightHand) {
          this.leftHand.position.set(-0.34, 0.46 + breathe * 0.6, 0.12);
          this.rightHand.position.set(0.34, 0.46 + breathe * 0.6, 0.12);
        }
      }

      if (this.isFishing && this.rodGroup && !this.isCastingAnim && !this.isJerkingAnim) {
        if (this.isReelingTension) {
          // Vibrate / shake rod violently when fish is struggling on line!
          this.rodGroup.rotation.x = -0.65 + Math.sin(this.walkAnimTime * 32) * 0.08;
          this.rodGroup.rotation.z = -0.1 + Math.cos(this.walkAnimTime * 28) * 0.06;
        } else {
          this.rodGroup.rotation.x = -0.35 + Math.sin(this.walkAnimTime * 2.5) * 0.04;
          this.rodGroup.rotation.z = -0.1;
        }
      }
    }

    // 6. Held 3D Fish Animation (flapping tail & bobbing)
    if (this.caughtFishGroup) {
      if (this.caughtFishTimer > 0) {
        this.caughtFishTimer -= delta;
        // Joyful bobbing & wobble
        this.caughtFishGroup.position.y = 1.35 + Math.sin(this.walkAnimTime * 8) * 0.08;
        this.caughtFishGroup.rotation.y = Math.sin(this.walkAnimTime * 4) * 0.2;

        // Rapid flapping tail
        if (this.caughtFishTail) {
          this.caughtFishTail.rotation.y = Math.sin(this.walkAnimTime * 28) * 0.5;
        }

        // Spin sparkles
        if (this.sparklePoints) {
          this.sparklePoints.rotation.y += delta * 2;
        }

        // Smooth shrink-out in the last 0.4s
        if (this.caughtFishTimer < 0.4) {
          const s = Math.max(0.01, this.caughtFishTimer / 0.4);
          this.caughtFishGroup.scale.set(s, s, s);
        }
      } else {
        this.modelGroup.remove(this.caughtFishGroup);
        this.caughtFishGroup = null;
        this.caughtFishTail = null;
        this.sparklePoints = null;
      }
    }

    // 7. Dynamic Casting Wind-up and Throw Animation
    if (this.isCastingAnim && this.rodGroup) {
      this.castTimer += delta;
      if (this.castTimer < 0.26) {
        // Wind back over shoulder
        const p = this.castTimer / 0.26;
        this.rodGroup.rotation.x = -0.35 - p * 0.95;
        this.modelGroup.rotation.x = -p * 0.16;
      } else if (this.castTimer < 0.50) {
        // Dynamic forward whip!
        const p = (this.castTimer - 0.26) / 0.24;
        this.rodGroup.rotation.x = -1.30 + p * 2.15;
        this.modelGroup.rotation.x = -0.16 + p * 0.38;
        if (!this.hasReleasedBobber && this.onReleaseBobber) {
          this.hasReleasedBobber = true;
          this.onReleaseBobber();
        }
      } else if (this.castTimer < 0.78) {
        // Return to resting fishing pose
        const p = (this.castTimer - 0.50) / 0.28;
        this.rodGroup.rotation.x = 0.85 - p * 1.2;
        this.modelGroup.rotation.x = 0.22 - p * 0.22;
      } else {
        this.isCastingAnim = false;
        this.rodGroup.rotation.x = -0.35;
        this.modelGroup.rotation.x = 0;
        if (this.onCastComplete) this.onCastComplete();
      }
    }

    // 8. Digging Treasure Animation
    if (this.isDiggingAnim) {
      this.digTimer += delta;
      const cycle = Math.sin(this.digTimer * 16);
      this.modelGroup.position.y = Math.abs(cycle) * 0.14;
      this.modelGroup.rotation.x = 0.22 + cycle * 0.14;
      if (this.digTimer >= 1.1) {
        this.isDiggingAnim = false;
        this.modelGroup.position.y = 0;
        this.modelGroup.rotation.x = 0;
        if (this.onDigComplete) this.onDigComplete();
      }
    }

    // 9. Powerful Fish Jerk & Struggle Reel Animation (Hiệu ứng giật cần & giật cá)
    if (this.isJerkingAnim && this.rodGroup) {
      this.jerkTimer += delta;
      const t = this.jerkTimer;
      const dur = this.jerkDuration;

      if (!this.isFinalJerk) {
        // Struggle pull / yank against the thrashing fish
        if (t < 0.12) {
          // Rapid heave backwards
          const p = t / 0.12;
          this.modelGroup.rotation.x = -p * 0.35; // Body leans back forcefully!
          this.modelGroup.position.z = -p * 0.14;
          this.modelGroup.position.y = p * 0.07;
          this.rodGroup.rotation.x = -0.65 - p * 0.95; // Rod snaps up/back to -1.6 rad!
          this.leftFoot.position.z = 0.22 * p;
          this.rightFoot.position.z = -0.22 * p;
        } else if (t < dur) {
          // Settle back to tense struggle pose with rod shaking
          const p = (t - 0.12) / (dur - 0.12);
          this.modelGroup.rotation.x = -0.35 + p * 0.25;
          this.modelGroup.position.z = -0.14 + p * 0.14;
          this.modelGroup.position.y = 0.07 - p * 0.07;
          this.rodGroup.rotation.x = -1.6 + p * 0.95 + Math.sin(t * 36) * 0.08;
          this.leftFoot.position.z = 0.22 * (1 - p);
          this.rightFoot.position.z = -0.22 * (1 - p);
        } else {
          this.isJerkingAnim = false;
          this.modelGroup.rotation.x = -0.1;
          this.modelGroup.position.z = 0;
          this.modelGroup.position.y = 0;
          this.rodGroup.rotation.x = -0.65;
          if (this.onJerkComplete) this.onJerkComplete();
        }
      } else {
        // Final catch hook: heave fish completely out of the water!
        if (t < 0.25) {
          const p = t / 0.25;
          this.modelGroup.rotation.x = -p * 0.48; // Full backward lean!
          this.modelGroup.position.y = p * 0.22; // Rise up on toes
          this.rodGroup.rotation.x = -0.65 - p * 1.35; // Huge arc back (-2.0 rad)
          this.rodGroup.position.y = 0.45 + p * 0.32;
        } else if (t < dur) {
          const p = (t - 0.25) / (dur - 0.25);
          this.modelGroup.rotation.x = -0.48 + p * 0.48;
          this.modelGroup.position.y = 0.22 - p * 0.22;
          this.rodGroup.rotation.x = -2.0 + p * 1.65;
          this.rodGroup.position.y = 0.77 - p * 0.32;
        } else {
          this.isJerkingAnim = false;
          this.modelGroup.rotation.x = 0;
          this.modelGroup.position.y = 0;
          this.rodGroup.position.y = 0.45;
          this.rodGroup.rotation.x = -0.35;
          if (this.onJerkComplete) this.onJerkComplete();
        }
      }
    }
  }

  destroy() {
    this.setFishing(false);
    if (this.caughtFishGroup) {
      this.modelGroup.remove(this.caughtFishGroup);
      this.caughtFishGroup = null;
    }
    if (this.group.parent) {
      this.group.parent.remove(this.group);
    }
  }
}
