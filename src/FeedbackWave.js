class FeedbackWave {
  constructor(app, mainApp) {
    this.app = app;
    this.mainApp = mainApp;
    this.bounds = null;
    this.emitterLensMats = [];
    this.emitterStripMats = [];
    this.emitterPodOffsets = [];
    this.emitterSurge = 0;
    this.emitterIsReward = true;

    this.pool = [];
    this.maxWaves = 6;
    this.totalTriggered = 0;
    this._lightPool = [];
    this._starTex = null;
    this._ringTex = null;
    this._morphSystem = null;
    this._morphEntries = [];
    this._sharedGeos = null;
    this._prewarmSlot = null;
    this._prewarmFrames = 0;
    this.rootGroup = null;

    const THREE = this.app.THREE;
    this._colPleasurePrimary = new THREE.Vector3(0.05, 1.75, 0.52);
    this._colPleasureAccent = new THREE.Vector3(0.48, 2.65, 1.15);
    this._colPainPrimary = new THREE.Vector3(2.15, 0.0, 0.015);
    this._colPainAccent = new THREE.Vector3(3.10, 0.03, 0.03);

    this._colEmitterIdle = new THREE.Color(0x0ea5e9);
    this._colEmitterPleasure = new THREE.Color(0x00ff7a);
    this._colEmitterPain = new THREE.Color(0xff0512);
    this._tmpColor = new THREE.Color();
    this._tmpWorldPos = new THREE.Vector3();

    this._ensureLightPool();
  }

  _ensureRootGroup() {
    if (!this.app || !this.app.THREE) return null;
    const container = this.mainApp.getMachineContainer ? this.mainApp.getMachineContainer() : this.app.scene;
    if (!this.rootGroup) {
      this.rootGroup = new this.app.THREE.Group();
      this.rootGroup.name = 'FeedbackWaveRoot';
      this.rootGroup.raycast = () => {};
    }
    if (container && this.rootGroup.parent !== container) {
      container.add(this.rootGroup);
    }
    return this.rootGroup;
  }

  _ensureLightPool() {
    if (!this.app || !this.app.scene || !this.app.THREE) return;
    const THREE = this.app.THREE;
    while (this._lightPool.length < 3) {
      const light = new THREE.PointLight(0xffffff, 0.0, 4.5, 1.1);
      this.app.scene.add(light);
      this._lightPool.push(light);
    }
  }

  _getStarTexture() {
    if (this._starTex) return this._starTex;
    const THREE = this.app.THREE;
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const half = size / 2;

    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.18, 'rgba(255, 255, 255, 0.92)');
    grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.28)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.beginPath();
    ctx.moveTo(half, 2);
    ctx.quadraticCurveTo(half + 2.5, half - 2.5, size - 2, half);
    ctx.quadraticCurveTo(half + 2.5, half + 2.5, half, size - 2);
    ctx.quadraticCurveTo(half - 2.5, half + 2.5, 2, half);
    ctx.quadraticCurveTo(half - 2.5, half - 2.5, half, 2);
    ctx.closePath();
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    this._starTex = tex;
    return tex;
  }

  _getRingTexture() {
    if (this._ringTex) return this._ringTex;
    const THREE = this.app.THREE;
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const half = size / 2;

    ctx.clearRect(0, 0, size, size);
    const grad = ctx.createRadialGradient(half, half, half * 0.42, half, half, half * 0.96);
    grad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.70, 'rgba(255,255,255,0.38)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    this._ringTex = tex;
    return tex;
  }

  _ensureMorphSystem() {
    if (this._morphSystem) return this._morphSystem;
    if (!this.app || !this.app.THREE) return null;
    const THREE = this.app.THREE;
    const root = this._ensureRootGroup();
    if (!root) return null;

    const maxPts = 180;
    const pos = new Float32Array(maxPts * 3);
    const aSize = new Float32Array(maxPts);
    const aColor = new Float32Array(maxPts * 3);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(aColor, 3));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: this._getRingTexture() },
        uPixelRatio: { value: 1.0 },
        uMachineScale: { value: 1.0 },
      },
      vertexShader: `
        uniform float uPixelRatio;
        uniform float uMachineScale;
        attribute float aSize;
        attribute vec3 aColor;
        varying vec3 vColor;
        void main() {
          vColor = aColor;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float dist = max(0.35, -mvPosition.z);
          gl_PointSize = clamp(aSize * uMachineScale * uPixelRatio * (260.0 / dist), 0.0, 96.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        varying vec3 vColor;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          if (tex.a < 0.02) discard;
          gl_FragColor = vec4(vColor * tex.a, 1.0);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });

    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = 9;
    points.raycast = () => {};
    root.add(points);

    this._morphSystem = { maxPts, geo, mat, points };
    return this._morphSystem;
  }

  triggerMorphAuras(neurons, isReward) {
    if (!Array.isArray(neurons) || neurons.length === 0) return;
    this._ensureMorphSystem();

    const step = Math.max(1, Math.ceil(neurons.length / 48));
    for (let i = 0; i < neurons.length; i += step) {
      const m = neurons[i];
      if (!m) continue;
      if (this._morphEntries.length >= 170) {
        this._morphEntries.shift();
      }
      this._morphEntries.push({
        mesh: m,
        isReward: Boolean(isReward),
        elapsed: 0,
        duration: 0.78 + Math.random() * 0.25,
        baseRadius: Math.max(0.28, (m.userData.strength || 0.5) * 0.42),
      });
    }
  }

  _buildSharedGeos() {
    this._disposeSharedGeos();
    if (!this.bounds || !this.app || !this.app.THREE) return null;
    const THREE = this.app.THREE;
    const { dx, dz } = this.bounds;

    const planeGeo = new THREE.PlaneGeometry(dx * 0.99, dz * 0.99, 24, 24);
    planeGeo.rotateX(-Math.PI / 2);

    const hx = dx * 0.495;
    const hz = dz * 0.495;
    const ringGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-hx, 0, -hz),
      new THREE.Vector3(hx, 0, -hz),
      new THREE.Vector3(hx, 0, hz),
      new THREE.Vector3(-hx, 0, hz),
    ]);

    const sideXGeo = new THREE.PlaneGeometry(dx * 0.99, 1.0, 1, 1);
    sideXGeo.translate(0, 0.5, 0);
    const sideZGeo = new THREE.PlaneGeometry(dz * 0.99, 1.0, 1, 1);
    sideZGeo.translate(0, 0.5, 0);

    const pulseGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.24, 8);
    const beamGeo = new THREE.CylinderGeometry(0.009, 0.038, 1.0, 10, 1, true);
    beamGeo.translate(0, -0.5, 0);

    this._sharedGeos = { planeGeo, ringGeo, sideXGeo, sideZGeo, pulseGeo, beamGeo };
    return this._sharedGeos;
  }

  _disposeSharedGeos() {
    if (!this._sharedGeos) return;
    Object.values(this._sharedGeos).forEach((g) => g?.dispose?.());
    this._sharedGeos = null;
  }

  registerFrameEmitters(lensMats = [], stripMats = [], podOffsets = []) {
    this.emitterLensMats = Array.isArray(lensMats) ? lensMats : [];
    this.emitterStripMats = Array.isArray(stripMats) ? stripMats : [];
    this.emitterPodOffsets = Array.isArray(podOffsets) ? podOffsets : [];
  }

  rebuildForBounds(bounds) {
    this.bounds = bounds ? { ...bounds } : null;
    this._disposePool();
    this._ensureRootGroup();
    this._ensureLightPool();
    this._ensureMorphSystem();
    if (!this.bounds) return;

    this._buildSharedGeos();
    for (let i = 0; i < this.maxWaves; i++) {
      const slot = this._createWaveSlot();
      if (slot) this.pool.push(slot);
    }

    if (this.pool.length > 0) {
      const s0 = this.pool[0];
      s0.planeMat.uniforms.uAlpha.value = 0.0;
      s0.curtainMat.uniforms.uAlpha.value = 0.0;
      s0.pointsMat.uniforms.uAlpha.value = 0.0;
      s0.ringMat.opacity = 0.0;
      s0.arcMat.opacity = 0.0;
      s0.beamMat.opacity = 0.0;
      s0.pulseMat.opacity = 0.0;
      s0.starMat.opacity = 0.0;
      s0.group.visible = true;
      this._prewarmSlot = s0;
      this._prewarmFrames = 2;
    }
  }

  _createWavefrontMaterial() {
    const THREE = this.app.THREE;
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uAlpha: { value: 0 },
        uIsPain: { value: 0 },
        uPrimaryColor: { value: this._colPleasurePrimary.clone() },
        uAccentColor: { value: this._colPleasureAccent.clone() },
      },
      vertexShader: `
        uniform float uTime;
        uniform float uIsPain;
        varying vec2 vUv;
        varying float vWave;
        void main() {
          vUv = uv;
          vec3 pos = position;
          float freq = mix(5.5, 11.0, uIsPain);
          float spd = mix(7.5, 14.5, uIsPain);
          float w1 = sin(pos.x * freq + uTime * spd) * cos(pos.z * freq - uTime * (spd * 0.8));
          float w2 = sin((pos.x + pos.z) * freq * 1.5 - uTime * spd * 1.25);
          float disp = (w1 * 0.65 + w2 * 0.35) * mix(0.038, 0.026, uIsPain);
          pos.y += disp;
          vWave = w1 * 0.5 + 0.5;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uAlpha;
        uniform float uIsPain;
        uniform vec3 uPrimaryColor;
        uniform vec3 uAccentColor;
        varying vec2 vUv;
        varying float vWave;
        void main() {
          float edgeX = min(vUv.x, 1.0 - vUv.x);
          float edgeZ = min(vUv.y, 1.0 - vUv.y);
          float edge = min(edgeX, edgeZ);
          float rim = smoothstep(0.08, 0.0, edge);

          float gx = pow(max(0.0001, 0.5 + 0.5 * sin(vUv.x * 90.0)), 12.0);
          float gz = pow(max(0.0001, 0.5 + 0.5 * sin(vUv.y * 90.0)), 12.0);
          float holoGrid = max(gx, gz) * 0.28;

          float plasmaBase = max(0.0001, 0.5 + 0.5 * sin(vUv.x * 18.0 + uTime * 8.5 + sin(vUv.y * 15.0 - uTime * 6.0)));
          float plasma = pow(plasmaBase, 3.0);
          float laserBase = max(0.0001, 0.5 + 0.5 * sin(vUv.y * 42.0 - uTime * 22.0));
          float laserScan = mix(0.0, pow(laserBase, 14.0), uIsPain);

          float body = 0.02 + plasma * 0.16 + vWave * 0.06 + holoGrid + laserScan * 0.45;
          vec3 col = mix(uPrimaryColor, uAccentColor, clamp(rim * 0.85 + laserScan + plasma * 0.45, 0.0, 1.0));
          float intensity = (body + rim * 1.15) * uAlpha;
          gl_FragColor = vec4(col * intensity, 1.0);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
  }

  _createCurtainMaterial() {
    const THREE = this.app.THREE;
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uAlpha: { value: 0 },
        uIsPain: { value: 0 },
        uHeightRatio: { value: 1.0 },
        uPrimaryColor: { value: this._colPleasurePrimary.clone() },
        uAccentColor: { value: this._colPleasureAccent.clone() },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uAlpha;
        uniform float uIsPain;
        uniform float uHeightRatio;
        uniform vec3 uPrimaryColor;
        uniform vec3 uAccentColor;
        varying vec2 vUv;
        void main() {
          float yNorm = vUv.y * max(0.05, uHeightRatio);
          float leadEdge = exp(-yNorm * mix(22.0, 32.0, uIsPain)) * mix(0.85, 1.25, uIsPain);
          float fadeUp = (1.0 - smoothstep(0.0, 1.0, vUv.y));

          float scanBars = pow(max(0.0001, 0.5 + 0.5 * sin(yNorm * 62.0 - uTime * mix(13.0, 24.0, uIsPain))), 8.0);
          float vertTicks = pow(max(0.0001, 0.5 + 0.5 * sin(vUv.x * 84.0)), 14.0);
          float shimmer = 0.55 + 0.45 * sin(vUv.x * 24.0 + uTime * 9.0 + yNorm * 12.0);

          float tail = fadeUp * (0.03 + scanBars * 0.26 * shimmer + vertTicks * 0.14);
          float intensity = (leadEdge + tail) * uAlpha;
          vec3 col = mix(uPrimaryColor, uAccentColor, clamp(leadEdge * 0.75 + scanBars * 0.35, 0.0, 1.0));
          gl_FragColor = vec4(col * intensity, 1.0);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
  }

  _createGlitterMaterial() {
    const THREE = this.app.THREE;
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uAlpha: { value: 0 },
        uIsPain: { value: 0 },
        uPixelRatio: { value: 1.0 },
        uMachineScale: { value: 1.0 },
        uPrimaryColor: { value: this._colPleasurePrimary.clone() },
        uAccentColor: { value: this._colPleasureAccent.clone() },
      },
      vertexShader: `
        uniform float uTime;
        uniform float uAlpha;
        uniform float uPixelRatio;
        uniform float uMachineScale;
        attribute float aSize;
        attribute float aPhase;
        attribute float aFreq;
        attribute float aKind;
        attribute float aLife;
        varying float vSparkle;
        varying float vKind;
        varying float vLifeAlpha;
        void main() {
          vKind = aKind;
          vLifeAlpha = aLife * uAlpha;
          float tw1 = 0.5 + 0.5 * sin(uTime * aFreq + aPhase);
          float tw2 = 0.5 + 0.5 * cos(uTime * (aFreq * 0.61) + aPhase * 1.9);
          float glint = pow(max(0.0001, tw1 * tw2), mix(1.5, 2.4, step(aKind, 0.70)));
          vSparkle = 0.45 + glint * 2.25;

          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float dist = max(0.35, -mvPosition.z);
          float sizeBoost = 0.80 + 0.55 * min(1.5, vSparkle);
          gl_PointSize = clamp(aSize * uMachineScale * uPixelRatio * sizeBoost * (260.0 / dist), 3.0, 84.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uPrimaryColor;
        uniform vec3 uAccentColor;
        varying float vSparkle;
        varying float vKind;
        varying float vLifeAlpha;
        void main() {
          vec2 p = gl_PointCoord - vec2(0.5);
          float r = length(p) * 2.0;
          if (r > 1.0) discard;

          float shape = 0.0;
          if (vKind <= 0.70) {
            float ax = abs(p.x);
            float ay = abs(p.y);
            float crossFlare = (1.0 / (1.0 + ax * 28.0)) * (1.0 / (1.0 + ay * 4.5))
                             + (1.0 / (1.0 + ay * 28.0)) * (1.0 / (1.0 + ax * 4.5));
            float core = exp(-r * r * 14.0);
            float halo = exp(-r * r * 4.2) * 0.35;
            shape = (core * 1.15 + crossFlare * 0.72 + halo) * smoothstep(1.0, 0.75, r);
          } else {
            shape = exp(-r * r * 4.2) * smoothstep(1.0, 0.40, r);
          }

          float hotMix = clamp((vSparkle - 0.55) * 0.65, 0.0, 1.0);
          vec3 col = mix(uPrimaryColor, uAccentColor, hotMix);
          vec3 outRgb = col * shape * vSparkle * vLifeAlpha;
          gl_FragColor = vec4(outRgb, 1.0);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
  }

  _createWaveSlot() {
    if (!this.bounds || !this.app || !this.app.THREE) return null;
    const THREE = this.app.THREE;
    const root = this._ensureRootGroup();
    if (!root) return null;

    const geos = this._sharedGeos || this._buildSharedGeos();
    const { minX, maxX, minZ, maxZ, dx, dy, dz, cx, cz } = this.bounds;
    const mScale = this.mainApp.getMachineScale ? this.mainApp.getMachineScale() : 1.0;
    const group = new THREE.Group();
    group.visible = false;
    group.raycast = () => {};

    const planeMat = this._createWavefrontMaterial();
    const planeMesh = new THREE.Mesh(geos.planeGeo, planeMat);
    planeMesh.position.set(cx, 0, cz);
    planeMesh.renderOrder = 5;
    planeMesh.raycast = () => {};
    group.add(planeMesh);

    const ringMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(0.2, 2.2, 0.75),
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const ringLine = new THREE.LineLoop(geos.ringGeo, ringMat);
    ringLine.position.set(cx, 0, cz);
    ringLine.renderOrder = 6;
    ringLine.raycast = () => {};
    group.add(ringLine);

    const hx = dx * 0.495;
    const hz = dz * 0.495;
    const curtainMaxH = Math.max(0.22, dy * 0.28);
    const curtainGroup = new THREE.Group();
    curtainGroup.position.set(cx, 0, cz);
    curtainGroup.raycast = () => {};
    const curtainMat = this._createCurtainMaterial();

    const mkSide = (sideGeo, px, pz, rotY) => {
      const m = new THREE.Mesh(sideGeo, curtainMat);
      m.position.set(px, 0, pz);
      m.rotation.y = rotY;
      m.renderOrder = 4;
      m.raycast = () => {};
      curtainGroup.add(m);
    };
    mkSide(geos.sideXGeo, 0, hz, 0);
    mkSide(geos.sideXGeo, 0, -hz, Math.PI);
    mkSide(geos.sideZGeo, hx, 0, Math.PI * 0.5);
    mkSide(geos.sideZGeo, -hx, 0, -Math.PI * 0.5);
    group.add(curtainGroup);

    const cornerPulseGroup = new THREE.Group();
    cornerPulseGroup.raycast = () => {};
    const pulseMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.25, 2.6, 0.95),
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    [[minX, minZ], [minX, maxZ], [maxX, minZ], [maxX, maxZ]].forEach(([px, pz]) => {
      const pm = new THREE.Mesh(geos.pulseGeo, pulseMat);
      pm.position.set(px, 0, pz);
      pm.renderOrder = 6;
      pm.raycast = () => {};
      cornerPulseGroup.add(pm);
    });
    group.add(cornerPulseGroup);

    const beamGroup = new THREE.Group();
    beamGroup.raycast = () => {};
    const beamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.15, 1.95, 0.68),
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const beamPods = this.emitterPodOffsets && this.emitterPodOffsets.length > 0
      ? this.emitterPodOffsets
      : [new THREE.Vector3(cx, this.bounds.maxY, cz)];
    for (const pod of beamPods) {
      const bm = new THREE.Mesh(geos.beamGeo, beamMat);
      bm.position.set(pod.x, this.bounds.maxY - 0.01, pod.z);
      bm.renderOrder = 4;
      bm.raycast = () => {};
      beamGroup.add(bm);
    }
    group.add(beamGroup);

    const particleCount = 240;
    const positions = new Float32Array(particleCount * 3);
    const aSize = new Float32Array(particleCount);
    const aPhase = new Float32Array(particleCount);
    const aFreq = new Float32Array(particleCount);
    const aKind = new Float32Array(particleCount);
    const aLife = new Float32Array(particleCount);
    const particlesData = [];

    for (let i = 0; i < particleCount; i++) {
      const isCoreBand = i < particleCount * 0.62;
      aSize[i] = isCoreBand ? (0.24 + Math.random() * 0.24) : (0.16 + Math.random() * 0.18);
      aPhase[i] = Math.random() * Math.PI * 2;
      aFreq[i] = 12.0 + Math.random() * 20.0;
      aKind[i] = Math.random();
      aLife[i] = 1.0;
      particlesData.push({
        nx: Math.random() - 0.5,
        nz: Math.random() - 0.5,
        yOffset: isCoreBand
          ? (-0.06 + Math.random() * 0.16)
          : (0.04 + Math.random() * Math.min(0.45, dy * 0.28)),
        swirlAng: Math.random() * Math.PI * 2,
        swirlRad: 0.015 + Math.random() * 0.045,
        swirlSpd: (Math.random() - 0.5) * 4.8,
        waveAmp: 0.022 + Math.random() * 0.045,
        baseLife: isCoreBand ? 0.95 : (0.62 + Math.random() * 0.28),
      });
    }

    const pointsGeo = new THREE.BufferGeometry();
    pointsGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    pointsGeo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
    pointsGeo.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));
    pointsGeo.setAttribute('aFreq', new THREE.BufferAttribute(aFreq, 1));
    pointsGeo.setAttribute('aKind', new THREE.BufferAttribute(aKind, 1));
    pointsGeo.setAttribute('aLife', new THREE.BufferAttribute(aLife, 1));
    const pointsMat = this._createGlitterMaterial();
    const pointsMesh = new THREE.Points(pointsGeo, pointsMat);
    pointsMesh.frustumCulled = false;
    pointsMesh.renderOrder = 7;
    pointsMesh.raycast = () => {};
    group.add(pointsMesh);

    const starCount = 95;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const starData = [];
    for (let i = 0; i < starCount; i++) {
      starData.push({
        nx: Math.random() - 0.5,
        nz: Math.random() - 0.5,
        yOffset: -0.05 + Math.random() * 0.22,
        phase: Math.random() * Math.PI * 2,
        freq: 14 + Math.random() * 20,
        swirlAng: Math.random() * Math.PI * 2,
        swirlSpd: (Math.random() - 0.5) * 4.8,
      });
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.125 * mScale,
      map: this._getStarTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
      toneMapped: false,
    });
    const starMesh = new THREE.Points(starGeo, starMat);
    starMesh.frustumCulled = false;
    starMesh.renderOrder = 8;
    starMesh.raycast = () => {};
    group.add(starMesh);

    const arcCount = 16;
    const arcPositions = new Float32Array(arcCount * 4 * 3);
    const arcGeo = new THREE.BufferGeometry();
    arcGeo.setAttribute('position', new THREE.BufferAttribute(arcPositions, 3));
    const arcMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(0.2, 2.2, 0.75),
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const arcsLine = new THREE.LineSegments(arcGeo, arcMat);
    arcsLine.frustumCulled = false;
    arcsLine.renderOrder = 7;
    arcsLine.raycast = () => {};
    group.add(arcsLine);

    root.add(group);

    return {
      active: false,
      isReward: true,
      elapsed: 0,
      duration: 1.50,
      tailDuration: 0.48,
      timeOffset: Math.random() * 25.0,
      waveY: 0,
      flashedSet: new Set(),
      group,
      planeMesh,
      planeMat,
      ringLine,
      ringMat,
      curtainGroup,
      curtainMat,
      curtainMaxH,
      cornerPulseGroup,
      pulseMat,
      beamGroup,
      beamMat,
      pointsMesh,
      pointsGeo,
      pointsMat,
      particlesData,
      starMesh,
      starGeo,
      starMat,
      starData,
      arcsLine,
      arcGeo,
      arcMat,
      arcCount,
    };
  }

  _getWaveDuration() {
    const at = this.mainApp.autoTrainer;
    if (at && at.isRunning) {
      if (at.pace === 'turbo') return 0.55;
      if (at.pace === 'fast') return 0.95;
    }
    return 1.50 + Math.random() * 0.35;
  }

  trigger(isReward) {
    if (!this.bounds && this.mainApp._getFrameDims) {
      this.bounds = this.mainApp._getFrameDims();
    }
    if (!this.bounds) return null;

    this._ensureRootGroup();
    this._ensureLightPool();
    this._ensureMorphSystem();

    if (this.pool.length === 0) {
      this._buildSharedGeos();
      for (let i = 0; i < this.maxWaves; i++) {
        const slot = this._createWaveSlot();
        if (slot) this.pool.push(slot);
      }
    }
    if (this.pool.length === 0) return null;

    this._prewarmSlot = null;
    this._prewarmFrames = 0;

    let slot = this.pool.find((s) => !s.active);
    if (!slot) {
      slot = this.pool.reduce((oldest, curr) => (curr.elapsed > oldest.elapsed ? curr : oldest), this.pool[0]);
    }

    this.totalTriggered++;
    slot.active = true;
    slot.isReward = Boolean(isReward);
    slot.elapsed = 0;
    slot.duration = this._getWaveDuration();
    slot.tailDuration = slot.duration * 0.38;
    slot.timeOffset = Math.random() * 40.0;
    slot.waveY = this.bounds.maxY;
    slot.flashedSet.clear();
    slot.group.visible = true;

    const isPain = slot.isReward ? 0.0 : 1.0;
    const pCol = slot.isReward ? this._colPleasurePrimary : this._colPainPrimary;
    const aCol = slot.isReward ? this._colPleasureAccent : this._colPainAccent;

    slot.planeMat.uniforms.uIsPain.value = isPain;
    slot.planeMat.uniforms.uPrimaryColor.value.copy(pCol);
    slot.planeMat.uniforms.uAccentColor.value.copy(aCol);

    slot.curtainMat.uniforms.uIsPain.value = isPain;
    slot.curtainMat.uniforms.uPrimaryColor.value.copy(pCol);
    slot.curtainMat.uniforms.uAccentColor.value.copy(aCol);

    slot.pointsMat.uniforms.uIsPain.value = isPain;
    slot.pointsMat.uniforms.uPrimaryColor.value.copy(pCol);
    slot.pointsMat.uniforms.uAccentColor.value.copy(aCol);

    if (slot.isReward) {
      slot.ringMat.color.setRGB(0.20, 2.35, 0.82);
      slot.arcMat.color.setRGB(0.28, 2.55, 0.95);
      if (slot.beamMat) slot.beamMat.color.setRGB(0.14, 1.95, 0.65);
      if (slot.pulseMat) slot.pulseMat.color.setRGB(0.25, 2.65, 0.92);
    } else {
      slot.ringMat.color.setRGB(2.65, 0.0, 0.02);
      slot.arcMat.color.setRGB(2.85, 0.01, 0.02);
      if (slot.beamMat) slot.beamMat.color.setRGB(2.20, 0.0, 0.015);
      if (slot.pulseMat) slot.pulseMat.color.setRGB(2.85, 0.01, 0.02);
    }

    for (const p of slot.particlesData) {
      p.nx = Math.random() - 0.5;
      p.nz = Math.random() - 0.5;
      p.swirlSpd = (Math.random() - 0.5) * 5.2;
    }
    for (const sp of slot.starData) {
      sp.nx = Math.random() - 0.5;
      sp.nz = Math.random() - 0.5;
      sp.swirlSpd = (Math.random() - 0.5) * 5.2;
    }

    this.emitterSurge = Math.min(1.8, this.emitterSurge + 0.95);
    this.emitterIsReward = slot.isReward;
    return this.totalTriggered;
  }

  _updateFrameEmitters(dtSec) {
    if (this.mainApp._currentMachineRenderMode) return;

    if (this.emitterSurge > 0) {
      this.emitterSurge = Math.max(0, this.emitterSurge - dtSec * 1.15);
    }
    const surge = this.emitterSurge;
    const targetCol = this.emitterIsReward ? this._colEmitterPleasure : this._colEmitterPain;

    for (const mat of this.emitterLensMats) {
      if (!mat || !mat.emissive) continue;
      this._tmpColor.copy(this._colEmitterIdle).lerp(targetCol, Math.min(1.0, surge * 1.35));
      mat.emissive.copy(this._tmpColor);
      mat.emissiveIntensity = 0.22 + surge * 3.8;
    }

    for (const mat of this.emitterStripMats) {
      if (!mat || !mat.emissive) continue;
      this._tmpColor.copy(this._colEmitterIdle).lerp(targetCol, Math.min(1.0, surge * 1.55));
      mat.color.copy(this._tmpColor);
      mat.emissive.copy(this._tmpColor);
      mat.emissiveIntensity = 0.16 + surge * 3.6;
    }
  }

  _syncNeuronsAtWave(slot) {
    if (!this.mainApp || !this.mainApp.meshes) return;
    const waveY = slot.waveY;
    const expectedType = slot.isReward ? 'reward' : 'punish';
    let triggeredAny = false;

    for (const mesh of this.mainApp.meshes) {
      if (mesh.userData.pendingWaveFlash !== expectedType) continue;
      if (slot.flashedSet.has(mesh)) continue;
      if (mesh.position.y >= waveY - 0.09) {
        slot.flashedSet.add(mesh);
        mesh.userData.feedbackFlash = 1.0;
        mesh.userData.feedbackType = expectedType;
        delete mesh.userData.pendingWaveFlash;
        triggeredAny = true;
      }
    }

    if (triggeredAny) {
      this.mainApp._hasActiveStrengthAnim = true;
    }
  }

  update(dtSec = 0.016) {
      if (!this.app || !this.app.THREE) return;
      this._updateFrameEmitters(dtSec);

      if (this.rootGroup) {
        this.rootGroup.visible = !this.mainApp._suppressBloomForWireframe;
      }

      if (this._prewarmSlot && this._prewarmFrames > 0) {
        this._prewarmFrames--;
        if (this._prewarmFrames <= 0) {
          if (!this._prewarmSlot.active) this._prewarmSlot.group.visible = false;
          this._prewarmSlot = null;
        }
      }

      const nowSec = performance.now() * 0.001;
      const pixelRatio = this.app.renderer ? this.app.renderer.getPixelRatio() : 1.0;
      const mScale = this.mainApp.getMachineScale ? this.mainApp.getMachineScale() : 1.0;

      if (this._morphSystem) {
        const ms = this._morphSystem;
        ms.mat.uniforms.uPixelRatio.value = pixelRatio;
        ms.mat.uniforms.uMachineScale.value = mScale;

        if (this._morphEntries.length > 0 && !this.mainApp._suppressBloomForWireframe) {
          const posAttr = ms.geo.getAttribute('position');
          const sizeAttr = ms.geo.getAttribute('aSize');
          const colAttr = ms.geo.getAttribute('aColor');
          const kept = [];
          let drawCount = 0;

          for (const ent of this._morphEntries) {
            ent.elapsed += dtSec;
            if (ent.elapsed >= ent.duration) continue;
            kept.push(ent);
            if (drawCount >= ms.maxPts) continue;
            const p = ent.elapsed / ent.duration;
            const fade = Math.sin(p * Math.PI);
            const mp = ent.mesh.position;
            posAttr.setXYZ(drawCount, mp.x, mp.y, mp.z);
            if (ent.isReward) {
              sizeAttr.setX(drawCount, ent.baseRadius * (0.95 + p * 1.45));
              colAttr.setXYZ(drawCount, 0.25 * fade, 2.25 * fade, 0.85 * fade);
            } else {
              sizeAttr.setX(drawCount, ent.baseRadius * (1.85 - p * 1.35));
              colAttr.setXYZ(drawCount, 2.45 * fade, 0.02 * fade, 0.03 * fade);
            }
            drawCount++;
          }

          this._morphEntries = kept;
          posAttr.needsUpdate = true;
          sizeAttr.needsUpdate = true;
          colAttr.needsUpdate = true;
          ms.geo.setDrawRange(0, drawCount);
          ms.points.visible = drawCount > 0;
        } else {
          ms.points.visible = false;
        }
      }

      if (!this.bounds || this.pool.length === 0) {
        this._updateWaveLights([]);
        return;
      }

      const { minX, maxX, minY, maxY, minZ, maxZ, dx, dz, cx, cz } = this.bounds;
      const activeLights = [];

      for (const slot of this.pool) {
        if (!slot.active) continue;

        slot.elapsed += dtSec;
        const totalDur = slot.duration + slot.tailDuration;
        if (slot.elapsed >= totalDur) {
          slot.active = false;
          slot.group.visible = false;
          continue;
        }

        const slotTime = nowSec + (slot.timeOffset || 0);
        const sweepT = Math.min(1.0, slot.elapsed / slot.duration);
        const easedSweep = sweepT < 0.5 ? 2.0 * sweepT * sweepT : 1.0 - Math.pow(-2.0 * sweepT + 2.0, 2.0) * 0.5;
        slot.waveY = maxY + (minY - maxY) * easedSweep;

        const tailT = slot.elapsed > slot.duration ? Math.min(1.0, (slot.elapsed - slot.duration) / slot.tailDuration) : 0.0;
        const entryFade = Math.min(1.0, sweepT / 0.08);
        const exitPlaneFade = slot.elapsed <= slot.duration ? Math.min(1.0, (1.0 - sweepT) / 0.14) : 0.0;
        const masterAlpha = entryFade * (1.0 - tailT * tailT);
        const planeAlpha = entryFade * exitPlaneFade;

        this._syncNeuronsAtWave(slot);

        slot.planeMesh.visible = planeAlpha > 0.01;
        slot.ringLine.visible = planeAlpha > 0.01;
        slot.planeMesh.position.y = slot.waveY;
        slot.ringLine.position.y = slot.waveY;
        slot.planeMat.uniforms.uTime.value = slotTime;
        slot.planeMat.uniforms.uAlpha.value = planeAlpha * 0.72;
        slot.ringMat.opacity = planeAlpha * 0.92;

        const curtainH = Math.max(0.001, Math.min(slot.curtainMaxH, maxY - slot.waveY));
        slot.curtainGroup.visible = planeAlpha > 0.01 && curtainH > 0.01;
        slot.curtainGroup.position.y = slot.waveY;
        slot.curtainGroup.scale.y = curtainH;
        slot.curtainMat.uniforms.uTime.value = slotTime;
        slot.curtainMat.uniforms.uAlpha.value = planeAlpha * 0.45;
        slot.curtainMat.uniforms.uHeightRatio.value = Math.min(1.0, curtainH / slot.curtainMaxH);

        if (slot.cornerPulseGroup && slot.pulseMat) {
          slot.cornerPulseGroup.visible = planeAlpha > 0.01;
          if (slot.cornerPulseGroup.visible) {
            const clampedY = Math.max(minY + 0.12, Math.min(maxY - 0.12, slot.waveY));
            slot.cornerPulseGroup.children.forEach((pm) => { pm.position.y = clampedY; });
            slot.pulseMat.opacity = planeAlpha * 0.95;
          }
        }

        if (slot.beamGroup && slot.beamMat) {
          const beamH = Math.max(0.01, (maxY - 0.01) - slot.waveY);
          const beamFade = planeAlpha * Math.max(0.0, 1.0 - sweepT * 0.55);
          slot.beamGroup.visible = beamFade > 0.02 && beamH > 0.02;
          if (slot.beamGroup.visible) {
            slot.beamGroup.children.forEach((bm) => { bm.scale.y = beamH; });
            slot.beamMat.opacity = beamFade * (0.20 + 0.08 * Math.sin(slotTime * 32.0));
          }
        }

        const posAttr = slot.pointsGeo.getAttribute('position');
        const lifeAttr = slot.pointsGeo.getAttribute('aLife');
        const count = slot.particlesData.length;
        for (let i = 0; i < count; i++) {
          const p = slot.particlesData[i];
          p.swirlAng += p.swirlSpd * dtSec;
          const px = cx + p.nx * (dx * 0.95) + Math.cos(p.swirlAng) * p.swirlRad;
          const pz = cz + p.nz * (dz * 0.95) + Math.sin(p.swirlAng) * p.swirlRad;
          const ripple = Math.sin(p.nx * 7.5 + slotTime * 6.5) * Math.cos(p.nz * 6.5 - slotTime * 5.0) * p.waveAmp;
          let py = slot.waveY + p.yOffset + ripple;
          let life = p.baseLife;
          if (py > maxY) { if (py - maxY < 0.09) { py = maxY - 0.015; life *= 0.65; } else life = 0.0; }
          else if (py < minY) { life *= Math.max(0.0, 1.0 - (minY - py) / 0.10); py = minY + 0.005; }
          posAttr.setXYZ(i, Math.max(minX + 0.01, Math.min(maxX - 0.01, px)), py, Math.max(minZ + 0.01, Math.min(maxZ - 0.01, pz)));
          lifeAttr.setX(i, life);
        }
        posAttr.needsUpdate = true;
        lifeAttr.needsUpdate = true;

        slot.pointsMat.uniforms.uTime.value = slotTime;
        slot.pointsMat.uniforms.uAlpha.value = masterAlpha;
        slot.pointsMat.uniforms.uPixelRatio.value = pixelRatio;
        slot.pointsMat.uniforms.uMachineScale.value = mScale;

        if (slot.starMesh && slot.starData) {
          slot.starMat.size = 0.125 * mScale;
          slot.starMat.opacity = Math.min(1.0, masterAlpha * 0.92);
          const sPos = slot.starGeo.getAttribute('position');
          const sCol = slot.starGeo.getAttribute('color');
          for (let i = 0; i < slot.starData.length; i++) {
            const sp = slot.starData[i];
            sp.swirlAng += sp.swirlSpd * dtSec;
            const sx = cx + sp.nx * (dx * 0.96) + Math.cos(sp.swirlAng) * 0.03;
            const sz = cz + sp.nz * (dz * 0.96) + Math.sin(sp.swirlAng) * 0.03;
            let sy = slot.waveY + sp.yOffset + Math.sin(slotTime * 6.0 + sp.phase) * 0.035;
            let vis = 1.0;
            if (sy > maxY) { sy = maxY - 0.015; vis = 0.45; }
            else if (sy < minY) { sy = minY + 0.01; vis = Math.max(0.0, 1.0 - (minY - sy) * 8.0); }
            sPos.setXYZ(i, Math.max(minX + 0.01, Math.min(maxX - 0.01, sx)), sy, Math.max(minZ + 0.01, Math.min(maxZ - 0.01, sz)));
            const tw = (0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(slotTime * sp.freq + sp.phase), 2.0)) * vis * masterAlpha;
            if (slot.isReward) sCol.setXYZ(i, 0.28 * tw, 2.35 * tw, 0.88 * tw);
            else sCol.setXYZ(i, 2.65 * tw, 0.02 * tw, 0.03 * tw);
          }
          sPos.needsUpdate = true;
          sCol.needsUpdate = true;
        }

        slot.arcsLine.visible = planeAlpha > 0.02;
        if (slot.arcsLine.visible) {
          const arcAttr = slot.arcGeo.getAttribute('position');
          const podCount = this.emitterPodOffsets.length;
          for (let i = 0; i < slot.arcCount; i++) {
            const idx = i * 4;
            let ax, ay, az, bx, by, bz;
            if (i < 8 && podCount > 0 && sweepT < 0.88) {
              const pod = this.emitterPodOffsets[i % podCount];
              ax = pod.x; ay = maxY - 0.01; az = pod.z;
              bx = pod.x + (Math.random() - 0.5) * dx * 0.22; by = slot.waveY; bz = pod.z + (Math.random() - 0.5) * dz * 0.22;
            } else {
              const side = i % 4;
              if (side === 0) { ax = minX; az = cz + (Math.random() - 0.5) * dz * 0.9; }
              else if (side === 1) { ax = maxX; az = cz + (Math.random() - 0.5) * dz * 0.9; }
              else if (side === 2) { ax = cx + (Math.random() - 0.5) * dx * 0.9; az = minZ; }
              else { ax = cx + (Math.random() - 0.5) * dx * 0.9; az = maxZ; }
              ay = slot.waveY;
              bx = cx + (Math.random() - 0.5) * dx * 0.85; by = slot.waveY + (Math.random() - 0.5) * 0.05; bz = cz + (Math.random() - 0.5) * dz * 0.85;
            }
            const jitter = slot.isReward ? 0.042 : 0.030;
            const mx = (ax + bx) * 0.5 + (Math.random() - 0.5) * jitter;
            const my = (ay + by) * 0.5 + (Math.random() - 0.5) * jitter;
            const mz = (az + bz) * 0.5 + (Math.random() - 0.5) * jitter;
            arcAttr.setXYZ(idx, ax, ay, az);
            arcAttr.setXYZ(idx + 1, mx, my, mz);
            arcAttr.setXYZ(idx + 2, mx, my, mz);
            arcAttr.setXYZ(idx + 3, bx, by, bz);
          }
          arcAttr.needsUpdate = true;
          slot.arcMat.opacity = planeAlpha * (0.50 + Math.random() * 0.42);
        }

        if (planeAlpha > 0.02) activeLights.push({ slot, alpha: planeAlpha });
      }

      this._updateWaveLights(activeLights);
    }
  _disposePool() {
    this._prewarmSlot = null;
    this._prewarmFrames = 0;
    for (const slot of this.pool) {
      if (slot.group && slot.group.parent) {
        slot.group.parent.remove(slot.group);
      }
      if (slot.planeMat) slot.planeMat.dispose();
      if (slot.ringMat) slot.ringMat.dispose();
      if (slot.curtainMat) slot.curtainMat.dispose();
      if (slot.pulseMat) slot.pulseMat.dispose();
      if (slot.beamMat) slot.beamMat.dispose();
      if (slot.pointsGeo) slot.pointsGeo.dispose();
      if (slot.pointsMat) slot.pointsMat.dispose();
      if (slot.starGeo) slot.starGeo.dispose();
      if (slot.starMat) slot.starMat.dispose();
      if (slot.arcGeo) slot.arcGeo.dispose();
      if (slot.arcMat) slot.arcMat.dispose();
    }
    this.pool = [];
    this._disposeSharedGeos();
  }

  destroy() {
    this._disposePool();
    if (this._morphSystem) {
      if (this._morphSystem.points && this._morphSystem.points.parent) {
        this._morphSystem.points.parent.remove(this._morphSystem.points);
      }
      if (this._morphSystem.geo) this._morphSystem.geo.dispose();
      if (this._morphSystem.mat) this._morphSystem.mat.dispose();
      this._morphSystem = null;
    }
    this._morphEntries = [];
    if (this._starTex) {
      this._starTex.dispose();
      this._starTex = null;
    }
    if (this._ringTex) {
      this._ringTex.dispose();
      this._ringTex = null;
    }
    if (this.rootGroup && this.rootGroup.parent) {
      this.rootGroup.parent.remove(this.rootGroup);
    }
    this.rootGroup = null;
    if (this.app && this.app.scene) {
      for (const l of this._lightPool) {
        this.app.scene.remove(l);
      }
    }
    this._lightPool = [];
    this.emitterLensMats = [];
    this.emitterStripMats = [];
    this.emitterPodOffsets = [];
  }

  _updateWaveLights(activeLights) {
      if (!this.bounds) {
        for (const l of this._lightPool) l.intensity = 0;
        return;
      }
      const { dx, dz, cx, cz } = this.bounds;
      const mScale = this.mainApp.getMachineScale ? this.mainApp.getMachineScale() : 1.0;
      const scaleBoost = Math.max(0.55, Math.min(1.0, mScale * 1.35));

      for (let i = 0; i < this._lightPool.length; i++) {
        const light = this._lightPool[i];
        const item = activeLights[i];
        if (item && !this.mainApp._suppressBloomForWireframe) {
          this._tmpWorldPos.set(cx, item.slot.waveY, cz);
          if (this.mainApp.machineRoot) {
            this.mainApp.machineRoot.updateMatrixWorld();
            this.mainApp.machineRoot.localToWorld(this._tmpWorldPos);
          }
          const slotFalloff = i === 0 ? 1.0 : (i === 1 ? 0.48 : 0.25);
          light.position.copy(this._tmpWorldPos);
          light.color.setHex(item.slot.isReward ? 0x10ff7a : 0xff1624);
          light.decay = 1.65;
          light.distance = Math.max(dx, dz) * 4.8 * mScale;
          light.intensity = (item.slot.isReward ? 2.5 : 3.0) * item.alpha * scaleBoost * slotFalloff;
        } else {
          light.intensity = 0;
        }
      }
    }
}

globalThis.FeedbackWave = FeedbackWave;
if (typeof module !== "undefined" && module.exports) module.exports = FeedbackWave;