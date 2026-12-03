class FluidReservoirs {
  constructor(app, mainApp) {
    this.app = app;
    this.mainApp = mainApp;
    this.rootGroup = null;
    this.bounds = null;
    this._bubbleTex = null;

    this.leftTank = null;
    this.rightTank = null;
    this.pleasureSurge = 0;
    this.painSurge = 0;
  }

  _getBubbleTexture() {
    if (this._bubbleTex) return this._bubbleTex;
    const THREE = this.app.THREE;
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const half = size / 2;

    const grad = ctx.createRadialGradient(half, half, 1, half, half, half - 2);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.35)');
    grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(0.82, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.beginPath();
    ctx.arc(half * 0.72, half * 0.68, half * 0.16, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    this._bubbleTex = tex;
    return tex;
  }

  _ensureRootGroup() {
    if (!this.app || !this.app.THREE) return null;
    const container = this.mainApp.getMachineContainer ? this.mainApp.getMachineContainer() : this.app.scene;
    if (!this.rootGroup) {
      this.rootGroup = new this.app.THREE.Group();
      this.rootGroup.name = 'BioPlasmaReservoirs';
      this.rootGroup.raycast = () => {};
    }
    if (container && this.rootGroup.parent !== container) {
      container.add(this.rootGroup);
    }
    return this.rootGroup;
  }

  _buildSingleTank({ sideSign, anchorX, baseY, zPos, liquidHex, emissiveHex, isPain = false }) {
      const THREE = this.app.THREE;
      const mScale = this.mainApp.getMachineScale ? this.mainApp.getMachineScale() : 1.0;

      // Coke-can proportions mounted low on the sides of the rotating pedestal base
      const tankGroup = new THREE.Group();
      const tankR = 0.088;
      const glassH = 0.275;
      const liquidH = glassH * 0.76;
      const tankCenterX = anchorX + sideSign * 0.165;
      const tankBottomY = baseY - 0.34;

      tankGroup.position.set(tankCenterX, tankBottomY, zPos);
      tankGroup.raycast = () => {};

      const metalMat = new THREE.MeshStandardMaterial({
        color: 0x262e3a,
        roughness: 0.34,
        metalness: 0.80
      });
      const brassMat = new THREE.MeshPhysicalMaterial({
        color: 0xd9a441,
        roughness: 0.22,
        metalness: 0.88,
        clearcoat: 0.4
      });
      const copperMat = new THREE.MeshPhysicalMaterial({
        color: 0xc86d44,
        roughness: 0.24,
        metalness: 0.85,
        clearcoat: 0.35
      });

      // Horizontal outrigger support bracket linking directly into the rotating turntable drum
      const armLen = Math.abs(tankCenterX) + 0.02;
      const armGeo = new THREE.BoxGeometry(armLen, 0.026, 0.068);
      const arm = new THREE.Mesh(armGeo, metalMat);
      arm.position.set(-sideSign * (armLen * 0.5), 0.014, 0);
      arm.raycast = () => {};
      tankGroup.add(arm);

      const capGeo = new THREE.CylinderGeometry(tankR + 0.011, tankR + 0.014, 0.028, 32);
      const bottomCap = new THREE.Mesh(capGeo, metalMat);
      bottomCap.position.y = 0.014;
      bottomCap.raycast = () => {};
      tankGroup.add(bottomCap);

      const topCap = new THREE.Mesh(capGeo, metalMat);
      topCap.position.y = 0.028 + glassH + 0.014;
      topCap.raycast = () => {};
      tankGroup.add(topCap);

      const collarGeo = new THREE.CylinderGeometry(tankR + 0.015, tankR + 0.015, 0.012, 32);
      const collarBot = new THREE.Mesh(collarGeo, brassMat);
      collarBot.position.y = 0.030;
      collarBot.raycast = () => {};
      tankGroup.add(collarBot);

      const collarTop = new THREE.Mesh(collarGeo, brassMat);
      collarTop.position.y = 0.028 + glassH - 0.002;
      collarTop.raycast = () => {};
      tankGroup.add(collarTop);

      const rodGeo = new THREE.CylinderGeometry(0.0046, 0.0046, glassH + 0.02, 10);
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2 + Math.PI / 4;
        const rod = new THREE.Mesh(rodGeo, brassMat);
        rod.position.set(
          Math.cos(ang) * (tankR + 0.010),
          0.028 + glassH * 0.5,
          Math.sin(ang) * (tankR + 0.010)
        );
        rod.raycast = () => {};
        tankGroup.add(rod);
      }

      // Copper feed tube arching cleanly from the top cap into the cage deck
      const topY = 0.028 + glassH + 0.028;
      const pipeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, topY, 0),
        new THREE.Vector3(0, topY + 0.055, 0),
        new THREE.Vector3(-sideSign * 0.085, topY + 0.070, 0),
        new THREE.Vector3(-sideSign * 0.160, topY + 0.028, 0)
      ]);
      const pipeGeo = new THREE.TubeGeometry(pipeCurve, 22, 0.011, 12, false);
      const pipeMesh = new THREE.Mesh(pipeGeo, copperMat);
      pipeMesh.raycast = () => {};
      tankGroup.add(pipeMesh);

      const beadGeo = new THREE.SphereGeometry(0.016, 10, 8);
      const beadCol = isPain ? new THREE.Color(1.85, 0.0, 0.02) : new THREE.Color(emissiveHex).multiplyScalar(2.4);
      const beadMat = new THREE.MeshBasicMaterial({
        color: beadCol,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false
      });
      const beadMesh = new THREE.Mesh(beadGeo, beadMat);
      beadMesh.visible = false;
      beadMesh.raycast = () => {};
      tankGroup.add(beadMesh);

      const liqGeo = new THREE.CylinderGeometry(tankR - 0.007, tankR - 0.007, liquidH, 32);
      const liqMat = new THREE.MeshStandardMaterial({
        color: liquidHex,
        emissive: emissiveHex,
        emissiveIntensity: isPain ? 0.55 : 0.45,
        roughness: 0.16,
        metalness: 0.04,
        transparent: true,
        opacity: isPain ? 0.70 : 0.58,
        depthWrite: false,
        toneMapped: !isPain
      });
      const liqMesh = new THREE.Mesh(liqGeo, liqMat);
      liqMesh.position.y = 0.032 + liquidH * 0.5;
      liqMesh.renderOrder = 3;
      liqMesh.raycast = () => {};
      tankGroup.add(liqMesh);

      const menGeo = new THREE.CircleGeometry(tankR - 0.007, 32);
      menGeo.rotateX(-Math.PI / 2);
      const menMat = new THREE.MeshStandardMaterial({
        color: liquidHex,
        emissive: emissiveHex,
        emissiveIntensity: isPain ? 0.90 : 0.85,
        roughness: 0.10,
        metalness: 0.15,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: !isPain
      });
      const menMesh = new THREE.Mesh(menGeo, menMat);
      menMesh.position.y = 0.032 + liquidH;
      menMesh.renderOrder = 3;
      menMesh.raycast = () => {};
      tankGroup.add(menMesh);

      const glassGeo = new THREE.CylinderGeometry(tankR, tankR, glassH, 36, 1, true);
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xe6f6ff,
        transparent: true,
        opacity: 0.22,
        roughness: 0.05,
        metalness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const glassMesh = new THREE.Mesh(glassGeo, glassMat);
      glassMesh.position.y = 0.028 + glassH * 0.5;
      glassMesh.renderOrder = 4;
      glassMesh.raycast = () => {};
      tankGroup.add(glassMesh);

      const bubbleCount = 38;
      const bPos = new Float32Array(bubbleCount * 3);
      const bCol = new Float32Array(bubbleCount * 3);
      const bubbles = [];
      const baseCol = isPain ? new THREE.Color(1.0, 0.0, 0.03) : new THREE.Color(emissiveHex);

      for (let i = 0; i < bubbleCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.sqrt(Math.random()) * (tankR - 0.016);
        bubbles.push({
          ang,
          rad,
          yNorm: Math.random(),
          speed: 0.18 + Math.random() * 0.26,
          wobblePhase: Math.random() * Math.PI * 2,
          brightness: 0.6 + Math.random() * 0.7
        });
      }

      const bGeo = new THREE.BufferGeometry();
      bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
      bGeo.setAttribute('color', new THREE.BufferAttribute(bCol, 3));
      const bMat = new THREE.PointsMaterial({
        size: 0.036 * mScale,
        map: this._getBubbleTexture(),
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
        toneMapped: false
      });
      const bubblePoints = new THREE.Points(bGeo, bMat);
      bubblePoints.frustumCulled = false;
      bubblePoints.renderOrder = 2;
      bubblePoints.raycast = () => {};
      tankGroup.add(bubblePoints);

      return {
        group: tankGroup,
        liqMesh,
        liqMat,
        menMesh,
        menMat,
        liquidH,
        tankR,
        baseCol,
        pipeCurve,
        beadMesh,
        beadMat,
        beadProgress: -1,
        bubblePoints,
        bGeo,
        bMat,
        bubbles
      };
    }
  rebuildForBounds(bounds) {
      this.clear();
      if (!bounds || !this.app || !this.app.THREE) return;
      this.bounds = { ...bounds };
      const root = this._ensureRootGroup();
      if (!root) return;

      this.leftTank = this._buildSingleTank({
        sideSign: -1,
        anchorX: bounds.minX,
        baseY: bounds.minY,
        zPos: bounds.cz,
        liquidHex: 0x00e86c,
        emissiveHex: 0x00ff7a,
        isPain: false
      });
      this.rightTank = this._buildSingleTank({
        sideSign: 1,
        anchorX: bounds.maxX,
        baseY: bounds.minY,
        zPos: bounds.cz,
        liquidHex: 0xc8000a,
        emissiveHex: 0xe60006,
        isPain: true
      });

      root.add(this.leftTank.group);
      root.add(this.rightTank.group);
    }
  trigger(isReward) {
    if (isReward) {
      this.pleasureSurge = Math.min(1.8, this.pleasureSurge + 1.0);
      if (this.leftTank) this.leftTank.beadProgress = 0.0;
    } else {
      this.painSurge = Math.min(1.8, this.painSurge + 1.0);
      if (this.rightTank) this.rightTank.beadProgress = 0.0;
    }
  }

  _updateTank(tank, surge, dtSec, nowSec, mScale) {
    if (!tank) return;

    const s = Math.min(1.5, surge);
    tank.liqMat.emissiveIntensity = 0.42 + s * 1.45;
    tank.liqMat.opacity = Math.min(0.84, 0.54 + s * 0.18);
    tank.menMat.emissiveIntensity = 0.78 + s * 1.85;

    const bob = Math.sin(nowSec * (2.4 + s * 8.0)) * (0.002 + s * 0.006);
    tank.menMesh.position.y = 0.034 + tank.liquidH + bob;
    tank.menMesh.rotation.x = Math.sin(nowSec * (3.1 + s * 9.0)) * (0.02 + s * 0.12);
    tank.menMesh.rotation.z = Math.cos(nowSec * (2.7 + s * 8.0)) * (0.02 + s * 0.12);

    if (tank.beadProgress >= 0 && tank.beadProgress < 1.0) {
      tank.beadProgress += dtSec * 2.2;
      if (tank.beadProgress >= 1.0) {
        tank.beadProgress = -1;
        tank.beadMesh.visible = false;
      } else {
        tank.beadMesh.visible = true;
        tank.pipeCurve.getPoint(tank.beadProgress, tank.beadMesh.position);
        tank.beadMat.opacity = Math.sin(tank.beadProgress * Math.PI);
      }
    }

    tank.bMat.size = (0.032 + s * 0.012) * mScale;
    const posAttr = tank.bGeo.getAttribute('position');
    const colAttr = tank.bGeo.getAttribute('color');
    const speedMult = 1.0 + s * 4.2;

    for (let i = 0; i < tank.bubbles.length; i++) {
      const b = tank.bubbles[i];
      b.yNorm += b.speed * speedMult * dtSec;
      if (b.yNorm >= 1.0) {
        b.yNorm -= 1.0;
        b.ang = Math.random() * Math.PI * 2;
        b.rad = Math.sqrt(Math.random()) * (tank.tankR - 0.016);
      }

      const wob = Math.sin(nowSec * (4.0 + s * 6.0) + b.wobblePhase) * 0.006;
      const bx = Math.cos(b.ang) * b.rad + wob;
      const bz = Math.sin(b.ang) * b.rad - wob;
      const by = 0.042 + b.yNorm * (tank.liquidH - 0.018);

      posAttr.setXYZ(i, bx, by, bz);
      const fadeTop = b.yNorm > 0.85 ? (1.0 - b.yNorm) / 0.15 : 1.0;
      const fadeBot = b.yNorm < 0.08 ? b.yNorm / 0.08 : 1.0;
      const glow = b.brightness * fadeTop * fadeBot * (0.78 + s * 1.35);
      colAttr.setXYZ(i, tank.baseCol.r * glow, tank.baseCol.g * glow, tank.baseCol.b * glow);
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  }

  update(dtSec = 0.016) {
    if (this.rootGroup) {
      this.rootGroup.visible = !this.mainApp._suppressBloomForWireframe;
    }
    if (!this.leftTank && !this.rightTank) return;

    if (this.pleasureSurge > 0) {
      this.pleasureSurge = Math.max(0, this.pleasureSurge - dtSec * 0.85);
    }
    if (this.painSurge > 0) {
      this.painSurge = Math.max(0, this.painSurge - dtSec * 0.85);
    }

    const nowSec = performance.now() * 0.001;
    const mScale = this.mainApp.getMachineScale ? this.mainApp.getMachineScale() : 1.0;
    this._updateTank(this.leftTank, this.pleasureSurge, dtSec, nowSec, mScale);
    this._updateTank(this.rightTank, this.painSurge, dtSec, nowSec, mScale);
  }

  clear() {
    const disposeTank = (tank) => {
      if (!tank || !tank.group) return;
      if (tank.group.parent) tank.group.parent.remove(tank.group);
      tank.group.traverse((c) => {
        if (c.geometry) c.geometry.dispose();
        if (c.material) c.material.dispose();
      });
    };
    disposeTank(this.leftTank);
    disposeTank(this.rightTank);
    this.leftTank = null;
    this.rightTank = null;
  }

  destroy() {
    this.clear();
    if (this._bubbleTex) {
      this._bubbleTex.dispose();
      this._bubbleTex = null;
    }
    if (this.rootGroup && this.rootGroup.parent) {
      this.rootGroup.parent.remove(this.rootGroup);
    }
    this.rootGroup = null;
  }

  repositionForBounds(bounds) {
      if (!bounds) return;
      this.bounds = { ...bounds };
      if (this.leftTank?.group) {
        this.leftTank.group.position.set(bounds.minX - 0.165, bounds.minY - 0.34, bounds.cz);
      }
      if (this.rightTank?.group) {
        this.rightTank.group.position.set(bounds.maxX + 0.165, bounds.minY - 0.34, bounds.cz);
      }
    }
}

globalThis.FluidReservoirs = FluidReservoirs;
if (typeof module !== "undefined" && module.exports) module.exports = FluidReservoirs;