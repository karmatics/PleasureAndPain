class DroneCamMonitor {

  constructor(app, mainApp) {
      this.app = app;
      this.mainApp = mainApp;
      this.group = null;
      this.screenMesh = null;
      this.screenMat = null;
      this._attachedExternalMesh = null;
      this._origExternalMat = null;
      this.rtA = null;
      this.rtB = null;
      this.overlayTex = null;
      this._isCapturing = false;
      this._frameTick = 0;
      this.enabled = true;
      this.feedActive = true;
      this.screenCenterWorld = new app.THREE.Vector3();
      this.screenNormalWorld = new app.THREE.Vector3(0, 0, 1);
    }
  _createOverlayTexture() {
    if (this.overlayTex) return this.overlayTex;
    const THREE = this.app.THREE;
    const w = 512;
    const h = 320;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, w, h);

    // Corner targeting brackets
    ctx.strokeStyle = 'rgba(0, 240, 200, 0.78)';
    ctx.lineWidth = 3;
    const m = 14;
    const b = 22;
    const corners = [
      [m, m, 1, 1],
      [w - m, m, -1, 1],
      [m, h - m, 1, -1],
      [w - m, h - m, -1, -1]
    ];
    for (const [cx, cy, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * b, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + sy * b);
      ctx.stroke();
    }

    // Top-left REC + DRONE CAM pill
    ctx.fillStyle = 'rgba(8, 12, 18, 0.72)';
    ctx.fillRect(22, 20, 205, 34);
    ctx.strokeStyle = 'rgba(255, 45, 65, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(22, 20, 205, 34);

    ctx.fillStyle = '#ff2a3c';
    ctx.beginPath();
    ctx.arc(40, 37, 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.textBaseline = 'middle';
    ctx.fillText('REC  DRONE CAM', 56, 38);

    // Bottom-right telemetry tag
    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = 'rgba(110, 245, 220, 0.86)';
    ctx.textAlign = 'right';
    ctx.fillText('LIVE FEED // CH-01', w - 26, h - 24);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    this.overlayTex = tex;
    return tex;
  }

  _ensureBuilt() {
      if (this.group) return;
      const THREE = this.app.THREE;

      this.rtA = new THREE.WebGLRenderTarget(360, 225, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        depthBuffer: true
      });
      this.rtB = new THREE.WebGLRenderTarget(360, 225, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        depthBuffer: true
      });

      const group = new THREE.Group();
      group.name = 'WorkshopDroneCamMonitor';
      group.raycast = () => {};

      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x1e2530,
        roughness: 0.42,
        metalness: 0.72
      });
      const trimMat = new THREE.MeshStandardMaterial({
        color: 0x475569,
        roughness: 0.30,
        metalness: 0.85
      });
      const ledGreenMat = new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 1.4
      });
      const ledRedMat = new THREE.MeshStandardMaterial({
        color: 0xff1e38,
        emissive: 0xff1e38,
        emissiveIntensity: 1.6
      });

      const baseFoot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.018, 0.16), bodyMat);
      baseFoot.position.set(0, 0.009, 0);
      baseFoot.raycast = () => {};
      group.add(baseFoot);

      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.13, 0.042), trimMat);
      neck.position.set(0, 0.075, -0.035);
      neck.rotation.x = -0.14;
      neck.raycast = () => {};
      group.add(neck);

      const head = new THREE.Group();
      head.position.set(0, 0.215, 0.0);
      head.rotation.x = -0.12;
      head.raycast = () => {};
      group.add(head);

      const w = 0.54;
      const h = 0.34;
      const d = 0.034;

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
      chassis.raycast = () => {};
      head.add(chassis);

      const camPod = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.022, 0.028), trimMat);
      camPod.position.set(0, h * 0.5 + 0.011, 0.004);
      camPod.raycast = () => {};
      head.add(camPod);

      const recDot = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 8), ledRedMat);
      recDot.position.set(0.026, h * 0.5 + 0.011, 0.019);
      recDot.raycast = () => {};
      head.add(recDot);

      const powerDot = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.005, 0.004), ledGreenMat);
      powerDot.position.set(w * 0.5 - 0.04, -h * 0.5 + 0.012, d * 0.5 + 0.001);
      powerDot.raycast = () => {};
      head.add(powerDot);

      this.screenMat = new THREE.ShaderMaterial({
        uniforms: {
          uFeedTex: { value: this.rtA.texture },
          uOverlayTex: { value: this._createOverlayTexture() },
          uTime: { value: 0 },
          uForRenderTarget: { value: 0.0 },
          uStandby: { value: 0.0 }
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform sampler2D uFeedTex;
          uniform sampler2D uOverlayTex;
          uniform float uTime;
          uniform float uForRenderTarget;
          uniform float uStandby;
          varying vec2 vUv;
          void main() {
            vec2 centered = vUv - 0.5;
            float r2 = dot(centered, centered);
            vec2 warpedUv = 0.5 + centered * (0.965 + r2 * 0.05);
            vec4 feed = texture2D(uFeedTex, clamp(warpedUv, 0.0, 1.0));
            vec4 hud = texture2D(uOverlayTex, vUv);

            float scan = 0.93 + 0.07 * sin(vUv.y * 220.0 + uTime * 7.0);
            float vig = 1.0 - r2 * 0.36;
            vec3 standbyBg = vec3(0.015, 0.045, 0.065) * scan * vig;
            vec3 col = mix(feed.rgb * scan * vig, standbyBg, uStandby);
            col = mix(col, vec3(col.r * 0.93, col.g * 1.03, col.b * 1.06), 0.25);

            vec3 hudCol = mix(pow(max(vec3(0.0), hud.rgb), vec3(2.2)), hud.rgb, 1.0 - uForRenderTarget);
            vec3 finalCol = mix(
              mix(pow(max(vec3(0.0), col), vec3(0.4545)), col, uForRenderTarget),
              hudCol,
              hud.a * (1.0 - uStandby * 0.55)
            );
            gl_FragColor = vec4(finalCol, 1.0);
          }
        `,
        toneMapped: false
      });

      const screenGeo = new THREE.PlaneGeometry(w - 0.044, h - 0.044);
      this.screenMesh = new THREE.Mesh(screenGeo, this.screenMat);
      this.screenMesh.position.set(0, 0, d * 0.5 + 0.002);
      this.screenMesh.raycast = () => {};
      head.add(this.screenMesh);

      this.group = group;
      this.app.scene.add(this.group);
    }
  placeOnWorkbench(wbTarget, wbPos, machineRoot) {
    this._ensureBuilt();
    const THREE = this.app.THREE;

    const targetVec = wbTarget ? wbTarget.clone() : new THREE.Vector3(-1.8, 0.85, 1.2);
    const posVec = wbPos ? wbPos.clone() : new THREE.Vector3(-1.0, 1.4, 2.2);

    // Probe straight down onto the workbench surface
    const raycaster = new THREE.Raycaster();
    const candidates = [];
    this.app.scene.traverse((obj) => {
      if (!obj.isMesh) return;
      let p = obj;
      while (p) {
        if (p === machineRoot || p === this.group) return;
        p = p.parent;
      }
      candidates.push(obj);
    });

    let spotX = targetVec.x;
    let spotZ = targetVec.z;
    let deskY = targetVec.y;

    // Nudge slightly toward the front edge of the desk so it sits unobstructed
    const toViewXZ = new THREE.Vector3(posVec.x - targetVec.x, 0, posVec.z - targetVec.z);
    if (toViewXZ.lengthSq() > 0.01) {
      toViewXZ.normalize();
      spotX += toViewXZ.x * 0.16;
      spotZ += toViewXZ.z * 0.16;
    }

    raycaster.set(new THREE.Vector3(spotX, targetVec.y + 1.15, spotZ), new THREE.Vector3(0, -1, 0));
    const hits = raycaster.intersectObjects(candidates, false);
    const deskHit = hits.find((h) => h.point.y >= 0.45 && h.point.y <= 1.35);
    if (deskHit) {
      deskY = deskHit.point.y;
    }

    this.group.position.set(spotX, deskY, spotZ);
    const lookAngle = Math.atan2(posVec.x - spotX, posVec.z - spotZ);
    this.group.rotation.set(0, lookAngle, 0);
    this.group.updateMatrixWorld(true);

    this.screenMesh.getWorldPosition(this.screenCenterWorld);
    this.screenNormalWorld.set(0, 0, 1).transformDirection(this.screenMesh.matrixWorld).normalize();
  }

  getCameraFocusPose(distance = 0.82) {
      if (!this.screenMesh) return null;
      this.screenMesh.updateMatrixWorld(true);
      this.screenMesh.getWorldPosition(this.screenCenterWorld);
      this.screenNormalWorld.set(0, 0, 1).transformDirection(this.screenMesh.matrixWorld).normalize();
      return {
        camPos: this.screenCenterWorld.clone().addScaledVector(this.screenNormalWorld, distance),
        lookPos: this.screenCenterWorld.clone()
      };
    }

  setVisible(vis) {
      if (this.group) {
        this.group.visible = Boolean(vis);
      }
      if (this._attachedExternalMesh && this._origExternalMat) {
        this._attachedExternalMesh.material = vis ? this.screenMat : this._origExternalMat;
      }
    }

  captureFrame() {
      const activeObj = this._attachedExternalMesh || this.group;
      if (!this.enabled || !this.feedActive || !activeObj || !activeObj.visible || this._isCapturing) return;
      if (!this.app || !this.app.renderer || !this.app.scene || !this.app.camera) return;
      if (!this.rtA || !this.rtB || !this.screenMat) return;
      if (!this.isVisibleInCamera(this.app.camera)) return;

      this._frameTick = (this._frameTick + 1) % 2;
      if (this._frameTick !== 0) return;

      this._isCapturing = true;
      const renderer = this.app.renderer;
      const prevTarget = renderer.getRenderTarget();
      const prevShadowAuto = renderer.shadowMap ? renderer.shadowMap.autoUpdate : false;

      try {
        this.screenMat.uniforms.uTime.value = performance.now() * 0.001;
        this.screenMat.uniforms.uFeedTex.value = this.rtA.texture;
        this.screenMat.uniforms.uForRenderTarget.value = 1.0;

        if (renderer.shadowMap) renderer.shadowMap.autoUpdate = false;
        renderer.setRenderTarget(this.rtB);
        renderer.clear();
        renderer.render(this.app.scene, this.app.camera);

        const tmp = this.rtA;
        this.rtA = this.rtB;
        this.rtB = tmp;
        this.screenMat.uniforms.uFeedTex.value = this.rtA.texture;
        this.screenMat.uniforms.uForRenderTarget.value = 0.0;
      } finally {
        renderer.setRenderTarget(prevTarget);
        if (renderer.shadowMap) renderer.shadowMap.autoUpdate = prevShadowAuto;
        this._isCapturing = false;
      }
    }

  dispose() {
      if (this._attachedExternalMesh && this._origExternalMat) {
        this._attachedExternalMesh.material = this._origExternalMat;
        this._attachedExternalMesh.userData.architectural = true;
      }
      this._attachedExternalMesh = null;
      this._origExternalMat = null;

      if (this.rtA) { this.rtA.dispose(); this.rtA = null; }
      if (this.rtB) { this.rtB.dispose(); this.rtB = null; }
      if (this.overlayTex) { this.overlayTex.dispose(); this.overlayTex = null; }
      if (this.group) {
        if (this.group.parent) this.group.parent.remove(this.group);
        this.group.traverse((c) => {
          if (c.geometry) c.geometry.dispose();
          if (c.material) c.material.dispose();
        });
        this.group = null;
      }
      if (this.screenMat) {
        this.screenMat.dispose();
        this.screenMat = null;
      }
      this.screenMesh = null;
    }
  isVisibleInCamera(camera) {
      const activeObj = this._attachedExternalMesh || this.group;
      if (!camera || !this.screenMesh || !activeObj || !activeObj.visible) return false;
      const THREE = this.app.THREE;
      this.screenMesh.updateMatrixWorld(true);
      this.screenMesh.getWorldPosition(this.screenCenterWorld);
      this.screenNormalWorld.set(0, 0, 1).transformDirection(this.screenMesh.matrixWorld).normalize();

      const toCam = this._tmpToCam || (this._tmpToCam = new THREE.Vector3());
      toCam.subVectors(camera.position, this.screenCenterWorld);
      const dist = toCam.length();
      if (dist > 6.5) return false;
      if (dist > 0.01 && toCam.divideScalar(dist).dot(this.screenNormalWorld) < -0.15) {
        return false;
      }

      camera.updateMatrixWorld();
      const projView = this._tmpProjView || (this._tmpProjView = new THREE.Matrix4());
      const frustum = this._tmpFrustum || (this._tmpFrustum = new THREE.Frustum());
      projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(projView);
      return frustum.intersectsObject(this.screenMesh);
    }
  setFeedActive(active) {
      this.feedActive = Boolean(active);
      if (this.screenMat && this.screenMat.uniforms && this.screenMat.uniforms.uStandby) {
        this.screenMat.uniforms.uStandby.value = this.feedActive ? 0.0 : 1.0;
      }
    }

  _ensureRenderTargetsAndMat() {
      const THREE = this.app.THREE;
      if (!this.rtA) {
        this.rtA = new THREE.WebGLRenderTarget(360, 225, {
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          format: THREE.RGBAFormat,
          depthBuffer: true
        });
      }
      if (!this.rtB) {
        this.rtB = new THREE.WebGLRenderTarget(360, 225, {
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          format: THREE.RGBAFormat,
          depthBuffer: true
        });
      }
      if (!this.screenMat) {
        this.screenMat = new THREE.ShaderMaterial({
          uniforms: {
            uFeedTex: { value: this.rtA.texture },
            uOverlayTex: { value: this._createOverlayTexture() },
            uTime: { value: 0 },
            uForRenderTarget: { value: 0.0 },
            uStandby: { value: this.feedActive ? 0.0 : 1.0 }
          },
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform sampler2D uFeedTex;
            uniform sampler2D uOverlayTex;
            uniform float uTime;
            uniform float uForRenderTarget;
            uniform float uStandby;
            varying vec2 vUv;
            void main() {
              vec2 centered = vUv - 0.5;
              float r2 = dot(centered, centered);
              vec2 warpedUv = 0.5 + centered * (0.965 + r2 * 0.05);
              vec4 feed = texture2D(uFeedTex, clamp(warpedUv, 0.0, 1.0));
              vec4 hud = texture2D(uOverlayTex, vUv);

              float scan = 0.93 + 0.07 * sin(vUv.y * 220.0 + uTime * 7.0);
              float vig = 1.0 - r2 * 0.36;
              vec3 standbyBg = vec3(0.015, 0.045, 0.065) * scan * vig;
              vec3 col = mix(feed.rgb * scan * vig, standbyBg, uStandby);
              col = mix(col, vec3(col.r * 0.93, col.g * 1.03, col.b * 1.06), 0.25);

              vec3 hudCol = mix(pow(max(vec3(0.0), hud.rgb), vec3(2.2)), hud.rgb, 1.0 - uForRenderTarget);
              vec3 finalCol = mix(
                mix(pow(max(vec3(0.0), col), vec3(0.4545)), col, uForRenderTarget),
                hudCol,
                hud.a * (1.0 - uStandby * 0.55)
              );
              gl_FragColor = vec4(finalCol, 1.0);
            }
          `,
          toneMapped: false
        });
      }
    }

  attachToExistingScreen(externalScreenMesh) {
      if (!externalScreenMesh) return false;
      this._ensureRenderTargetsAndMat();

      // Remove fallback standalone monitor if one had been created
      if (this.group) {
        if (this.group.parent) this.group.parent.remove(this.group);
        this.group.traverse((c) => {
          if (c.geometry && c !== this.screenMesh) c.geometry.dispose();
          if (c.material && c.material !== this.screenMat) c.material.dispose();
        });
        this.group = null;
      }

      if (this._attachedExternalMesh && this._attachedExternalMesh !== externalScreenMesh && this._origExternalMat) {
        this._attachedExternalMesh.material = this._origExternalMat;
      }

      this._attachedExternalMesh = externalScreenMesh;
      if (!this._origExternalMat) {
        this._origExternalMat = externalScreenMesh.userData.originalMaterial || externalScreenMesh.material;
      }
      externalScreenMesh.userData.architectural = false;
      externalScreenMesh.material = this.screenMat;
      this.screenMesh = externalScreenMesh;

      this.screenMesh.updateMatrixWorld(true);
      this.screenMesh.getWorldPosition(this.screenCenterWorld);
      this.screenNormalWorld.set(0, 0, 1).transformDirection(this.screenMesh.matrixWorld).normalize();
      return true;
    }
}

globalThis.DroneCamMonitor = DroneCamMonitor;
if (typeof module !== "undefined" && module.exports) module.exports = DroneCamMonitor;