class SteampunkPedestal3D {
  constructor(app, mainApp) {
    this.app = app;
    this.mainApp = mainApp;
    this.THREE = app.THREE;

    this.fixedGroup = null;
    this.turntableGroup = null;
    this.dynamicPlinthGroup = null;
    this.dynamicArmsGroup = null;

    this.flywheelMesh = null;
    this.flywheelHitMesh = null;
    this.flywheelMat = null;
    this.spinBtnMesh = null;
    this.spinLedMat = null;
    this.bearingGlowMat = null;
    this.apertureMat = null;
    this.tubeGlowMats = [];

    this._compassGroup = null;
    this._compassSweepMesh = null;
    this._compassMat = null;
    this._badgeEl = null;

    this._hoveredTarget = null;
    this._rotateDrag = null;
    this._lastInteractAt = 0;
    this._lastDims = null;
    this._lastFloorDrop = null;
    this._surgeLevel = 0;
    this._surgeIsReward = true;

    this._disposables = [];
    this._sharedMats = null;
    this._cleanupListeners = null;

    this.drumRadius = 0.36;
    this.drumTopY = -0.22;
    this.seamY = -0.38;

    this._buildCore();
    this._installPointerListeners();
  }

  _ensureMaterials() {
    if (this._sharedMats) return this._sharedMats;
    const THREE = this.THREE;

    const brass = new THREE.MeshPhysicalMaterial({
      color: 0xd9a441,
      metalness: 0.88,
      roughness: 0.19,
      clearcoat: 0.45,
      clearcoatRoughness: 0.12
    });
    const copper = new THREE.MeshPhysicalMaterial({
      color: 0xc86d44,
      metalness: 0.85,
      roughness: 0.22,
      clearcoat: 0.35
    });
    const gunmetal = new THREE.MeshStandardMaterial({
      color: 0x1c2430,
      metalness: 0.80,
      roughness: 0.30
    });
    const steel = new THREE.MeshStandardMaterial({
      color: 0x6b7788,
      metalness: 0.82,
      roughness: 0.28
    });
    const walnut = new THREE.MeshStandardMaterial({
      color: 0x3b2314,
      roughness: 0.56,
      metalness: 0.08
    });
    const tubeGlass = new THREE.MeshPhysicalMaterial({
      color: 0xdff6ff,
      transparent: true,
      opacity: 0.34,
      roughness: 0.06,
      metalness: 0.05,
      clearcoat: 1.0,
      depthWrite: false
    });

    this.flywheelMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0ae49,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.08,
      metalness: 0.90,
      roughness: 0.18,
      clearcoat: 0.5
    });
    this.bearingGlowMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.15,
      roughness: 0.2,
      toneMapped: false
    });
    this.apertureMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x00e5ff,
      emissiveIntensity: 1.35,
      roughness: 0.15,
      metalness: 0.1,
      toneMapped: false
    });
    this.spinLedMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xff8800,
      emissiveIntensity: 0.75,
      roughness: 0.18,
      metalness: 0.12
    });

    this._disposables.push(
      brass, copper, gunmetal, steel, walnut, tubeGlass,
      this.flywheelMat, this.bearingGlowMat, this.apertureMat, this.spinLedMat
    );

    this._sharedMats = { brass, copper, gunmetal, steel, walnut, tubeGlass };
    return this._sharedMats;
  }

  _regGeo(geo) {
    this._disposables.push(geo);
    return geo;
  }

  _buildCore() {
    const THREE = this.THREE;
    const mats = this._ensureMaterials();

    // 1. Rotating Turntable Group (mounted inside machineRoot at local (0, dims.minY, 0))
    const tt = new THREE.Group();
    tt.name = 'SteampunkTurntableCarriage';

    const drumPts = [
      new THREE.Vector2(0.00, this.seamY),
      new THREE.Vector2(this.drumRadius * 0.98, this.seamY),
      new THREE.Vector2(this.drumRadius * 1.02, this.seamY + 0.025),
      new THREE.Vector2(this.drumRadius * 0.96, this.seamY + 0.055),
      new THREE.Vector2(this.drumRadius * 0.90, this.drumTopY - 0.04),
      new THREE.Vector2(this.drumRadius * 0.94, this.drumTopY - 0.01),
      new THREE.Vector2(this.drumRadius * 0.72, this.drumTopY),
      new THREE.Vector2(0.00, this.drumTopY)
    ];
    const drumMesh = new THREE.Mesh(this._regGeo(new THREE.LatheGeometry(drumPts, 64)), mats.gunmetal);
    drumMesh.raycast = () => {};
    tt.add(drumMesh);

    // Upper brass bevel ring + glowing plasma aperture in center of turntable
    const topRim = new THREE.Mesh(
      this._regGeo(new THREE.TorusGeometry(this.drumRadius * 0.92, 0.016, 20, 64)),
      mats.brass
    );
    topRim.rotation.x = Math.PI * 0.5;
    topRim.position.y = this.drumTopY;
    topRim.raycast = () => {};
    tt.add(topRim);

    const apertureLens = new THREE.Mesh(
      this._regGeo(new THREE.SphereGeometry(this.drumRadius * 0.54, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.42)),
      this.apertureMat
    );
    apertureLens.scale.y = 0.22;
    apertureLens.position.y = this.drumTopY - 0.01;
    apertureLens.raycast = () => {};
    tt.add(apertureLens);

    // Knurled / notched brass flywheel ring (interactive drag-to-rotate!)
    const flyR = this.drumRadius * 1.09;
    const flyY = this.seamY + 0.075;
    this.flywheelMesh = new THREE.Mesh(
      this._regGeo(new THREE.TorusGeometry(flyR, 0.024, 22, 64)),
      this.flywheelMat
    );
    this.flywheelMesh.rotation.x = Math.PI * 0.5;
    this.flywheelMesh.position.y = flyY;
    this.flywheelMesh.userData.pedestalAction = 'rotateWheel';
    tt.add(this.flywheelMesh);

    // 24 machined brass flywheel grip lugs so rotation is visually unmistakable
    const lugGeo = this._regGeo(new THREE.BoxGeometry(0.018, 0.036, 0.024));
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const lug = new THREE.Mesh(lugGeo, i === 6 ? this.bearingGlowMat : mats.brass);
      lug.position.set(Math.cos(a) * (flyR + 0.018), flyY, Math.sin(a) * (flyR + 0.018));
      lug.rotation.y = -a + Math.PI * 0.5;
      lug.userData.pedestalAction = 'rotateWheel';
      tt.add(lug);
    }

    // Invisible generous hit torus around the flywheel for effortless mouse/touch grabbing
    this.flywheelHitMesh = new THREE.Mesh(
      this._regGeo(new THREE.TorusGeometry(flyR + 0.01, 0.068, 10, 32)),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.flywheelHitMesh.rotation.x = Math.PI * 0.5;
    this.flywheelHitMesh.position.y = flyY;
    this.flywheelHitMesh.userData.pedestalAction = 'rotateWheel';
    this._disposables.push(this.flywheelHitMesh.material);
    tt.add(this.flywheelHitMesh);

    this.dynamicArmsGroup = new THREE.Group();
    tt.add(this.dynamicArmsGroup);
    this.turntableGroup = tt;

    // 2. Fixed Plinth Group (sibling of machineRoot so it stays grounded while turntable spins)
    const fx = new THREE.Group();
    fx.name = 'SteampunkFixedPlinth';

    // Bearing raceway collar & glowing ring right under turntable seam
    const bearingCollar = new THREE.Mesh(
      this._regGeo(new THREE.TorusGeometry(this.drumRadius * 0.98, 0.018, 20, 64)),
      mats.brass
    );
    bearingCollar.rotation.x = Math.PI * 0.5;
    bearingCollar.position.y = this.seamY - 0.012;
    bearingCollar.raycast = () => {};
    fx.add(bearingCollar);

    const bearingGlow = new THREE.Mesh(
      this._regGeo(new THREE.TorusGeometry(this.drumRadius * 0.94, 0.008, 12, 64)),
      this.bearingGlowMat
    );
    bearingGlow.rotation.x = Math.PI * 0.5;
    bearingGlow.position.y = this.seamY + 0.001;
    bearingGlow.raycast = () => {};
    fx.add(bearingGlow);

    // 6 Steampunk Vacuum Tubes around the upper fixed plinth collar
    const tubeGlassGeo = this._regGeo(new THREE.LatheGeometry([
      new THREE.Vector2(0.018, 0.0),
      new THREE.Vector2(0.018, 0.044),
      new THREE.Vector2(0.013, 0.060),
      new THREE.Vector2(0.0, 0.065)
    ], 24));
    const tubeFilGeo = this._regGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.036, 12));
    const tubeCapGeo = this._regGeo(new THREE.CylinderGeometry(0.022, 0.024, 0.014, 24));

    this.tubeGlowMats = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const tr = this.drumRadius * 1.12;
      const tx = Math.cos(a) * tr;
      const tz = Math.sin(a) * tr;
      const ty = this.seamY - 0.075;

      const pipeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(a) * (this.drumRadius * 0.72), ty - 0.05, Math.sin(a) * (this.drumRadius * 0.72)),
        new THREE.Vector3(tx, ty - 0.02, tz),
        new THREE.Vector3(tx, ty + 0.015, tz)
      ]);
      const bracket = new THREE.Mesh(this._regGeo(new THREE.TubeGeometry(pipeCurve, 14, 0.011, 12, false)), mats.copper);
      const sock = new THREE.Mesh(tubeCapGeo, mats.brass);
      sock.position.set(tx, ty + 0.018, tz);
      const glass = new THREE.Mesh(tubeGlassGeo, mats.tubeGlass);
      glass.position.set(tx, ty + 0.024, tz);

      const glowMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x00f2fe,
        emissiveIntensity: 1.4,
        toneMapped: false
      });
      this._disposables.push(glowMat);
      this.tubeGlowMats.push(glowMat);
      const fil = new THREE.Mesh(tubeFilGeo, glowMat);
      fil.position.set(tx, ty + 0.044, tz);

      [bracket, sock, glass, fil].forEach((m) => { m.raycast = () => {}; });
      fx.add(bracket, sock, glass, fil);
    }

    // Front walnut & brass control pod on plinth for Auto-Spin toggle button
    const pod = new THREE.Group();
    pod.position.set(0, this.seamY - 0.14, this.drumRadius * 1.06);
    pod.rotation.x = 0.42;
    const podCase = new THREE.Mesh(this._regGeo(new THREE.BoxGeometry(0.18, 0.055, 0.11)), mats.walnut);
    const podPlate = new THREE.Mesh(this._regGeo(new THREE.BoxGeometry(0.155, 0.012, 0.088)), mats.gunmetal);
    podPlate.position.y = 0.028;
    const btnBezel = new THREE.Mesh(this._regGeo(new THREE.CylinderGeometry(0.032, 0.037, 0.016, 28)), mats.brass);
    btnBezel.position.set(0, 0.036, 0);
    btnBezel.userData.pedestalAction = 'toggleSpin';
    const btnDome = new THREE.Mesh(
      this._regGeo(new THREE.SphereGeometry(0.026, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58)),
      this.spinLedMat
    );
    btnDome.position.set(0, 0.041, 0);
    btnDome.userData.restY = 0.041;
    btnDome.userData.pedestalAction = 'toggleSpin';
    this.spinBtnMesh = btnDome;
    pod.add(podCase, podPlate, btnBezel, btnDome);
    fx.add(pod);

    // AccuDraw-style circular rotation compass (visible while hovering/dragging flywheel)
    this._buildCompassOverlay(fx, flyR, flyY);

    this.dynamicPlinthGroup = new THREE.Group();
    fx.add(this.dynamicPlinthGroup);
    this.fixedGroup = fx;

    this._buildFloatingBadge();
    this._attachToScene();
  }

  _buildCompassOverlay(parent, flyR, flyY) {
    const THREE = this.THREE;
    const cg = new THREE.Group();
    cg.position.y = flyY + 0.005;
    cg.visible = false;
    cg.raycast = () => {};

    const cR = flyR + 0.11;
    this._compassMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
      depthTest: false,
      toneMapped: false
    });
    this._disposables.push(this._compassMat);

    const outerRing = new THREE.Mesh(
      this._regGeo(new THREE.RingGeometry(cR - 0.008, cR, 64)),
      this._compassMat
    );
    outerRing.rotation.x = -Math.PI * 0.5;
    outerRing.renderOrder = 22;
    outerRing.raycast = () => {};
    cg.add(outerRing);

    const tickGeo = this._regGeo(new THREE.BoxGeometry(0.006, 0.004, 0.028));
    const majorTickGeo = this._regGeo(new THREE.BoxGeometry(0.010, 0.005, 0.048));
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const isMajor = i % 6 === 0;
      const tMesh = new THREE.Mesh(isMajor ? majorTickGeo : tickGeo, this._compassMat);
      const rTick = cR + (isMajor ? 0.016 : 0.008);
      tMesh.position.set(Math.cos(a) * rTick, 0, Math.sin(a) * rTick);
      tMesh.rotation.y = -a + Math.PI * 0.5;
      tMesh.renderOrder = 22;
      tMesh.raycast = () => {};
      cg.add(tMesh);
    }

    const sweepMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      depthTest: false,
      toneMapped: false
    });
    this._disposables.push(sweepMat);
    this._compassSweepMesh = new THREE.Mesh(
      this._regGeo(new THREE.CircleGeometry(cR - 0.01, 48, 0, 0.001)),
      sweepMat
    );
    this._compassSweepMesh.rotation.x = -Math.PI * 0.5;
    this._compassSweepMesh.visible = false;
    this._compassSweepMesh.renderOrder = 21;
    this._compassSweepMesh.raycast = () => {};
    cg.add(this._compassSweepMesh);

    this._compassGroup = cg;
    parent.add(cg);
  }

  _buildFloatingBadge() {
    if (typeof document === 'undefined') return;
    const host = this.app?.renderer?.domElement?.parentElement;
    if (!host) return;
    const badge = document.createElement('div');
    badge.style.cssText = [
      'position:absolute',
      'z-index:240',
      'pointer-events:none',
      'display:none',
      'padding:3px 9px',
      'border-radius:999px',
      'background:rgba(10, 15, 25, 0.90)',
      'backdrop-filter:blur(6px)',
      'border:1px solid #d9a441',
      'color:#f8fafc',
      'font-family:monospace',
      'font-size:10.5px',
      'font-weight:700',
      'white-space:nowrap',
      'box-shadow:0 4px 14px rgba(0,0,0,0.6)',
      'transform:translate(18px, 20px)'
    ].join(';');
    host.appendChild(badge);
    this._badgeEl = badge;
  }

  _attachToScene() {
    const mr = this.mainApp?.machineRoot;
    if (!mr) return;
    if (this.turntableGroup && this.turntableGroup.parent !== mr) {
      mr.add(this.turntableGroup);
    }
    const fixedParent = mr.parent || this.app?.scene;
    if (this.fixedGroup && fixedParent && this.fixedGroup.parent !== fixedParent) {
      fixedParent.add(this.fixedGroup);
    }
  }

  _rebuildPlinthColumn(floorDropLocal) {
    const THREE = this.THREE;
    const mats = this._ensureMaterials();
    const g = this.dynamicPlinthGroup;
    if (!g) return;

    while (g.children.length > 0) {
      const c = g.children[0];
      g.remove(c);
      c.geometry?.dispose?.();
    }

    const topY = this.seamY;
    const botY = -Math.max(0.55, floorDropLocal);
    const span = topY - botY;
    const footR = Math.min(0.68, Math.max(0.46, this.drumRadius * 1.48));

    const colPts = [
      new THREE.Vector2(0.00, botY),
      new THREE.Vector2(footR, botY),
      new THREE.Vector2(footR * 0.96, botY + 0.045),
      new THREE.Vector2(footR * 0.78, botY + 0.095),
      new THREE.Vector2(this.drumRadius * 0.62, botY + span * 0.28),
      new THREE.Vector2(this.drumRadius * 0.56, botY + span * 0.58),
      new THREE.Vector2(this.drumRadius * 0.74, topY - 0.14),
      new THREE.Vector2(this.drumRadius * 0.96, topY - 0.025),
      new THREE.Vector2(this.drumRadius * 0.96, topY),
      new THREE.Vector2(0.00, topY)
    ];
    const colMesh = new THREE.Mesh(new THREE.LatheGeometry(colPts, 64), mats.gunmetal);
    colMesh.castShadow = true;
    colMesh.receiveShadow = true;
    colMesh.raycast = () => {};
    g.add(colMesh);

    const footRing = new THREE.Mesh(new THREE.TorusGeometry(footR * 0.88, 0.022, 18, 64), mats.brass);
    footRing.rotation.x = Math.PI * 0.5;
    footRing.position.y = botY + 0.055;
    footRing.raycast = () => {};
    g.add(footRing);

    const waistRing = new THREE.Mesh(new THREE.TorusGeometry(this.drumRadius * 0.60, 0.018, 16, 64), mats.copper);
    waistRing.rotation.x = Math.PI * 0.5;
    waistRing.position.y = botY + span * 0.52;
    waistRing.raycast = () => {};
    g.add(waistRing);

    // 3 sweeping copper buttress conduits down to the plinth foot ring
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 3;
      const legCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(a) * (footR * 0.82), botY + 0.06, Math.sin(a) * (footR * 0.82)),
        new THREE.Vector3(Math.cos(a) * (this.drumRadius * 0.88), botY + span * 0.45, Math.sin(a) * (this.drumRadius * 0.88)),
        new THREE.Vector3(Math.cos(a) * (this.drumRadius * 0.92), topY - 0.06, Math.sin(a) * (this.drumRadius * 0.92))
      ]);
      const pipe = new THREE.Mesh(new THREE.TubeGeometry(legCurve, 24, 0.018, 14, false), mats.copper);
      pipe.raycast = () => {};
      g.add(pipe);
    }

    // In Workshop mode, route a sleek floor umbilical into the grated cable trench (x = -2.25)
    if (this.mainApp?.workshopEnabled && this.mainApp?.machineRoot) {
      const s = this.mainApp.machineRoot.scale.x || 0.42;
      const mx = this.mainApp.machineRoot.position.x;
      const trenchLocalDist = Math.max(0.2, Math.abs(mx - (-2.25)) / s - footR * 0.95);
      const umb = new THREE.Mesh(new THREE.BoxGeometry(trenchLocalDist, 0.055, 0.22), mats.gunmetal);
      umb.position.set(-(footR * 0.92 + trenchLocalDist * 0.5), botY + 0.028, 0);
      umb.raycast = () => {};
      g.add(umb);
    }
  }

  _rebuildCantileverArms(dims) {
    const THREE = this.THREE;
    const mats = this._ensureMaterials();
    const g = this.dynamicArmsGroup;
    if (!g || !dims) return;

    while (g.children.length > 0) {
      const c = g.children[0];
      g.remove(c);
      c.geometry?.dispose?.();
    }

    const corners = [
      [dims.minX, dims.minZ],
      [dims.maxX, dims.minZ],
      [dims.minX, dims.maxZ],
      [dims.maxX, dims.maxZ]
    ];

    const socketGeo = new THREE.CylinderGeometry(0.032, 0.038, 0.042, 24);
    const armRingY = this.drumTopY - 0.04;

    for (const [cx, cz] of corners) {
      const ang = Math.atan2(cz, cx);
      const startR = this.drumRadius * 0.78;
      const sx = Math.cos(ang) * startR;
      const sz = Math.sin(ang) * startR;

      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx, armRingY, sz),
        new THREE.Vector3((sx + cx) * 0.52, armRingY * 0.55, (sz + cz) * 0.52),
        new THREE.Vector3(cx, -0.015, cz)
      ]);
      const armMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.018, 14, false), mats.steel);
      armMesh.castShadow = true;
      armMesh.raycast = () => {};
      g.add(armMesh);

      const sock = new THREE.Mesh(socketGeo, mats.brass);
      sock.position.set(cx, -0.018, cz);
      sock.raycast = () => {};
      g.add(sock);
    }

    // Subtle open perimeter tie-bars beneath the 4 corner sockets
    const tieGeo = new THREE.CylinderGeometry(0.009, 0.009, 1.0, 12);
    const addTie = (ax, az, bx, bz) => {
      const pA = new THREE.Vector3(ax, -0.022, az);
      const pB = new THREE.Vector3(bx, -0.022, bz);
      const d = pB.clone().sub(pA);
      const len = d.length();
      if (len < 0.01) return;
      const m = new THREE.Mesh(tieGeo, mats.gunmetal);
      m.position.copy(pA).addScaledVector(d, 0.5);
      m.scale.y = len;
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      m.raycast = () => {};
      g.add(m);
    };
    addTie(dims.minX, dims.minZ, dims.maxX, dims.minZ);
    addTie(dims.minX, dims.maxZ, dims.maxX, dims.maxZ);
    addTie(dims.minX, dims.minZ, dims.minX, dims.maxZ);
    addTie(dims.maxX, dims.minZ, dims.maxX, dims.maxZ);
  }

  rebuildForBounds(dims) {
    if (!dims || !this.mainApp?.machineRoot) return;
    this._attachToScene();
    this._lastDims = { ...dims };

    const mr = this.mainApp.machineRoot;
    const s = mr.scale.x || 1.0;

    if (this.turntableGroup) {
      this.turntableGroup.position.set(0, dims.minY, 0);
    }
    this._rebuildCantileverArms(dims);

    const floorDrop = this.mainApp.workshopEnabled
      ? Math.max(0.75, (mr.position.y + dims.minY * s) / s)
      : 0.78;
    if (this._lastFloorDrop === null || Math.abs(floorDrop - this._lastFloorDrop) > 0.02) {
      this._lastFloorDrop = floorDrop;
      this._rebuildPlinthColumn(floorDrop);
    }
    this.syncToMachine();
  }

  syncToMachine() {
    const mr = this.mainApp?.machineRoot;
    if (!mr || !this.fixedGroup) return;
    this._attachToScene();
    const dims = this._lastDims || this.mainApp._getFrameDims?.();
    if (!dims) return;

    const s = mr.scale.x || 1.0;
    this.fixedGroup.scale.setScalar(s);
    this.fixedGroup.position.set(mr.position.x, mr.position.y + dims.minY * s, mr.position.z);
    this.fixedGroup.rotation.set(0, 0, 0);
    this.fixedGroup.updateMatrixWorld(true);

    if (this.turntableGroup) {
      this.turntableGroup.position.set(0, dims.minY, 0);
    }
  }

  triggerFeedbackSurge(isReward) {
    this._surgeLevel = Math.min(1.8, this._surgeLevel + 1.0);
    this._surgeIsReward = Boolean(isReward);
  }

  wasRecentlyInteracted() {
    return (performance.now() - this._lastInteractAt) < 160;
  }

  _getNDC(ev) {
    const dom = this.app?.renderer?.domElement;
    if (!dom) return null;
    const rect = dom.getBoundingClientRect();
    return new this.THREE.Vector2(
      ((ev.clientX - rect.left) / rect.width) * 2 - 1,
      -((ev.clientY - rect.top) / rect.height) * 2 + 1
    );
  }

  _installPointerListeners() {
    const dom = this.app?.renderer?.domElement;
    if (!dom) return;
    const THREE = this.THREE;

    const raycastBase = (ev) => {
      const cam = this.app?.camera;
      const ndc = this._getNDC(ev);
      if (!cam || !ndc) return null;
      const rc = new THREE.Raycaster();
      rc.setFromCamera(ndc, cam);
      const targets = [this.flywheelHitMesh, this.spinBtnMesh].filter(Boolean);
      const hits = rc.intersectObjects(targets, false);
      return hits.length > 0 ? hits[0] : null;
    };

    const projectToTurntablePlane = (ev, planeY) => {
      const cam = this.app?.camera;
      const ndc = this._getNDC(ev);
      if (!cam || !ndc) return null;
      const rc = new THREE.Raycaster();
      rc.setFromCamera(ndc, cam);
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY);
      const pt = new THREE.Vector3();
      return rc.ray.intersectPlane(plane, pt) ? pt : null;
    };

    const onPointerDown = (e) => {
      if (e.button !== 0) return;
      const hit = raycastBase(e);
      if (!hit) return;

      this._lastInteractAt = performance.now();
      const action = hit.object.userData.pedestalAction;

      if (action === 'toggleSpin') {
        if (this.spinBtnMesh && this.spinBtnMesh.userData.restY !== undefined) {
          this.spinBtnMesh.position.y = this.spinBtnMesh.userData.restY - 0.012;
          setTimeout(() => {
            if (this.spinBtnMesh) this.spinBtnMesh.position.y = this.spinBtnMesh.userData.restY;
          }, 170);
        }
        this.mainApp._playPropSound?.('switch');
        this.mainApp.setTurntable(!this.mainApp.turntableEnabled);
        e.stopImmediatePropagation();
        e.preventDefault();
        return;
      }

      if (action === 'rotateWheel' && this.mainApp?.machineRoot) {
        const mr = this.mainApp.machineRoot;
        const centerWorld = new THREE.Vector3(mr.position.x, hit.point.y, mr.position.z);
        const planeHit = projectToTurntablePlane(e, hit.point.y) || hit.point;
        const startAngle = Math.atan2(planeHit.z - centerWorld.z, planeHit.x - centerWorld.x);

        if (this.app.controls) this.app.controls.enabled = false;
        dom.style.cursor = 'grabbing';

        this._rotateDrag = {
          planeY: hit.point.y,
          centerWorld,
          startPointerAngle: startAngle,
          startMachineYaw: mr.rotation.y,
          deltaDeg: 0,
          wasAutoSpin: Boolean(this.mainApp.turntableEnabled),
          clientX: e.clientX,
          clientY: e.clientY
        };
        // Pause auto-spin while user manually grabs the wheel
        if (this._rotateDrag.wasAutoSpin) {
          this.mainApp.turntableEnabled = false;
        }
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    };

    const onPointerMove = (e) => {
      if (this._rotateDrag && this.mainApp?.machineRoot) {
        this._lastInteractAt = performance.now();
        const d = this._rotateDrag;
        d.clientX = e.clientX;
        d.clientY = e.clientY;
        const pt = projectToTurntablePlane(e, d.planeY);
        if (!pt) return;

        const curAngle = Math.atan2(pt.z - d.centerWorld.z, pt.x - d.centerWorld.x);
        let delta = curAngle - d.startPointerAngle;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;

        // Three.js Y-rotation is negative of XZ atan2 angle change
        let targetYaw = d.startMachineYaw - delta;
        if (e.shiftKey) {
          const snapRad = (15 * Math.PI) / 180;
          targetYaw = Math.round(targetYaw / snapRad) * snapRad;
        }
        this.mainApp.machineRoot.rotation.y = targetYaw;
        this.mainApp.machineRoot.updateMatrixWorld(true);
        d.deltaDeg = ((targetYaw - d.startMachineYaw) * 180) / Math.PI;
        e.stopImmediatePropagation();
        return;
      }

      const hit = raycastBase(e);
      const nextHover = hit ? hit.object.userData.pedestalAction : null;
      if (nextHover !== this._hoveredTarget) {
        this._hoveredTarget = nextHover;
        if (nextHover) dom.style.cursor = nextHover === 'toggleSpin' ? 'pointer' : 'grab';
        else if (!this.mainApp?.cornerGizmo?.hoveredHandle) dom.style.cursor = '';
      }
    };

    const onPointerUp = (e) => {
      if (!this._rotateDrag) return;
      this._lastInteractAt = performance.now();
      this._rotateDrag = null;
      if (this.app.controls) this.app.controls.enabled = true;
      dom.style.cursor = this._hoveredTarget ? 'grab' : '';
      e.stopImmediatePropagation();
    };

    dom.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('pointermove', onPointerMove, true);
    window.addEventListener('pointerup', onPointerUp, true);

    this._cleanupListeners = () => {
      dom.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('pointermove', onPointerMove, true);
      window.removeEventListener('pointerup', onPointerUp, true);
      dom.style.cursor = '';
    };
  }

  update(dtSec = 0.016) {
    this.syncToMachine();
    const nowSec = performance.now() * 0.001;

    if (this._surgeLevel > 0) {
      this._surgeLevel = Math.max(0, this._surgeLevel - dtSec * 1.1);
    }

    const activeSpin = Boolean(this.mainApp?.turntableEnabled || this._rotateDrag);
    if (this.spinLedMat) {
      if (this.mainApp?.turntableEnabled) {
        this.spinLedMat.color.setHex(0x10b981);
        this.spinLedMat.emissive.setHex(0x10ff88);
        this.spinLedMat.emissiveIntensity = 1.45;
      } else {
        this.spinLedMat.color.setHex(0xf59e0b);
        this.spinLedMat.emissive.setHex(0xff8800);
        this.spinLedMat.emissiveIntensity = 0.65 + 0.35 * Math.sin(nowSec * 3.0);
      }
    }

    if (this.flywheelMat) {
      const hoverBoost = this._hoveredTarget === 'rotateWheel' || this._rotateDrag ? 0.55 : 0.06;
      this.flywheelMat.emissiveIntensity += (hoverBoost - this.flywheelMat.emissiveIntensity) * Math.min(1, dtSec * 12);
    }

    const surgeHex = this._surgeLevel > 0.05
      ? (this._surgeIsReward ? 0x10ff80 : 0xff1428)
      : (activeSpin ? 0x22d3ee : 0x0ea5e9);

    if (this.bearingGlowMat) {
      this.bearingGlowMat.emissive.setHex(surgeHex);
      this.bearingGlowMat.emissiveIntensity = 0.85 + this._surgeLevel * 1.6 + (activeSpin ? 0.45 : 0);
    }
    if (this.apertureMat) {
      this.apertureMat.emissive.setHex(surgeHex);
      this.apertureMat.emissiveIntensity = 1.1 + this._surgeLevel * 1.9;
    }
    this.tubeGlowMats.forEach((tm, idx) => {
      tm.emissive.setHex(surgeHex);
      tm.emissiveIntensity = 0.95 + this._surgeLevel * 1.5 + 0.25 * Math.sin(nowSec * 4.2 + idx);
    });

    const showCompass = Boolean(this._rotateDrag || this._hoveredTarget === 'rotateWheel');
    if (this._compassGroup) {
      this._compassGroup.visible = showCompass;
      if (this._compassSweepMesh) {
        if (this._rotateDrag && Math.abs(this._rotateDrag.deltaDeg) > 0.5) {
          const rad = (this._rotateDrag.deltaDeg * Math.PI) / 180;
          this._compassSweepMesh.visible = true;
          this._compassSweepMesh.geometry.dispose();
          const cR = this.drumRadius * 1.09 + 0.10;
          const startA = -this._rotateDrag.startMachineYaw;
          this._compassSweepMesh.geometry = new this.THREE.CircleGeometry(
            cR, 40, Math.min(startA, startA - rad), Math.abs(rad)
          );
        } else {
          this._compassSweepMesh.visible = false;
        }
      }
    }

    if (this._badgeEl) {
      if (this._rotateDrag) {
        const rect = this.app.renderer.domElement.getBoundingClientRect();
        const sx = this._rotateDrag.clientX - rect.left;
        const sy = this._rotateDrag.clientY - rect.top;
        const totalDeg = Math.round(((this.mainApp.machineRoot.rotation.y * 180) / Math.PI) % 360);
        this._badgeEl.style.display = 'block';
        this._badgeEl.style.left = `${Math.max(8, Math.min(rect.width - 140, Math.round(sx)))}px`;
        this._badgeEl.style.top = `${Math.max(8, Math.min(rect.height - 40, Math.round(sy)))}px`;
        this._badgeEl.innerHTML = `<span style="color:#38bdf8">● Rotate</span> <span style="color:#fde68a">${totalDeg}°</span>`;
      } else {
        this._badgeEl.style.display = 'none';
      }
    }
  }

  dispose() {
    if (this._cleanupListeners) {
      this._cleanupListeners();
      this._cleanupListeners = null;
    }
    if (this._badgeEl && this._badgeEl.parentElement) {
      this._badgeEl.parentElement.removeChild(this._badgeEl);
    }
    this._badgeEl = null;

    for (const grp of [this.fixedGroup, this.turntableGroup]) {
      if (grp) {
        if (grp.parent) grp.parent.remove(grp);
        grp.traverse((c) => { c.geometry?.dispose?.(); });
      }
    }
    for (const d of this._disposables) {
      try { d.dispose(); } catch (e) {}
    }
    this._disposables = [];
    this.fixedGroup = null;
    this.turntableGroup = null;
  }
}

globalThis.SteampunkPedestal3D = SteampunkPedestal3D;
if (typeof module !== 'undefined' && module.exports) module.exports = SteampunkPedestal3D;