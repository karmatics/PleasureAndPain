class NeuronGrid {

    constructor(app, parentGroup = null) {
                      this.app = app;
                      this.parentGroup = parentGroup || app.scene;
                      this.meshes = [];
                      this.sharedMaterial = null;
                      this.shapePool = null;
                      this.neuronRadius = 0.046;
                      this.bbox = null;
                      this.maxWarmth = 15;
                      this.defaultStrength = 0.5;
                      this.transitionColors = [];
                      this.warmNeurons = new Set();

                      const THREE = this.app.THREE;
                      this._colBase = new THREE.Color(0x3a94ff);
                      this._colTrainedCyan = new THREE.Color(0x22f0c8);
                      this._colDimIndigo = new THREE.Color(0x261838);
                      this._colHotOrange = new THREE.Color(0xff8800);
                      this._colBrightGold = new THREE.Color(0xffe055);
                      this._colFlashReward = new THREE.Color(0x1eff78);
                      this._colFlashPunish = new THREE.Color(0xff2238);
                      this._tmpRestColor = new THREE.Color();
                      this._tmpWarmColor = new THREE.Color();

                      this.buildTransitionColors();
                    }
    buildTransitionColors() {
      const THREE = this.app.THREE;
      const baseBlue = new THREE.Color(0x0055ff);
      const hotOrange = new THREE.Color(0xffaa00);
      
      this.transitionColors = [];
      for (let i = 0; i <= this.maxWarmth; i++) {
        const t = i / this.maxWarmth;
        const color = baseBlue.clone().lerp(hotOrange, t);
        this.transitionColors.push(color);
      }
    }

    build(nx, ny, nz, radius, transparency) {
            const THREE = this.app.THREE;
            this.clear();
            this.warmNeurons.clear();
            this.neuronRadius = radius;
            const container = this.parentGroup || this.app.scene;

            const opacity = 1.0 - transparency;
            const restOpacity = Math.min(1.0, Math.max(0.14, opacity * 0.85));
            const D = 0.16;
            const s_x = D;
            const s_y = D * Math.sqrt(3) / 2;
            const s_z = D * Math.sqrt(2 / 3);

            const positions = [];
            for (let k = 0; k < nz; k++) {
              const z = k * s_z;
              const x_shift = (k % 2 === 0) ? 0 : 0.5 * s_x;
              const y_shift = (k % 2 === 0) ? 0 : s_y / 3;

              for (let j = 0; j < ny; j++) {
                const y_base = j * s_y;
                const x_base = 0.5 * (j % 2) * s_x;

                for (let i = 0; i < nx; i++) {
                  const x = (i * s_x) + x_base + x_shift;
                  const y = y_base + y_shift;
                  positions.push(new THREE.Vector3(x, y, z));
                }
              }
            }

            this.bbox = new THREE.Box3();
            positions.forEach(pos => this.bbox.expandByPoint(pos));
            const center = new THREE.Vector3();
            this.bbox.getCenter(center);

            const vibrantBlue = new THREE.Color(0x3a94ff);
            this._initShapePool(positions.length);
            const sphereGeo = this.shapePool
              ? this.shapePool.getGeometry(0)
              : new THREE.SphereGeometry(radius, 10, 8);

            this.sharedMaterial = new THREE.MeshStandardMaterial({
              color: vibrantBlue,
              roughness: 0.48,
              metalness: 0.08,
              envMapIntensity: 0.25,
              emissive: new THREE.Color(0x103a88),
              emissiveIntensity: 0.24,
              transparent: restOpacity < 0.99,
              opacity: restOpacity,
              depthWrite: restOpacity >= 0.85
            });

            const cellSize = D * 1.25;
            const spatialHash = new Map();

            positions.forEach((pos, idx) => {
              const centeredPos = pos.clone().sub(center);
              const mesh = new THREE.Mesh(sphereGeo, this.sharedMaterial);
              mesh.position.copy(centeredPos);

              mesh.userData = {
                index: idx,
                gridCoords: {
                  i: idx % nx,
                  j: Math.floor(idx / nx) % ny,
                  k: Math.floor(idx / (nx * ny))
                },
                warmth: 0,
                strength: this.defaultStrength,
                targetStrength: this.defaultStrength,
                directionality: 0,
                targetDirectionality: 0,
                targetDirVec: null,
                punishDirVec: null,
                lastFiredDir: null,
                rewardCount: 0,
                punishCount: 0,
                traversalCount: 0,
                rewardScore: 0,
                consolidation: 0,
                flowDir: null,
                flowStrength: 0,
                feedbackFlash: 0,
                feedbackType: null,
                neighbors: [],
                originalColor: vibrantBlue.clone(),
                locked: false
              };

              container.add(mesh);
              this.meshes.push(mesh);

              const cx = Math.floor(centeredPos.x / cellSize);
              const cy = Math.floor(centeredPos.y / cellSize);
              const cz = Math.floor(centeredPos.z / cellSize);
              const key = `${cx},${cy},${cz}`;
              if (!spatialHash.has(key)) spatialHash.set(key, []);
              spatialHash.get(key).push(mesh);
            });

            const minDistance = D * 0.85;
            const maxDistance = D * 1.15;
            const minDistSq = minDistance * minDistance;
            const maxDistSq = maxDistance * maxDistance;

            for (const mesh of this.meshes) {
              const p = mesh.position;
              const cx = Math.floor(p.x / cellSize);
              const cy = Math.floor(p.y / cellSize);
              const cz = Math.floor(p.z / cellSize);
              const neighbors = [];

              for (let ox = -1; ox <= 1; ox++) {
                for (let oy = -1; oy <= 1; oy++) {
                  for (let oz = -1; oz <= 1; oz++) {
                    const bucket = spatialHash.get(`${cx + ox},${cy + oy},${cz + oz}`);
                    if (!bucket) continue;
                    for (const other of bucket) {
                      if (other === mesh) continue;
                      const dSq = p.distanceToSquared(other.position);
                      if (dSq >= minDistSq && dSq <= maxDistSq) {
                        neighbors.push(other);
                      }
                    }
                  }
                }
              }
              mesh.userData.neighbors = neighbors;
            }
          }
    findAdjacentSpheres(targetMesh) {
          if (targetMesh && targetMesh.userData && Array.isArray(targetMesh.userData.neighbors) && targetMesh.userData.neighbors.length > 0) {
            return targetMesh.userData.neighbors;
          }
          const D = 0.16;
          const minDistance = D * 0.85;
          const maxDistance = D * 1.15;
          const neighbors = [];
          const targetPos = targetMesh.position;

          this.meshes.forEach((mesh) => {
            if (mesh !== targetMesh) {
              const dist = targetPos.distanceTo(mesh.position);
              if (dist >= minDistance && dist <= maxDistance) {
                neighbors.push(mesh);
              }
            }
          });
          return neighbors;
        }

    cool(baseTransparency, decayAmount = 1, skipSet = null) {
          const baseOpacity = 1.0 - baseTransparency;
          const activeWarmMeshes = Array.from(this.warmNeurons);

          activeWarmMeshes.forEach((mesh) => {
            if (skipSet && skipSet.has(mesh)) return;
            if (mesh.userData.warmth > 0) {
              const nextWarmth = Math.max(0, mesh.userData.warmth - decayAmount);
              this.setWarmth(mesh, nextWarmth);
              this.updateNeuronAppearance(mesh, baseOpacity);
            }
          });
        }

    updateNeuronAppearance(mesh, baseOpacity) {
            const warmth = mesh.userData.warmth || 0;
            const strength = mesh.userData.strength !== undefined ? mesh.userData.strength : this.defaultStrength;
            const targetStrength = mesh.userData.targetStrength !== undefined ? mesh.userData.targetStrength : strength;
            const consolidation = mesh.userData.consolidation || 0;
            const flash = mesh.userData.feedbackFlash || 0;
            const flashType = mesh.userData.feedbackType;

            mesh.scale.setScalar(strength);
            this.updateNeuronGeometry(mesh);

            const baseColor = mesh.userData.originalColor || this._colBase;
            const restColor = this._tmpRestColor.copy(baseColor);
            let restEmissive = 0.14;

            if (strength > 0.54) {
              const tStrong = Math.min(1.0, (strength - 0.54) / 1.25);
              restColor.lerp(this._colTrainedCyan, Math.min(0.95, tStrong * 0.98));
              if (consolidation > 0.25) {
                restColor.lerp(this._colBrightGold, Math.min(0.38, (consolidation - 0.25) * 0.48));
              }
              restEmissive = 0.16 + Math.pow(tStrong, 0.85) * 0.68 + consolidation * 0.18;
            } else if (strength < 0.46) {
              const tWeak = Math.min(1.0, (0.46 - strength) / 0.32);
              restColor.lerp(this._colDimIndigo, tWeak * 0.90);
              restEmissive = Math.max(0.015, 0.14 - tWeak * 0.125);
            }

            const restBaseOp = baseOpacity * 0.68;
            const strengthBoost = Math.max(0, strength - 0.5) * 0.34 + consolidation * 0.10;
            const weakDim = strength < 0.48 ? (0.48 - strength) * 0.44 : 0;
            const coldOpacity = Math.min(0.86, Math.max(0.05, restBaseOp + strengthBoost - weakDim));

            const morphIntensity = Math.min(1.0, Math.abs(targetStrength - strength) * 3.8);
            const activeFeedback = Math.max(flash, morphIntensity);

            if (warmth > 0) {
              const warmthRatio = Math.min(1.0, warmth / this.maxWarmth);
              const warmCol = this._tmpWarmColor
                .copy(this._colHotOrange)
                .lerp(this._colBrightGold, Math.max(0, (warmthRatio - 0.45) * 1.8));
              mesh.material.color.copy(restColor).lerp(warmCol, warmthRatio);

              const targetOpacity = Math.min(0.94, coldOpacity + (0.90 - coldOpacity) * warmthRatio);
              mesh.material.opacity = targetOpacity;
              mesh.material.transparent = targetOpacity < 0.99;
              mesh.material.depthWrite = targetOpacity >= 0.85;

              if (mesh.material.emissive) {
                mesh.material.emissive.copy(warmCol);
                mesh.material.emissiveIntensity = Math.max(restEmissive, warmthRatio * 1.12);
              }
            } else {
              mesh.material.color.copy(restColor);
              mesh.material.opacity = coldOpacity;
              mesh.material.transparent = coldOpacity < 0.99;
              mesh.material.depthWrite = coldOpacity >= 0.85;

              if (mesh.material.emissive) {
                mesh.material.emissive.copy(restColor);
                mesh.material.emissiveIntensity = restEmissive;
              }
            }

            if (activeFeedback > 0.01) {
              const isGrow = (targetStrength > strength + 0.005) || (flashType === 'reward');
              const fbColor = isGrow ? this._colFlashReward : this._colFlashPunish;
              mesh.material.color.lerp(fbColor, Math.min(0.55, activeFeedback * 0.48));
              const fbOpacity = Math.min(0.94, Math.max(mesh.material.opacity, coldOpacity + activeFeedback * 0.38));
              mesh.material.opacity = fbOpacity;
              mesh.material.transparent = fbOpacity < 0.99;
              if (mesh.material.emissive) {
                mesh.material.emissive.lerp(fbColor, Math.min(0.68, activeFeedback * 0.62));
                mesh.material.emissiveIntensity += activeFeedback * 0.72;
              }
            }
          }

    clear() {
              if (this.meshes && this.meshes.length > 0) {
                const uniqueGeometries = new Set();
                const uniqueMaterials = new Set();

                this.meshes.forEach((mesh) => {
                  if (mesh.parent) mesh.parent.remove(mesh);
                  else this.app.scene.remove(mesh);
                  if (mesh.geometry && !this.shapePool) {
                    uniqueGeometries.add(mesh.geometry);
                  }
                  if (mesh.material) {
                    uniqueMaterials.add(mesh.material);
                  }
                });

                uniqueGeometries.forEach((geo) => geo.dispose());
                uniqueMaterials.forEach((mat) => {
                  if (mat !== this.sharedMaterial) {
                    mat.dispose();
                  }
                });

                this.meshes = [];
              }

              if (this.shapePool) {
                this.shapePool.dispose();
                this.shapePool = null;
              }

              if (this.sharedMaterial) {
                this.sharedMaterial.dispose();
                this.sharedMaterial = null;
              }
              this.warmNeurons.clear();
            }

  setWarmth(mesh, value) {
        mesh.userData.warmth = value;
        if (value > 0) {
          this.warmNeurons.add(mesh);
        } else {
          this.warmNeurons.delete(mesh);
          mesh.userData.lastFiredDir = null;
        }
      }
  setParentGroup(group) {
        this.parentGroup = group || this.app.scene;
      }

  _initShapePool(neuronCount = 1575) {
        if (typeof globalThis.NeuronShapeGeometry === 'undefined' || !this.app?.THREE) {
          return null;
        }
        if (this.shapePool) {
          this.shapePool.dispose();
          this.shapePool = null;
        }
        const highDensity = neuronCount > 2500;
        this.shapePool = globalThis.NeuronShapeGeometry.createPool(
          this.app.THREE,
          {
            radius: this.neuronRadius || 0.046,
            scale: 1.0,
            axialSegments: highDensity ? 12 : 15,
            radialSegments: highDensity ? 12 : 14,
            pivot: 'centroid',
            preserveVolume: true,
            axis: 'z'
          },
          {
            steps: 24,
            sphereThreshold: 0.015
          }
        );
        return this.shapePool;
      }

  refreshShapePool() {
        if (!this.meshes || this.meshes.length === 0) return false;
        const pool = this._initShapePool(this.meshes.length);
        if (!pool) return false;
        for (const mesh of this.meshes) {
          this.updateNeuronGeometry(mesh);
        }
        return true;
      }

  updateNeuronGeometry(mesh) {
        if (!mesh || !this.shapePool) return;
        const dirAmount = mesh.userData.directionality !== undefined ? mesh.userData.directionality : 0;
        const targetGeo = this.shapePool.getGeometry(dirAmount);
        if (mesh.geometry !== targetGeo) {
          mesh.geometry = targetGeo;
        }
        const dirVec = mesh.userData.flowDir || mesh.userData.lastFiredDir;
        if (dirAmount > this.shapePool.sphereThreshold && dirVec && typeof dirVec.lengthSq === 'function' && dirVec.lengthSq() > 1e-8) {
          this.shapePool.orientObject(mesh, dirVec);
        } else {
          mesh.quaternion.identity();
        }
      }
}

globalThis.NeuronGrid = NeuronGrid;
if (typeof module !== "undefined" && module.exports) module.exports = NeuronGrid;