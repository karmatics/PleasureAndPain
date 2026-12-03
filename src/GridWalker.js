class GridWalker {

    constructor(app, mainApp) {
        this.app = app;
        this.mainApp = mainApp;
        this.walkers = [];
        this.recentTrails = [];
        this.recentCompletedWalks = [];
        this._walkerIdSeq = 0;
        this._walkerLightPool = [];
        this.lastWalkerFrameTime = null;
        this.maxTrailPoints = 2048;
        this.maxTrailGlowPoints = 1800;
        this._glowTexture = null;
        this.lastWalkHistory = [];
        this.lastWalkTrailPoints = [];
        this.lastWalkOutcome = null;
        this.lastWalkEndTime = 0;
        this.feedbackAppliedAt = 0;
      }
    ensureWalkerMesh() {
              if (!this.walkerMesh) {
                const THREE = this.app.THREE;
                const group = new THREE.Group();
                group.raycast = () => {};

                const coreGeo = new THREE.SphereGeometry(0.046, 18, 16);
                const coreMat = new THREE.MeshBasicMaterial({
                  color: new THREE.Color(2.4, 2.25, 1.75),
                  toneMapped: false,
                });
                this.plasmaCore = new THREE.Mesh(coreGeo, coreMat);
                this.plasmaCore.renderOrder = 6;
                this.plasmaCore.raycast = () => {};
                group.add(this.plasmaCore);

                const innerGeo = new THREE.SphereGeometry(0.082, 20, 16);
                const innerMat = new THREE.MeshBasicMaterial({
                  color: new THREE.Color(0.32, 1.25, 2.15),
                  transparent: true,
                  opacity: 0.75,
                  blending: THREE.AdditiveBlending,
                  depthWrite: false,
                  toneMapped: false,
                });
                this.plasmaInner = new THREE.Mesh(innerGeo, innerMat);
                this.plasmaInner.renderOrder = 5;
                this.plasmaInner.raycast = () => {};
                group.add(this.plasmaInner);

                const outerGeo = new THREE.SphereGeometry(0.135, 20, 16);
                const outerMat = new THREE.MeshBasicMaterial({
                  color: 0x2299ff,
                  transparent: true,
                  opacity: 0.34,
                  blending: THREE.AdditiveBlending,
                  depthWrite: false,
                });
                this.plasmaOuter = new THREE.Mesh(outerGeo, outerMat);
                this.plasmaOuter.renderOrder = 4;
                this.plasmaOuter.raycast = () => {};
                group.add(this.plasmaOuter);

                const arcCount = 12;
                const arcPos = new Float32Array(arcCount * 4 * 3);
                const arcGeo = new THREE.BufferGeometry();
                arcGeo.setAttribute('position', new THREE.BufferAttribute(arcPos, 3));
                const arcMat = new THREE.LineBasicMaterial({
                  color: new THREE.Color(1.5, 2.1, 2.4),
                  transparent: true,
                  opacity: 0.95,
                  blending: THREE.AdditiveBlending,
                  depthWrite: false,
                  toneMapped: false,
                });
                this.plasmaArcs = new THREE.LineSegments(arcGeo, arcMat);
                this.plasmaArcs.frustumCulled = false;
                this.plasmaArcs.renderOrder = 7;
                this.plasmaArcs.raycast = () => {};
                group.add(this.plasmaArcs);

                const sparkCount = 36;
                const sparkPositions = new Float32Array(sparkCount * 3);
                const sparkColors = new Float32Array(sparkCount * 3);
                this._sparkData = [];
                for (let i = 0; i < sparkCount; i++) {
                  this._sparkData.push({
                    theta: Math.random() * Math.PI * 2,
                    phi: Math.acos(2 * Math.random() - 1),
                    life: Math.random(),
                    speed: 1.4 + Math.random() * 2.2,
                    maxR: 0.09 + Math.random() * 0.085,
                    hueMix: Math.random()
                  });
                }
                const sparkGeo = new THREE.BufferGeometry();
                sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
                sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkColors, 3));
                const mScale = this.mainApp.getMachineScale ? this.mainApp.getMachineScale() : 1.0;
                const sparkMat = new THREE.PointsMaterial({
                  size: 0.055 * mScale,
                  map: this._getGlowTexture(),
                  vertexColors: true,
                  transparent: true,
                  opacity: 0.95,
                  blending: THREE.AdditiveBlending,
                  depthWrite: false,
                  sizeAttenuation: true,
                  toneMapped: false,
                });
                this.plasmaSparks = new THREE.Points(sparkGeo, sparkMat);
                this.plasmaSparks.frustumCulled = false;
                this.plasmaSparks.renderOrder = 8;
                this.plasmaSparks.raycast = () => {};
                group.add(this.plasmaSparks);

                this.walkerLight = new THREE.PointLight(0x66ddff, 3.6, 2.2 * mScale, 1.2);
                group.add(this.walkerLight);

                this.walkerMesh = group;
                const container = this.mainApp.getMachineContainer ? this.mainApp.getMachineContainer() : this.app.scene;
                container.add(this.walkerMesh);
              }
            }

    destroy() {
                  for (const w of this.walkers) {
                    this._disposeWalkerVisuals(w, true, true);
                  }
                  this.walkers = [];
                  for (const rt of this.recentTrails) {
                    this._disposeWalkerVisuals(rt, true, true);
                  }
                  this.recentTrails = [];

                  for (const l of this._walkerLightPool) {
                    if (l.parent) l.parent.remove(l);
                  }
                  this._walkerLightPool = [];

                  if (this._glowTexture) {
                    this._glowTexture.dispose();
                    this._glowTexture = null;
                  }
                  this.lastWalkHistory = [];
                  this.lastWalkTrailPoints = [];
                }

    startFromButton(btn, options = {}) {
        if (!btn) return null;
        btn.pressActive = true;
        btn.pressStartTime = performance.now();
        btn.pressFrames = 0;

        let entryNeuron = btn.anchorNeuron || null;
        if (!entryNeuron) {
          let minDist = Infinity;
          this.mainApp.meshes.forEach((neuron) => {
            const d = neuron.position.distanceTo(btn.group.position);
            if (d < minDist) {
              minDist = d;
              entryNeuron = neuron;
            }
          });
        }

        if (entryNeuron) {
          const THREE = this.app.THREE;
          let initialDir = null;
          switch (btn.orientation) {
            case 'left': initialDir = new THREE.Vector3(1, 0, 0); break;
            case 'right': initialDir = new THREE.Vector3(-1, 0, 0); break;
            case 'bottom': initialDir = new THREE.Vector3(0, 1, 0); break;
            case 'top': initialDir = new THREE.Vector3(0, -1, 0); break;
            case 'back': initialDir = new THREE.Vector3(0, 0, 1); break;
            case 'front': initialDir = new THREE.Vector3(0, 0, -1); break;
          }
          return this.startFromNeuron(entryNeuron, initialDir, {
            origin: 'user',
            ...options,
            sourceButton: btn
          });
        }
        return null;
      }

    startFromNeuron(startNeuron, initialDir = null, options = {}) {
            if (!startNeuron) return null;

            this.mainApp.cleanupHighlightSequence();
            this._ensureWalkerLights();

            while (this.walkers.length >= 6) {
              const oldest = this.walkers.shift();
              this._retireWalker(oldest, 'evicted');
            }

            if (this.walkers.length === 0) {
              if (this.mainApp.bulbInstances) {
                this.mainApp.bulbInstances.forEach((b) => {
                  b.isOn = false;
                  b.autoLit = false;
                });
              }
              if (this.mainApp.neuronGrid && !options.preserveWarmth) {
                const prevWarm = Array.from(this.mainApp.neuronGrid.warmNeurons);
                prevWarm.forEach((m) => this.mainApp.setNeuronWarmth(m, 0));
              }
            }

            startNeuron.userData.traversalCount = (startNeuron.userData.traversalCount || 0) + 1;

            const signalColor = options.sourceButton?.color || null;
            const vis = this._createWalkerVisuals(signalColor);
            vis.mesh.position.copy(startNeuron.position);
            vis.mesh.visible = true;

            const maxSteps = this.mainApp.maxSteps !== undefined ? this.mainApp.maxSteps : 180;
            const initNorm = initialDir ? initialDir.clone().normalize() : null;
            if (initNorm) {
              startNeuron.userData.lastFiredDir = initNorm.clone();
            }
            const now = performance.now();
            const origin = options.origin || 'user';

            const newWalker = {
              ...vis,
              id: ++this._walkerIdSeq,
              origin,
              startedAt: now,
              sourceButton: options.sourceButton || null,
              currentNeuron: startNeuron,
              nextNeuron: null,
              history: [startNeuron],
              trailPoints: [startNeuron.position.clone()],
              visitedSet: new Set([startNeuron]),
              stepsRemaining: maxSteps,
              energy: 1.0,
              explorationBoost: options.explorationBoost || 1.0,
              lastDirection: initNorm,
              momentumDir: initNorm ? initNorm.clone() : null,
              progress: 0.0,
              isMoving: false,
              connectingToBulb: false,
              targetBulb: null,
              targetBulbPos: null,
              connectStartPos: null,
              outcome: null,
              reachedBulb: null
            };

            this.walkers.push(newWalker);
            this.lastWalkHistory = [startNeuron];
            this.lastWalkTrailPoints = [startNeuron.position.clone()];
            this.lastWalkOutcome = null;
            this.lastWalkBulb = null;
            this.lastWalkEndTime = 0;
            this.feedbackAppliedAt = 0;
            this.lastWalkerFrameTime = now;

            this.mainApp.setNeuronWarmth(startNeuron, 15);
            this.mainApp._applyStrengthAndOpacity();
            this._updateWalkerTrail(newWalker, newWalker.trailPoints, 0.95);

            const countMsg = this.walkers.length > 1 ? ` (${this.walkers.length} overlapping signals)` : '';
            const colorName = options.sourceButton?.colorName ? `${options.sourceButton.colorName} ` : '';
            this.mainApp.updateStatusHUD(`⚡ ${colorName}${origin !== 'auto' ? 'Manual ' : ''}Signal wandering...${countMsg}`);
            return newWalker;
          }

    rewardPunish(isReward, options = {}) {
            const cfg = this.mainApp.getTrainingConfig ? this.mainApp.getTrainingConfig() : {
              minStrength: 0.12,
              maxStrength: 2.55,
              baselineStrength: 0.46,
              targetMeanStrength: 0.48,
              rewardRate: 0.44,
              punishRate: 0.34,
              directionalityRate: 0.30,
              lateralPullRate: 0.36,
              lateralThreshold: 0.72,
              inertiaFactor: 1.4,
              consolidationRate: 0.22,
              consolidationShield: 2.2,
              exitFloor: 0.30,
              homeostasisRate: 0.0003,
              axonPolarityWeight: 4.1,
              efficiencyGateLateral: true,
              pathTailBias: true,
              eligibilityExponent: 1.25
            };

            const intensity = Math.max(0.25, Math.min(2.2, Number(options.intensity || 1.0)));
            const isManual = !options.isAuto;
            const orderedPath = [];
            const targetSet = new Set();

            const pushUnique = (m) => {
              if (m && !targetSet.has(m)) {
                targetSet.add(m);
                orderedPath.push(m);
              }
            };

            if (Array.isArray(options.targetNeurons) && options.targetNeurons.length > 0) {
              for (const m of options.targetNeurons) pushUnique(m);
            } else {
              for (const w of this.walkers) {
                if (w.history) w.history.forEach(pushUnique);
              }
              if (orderedPath.length === 0 && Array.isArray(this.lastWalkHistory)) {
                this.lastWalkHistory.forEach(pushUnique);
              }
              this.mainApp.meshes.forEach((mesh) => {
                if ((mesh.userData.warmth || 0) > 0) pushUnique(mesh);
              });
            }

            const meshes = this.mainApp.meshes || [];
            let meanBefore = 0.48;
            let strongBefore = 0;
            if (meshes.length > 0) {
              let sSum = 0;
              for (const m of meshes) {
                const ms = m.userData.targetStrength ?? m.userData.strength ?? 0.48;
                sSum += ms;
                if (ms > 0.78) strongBefore++;
              }
              meanBefore = sSum / meshes.length;
            }

            const strongFrac = meshes.length > 0 ? strongBefore / meshes.length : 0;
            const targetMean = cfg.targetMeanStrength !== undefined ? cfg.targetMeanStrength : 0.48;
            const excessMass = Math.max(0, meanBefore - targetMean) + Math.max(0, strongFrac - 0.08) * 1.2;
            const rewardMassDamp = 1.0 / (1.0 + excessMass * 7.5);
            const punishMassBoost = 1.0 + excessMass * 5.0;

            const pathSize = orderedPath.length;
            const isRepeatBurst = this.feedbackAppliedAt > 0 && (performance.now() - this.feedbackAppliedAt) < 3500;
            const minCap = cfg.minStrength;
            const maxCap = cfg.maxStrength !== undefined ? cfg.maxStrength : 2.55;
            const span = Math.max(0.2, maxCap - minCap);
            const morphedNeighbors = new Set();
            const THREE = this.app.THREE;

            const lateralEfficiency = cfg.efficiencyGateLateral
              ? Math.max(0.25, Math.min(1.25, (intensity - 0.30) * 0.95))
              : 1.0;
            const consRate = cfg.consolidationRate !== undefined ? cfg.consolidationRate : 0.22;
            const rawConsShield = cfg.consolidationShield !== undefined ? cfg.consolidationShield : 2.2;
            const autoShieldCap = Math.min(2.4, rawConsShield * 0.55);
            const dirRate = cfg.directionalityRate !== undefined ? cfg.directionalityRate : 0.30;

            for (let idx = 0; idx < pathSize; idx++) {
              const mesh = orderedPath[idx];
              const warmth = mesh.userData.warmth || 15;
              const plasticity = mesh.userData.plasticity !== undefined
                ? mesh.userData.plasticity
                : (mesh.userData.plasticity = 0.82 + Math.random() * 0.36);
              const hitJitter = 0.90 + Math.random() * 0.20;
              const elig = this._calcEligibilityFactor(idx, pathSize, isReward, isManual, cfg);

              const curr = mesh.userData.targetStrength !== undefined
                ? mesh.userData.targetStrength
                : (mesh.userData.strength !== undefined ? mesh.userData.strength : cfg.baselineStrength);

              // Determine incoming -> outgoing firing direction vector for this neuron
              let fireDir = null;
              if (THREE) {
                const dir = this._tmpFlowDir || (this._tmpFlowDir = new THREE.Vector3());
                dir.set(0, 0, 0);
                if (pathSize >= 2 && idx > 0 && idx < pathSize - 1) {
                  const prevNode = orderedPath[idx - 1];
                  const nextNode = orderedPath[idx + 1];
                  if (prevNode.position.distanceToSquared(mesh.position) < 0.12 &&
                      nextNode.position.distanceToSquared(mesh.position) < 0.12) {
                    dir.subVectors(nextNode.position, prevNode.position);
                  }
                }
                if (dir.lengthSq() < 1e-6 && mesh.userData.lastFiredDir) {
                  dir.copy(mesh.userData.lastFiredDir);
                }
                if (dir.lengthSq() < 1e-6 && pathSize >= 2) {
                  const p1 = orderedPath[Math.max(0, idx - 1)];
                  const n1 = orderedPath[Math.min(pathSize - 1, idx + 1)];
                  dir.subVectors(n1.position, p1.position);
                }
                if (dir.lengthSq() > 1e-6) {
                  dir.normalize();
                  mesh.userData.lastFiredDir = dir.clone();
                  fireDir = dir;
                }
              }

              if (isReward) {
                mesh.userData.rewardCount = (mesh.userData.rewardCount || 0) + 1;
                mesh.userData.rewardScore = (mesh.userData.rewardScore || 0) + intensity;
                mesh.userData.consolidation = 1.0 - Math.exp(-mesh.userData.rewardScore * consRate);

                const headroom = Math.max(0.0, maxCap - curr);
                const satCurve = Math.pow(Math.max(0.02, headroom / span), 1.45);
                const weakRescue = curr < 0.56 ? (1.28 + (0.56 - curr) * 0.65) : 1.0;
                const stepFrac = Math.min(
                  0.54,
                  cfg.rewardRate * intensity * rewardMassDamp * plasticity * hitJitter * weakRescue * elig * (0.34 + 0.66 * satCurve)
                );
                let nextStrength = Math.min(maxCap - 0.002, curr + headroom * stepFrac);

                if (THREE && fireDir) {
                  if (!mesh.userData.targetDirVec) {
                    const initMag = mesh.userData.targetDirectionality || 0;
                    mesh.userData.targetDirVec = mesh.userData.flowDir
                      ? mesh.userData.flowDir.clone().multiplyScalar(initMag)
                      : new THREE.Vector3();
                  }
                  const tv = mesh.userData.targetDirVec;
                  const proj = tv.dot(fireDir);
                  const dirHeadroom = Math.max(0.05, 1.0 - proj);
                  const dirStep = Math.min(0.60, dirRate * intensity * plasticity * hitJitter * elig) * (0.35 + 0.65 * dirHeadroom);
                  tv.addScaledVector(fireDir, dirStep);
                  const tvLen = tv.length();
                  if (tvLen > 1.0) {
                    tv.multiplyScalar(1.0 / tvLen);
                  }
                  const clampedLen = Math.min(1.0, tvLen);
                  mesh.userData.targetDirectionality = clampedLen;
                  mesh.userData.flowDir = clampedLen > 0.005 ? tv.clone().divideScalar(clampedLen) : null;
                  mesh.userData.flowStrength = Math.min(1.0, (mesh.userData.flowStrength || 0.25) + 0.24 * intensity);

                  // Erase aligned portion of any prior punishment direction since this direction just won
                  const pv = mesh.userData.punishDirVec;
                  if (pv) {
                    const pProj = pv.dot(fireDir);
                    if (pProj > 0.001) {
                      pv.addScaledVector(fireDir, -Math.min(pProj, pProj * 0.65));
                      if (pv.lengthSq() < 1e-5) pv.set(0, 0, 0);
                    }
                  }
                }

                if (cfg.lateralPullRate > 0 && nextStrength >= cfg.lateralThreshold && Array.isArray(mesh.userData.neighbors)) {
                  const satRatio = Math.min(1.0, (nextStrength - cfg.lateralThreshold) / Math.max(0.12, maxCap - cfg.lateralThreshold));
                  let stolenTotal = 0;
                  for (const nb of mesh.userData.neighbors) {
                    if (!nb || targetSet.has(nb)) continue;
                    if ((nb.userData.warmth || 0) > 1.5) continue;
                    const nbCons = nb.userData.consolidation || 0;
                    if (nbCons > 0.65) continue;
                    const nbCurr = nb.userData.targetStrength !== undefined
                      ? nb.userData.targetStrength
                      : (nb.userData.strength !== undefined ? nb.userData.strength : cfg.baselineStrength);
                    if (nbCurr > Math.max(0.95, nextStrength - 0.08)) continue;
                    const nbFloor = nb.userData.isButtonExit ? cfg.exitFloor : minCap;
                    if (nbCurr <= nbFloor + 0.01) continue;

                    const pull = Math.min(
                      nbCurr - nbFloor,
                      (nbCurr - minCap) * cfg.lateralPullRate * (1.0 - nbCons * 0.55) * (0.35 + 0.65 * satRatio) * lateralEfficiency * intensity
                    );
                    if (pull > 0.002) {
                      nb.userData.targetStrength = Math.max(nbFloor, nbCurr - pull);
                      nb.userData.morphPulse = Math.max(nb.userData.morphPulse || 0, 0.55);
                      nb.userData.morphDir = -1;
                      stolenTotal += pull * 0.12;
                      morphedNeighbors.add(nb);
                    }
                  }
                  if (stolenTotal > 0) {
                    nextStrength = Math.min(maxCap - 0.002, nextStrength + stolenTotal * rewardMassDamp);
                  }
                }

                mesh.userData.targetStrength = nextStrength;
              } else {
                mesh.userData.punishCount = (mesh.userData.punishCount || 0) + 1;

                if (THREE && !mesh.userData.targetDirVec && mesh.userData.flowDir) {
                  mesh.userData.targetDirVec = mesh.userData.flowDir.clone().multiplyScalar(mesh.userData.targetDirectionality || 0);
                }
                const tv = mesh.userData.targetDirVec;
                const tvLenBefore = tv ? tv.length() : 0;
                const grainAlign = (fireDir && tv && tvLenBefore > 0.02)
                  ? Math.max(0, (tv.dot(fireDir) / tvLenBefore))
                  : 1.0;

                if (mesh.userData.rewardScore > 0) {
                  const rawDecayScore = isManual ? 1.45 * intensity : 0.45 * intensity;
                  const dirScale = (!isManual && tvLenBefore > 0.25) ? (0.25 + 0.75 * grainAlign) : 1.0;
                  mesh.userData.rewardScore = Math.max(0, mesh.userData.rewardScore - rawDecayScore * dirScale);
                  mesh.userData.consolidation = 1.0 - Math.exp(-mesh.userData.rewardScore * consRate);
                }

                const cons = mesh.userData.consolidation || 0;
                const localFloor = (mesh.userData.isButtonExit && !isManual) ? cfg.exitFloor : minCap;
                const downroom = Math.max(0.0, curr - localFloor);
                const inertia = (!isManual && curr > 0.68)
                  ? (1.0 + Math.pow((curr - 0.68) / Math.max(0.15, maxCap - 0.68), 1.15) * (cfg.inertiaFactor || 1.4) * 0.55)
                  : 1.0;
                const dirShield = (!isManual && tvLenBefore > 0.25)
                  ? (1.0 + tvLenBefore * (1.0 - grainAlign) * 1.5)
                  : 1.0;
                const shield = isManual ? 1.0 : ((1.0 + Math.pow(cons, 1.35) * autoShieldCap) * dirShield);
                const pathLenScale = isManual ? 1.0 : Math.max(0.60, Math.min(1.0, 22 / Math.max(10, pathSize)));
                const manualBoost = isManual ? 1.35 : 1.0;
                const stepFrac = Math.min(
                  0.62,
                  (cfg.punishRate * intensity * manualBoost * punishMassBoost * plasticity * hitJitter * elig * pathLenScale) / (inertia * shield)
                );
                mesh.userData.targetStrength = Math.max(localFloor, curr - downroom * stepFrac);

                if (THREE && fireDir) {
                  // Only erase the component of learned directionality aligned WITH the punished direction
                  if (tv && tvLenBefore > 0.005) {
                    const alignedProj = tv.dot(fireDir);
                    if (alignedProj > 0.001) {
                      const dirEraseFrac = Math.min(
                        0.65,
                        (cfg.punishRate * 1.15 * intensity * manualBoost * plasticity * elig) / (inertia * Math.max(1.0, 1.0 + Math.pow(cons, 1.35) * autoShieldCap))
                      );
                      const eraseAmt = Math.min(alignedProj, alignedProj * dirEraseFrac);
                      tv.addScaledVector(fireDir, -eraseAmt);
                      const newLen = tv.length();
                      if (newLen > 0.005) {
                        mesh.userData.targetDirectionality = Math.min(1.0, newLen);
                        mesh.userData.flowDir = tv.clone().divideScalar(newLen);
                      } else {
                        tv.set(0, 0, 0);
                        mesh.userData.targetDirectionality = 0;
                        mesh.userData.flowDir = null;
                      }
                    }
                  }

                  if (mesh.userData.flowStrength) {
                    const flowEraseScale = 0.15 + 0.85 * grainAlign;
                    mesh.userData.flowStrength = Math.max(0, mesh.userData.flowStrength - (0.28 * elig * flowEraseScale) / Math.max(1.0, 1.0 + Math.pow(cons, 1.35) * autoShieldCap));
                  }

                  // Record the punishment direction vector so future signals avoid traveling this way
                  if (!mesh.userData.punishDirVec) {
                    mesh.userData.punishDirVec = new THREE.Vector3();
                  }
                  const pv = mesh.userData.punishDirVec;
                  const pProj = pv.dot(fireDir);
                  const pHeadroom = Math.max(0.05, 1.0 - pProj);
                  const pGain = Math.min(0.50, cfg.punishRate * 0.90 * intensity * manualBoost * plasticity * elig) * pHeadroom;
                  pv.addScaledVector(fireDir, pGain);
                  if (pv.length() > 1.0) pv.normalize();
                } else if (mesh.userData.flowStrength) {
                  mesh.userData.flowStrength = Math.max(0, mesh.userData.flowStrength - (0.28 * elig) / shield);
                }
              }

              if (isManual && isRepeatBurst && this.mainApp.setNeuronWarmth && warmth < 11) {
                this.mainApp.setNeuronWarmth(mesh, Math.min(15, warmth + 4.5));
              }
              mesh.userData.feedbackFlash = isReward ? 0.38 : 0.55;
              mesh.userData.feedbackType = isReward ? 'reward' : 'punish';
              mesh.userData.morphPulse = 1.0;
              mesh.userData.morphDir = isReward ? 1 : -1;
              mesh.userData.pendingWaveFlash = isReward ? 'reward' : 'punish';
            }

            if (isReward && meshes.length > 0 && (meanBefore > targetMean - 0.04 || strongFrac > 0.07)) {
              const trimRate = Math.min(0.075, 0.008 + excessMass * 0.09);
              for (const m of meshes) {
                if (targetSet.has(m) || (m.userData.warmth || 0) > 1.0) continue;
                if (m.userData.rewardScore > 0) {
                  m.userData.rewardScore *= 0.96;
                  m.userData.consolidation = 1.0 - Math.exp(-m.userData.rewardScore * consRate);
                }
                const s = m.userData.targetStrength ?? m.userData.strength ?? 0.48;
                const fl = m.userData.isButtonExit ? cfg.exitFloor : minCap;
                if (s > fl + 0.02) {
                  const consDamp = 1.0 - Math.min(0.65, (m.userData.consolidation || 0) * 0.65);
                  m.userData.targetStrength = Math.max(fl, s - (s - fl) * trimRate * consDamp);
                }
              }
            }

            const pace = this.mainApp.autoTrainer ? this.mainApp.autoTrainer.pace : 'normal';
            const skipWaveSpam = options.isAuto && (pace === 'turbo' || pace === 'hyper' || pace === 'warp') && Math.random() < 0.60;
            let waveNum = null;
            if (!skipWaveSpam) {
              if (typeof this.mainApp._triggerFeedbackWave === 'function') {
                waveNum = this.mainApp._triggerFeedbackWave(isReward);
              } else if (this.mainApp.feedbackWave) {
                waveNum = this.mainApp.feedbackWave.trigger(isReward);
              }
            }

            if (pathSize > 0 && !skipWaveSpam && this.mainApp.feedbackWave && typeof this.mainApp.feedbackWave.triggerMorphAuras === 'function') {
              this.mainApp.feedbackWave.triggerMorphAuras(orderedPath, isReward);
            }

            if (pathSize > 0 || morphedNeighbors.size > 0) {
              this.mainApp._hasActiveStrengthAnim = true;
            }

            if (!options.targetNeurons && this.walkers.length > 0) {
              const survivors = [];
              for (const w of this.walkers) {
                if (isReward) {
                  w.energy = Math.min(1.0, w.energy + 0.18);
                  survivors.push(w);
                } else {
                  w.energy = Math.max(0.18, Math.min(w.energy * 0.42, 0.36));
                  w.stepsRemaining = Math.min(w.stepsRemaining, 4);
                  if (w.stepsRemaining > 0) {
                    survivors.push(w);
                  } else {
                    this._retireWalker(w, 'punished');
                  }
                }
              }
              this.walkers = survivors;
            }

            if (this.walkers.length === 0 && pathSize > 0) {
              this.feedbackAppliedAt = performance.now();
            }

            this.mainApp._applyStrengthAndOpacity();

            if (isManual && this.mainApp.recordUserInteraction) {
              let meanAfter = meanBefore;
              if (meshes.length > 0) {
                let sSum = 0;
                for (const m of meshes) sSum += (m.userData.targetStrength ?? m.userData.strength ?? 0.48);
                meanAfter = sSum / meshes.length;
              }
              this.mainApp.recordUserInteraction({
                type: isReward ? 'manual_reward' : 'manual_punish',
                origin: options.origin || 'user',
                neuronsAffected: pathSize,
                meanStrengthBefore: Number(meanBefore.toFixed(4)),
                meanStrengthAfter: Number(meanAfter.toFixed(4))
              });
            }

            const waveStatus = this.mainApp.feedbackWave
              ? (waveNum ? `Wave #${waveNum} active` : (skipWaveSpam ? 'High-speed cycle' : 'Wave pending bounds'))
              : 'Loading wave module...';

            if (!options.silent) {
              if (pathSize > 0) {
                const verb = this.mainApp.terminologyMode === 'pain/pleasure'
                  ? (isReward ? '🍯 Pleasure given to' : '⚡ Pain inflicted on')
                  : this.mainApp.terminologyMode === 'happy/unhappy'
                    ? (isReward ? '😊 Made happy:' : '😢 Made unhappy:')
                    : (isReward ? '👍 Rewarded' : '👎 Punished');
                this.mainApp.updateStatusHUD(`${verb} ${pathSize} path neurons!`);
                if (typeof this.mainApp._showEventToast === 'function') {
                  this.mainApp._showEventToast(
                    `${isReward ? '💚 PLEASURE' : '🔴 PAIN'} — ${pathSize} neurons • ${waveStatus}`,
                    isReward ? 'pleasure' : 'pain',
                    isReward ? 'pleasure' : 'pain'
                  );
                }
              } else {
                const modeName = isReward ? 'Pleasure wave' : 'Pain wave';
                this.mainApp.updateStatusHUD(`✨ ${modeName} fired! (Press a 3D button or Fire Signal first to train paths)`);
                if (typeof this.mainApp._showEventToast === 'function') {
                  this.mainApp._showEventToast(
                    `${isReward ? '💚 PLEASURE' : '🔴 PAIN'} PREVIEW (0 warm neurons) • ${waveStatus}`,
                    isReward ? 'pleasure' : 'pain',
                    isReward ? 'pleasure' : 'pain'
                  );
                }
              }
            }

            return pathSize;
          }
    update() {
            const THREE = this.app.THREE;
            const clock = performance.now();
            if (!this.lastWalkerFrameTime) this.lastWalkerFrameTime = clock;
            const dt = Math.min(100, clock - this.lastWalkerFrameTime);
            this.lastWalkerFrameTime = clock;

            if (this.recentTrails.length > 0) {
              const fadeSec = Math.max(1.5, this.mainApp.pathFadeSeconds || 4.5);
              const trailDuration = Math.min(2.4, fadeSec * 0.58);
              const feedbackAt = this.feedbackAppliedAt || 0;
              const kept = [];
              for (const rt of this.recentTrails) {
                const elapsed = (clock - rt.endedAt) / 1000;
                const ratio = Math.max(0, 1.0 - elapsed / Math.max(0.6, trailDuration));
                const fbFade = feedbackAt > rt.endedAt ? Math.max(0, 1.0 - (clock - feedbackAt) / 900) : 1.0;
                const op = 0.85 * ratio * fbFade * Math.max(0.45, rt.energy || 1.0);
                if (op > 0.02) {
                  this._updateWalkerTrail(rt, rt.points, op);
                  kept.push(rt);
                } else {
                  this._disposeWalkerVisuals(rt, false, true);
                }
              }
              this.recentTrails = kept;
            }

            if (this.walkers.length === 0) {
              for (const l of this._walkerLightPool) l.intensity = 0;
              return;
            }

            this._ensureWalkerLights();
            const survivors = [];
            const speedMult = this.mainApp.autoTrainer && this.mainApp.autoTrainer.isRunning
              ? this.mainApp.autoTrainer.getSpeedMultiplier()
              : 1.0;

            for (const walker of this.walkers) {
              this._animateWalkerVisuals(walker, clock, dt * 0.001);

              const speedScale = Math.max(0.28, Math.pow(walker.energy, 0.75));
              const baseSpeed = Math.max(10, this.mainApp.speed * speedMult);

              if (walker.connectingToBulb && walker.targetBulb && walker.targetBulbPos) {
                const duration = Math.max(45, (baseSpeed * 0.9) / speedScale);
                walker.progress = Math.min(1.0, walker.progress + dt / duration);

                if (walker.mesh) {
                  walker.mesh.position.lerpVectors(walker.connectStartPos, walker.targetBulbPos, walker.progress);
                }

                const pts = walker.history.map((m) => m.position);
                if (walker.mesh) pts.push(walker.mesh.position);
                this._updateWalkerTrail(walker, pts, 0.92 * Math.max(0.4, walker.energy));

                if (walker.progress >= 1.0) {
                  const reachedBulb = walker.targetBulb;
                  reachedBulb.isOn = true;
                  reachedBulb.autoLit = true;
                  reachedBulb.litAt = performance.now();
                  this.mainApp._playSwitchSound(true);
                  walker.trailPoints = walker.history.map((m) => m.position.clone());
                  walker.trailPoints.push(walker.targetBulbPos.clone());
                  this._retireWalker(walker, 'bulb', reachedBulb);
                  this.mainApp.updateStatusHUD(`💡 Connected to light bulb in ${walker.history.length} steps! Reward or Punish?`);
                } else {
                  survivors.push(walker);
                }
                continue;
              }

              if (!walker.isMoving) {
                const next = this._chooseNextNeuron(walker);
                if (!next) {
                  walker.trailPoints = walker.history.map((m) => m.position.clone());
                  this._retireWalker(walker, 'timeout');
                  if (survivors.length === 0 && this.walkers.length === 1) {
                    this.mainApp.updateStatusHUD('💨 Path ended without lighting a bulb — Punish or Reward?');
                  }
                  continue;
                } else {
                  const prevNode = walker.history.length >= 2 ? walker.history[walker.history.length - 2] : null;
                  const outVec = this._tmpStepVec || (this._tmpStepVec = new THREE.Vector3());
                  if (prevNode) {
                    outVec.subVectors(next.position, prevNode.position);
                  } else if (walker.lastDirection) {
                    outVec.subVectors(next.position, walker.currentNeuron.position).normalize().add(walker.lastDirection);
                  } else {
                    outVec.subVectors(next.position, walker.currentNeuron.position);
                  }
                  if (outVec.lengthSq() > 1e-8) {
                    walker.currentNeuron.userData.lastFiredDir = outVec.clone().normalize();
                  }
                  const stepVec = next.position.clone().sub(walker.currentNeuron.position);
                  if (stepVec.lengthSq() > 1e-8) {
                    next.userData.lastFiredDir = stepVec.normalize();
                  }

                  walker.nextNeuron = next;
                  walker.progress = 0.0;
                  walker.isMoving = true;
                  this.mainApp.setNeuronWarmth(next, 15);
                  this.mainApp._applyStrengthAndOpacity();
                }
              }

              if (walker.isMoving && walker.nextNeuron) {
                const duration = baseSpeed / speedScale;
                walker.progress = Math.min(1.0, walker.progress + dt / duration);

                if (walker.mesh) {
                  walker.mesh.position.lerpVectors(walker.currentNeuron.position, walker.nextNeuron.position, walker.progress);
                }

                const pts = walker.history.map((m) => m.position);
                if (walker.mesh) pts.push(walker.mesh.position);
                this._updateWalkerTrail(walker, pts, 0.90 * Math.max(0.4, walker.energy));

                if (walker.progress >= 1.0) {
                  const completedNeuron = walker.nextNeuron;
                  completedNeuron.userData.traversalCount = (completedNeuron.userData.traversalCount || 0) + 1;
                  this.mainApp.setNeuronWarmth(completedNeuron, 15);
                  walker.history.push(completedNeuron);
                  walker.visitedSet.add(completedNeuron);
                  walker.trailPoints = walker.history.map((m) => m.position.clone());
                  this.lastWalkHistory = walker.history.slice();
                  this.lastWalkTrailPoints = walker.trailPoints.slice();
                  this.mainApp._applyStrengthAndOpacity();

                  let reachedBulb = null;
                  const hitDist = this.mainApp.bulbDetectionRange !== undefined ? this.mainApp.bulbDetectionRange : 0.24;
                  let bestDist = Infinity;

                  if (walker.history.length >= 3) {
                    this.mainApp.bulbInstances.forEach((bulb) => {
                      const dist = bulb.group.position.distanceTo(completedNeuron.position);
                      const isAnchor = bulb.anchorNeuron === completedNeuron;
                      if ((dist < hitDist || isAnchor) && dist < bestDist) {
                        bestDist = dist;
                        reachedBulb = bulb;
                      }
                    });
                  }

                  if (reachedBulb) {
                    reachedBulb.group.updateMatrixWorld();
                    const localY = reachedBulb.subType === 'puck' ? 0.108 : 0.30;
                    const bulbCorePos = new THREE.Vector3(0, localY, 0);
                    reachedBulb.group.localToWorld(bulbCorePos);
                    if (this.mainApp.machineRoot) {
                      this.mainApp.machineRoot.updateMatrixWorld();
                      this.mainApp.machineRoot.worldToLocal(bulbCorePos);
                    }

                    const prevNode = walker.history.length >= 2 ? walker.history[walker.history.length - 2] : null;
                    const bulbVec = bulbCorePos.clone().sub(prevNode ? prevNode.position : completedNeuron.position);
                    if (bulbVec.lengthSq() > 1e-8) {
                      completedNeuron.userData.lastFiredDir = bulbVec.normalize();
                    }

                    walker.connectingToBulb = true;
                    walker.targetBulb = reachedBulb;
                    walker.targetBulbPos = bulbCorePos;
                    walker.connectStartPos = completedNeuron.position.clone();
                    walker.progress = 0.0;
                    walker.isMoving = true;
                    walker.nextNeuron = null;
                    survivors.push(walker);
                  } else {
                    const stepDir = completedNeuron.position.clone().sub(walker.currentNeuron.position).normalize();
                    walker.lastDirection = stepDir;
                    if (walker.momentumDir) walker.momentumDir.lerp(stepDir, 0.45).normalize();
                    else walker.momentumDir = stepDir.clone();

                    walker.currentNeuron = completedNeuron;
                    walker.isMoving = false;
                    walker.stepsRemaining--;
                    walker.nextNeuron = null;

                    if (walker.stepsRemaining <= 0) {
                      walker.trailPoints = walker.history.map((m) => m.position.clone());
                      this._retireWalker(walker, 'timeout');
                      if (survivors.length === 0 && this.walkers.length === 1) {
                        this.mainApp.updateStatusHUD(`💨 Path fizzled after ${walker.history.length} steps — Punish or Reward?`);
                      }
                    } else {
                      survivors.push(walker);
                    }
                  }
                } else {
                  survivors.push(walker);
                }
              } else {
                survivors.push(walker);
              }
            }

            this.walkers = survivors;

            const mScale = this.mainApp.getMachineScale ? this.mainApp.getMachineScale() : 1.0;
            const sorted = this.walkers.slice().sort((a, b) => b.energy - a.energy);
            for (let i = 0; i < this._walkerLightPool.length; i++) {
              const light = this._walkerLightPool[i];
              const w = sorted[i];
              if (w && w.mesh) {
                w.mesh.updateMatrixWorld();
                const wp = new THREE.Vector3();
                w.mesh.getWorldPosition(wp);
                light.position.copy(wp);
                light.distance = 2.2 * mScale;
                light.intensity = 3.6 * w.energy * Math.max(0.45, Math.min(1.0, mScale * 1.4));
              } else {
                light.intensity = 0;
              }
            }
          }

    _chooseNextNeuron(walker) {
            const current = walker.currentNeuron;
            let neighbors = this.mainApp.findAdjacentSpheres(current);

            if (neighbors.length === 0) {
              const D = 0.16;
              const targetPos = current.position;
              this.mainApp.meshes.forEach((mesh) => {
                if (mesh !== current) {
                  const dist = targetPos.distanceTo(mesh.position);
                  if (dist > 0.02 && dist < D * 1.5) {
                    neighbors.push(mesh);
                  }
                }
              });
            }

            if (neighbors.length === 0 || walker.stepsRemaining <= 0) {
              return null;
            }

            const unvisited = neighbors.filter((n) => !walker.visitedSet || !walker.visitedSet.has(n));
            if (unvisited.length === 0) {
              return null;
            }

            const hitDist = this.mainApp.bulbDetectionRange !== undefined ? this.mainApp.bulbDetectionRange : 0.24;
            const hasExitOrBulb = (node) => {
              if (walker.history.length >= 2 && this.mainApp.bulbInstances) {
                for (const b of this.mainApp.bulbInstances) {
                  if (b.anchorNeuron === node || b.group.position.distanceTo(node.position) < hitDist) {
                    return true;
                  }
                }
              }
              const nextNeighbors = this.mainApp.findAdjacentSpheres(node);
              for (const nn of nextNeighbors) {
                if (nn !== node && (!walker.visitedSet || !walker.visitedSet.has(nn))) {
                  return true;
                }
              }
              return false;
            };

            const viablePool = unvisited.filter(hasExitOrBulb);
            const candidatePool = viablePool.length > 0 ? viablePool : unvisited;

            const getStrength = (n) => {
              if (n.userData.targetStrength !== undefined) return n.userData.targetStrength;
              if (n.userData.strength !== undefined) return n.userData.strength;
              return 0.5;
            };

            const cfg = this.mainApp.getTrainingConfig ? this.mainApp.getTrainingConfig() : null;
            const weightPow = cfg ? cfg.weightPow : this.mainApp.weightPow;
            const backtrackPen = cfg ? cfg.backtrackPenalty : (this.mainApp.backtrackPenalty !== undefined ? this.mainApp.backtrackPenalty : 6.5);
            const forwardBon = cfg ? cfg.forwardBonus : (this.mainApp.forwardBonus !== undefined ? this.mainApp.forwardBonus : 2.8);
            const baseNoiseRatio = this.mainApp.randomChoiceRatio !== undefined ? this.mainApp.randomChoiceRatio : 0.05;
            const expBoost = walker.explorationBoost || 1.0;
            const noiseRatio = baseNoiseRatio * expBoost;
            const attractRange = cfg ? cfg.bulbAttractionRange : (this.mainApp.bulbAttractionRange !== undefined ? this.mainApp.bulbAttractionRange : 0.54);
            const attractPull = cfg ? cfg.bulbAttractionStrength : (this.mainApp.bulbAttractionStrength !== undefined ? this.mainApp.bulbAttractionStrength : 2.8);
            const interiorBias = cfg ? cfg.interiorBias : 0.30;
            const axonPolW = cfg && cfg.axonPolarityWeight !== undefined ? cfg.axonPolarityWeight : 4.1;
            const consPull = cfg && cfg.consolidationPull !== undefined ? cfg.consolidationPull : 0.45;
            const baselineS = cfg ? cfg.baselineStrength : 0.48;

            let nearestBulb = null;
            let nearestBulbDist = Infinity;
            if (walker.history.length >= 3 && attractRange > 0 && attractPull > 0 && this.mainApp.bulbInstances) {
              for (const bulb of this.mainApp.bulbInstances) {
                const d = current.position.distanceTo(bulb.group.position);
                if (d <= attractRange && d < nearestBulbDist) {
                  nearestBulbDist = d;
                  nearestBulb = bulb;
                }
              }
            }

            const toBulbDir = nearestBulb
              ? nearestBulb.group.position.clone().sub(current.position).normalize()
              : null;
            const closeness = nearestBulb ? Math.max(0, 1.0 - nearestBulbDist / attractRange) : 0;

            const refDir = walker.momentumDir || walker.lastDirection;

            let currentCoherence = 1.0;
            const curFlow = current.userData.flowDir;
            const curFlowStr = Math.max(current.userData.flowStrength || 0, current.userData.targetDirectionality || 0);
            const curEntryDot = (refDir && curFlow) ? refDir.dot(curFlow) : 0;
            if (axonPolW > 0 && refDir && curFlow && curFlowStr > 0.15) {
              const rawCoh = Math.pow(Math.max(0.05, (curEntryDot + 0.18) / 1.18), 1.3);
              currentCoherence = (1.0 - curFlowStr) + curFlowStr * rawCoh;
            }
            const curPunish = current.userData.punishDirVec;

            const rawEntries = [];
            let totalBaseWeight = 0;

            candidatePool.forEach((neighbor) => {
              const rawStrength = getStrength(neighbor);
              const nbDirAmt = neighbor.userData.targetDirectionality || 0;
              const isRewarded = rawStrength > 0.72 || nbDirAmt > 0.25;
              const nbCons = neighbor.userData.consolidation || 0;

              const dirToNeighbor = neighbor.position
                .clone()
                .sub(current.position)
                .normalize();

              let effStrength = rawStrength;
              let jointAlign = 1.0;
              let momAlign = 1.0;
              const nbFlowStr = Math.max(neighbor.userData.flowStrength || 0, nbDirAmt);
              if (axonPolW > 0 && isRewarded && neighbor.userData.flowDir && nbFlowStr > 0.18) {
                const nbFlow = neighbor.userData.flowDir;
                const stepAlign = dirToNeighbor.dot(nbFlow);
                momAlign = refDir ? refDir.dot(nbFlow) : stepAlign;
                jointAlign = Math.pow(Math.min(1.0, Math.max(0.0, (momAlign * 0.78 + stepAlign * 0.22 + 0.16) / 1.16)), 1.3);
                const gate = Math.min(1.0, currentCoherence * ((1.0 - nbFlowStr) + nbFlowStr * jointAlign));
                effStrength = baselineS + (rawStrength - baselineS) * gate;
              }

              let weight = Math.pow(Math.max(0.05, effStrength), weightPow);

              if (axonPolW > 0 && neighbor.userData.flowDir && nbFlowStr > 0.18 && refDir) {
                const alignMom = refDir.dot(neighbor.userData.flowDir);
                const alignStep = dirToNeighbor.dot(neighbor.userData.flowDir);
                if (alignMom > 0.15 && alignStep > 0.15) {
                  weight *= (1.0 + axonPolW * nbFlowStr * alignMom * alignStep) * (1.0 + nbCons * consPull);
                } else if (nbDirAmt > 0.18 && alignMom < 0.35) {
                  const crossPen = 1.0 + nbDirAmt * Math.max(0, 0.42 - alignMom) * 4.5;
                  weight /= crossPen;
                }
              }

              if (curFlow && curFlowStr > 0.18 && curEntryDot > 0.20) {
                const exitAlign = dirToNeighbor.dot(curFlow);
                if (exitAlign > 0.25) {
                  weight *= (1.0 + curFlowStr * exitAlign * 0.85);
                } else if (exitAlign < 0.15) {
                  weight /= (1.0 + curFlowStr * (0.25 - exitAlign) * 1.6);
                }
              }

              // Directional punishment avoidance: discourage exiting current or entering neighbor along punished vectors
              if (curPunish && curPunish.lengthSq() > 0.01) {
                const badExit = dirToNeighbor.dot(curPunish);
                if (badExit > 0.15) {
                  weight /= (1.0 + badExit * 2.8);
                }
              }
              const nbPunish = neighbor.userData.punishDirVec;
              if (nbPunish && nbPunish.lengthSq() > 0.01 && refDir) {
                const badEntry = Math.max(refDir.dot(nbPunish), dirToNeighbor.dot(nbPunish));
                if (badEntry > 0.20) {
                  weight /= (1.0 + badEntry * 2.4);
                }
              }

              if (refDir) {
                const momDot = refDir.dot(dirToNeighbor);
                const stepDot = walker.lastDirection ? walker.lastDirection.dot(dirToNeighbor) : momDot;
                const effDot = Math.min(momDot, stepDot);

                if (effDot < -0.10) {
                  const revAmt = Math.min(1.0, (-effDot - 0.10) / 0.90);
                  const effectivePen = (isRewarded && currentCoherence > 0.55) ? Math.max(1.15, backtrackPen * 0.30) : backtrackPen;
                  weight /= (1.0 + (effectivePen - 1.0) * revAmt);
                } else if (momDot > 0.10) {
                  weight *= (1.0 + (forwardBon - 1.0) * momDot);
                }
              }

              if (!isRewarded && !nearestBulb && interiorBias > 0 && Array.isArray(neighbor.userData.neighbors)) {
                const degRatio = Math.min(1.0, neighbor.userData.neighbors.length / 12.0);
                weight *= ((1.0 - interiorBias) + interiorBias * degRatio);
              }

              if (!isRewarded && walker.visitedSet) {
                const nNeighbors = this.mainApp.findAdjacentSpheres(neighbor);
                let visitedTouches = 0;
                for (const nn of nNeighbors) {
                  if (nn !== current && walker.visitedSet.has(nn)) {
                    visitedTouches++;
                  }
                }
                if (visitedTouches >= 2) {
                  weight /= (1.0 + (visitedTouches - 1) * 1.6);
                }
              }

              if (toBulbDir) {
                const localWeightGate = Math.max(0, Math.min(1.0, (rawStrength - 0.34) / 0.16));
                if (localWeightGate > 0.01) {
                  const align = toBulbDir.dot(dirToNeighbor);
                  const pullMult = Math.max(0.45, 1.0 + attractPull * closeness * localWeightGate * Math.max(0, align + 0.20));
                  weight *= pullMult;
                }
              }

              totalBaseWeight += weight;
              rawEntries.push({ mesh: neighbor, strength: effStrength, weight });
            });

            if (totalBaseWeight <= 0) {
              return candidatePool[Math.floor(Math.random() * candidatePool.length)];
            }

            const avgBaseWeight = totalBaseWeight / rawEntries.length;
            const escapeFloor = expBoost > 1.5 ? Math.min(0.14, (expBoost - 1.4) * 0.045) : 0.0;
            let totalWeight = 0;
            const candidates = [];

            for (const entry of rawEntries) {
              const sizeFactor = Math.pow(Math.max(0.18, entry.strength) / 0.5, 1.6);
              const finalWeight = entry.weight + noiseRatio * 0.18 * avgBaseWeight * sizeFactor + escapeFloor * avgBaseWeight;
              totalWeight += finalWeight;
              candidates.push({ mesh: entry.mesh, cumulative: totalWeight });
            }

            const roll = Math.random() * totalWeight;
            let selected = candidates[0].mesh;
            for (const cand of candidates) {
              if (roll <= cand.cumulative) {
                selected = cand.mesh;
                break;
              }
            }

            return selected;
          }
  _updateTrail(pointsList, opacity = 0.85) {
            if (!pointsList || pointsList.length < 2 || opacity <= 0.01) {
              for (const rt of this.recentTrails) {
                this._disposeWalkerVisuals(rt, false, true);
              }
              this.recentTrails = [];
              for (const w of this.walkers) {
                this._updateWalkerTrail(w, [], 0);
              }
            }
          }
  _animatePlasmaBall(now, dtSec = 0.016) {
          if (!this.walkerMesh || !this.walkerMesh.visible) return;
          const t = now * 0.001;
          const mScale = this.mainApp.getMachineScale ? this.mainApp.getMachineScale() : 1.0;
          const flicker = 0.85 + 0.15 * Math.sin(t * 37.0) * Math.cos(t * 23.0) + (Math.random() - 0.5) * 0.16;

          if (this.plasmaCore) {
            const s = 0.88 + 0.22 * Math.sin(t * 29.0) + Math.random() * 0.12;
            this.plasmaCore.scale.setScalar(s);
          }
          if (this.plasmaInner) {
            const s = 0.88 + 0.24 * Math.sin(t * 19.0 + 1.2) + Math.random() * 0.14;
            this.plasmaInner.scale.setScalar(s);
            this.plasmaInner.material.opacity = Math.min(0.90, 0.70 * flicker);
          }
          if (this.plasmaOuter) {
            const s = 0.88 + 0.26 * Math.cos(t * 13.0) + Math.random() * 0.15;
            this.plasmaOuter.scale.setScalar(s);
            this.plasmaOuter.material.opacity = Math.min(0.46, 0.30 * flicker);
          }
          if (this.walkerLight) {
            this.walkerLight.distance = 2.2 * mScale;
            this.walkerLight.intensity = 3.6 * Math.max(0.45, Math.min(1.0, mScale * 1.4)) * flicker;
          }

          if (this.plasmaArcs) {
            const attr = this.plasmaArcs.geometry.getAttribute('position');
            const arcCount = 12;
            for (let i = 0; i < arcCount; i++) {
              const idx = i * 4;
              const r0 = 0.015 + Math.random() * 0.025;
              const th0 = Math.random() * Math.PI * 2;
              const ph0 = Math.acos(2 * Math.random() - 1);
              const x0 = r0 * Math.sin(ph0) * Math.cos(th0);
              const y0 = r0 * Math.sin(ph0) * Math.sin(th0);
              const z0 = r0 * Math.cos(ph0);

              const r1 = 0.055 + Math.random() * 0.035;
              const th1 = th0 + (Math.random() - 0.5) * 0.85;
              const ph1 = Math.max(0.05, Math.min(Math.PI - 0.05, ph0 + (Math.random() - 0.5) * 0.85));
              const x1 = r1 * Math.sin(ph1) * Math.cos(th1);
              const y1 = r1 * Math.sin(ph1) * Math.sin(th1);
              const z1 = r1 * Math.cos(ph1);

              const r2 = 0.095 + Math.random() * 0.055;
              const th2 = th1 + (Math.random() - 0.5) * 1.1;
              const ph2 = Math.max(0.05, Math.min(Math.PI - 0.05, ph1 + (Math.random() - 0.5) * 1.1));
              const x2 = r2 * Math.sin(ph2) * Math.cos(th2);
              const y2 = r2 * Math.sin(ph2) * Math.sin(th2);
              const z2 = r2 * Math.cos(ph2);

              attr.setXYZ(idx, x0, y0, z0);
              attr.setXYZ(idx + 1, x1, y1, z1);
              attr.setXYZ(idx + 2, x1, y1, z1);
              attr.setXYZ(idx + 3, x2, y2, z2);
            }
            attr.needsUpdate = true;
            this.plasmaArcs.material.opacity = 0.65 + Math.random() * 0.35;
          }

          if (this.plasmaSparks && this._sparkData.length > 0) {
            this.plasmaSparks.material.size = 0.055 * mScale;
            const posAttr = this.plasmaSparks.geometry.getAttribute('position');
            const colAttr = this.plasmaSparks.geometry.getAttribute('color');
            for (let i = 0; i < this._sparkData.length; i++) {
              const sp = this._sparkData[i];
              sp.life += dtSec * sp.speed;
              if (sp.life >= 1.0) {
                sp.life = 0;
                sp.theta = Math.random() * Math.PI * 2;
                sp.phi = Math.acos(2 * Math.random() - 1);
                sp.speed = 1.6 + Math.random() * 2.4;
                sp.maxR = 0.085 + Math.random() * 0.085;
                sp.hueMix = Math.random();
              }
              const r = 0.02 + sp.life * sp.maxR;
              const jitter = 0.008 * Math.sin(t * 45 + i);
              posAttr.setXYZ(
                i,
                r * Math.sin(sp.phi) * Math.cos(sp.theta) + jitter,
                r * Math.sin(sp.phi) * Math.sin(sp.theta) - jitter,
                r * Math.cos(sp.phi)
              );
              const fade = Math.sin(sp.life * Math.PI);
              const twinkle = (0.65 + 0.35 * Math.random()) * fade;
              if (sp.hueMix > 0.65) {
                colAttr.setXYZ(i, 2.0 * twinkle, 1.85 * twinkle, 1.1 * twinkle);
              } else {
                colAttr.setXYZ(i, 0.8 * twinkle, 1.75 * twinkle, 2.2 * twinkle);
              }
            }
            posAttr.needsUpdate = true;
            colAttr.needsUpdate = true;
          }
        }
  _getGlowTexture() {
            if (this._glowTexture) return this._glowTexture;
            const THREE = this.app.THREE;
            const size = 64;
            const canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext('2d');
            const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
            grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
            grad.addColorStop(0.25, 'rgba(200, 245, 255, 0.85)');
            grad.addColorStop(0.55, 'rgba(80, 190, 255, 0.30)');
            grad.addColorStop(1.0, 'rgba(0, 80, 255, 0.0)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, size, size);
            const tex = new THREE.CanvasTexture(canvas);
            tex.needsUpdate = true;
            this._glowTexture = tex;
            return tex;
          }

  get activeWalker() {
        return this.walkers && this.walkers.length > 0 ? this.walkers[this.walkers.length - 1] : null;
      }
      set activeWalker(val) {
        if (!val) {
          this.clearWalkers();
        }
      }

  _createWalkerVisuals(signalColor = null) {
      const THREE = this.app.THREE;
      const container = this.mainApp.getMachineContainer ? this.mainApp.getMachineContainer() : this.app.scene;
      const mScale = this.mainApp.getMachineScale ? this.mainApp.getMachineScale() : 1.0;
      const auraHex = signalColor ? signalColor.getHex() : 0x2299ff;

      const group = new THREE.Group();
      group.raycast = () => {};

      const coreGeo = new THREE.SphereGeometry(0.044, 16, 14);
      const coreMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.4, 2.25, 1.75),
        toneMapped: false
      });
      const plasmaCore = new THREE.Mesh(coreGeo, coreMat);
      plasmaCore.renderOrder = 6;
      plasmaCore.raycast = () => {};
      group.add(plasmaCore);

      const innerColor = signalColor
        ? signalColor.clone().lerp(new THREE.Color(0xffffff), 0.35).multiplyScalar(1.6)
        : new THREE.Color(0.32, 1.25, 2.15);
      const innerGeo = new THREE.SphereGeometry(0.078, 18, 14);
      const innerMat = new THREE.MeshBasicMaterial({
        color: innerColor,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false
      });
      const plasmaInner = new THREE.Mesh(innerGeo, innerMat);
      plasmaInner.renderOrder = 5;
      plasmaInner.raycast = () => {};
      group.add(plasmaInner);

      const outerGeo = new THREE.SphereGeometry(0.132, 18, 14);
      const outerMat = new THREE.MeshBasicMaterial({
        color: auraHex,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const plasmaOuter = new THREE.Mesh(outerGeo, outerMat);
      plasmaOuter.renderOrder = 4;
      plasmaOuter.raycast = () => {};
      group.add(plasmaOuter);

      const arcCount = 12;
      const arcPos = new Float32Array(arcCount * 4 * 3);
      const arcGeo = new THREE.BufferGeometry();
      arcGeo.setAttribute('position', new THREE.BufferAttribute(arcPos, 3));
      const arcMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(1.5, 2.1, 2.4),
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false
      });
      const plasmaArcs = new THREE.LineSegments(arcGeo, arcMat);
      plasmaArcs.frustumCulled = false;
      plasmaArcs.renderOrder = 7;
      plasmaArcs.raycast = () => {};
      group.add(plasmaArcs);

      const sparkCount = 32;
      const sparkPositions = new Float32Array(sparkCount * 3);
      const sparkColors = new Float32Array(sparkCount * 3);
      const sparkData = [];
      for (let i = 0; i < sparkCount; i++) {
        sparkData.push({
          theta: Math.random() * Math.PI * 2,
          phi: Math.acos(2 * Math.random() - 1),
          life: Math.random(),
          speed: 1.4 + Math.random() * 2.2,
          maxR: 0.085 + Math.random() * 0.08,
          hueMix: Math.random()
        });
      }
      const sparkGeo = new THREE.BufferGeometry();
      sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
      sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkColors, 3));
      const sparkMat = new THREE.PointsMaterial({
        size: 0.052 * mScale,
        map: this._getGlowTexture(),
        vertexColors: true,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
        toneMapped: false
      });
      const plasmaSparks = new THREE.Points(sparkGeo, sparkMat);
      plasmaSparks.frustumCulled = false;
      plasmaSparks.renderOrder = 8;
      plasmaSparks.raycast = () => {};
      group.add(plasmaSparks);

      container.add(group);

      const trailGeo = new THREE.BufferGeometry();
      trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.maxTrailPoints * 3), 3));
      const trailLine = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({
        color: 0x99eeff, transparent: true, opacity: 0.75,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
      }));
      trailLine.frustumCulled = false;
      trailLine.renderOrder = 3;
      trailLine.raycast = () => {};
      trailLine.visible = false;
      container.add(trailLine);

      const haloGeo = new THREE.BufferGeometry();
      haloGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.maxTrailPoints * 3), 3));
      const trailHaloLine = new THREE.Line(haloGeo, new THREE.LineBasicMaterial({
        color: auraHex, transparent: true, opacity: 0.62,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      trailHaloLine.frustumCulled = false;
      trailHaloLine.renderOrder = 2;
      trailHaloLine.raycast = () => {};
      trailHaloLine.visible = false;
      container.add(trailHaloLine);

      const glowGeo = new THREE.BufferGeometry();
      glowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.maxTrailGlowPoints * 3), 3));
      glowGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.maxTrailGlowPoints * 3), 3));
      const trailGlowPoints = new THREE.Points(glowGeo, new THREE.PointsMaterial({
        size: 0.145 * mScale,
        map: this._getGlowTexture(),
        vertexColors: true,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true
      }));
      trailGlowPoints.frustumCulled = false;
      trailGlowPoints.renderOrder = 2;
      trailGlowPoints.raycast = () => {};
      trailGlowPoints.visible = false;
      container.add(trailGlowPoints);

      return {
        mesh: group,
        plasmaCore,
        plasmaInner,
        plasmaOuter,
        plasmaArcs,
        plasmaSparks,
        sparkData,
        trailLine,
        trailGeometry: trailGeo,
        trailHaloLine,
        trailHaloGeometry: haloGeo,
        trailGlowPoints,
        trailGlowGeometry: glowGeo
      };
    }
  _disposeWalkerVisuals(vis, disposeMesh = true, disposeTrail = true) {
            if (!vis) return;
            const removeAndDispose = (obj) => {
              if (!obj) return;
              if (obj.parent) obj.parent.remove(obj);
              obj.traverse((c) => {
                if (c.geometry) c.geometry.dispose();
                if (c.material) c.material.dispose();
              });
            };
            if (disposeMesh && vis.mesh) {
              removeAndDispose(vis.mesh);
              vis.mesh = null;
            }
            if (disposeTrail) {
              removeAndDispose(vis.trailLine);
              removeAndDispose(vis.trailHaloLine);
              removeAndDispose(vis.trailGlowPoints);
              vis.trailLine = null;
              vis.trailHaloLine = null;
              vis.trailGlowPoints = null;
            }
          }

  _ensureWalkerLights() {
            if (!this.app || !this.app.scene || !this.app.THREE) return;
            const THREE = this.app.THREE;
            if (this._walkerLightPool.length === 0) {
              for (let i = 0; i < 2; i++) {
                const l = new THREE.PointLight(0x66ddff, 0.0, 2.2, 1.2);
                this.app.scene.add(l);
                this._walkerLightPool.push(l);
              }
            }
          }

  _retireWalker(walker, outcome = 'timeout', reachedBulb = null) {
      if (!walker) return;
      const now = performance.now();
      walker.outcome = outcome;
      walker.reachedBulb = reachedBulb || null;
      walker.endedAt = now;
      walker.responseMs = Math.round(now - (walker.startedAt || now));

      if (walker.mesh) {
        if (walker.mesh.parent) walker.mesh.parent.remove(walker.mesh);
        walker.mesh.traverse((c) => {
          if (c.geometry) c.geometry.dispose();
          if (c.material) c.material.dispose();
        });
        walker.mesh = null;
      }

      this.lastWalkHistory = walker.history.slice();
      this.lastWalkTrailPoints = walker.trailPoints ? walker.trailPoints.slice() : walker.history.map((m) => m.position.clone());
      this.lastWalkOutcome = outcome;
      this.lastWalkBulb = reachedBulb || null;
      this.lastWalkEndTime = now;

      const btn = walker.sourceButton;
      const btnHex = btn ? (btn.colorHex !== undefined ? btn.colorHex : btn.color?.getHex?.()) : null;
      const bulbHex = reachedBulb ? (reachedBulb.colorHex !== undefined ? reachedBulb.colorHex : reachedBulb.color?.getHex?.()) : null;
      const matchedColor = Boolean(reachedBulb && btnHex !== null && bulbHex === btnHex);

      if (walker.origin && walker.origin !== 'auto' && this.mainApp?.recordUserInteraction) {
        this.mainApp.recordUserInteraction({
          type: 'manual_signal_result',
          origin: walker.origin,
          buttonColor: btn?.colorName || null,
          outcome,
          reachedBulbColor: reachedBulb?.colorName || null,
          matchedColor,
          steps: walker.history.length,
          responseMs: walker.responseMs,
          concurrentSignals: this.walkers.length
        });
      }

      this.recentCompletedWalks.push({
        id: walker.id,
        origin: walker.origin || 'user',
        sourceButton: btn || null,
        history: walker.history.slice(),
        outcome,
        reachedBulb: reachedBulb || null,
        matchedColor,
        startedAt: walker.startedAt || now,
        endedAt: now,
        responseMs: walker.responseMs,
        steps: walker.history.length
      });
      if (this.recentCompletedWalks.length > 16) {
        this.recentCompletedWalks.shift();
      }

      this._applyHomeostasis(walker.visitedSet);

      if (this.lastWalkTrailPoints.length >= 2) {
        this.recentTrails.push({
          trailLine: walker.trailLine,
          trailGeometry: walker.trailGeometry,
          trailHaloLine: walker.trailHaloLine,
          trailHaloGeometry: walker.trailHaloGeometry,
          trailGlowPoints: walker.trailGlowPoints,
          trailGlowGeometry: walker.trailGlowGeometry,
          points: this.lastWalkTrailPoints,
          endedAt: now,
          energy: walker.energy
        });
      } else {
        this._disposeWalkerVisuals(walker, false, true);
      }
    }
  _updateWalkerTrail(vis, pointsList, opacity = 0.85) {
            if (!vis || !vis.trailLine || !vis.trailHaloLine || !vis.trailGlowPoints) return;
            const mScale = this.mainApp.getMachineScale ? this.mainApp.getMachineScale() : 1.0;

            if (!pointsList || pointsList.length < 2 || opacity <= 0.01 || this.mainApp._suppressBloomForWireframe) {
              if (vis.trailGeometry) vis.trailGeometry.setDrawRange(0, 0);
              if (vis.trailHaloGeometry) vis.trailHaloGeometry.setDrawRange(0, 0);
              if (vis.trailGlowGeometry) vis.trailGlowGeometry.setDrawRange(0, 0);
              vis.trailLine.visible = false;
              vis.trailHaloLine.visible = false;
              vis.trailGlowPoints.visible = false;
              return;
            }

            vis.trailGlowPoints.material.size = 0.145 * mScale;

            const coreAttr = vis.trailGeometry.getAttribute('position');
            const haloAttr = vis.trailHaloGeometry.getAttribute('position');
            const glowPosAttr = vis.trailGlowGeometry.getAttribute('position');
            const glowColAttr = vis.trailGlowGeometry.getAttribute('color');

            const isActive = !!vis.mesh;
            const jitterCore = isActive ? 0.010 : 0.006;
            const jitterHalo = isActive ? 0.024 : 0.014;
            const fuzzSpread = 0.022;

            let lineCount = 0;
            let glowCount = 0;
            const segsPerHop = 3;
            const glowsPerHop = 5;

            for (let i = 0; i < pointsList.length - 1; i++) {
              const p0 = pointsList[i];
              const p1 = pointsList[i + 1];

              for (let s = 0; s < segsPerHop; s++) {
                if (lineCount >= this.maxTrailPoints - 1) break;
                const t = s / segsPerHop;
                const bx = p0.x + (p1.x - p0.x) * t;
                const by = p0.y + (p1.y - p0.y) * t;
                const bz = p0.z + (p1.z - p0.z) * t;
                const edgeFactor = (i === 0 && s === 0) ? 0 : 1;

                coreAttr.setXYZ(
                  lineCount,
                  bx + (Math.random() - 0.5) * jitterCore * edgeFactor,
                  by + (Math.random() - 0.5) * jitterCore * edgeFactor,
                  bz + (Math.random() - 0.5) * jitterCore * edgeFactor
                );
                haloAttr.setXYZ(
                  lineCount,
                  bx + (Math.random() - 0.5) * jitterHalo * edgeFactor,
                  by + (Math.random() - 0.5) * jitterHalo * edgeFactor,
                  bz + (Math.random() - 0.5) * jitterHalo * edgeFactor
                );
                lineCount++;
              }

              const ageRatio = (i + 1) / Math.max(1, pointsList.length - 1);
              const brightness = 0.45 + 0.55 * ageRatio;
              for (let g = 0; g < glowsPerHop; g++) {
                if (glowCount >= this.maxTrailGlowPoints) break;
                const t = (g + Math.random() * 0.6) / glowsPerHop;
                const px = p0.x + (p1.x - p0.x) * t + (Math.random() - 0.5) * fuzzSpread;
                const py = p0.y + (p1.y - p0.y) * t + (Math.random() - 0.5) * fuzzSpread;
                const pz = p0.z + (p1.z - p0.z) * t + (Math.random() - 0.5) * fuzzSpread;
                glowPosAttr.setXYZ(glowCount, px, py, pz);
                glowColAttr.setXYZ(glowCount, 0.22 * brightness, 0.78 * brightness, 1.0 * brightness);
                glowCount++;
              }
            }

            const lastP = pointsList[pointsList.length - 1];
            if (lineCount < this.maxTrailPoints) {
              coreAttr.setXYZ(lineCount, lastP.x, lastP.y, lastP.z);
              haloAttr.setXYZ(lineCount, lastP.x, lastP.y, lastP.z);
              lineCount++;
            }

            coreAttr.needsUpdate = true;
            haloAttr.needsUpdate = true;
            glowPosAttr.needsUpdate = true;
            glowColAttr.needsUpdate = true;

            vis.trailGeometry.setDrawRange(0, lineCount);
            vis.trailHaloGeometry.setDrawRange(0, lineCount);
            vis.trailGlowGeometry.setDrawRange(0, glowCount);

            const flicker = 0.78 + Math.random() * 0.28;
            vis.trailLine.material.opacity = Math.min(0.82, opacity * 0.78 * flicker);
            vis.trailHaloLine.material.opacity = Math.min(0.50, opacity * 0.48 * flicker);
            vis.trailGlowPoints.material.opacity = Math.min(0.52, opacity * 0.50 * flicker);

            vis.trailLine.visible = true;
            vis.trailHaloLine.visible = true;
            vis.trailGlowPoints.visible = true;
          }

  _animateWalkerVisuals(walker, now, dtSec = 0.016) {
          if (!walker || !walker.mesh) return;
          const t = now * 0.001;
          const mScale = this.mainApp.getMachineScale ? this.mainApp.getMachineScale() : 1.0;
          const e = Math.max(0.15, walker.energy || 1.0);
          const flicker = (0.85 + 0.15 * Math.sin(t * 37.0) * Math.cos(t * 23.0) + (Math.random() - 0.5) * 0.16) * (0.45 + 0.55 * e);

          walker.mesh.scale.setScalar(0.55 + 0.45 * e);

          if (walker.plasmaCore) {
            const s = 0.88 + 0.22 * Math.sin(t * 29.0) + Math.random() * 0.12;
            walker.plasmaCore.scale.setScalar(s);
          }
          if (walker.plasmaInner) {
            const s = 0.88 + 0.24 * Math.sin(t * 19.0 + 1.2) + Math.random() * 0.14;
            walker.plasmaInner.scale.setScalar(s);
            walker.plasmaInner.material.opacity = Math.min(0.90, 0.70 * flicker);
          }
          if (walker.plasmaOuter) {
            const s = 0.88 + 0.26 * Math.cos(t * 13.0) + Math.random() * 0.15;
            walker.plasmaOuter.scale.setScalar(s);
            walker.plasmaOuter.material.opacity = Math.min(0.46, 0.30 * flicker);
          }

          if (walker.plasmaArcs) {
            const attr = walker.plasmaArcs.geometry.getAttribute('position');
            const arcCount = 12;
            for (let i = 0; i < arcCount; i++) {
              const idx = i * 4;
              const r0 = 0.015 + Math.random() * 0.025;
              const th0 = Math.random() * Math.PI * 2;
              const ph0 = Math.acos(2 * Math.random() - 1);
              const x0 = r0 * Math.sin(ph0) * Math.cos(th0);
              const y0 = r0 * Math.sin(ph0) * Math.sin(th0);
              const z0 = r0 * Math.cos(ph0);

              const r1 = 0.055 + Math.random() * 0.035;
              const th1 = th0 + (Math.random() - 0.5) * 0.85;
              const ph1 = Math.max(0.05, Math.min(Math.PI - 0.05, ph0 + (Math.random() - 0.5) * 0.85));
              const x1 = r1 * Math.sin(ph1) * Math.cos(th1);
              const y1 = r1 * Math.sin(ph1) * Math.sin(th1);
              const z1 = r1 * Math.cos(ph1);

              const r2 = 0.095 + Math.random() * 0.055;
              const th2 = th1 + (Math.random() - 0.5) * 1.1;
              const ph2 = Math.max(0.05, Math.min(Math.PI - 0.05, ph1 + (Math.random() - 0.5) * 1.1));
              const x2 = r2 * Math.sin(ph2) * Math.cos(th2);
              const y2 = r2 * Math.sin(ph2) * Math.sin(th2);
              const z2 = r2 * Math.cos(ph2);

              attr.setXYZ(idx, x0, y0, z0);
              attr.setXYZ(idx + 1, x1, y1, z1);
              attr.setXYZ(idx + 2, x1, y1, z1);
              attr.setXYZ(idx + 3, x2, y2, z2);
            }
            attr.needsUpdate = true;
            walker.plasmaArcs.material.opacity = (0.65 + Math.random() * 0.35) * (0.4 + 0.6 * e);
          }

          if (walker.plasmaSparks && walker.sparkData.length > 0) {
            walker.plasmaSparks.material.size = 0.052 * mScale;
            const posAttr = walker.plasmaSparks.geometry.getAttribute('position');
            const colAttr = walker.plasmaSparks.geometry.getAttribute('color');
            for (let i = 0; i < walker.sparkData.length; i++) {
              const sp = walker.sparkData[i];
              sp.life += dtSec * sp.speed;
              if (sp.life >= 1.0) {
                sp.life = 0;
                sp.theta = Math.random() * Math.PI * 2;
                sp.phi = Math.acos(2 * Math.random() - 1);
                sp.speed = 1.6 + Math.random() * 2.4;
                sp.maxR = 0.085 + Math.random() * 0.08;
                sp.hueMix = Math.random();
              }
              const r = 0.02 + sp.life * sp.maxR;
              const jitter = 0.008 * Math.sin(t * 45 + i);
              posAttr.setXYZ(
                i,
                r * Math.sin(sp.phi) * Math.cos(sp.theta) + jitter,
                r * Math.sin(sp.phi) * Math.sin(sp.theta) - jitter,
                r * Math.cos(sp.phi)
              );
              const fade = Math.sin(sp.life * Math.PI) * (0.4 + 0.6 * e);
              const twinkle = (0.65 + 0.35 * Math.random()) * fade;
              if (sp.hueMix > 0.65) {
                colAttr.setXYZ(i, 2.0 * twinkle, 1.85 * twinkle, 1.1 * twinkle);
              } else {
                colAttr.setXYZ(i, 0.8 * twinkle, 1.75 * twinkle, 2.2 * twinkle);
              }
            }
            posAttr.needsUpdate = true;
            colAttr.needsUpdate = true;
          }
        }

  clearWalkers() {
        for (const w of this.walkers) {
          this._disposeWalkerVisuals(w, true, true);
        }
        this.walkers = [];
        for (const rt of this.recentTrails) {
          this._disposeWalkerVisuals(rt, true, true);
        }
        this.recentTrails = [];
        for (const l of this._walkerLightPool) {
          l.intensity = 0;
        }
        this.lastWalkHistory = [];
        this.lastWalkTrailPoints = [];
        this.lastWalkEndTime = 0;
      }

  _applyHomeostasis(excludeSet = null) {
        if (!this.mainApp || !this.mainApp.meshes) return;
        const cfg = this.mainApp.getTrainingConfig ? this.mainApp.getTrainingConfig() : null;
        const rate = cfg ? cfg.homeostasisRate : 0.001;
        const recoveryFloor = cfg ? Math.max(cfg.minStrength + 0.04, 0.20) : 0.20;
        let changed = false;
        for (const m of this.mainApp.meshes) {
          if (excludeSet && excludeSet.has(m)) continue;
          if (rate > 0) {
            const curr = m.userData.targetStrength !== undefined
              ? m.userData.targetStrength
              : (m.userData.strength !== undefined ? m.userData.strength : 0.5);
            if (curr < recoveryFloor) {
              m.userData.targetStrength = Math.min(recoveryFloor, curr + rate);
              changed = true;
            }
          }
          if (m.userData.punishDirVec && m.userData.punishDirVec.lengthSq() > 1e-5) {
            m.userData.punishDirVec.multiplyScalar(0.995);
          }
        }
        if (changed) {
          this.mainApp._hasActiveStrengthAnim = true;
        }
      }
  _calcEligibilityFactor(idx, pathSize, isReward, isManual, cfg) {
      const normPos = pathSize > 1 ? idx / (pathSize - 1) : 1.0;
      if (isReward) return 0.90 + 0.22 * normPos;
      if (!cfg.pathTailBias || isManual) return 1.0;
      const exp = cfg.eligibilityExponent !== undefined ? cfg.eligibilityExponent : 1.25;
      return 0.38 + 0.72 * Math.pow(normPos, exp);
    }
}

globalThis.GridWalker = GridWalker;
if (typeof module !== "undefined" && module.exports) module.exports = GridWalker;