class Simple3dShapes {
    static buildPrimitives(app, scene) {
      const THREE = app.THREE;
      const meshes = [];

      // Create a clean base plate for both objects to rest on
      const plateGeo = new THREE.BoxGeometry(2.0, 0.05, 1.0);
      const plateMat = new THREE.MeshStandardMaterial({
        color: 0x1f1f1f,
        roughness: 0.6,
        metalness: 0.2
      });
      const plate = new THREE.Mesh(plateGeo, plateMat);
      plate.position.y = -0.025;
      scene.add(plate);
      meshes.push(plate);

      // --- 1. LIGHT BULB ASSEMBLY ---
      const bulbGroup = new THREE.Group();
      bulbGroup.position.set(-0.45, 0, 0);
      scene.add(bulbGroup);

      // Base Stand: simple cylinder
      const standGeo = new THREE.CylinderGeometry(0.22, 0.24, 0.14, 32);
      const standMat = new THREE.MeshStandardMaterial({
        color: 0x2c2c2c,
        metalness: 0.7,
        roughness: 0.3
      });
      const stand = new THREE.Mesh(standGeo, standMat);
      stand.position.y = 0.07;
      bulbGroup.add(stand);
      meshes.push(stand);

      // Socket Collar (metallic gold/brass thread)
      const collarGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.08, 32);
      const collarMat = new THREE.MeshStandardMaterial({
        color: 0xcca625, // Brass color
        metalness: 0.9,
        roughness: 0.25
      });
      const collar = new THREE.Mesh(collarGeo, collarMat);
      collar.position.y = 0.18;
      bulbGroup.add(collar);
      meshes.push(collar);

      // Bulb Glass
      const bulbGlassGeo = new THREE.SphereGeometry(0.20, 32, 32);
      const bulbGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.25,
        roughness: 0.05,
        metalness: 0.05,
        transmission: 0.95,
        thickness: 0.4,
        ior: 1.45,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0.0
      });
      const bulbGlass = new THREE.Mesh(bulbGlassGeo, bulbGlassMat);
      bulbGlass.position.y = 0.39;
      bulbGlass.name = "bulb_glass";
      bulbGroup.add(bulbGlass);
      meshes.push(bulbGlass);

      // Bulb Neck (connecting base to glass)
      const neckGeo = new THREE.CylinderGeometry(0.14, 0.09, 0.10, 32);
      const neckMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.3,
        roughness: 0.1,
        transmission: 0.9,
      });
      const neck = new THREE.Mesh(neckGeo, neckMat);
      neck.position.y = 0.27;
      bulbGroup.add(neck);
      meshes.push(neck);

      // Filament wires inside
      const filamentGroup = new THREE.Group();
      filamentGroup.position.y = 0.39;
      bulbGroup.add(filamentGroup);

      const wireGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.11, 8);
      const wireMat = new THREE.MeshStandardMaterial({
        color: 0x444444,
        metalness: 0.9,
        roughness: 0.5
      });
      const wire1 = new THREE.Mesh(wireGeo, wireMat);
      wire1.position.set(-0.035, -0.05, 0);
      wire1.rotation.z = 0.18;
      const wire2 = new THREE.Mesh(wireGeo, wireMat);
      wire2.position.set(0.035, -0.05, 0);
      wire2.rotation.z = -0.18;
      filamentGroup.add(wire1, wire2);

      // Glowing filament core
      const coreGeo = new THREE.SphereGeometry(0.022, 16, 16);
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0xffaa44,
        emissive: new THREE.Color(0x331100),
        emissiveIntensity: 0.2,
        roughness: 0.1
      });
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.y = 0.015;
      core.name = "bulb_core";
      filamentGroup.add(core);

      // Soft glow helper (corona envelope)
      const glowGeo = new THREE.SphereGeometry(0.24, 32, 32);
      const glowMat = new THREE.MeshBasicMaterial({
        color: 0xffcc77,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide
      });
      const glowMesh = new THREE.Mesh(glowGeo, glowMat);
      glowMesh.position.y = 0.39;
      glowMesh.name = "bulb_glow_envelope";
      bulbGroup.add(glowMesh);

      // PointLight placed inside the bulb
      const pointLight = new THREE.PointLight(0xffe2aa, 0.0, 5, 1.1);
      pointLight.position.set(-0.45, 0.40, 0);
      scene.add(pointLight);


      // --- 2. BUTTON ASSEMBLY ---
      const buttonGroup = new THREE.Group();
      buttonGroup.position.set(0.45, 0, 0);
      scene.add(buttonGroup);

      // Button Housing Base
      const housingGeo = new THREE.CylinderGeometry(0.22, 0.25, 0.11, 32);
      const housingMat = new THREE.MeshStandardMaterial({
        color: 0x242424,
        roughness: 0.45,
        metalness: 0.3
      });
      const housing = new THREE.Mesh(housingGeo, housingMat);
      housing.position.y = 0.055;
      buttonGroup.add(housing);
      meshes.push(housing);

      // Metallic Ring Rim
      const ringGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.04, 32);
      const ringMat = new THREE.MeshStandardMaterial({
        color: 0xdcdcdc,
        metalness: 0.85,
        roughness: 0.15
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.12;
      buttonGroup.add(ring);
      meshes.push(ring);

      // Plunger Cap
      const plungerGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.09, 32);
      const plungerMat = new THREE.MeshStandardMaterial({
        color: 0xdd2222, // Nice deep crimson cherry red button
        roughness: 0.25,
        metalness: 0.1,
        emissive: new THREE.Color(0x110000)
      });
      const plunger = new THREE.Mesh(plungerGeo, plungerMat);
      plunger.position.y = 0.16; // Rest position
      plunger.name = "button_plunger";
      buttonGroup.add(plunger);
      meshes.push(plunger);

      // Setup lighting
      const ambientLight = new THREE.AmbientLight(0xffffff, 0.55);
      scene.add(ambientLight);

      const mainLight = new THREE.DirectionalLight(0xffffff, 0.75);
      mainLight.position.set(2.0, 4.0, 3.0);
      scene.add(mainLight);

      const secondaryLight = new THREE.DirectionalLight(0x90a0ff, 0.3);
      secondaryLight.position.set(-2.0, 1.5, -2.0);
      scene.add(secondaryLight);

      const grid = new THREE.GridHelper(6, 12, 0x444444, 0x222222);
      grid.visible = false;
      scene.add(grid);

      return {
        meshes,
        grid,
        bulbGlass,
        bulbCore: core,
        bulbGlowEnvelope: glowMesh,
        pointLight,
        buttonPlunger: plunger,
        buttonGroup,
        bulbGroup
      };
    }

  static createBulb(app, options = {}) {
            const THREE = app.THREE;
            const colorHex = options.color !== undefined ? options.color : 0xffaa00;
            const orientation = options.orientation || 'top';
            const position = options.position || { x: 0, y: 0, z: 0 };
            const scaleVal = options.scale !== undefined ? options.scale : 1.0;
            const subType = options.subType || 'puck';
            const usePointLight = options.usePointLight !== false;

            const bulbColor = new THREE.Color(colorHex);
            const bulbGroup = new THREE.Group();
            bulbGroup.position.set(position.x, position.y, position.z);

            if (typeof scaleVal === 'number') {
              bulbGroup.scale.set(scaleVal, scaleVal, scaleVal);
            } else if (scaleVal && typeof scaleVal.x === 'number') {
              bulbGroup.scale.set(scaleVal.x, scaleVal.y, scaleVal.z);
            }

            this.alignGroup(bulbGroup, orientation, THREE);

            let baseMesh, glassMesh, coreMesh, innerGlowMesh = null, glowMesh, pointLight = null;
            const glowTex = this._getBulbGlowTexture(THREE);

            if (subType === 'puck') {
              const basePts = [
                new THREE.Vector2(0.0, 0),
                new THREE.Vector2(0.22, 0),
                new THREE.Vector2(0.22, 0.04),
                new THREE.Vector2(0.16, 0.04)
              ];
              const baseGeo = new THREE.LatheGeometry(basePts, 48);
              const baseMat = new THREE.MeshStandardMaterial({
                color: 0x343e50,
                roughness: 0.28,
                metalness: 0.78
              });
              baseMesh = new THREE.Mesh(baseGeo, baseMat);
              bulbGroup.add(baseMesh);

              const puckPts = [];
              const R = 0.205, H = 0.115, CR = 0.038, segs = 14;
              puckPts.push(new THREE.Vector2(0.0, 0));
              puckPts.push(new THREE.Vector2(R - CR, 0));
              for (let i = 1; i <= segs; i++) {
                const theta = -Math.PI / 2 + (i / segs) * (Math.PI / 2);
                puckPts.push(new THREE.Vector2(R - CR + CR * Math.cos(theta), CR + CR * Math.sin(theta)));
              }
              for (let i = 1; i <= segs; i++) {
                const theta = (i / segs) * (Math.PI / 2);
                puckPts.push(new THREE.Vector2(R - CR + CR * Math.cos(theta), H - CR + CR * Math.sin(theta)));
              }
              puckPts.push(new THREE.Vector2(0.0, H));

              const glassGeo = new THREE.LatheGeometry(puckPts, 48);
              glassGeo.translate(0, 0.04, 0);

              const glassMat = new THREE.MeshPhysicalMaterial({
                color: bulbColor.clone().multiplyScalar(0.32),
                transparent: true,
                opacity: 0.44,
                roughness: 0.16,
                metalness: 0.06,
                clearcoat: 0.9,
                clearcoatRoughness: 0.08,
                depthWrite: false,
                emissive: new THREE.Color(0x000000),
                emissiveIntensity: 0.0
              });
              glassMesh = new THREE.Mesh(glassGeo, glassMat);
              glassMesh.name = "bulb_glass";
              glassMesh.renderOrder = 2;
              bulbGroup.add(glassMesh);

              const coreGeo = new THREE.TorusGeometry(0.115, 0.015, 16, 48);
              const coreMat = new THREE.MeshStandardMaterial({
                color: bulbColor.clone().multiplyScalar(0.65),
                emissive: bulbColor.clone().multiplyScalar(0.08),
                emissiveIntensity: 0.1,
                roughness: 0.2
              });
              coreMesh = new THREE.Mesh(coreGeo, coreMat);
              coreMesh.position.y = 0.095;
              coreMesh.rotation.x = Math.PI / 2;
              coreMesh.name = "bulb_core";
              bulbGroup.add(coreMesh);

              const glowMat = new THREE.SpriteMaterial({
                map: glowTex,
                color: bulbColor,
                transparent: true,
                opacity: 0.0,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                depthTest: true
              });
              glowMesh = new THREE.Sprite(glowMat);
              glowMesh.position.y = 0.098;
              glowMesh.scale.set(0.85, 0.85, 1);
              glowMesh.renderOrder = 4;
              glowMesh.userData.nonInteractive = true;
              glowMesh.raycast = () => {};
              bulbGroup.add(glowMesh);

              if (usePointLight) {
                pointLight = new THREE.PointLight(bulbColor, 0.0, 4.0, 1.1);
                pointLight.position.set(0, 0.11, 0);
                bulbGroup.add(pointLight);
              }

            } else if (subType === 'coil') {
              const flangeGeo = new THREE.CylinderGeometry(0.16, 0.19, 0.04, 32);
              const flangeMat = new THREE.MeshStandardMaterial({
                color: 0x343e50,
                roughness: 0.35,
                metalness: 0.68
              });
              const flangeMesh = new THREE.Mesh(flangeGeo, flangeMat);
              flangeMesh.position.y = 0.02;
              bulbGroup.add(flangeMesh);

              const baseGeo = new THREE.CylinderGeometry(0.095, 0.11, 0.075, 32);
              const baseMat = new THREE.MeshStandardMaterial({
                color: 0xdcb044,
                metalness: 0.88,
                roughness: 0.22
              });
              baseMesh = new THREE.Mesh(baseGeo, baseMat);
              baseMesh.position.y = 0.075;
              bulbGroup.add(baseMesh);

              const stemGeo = new THREE.CylinderGeometry(0.012, 0.024, 0.10, 16);
              const stemMat = new THREE.MeshStandardMaterial({
                color: 0xffffff,
                transparent: true,
                opacity: 0.26,
                roughness: 0.1,
                depthWrite: false
              });
              const stemMesh = new THREE.Mesh(stemGeo, stemMat);
              stemMesh.position.y = 0.16;
              bulbGroup.add(stemMesh);

              const bulbCurve = new THREE.SplineCurve([
                new THREE.Vector2(0.088, 0.105),
                new THREE.Vector2(0.096, 0.155),
                new THREE.Vector2(0.155, 0.235),
                new THREE.Vector2(0.202, 0.32),
                new THREE.Vector2(0.192, 0.405),
                new THREE.Vector2(0.135, 0.47),
                new THREE.Vector2(0.055, 0.498),
                new THREE.Vector2(0.0, 0.503)
              ]);
              const glassGeo = new THREE.LatheGeometry(bulbCurve.getPoints(36), 48);
              const glassTint = bulbColor.clone().lerp(new THREE.Color(0xffffff), 0.72);
              const glassMat = new THREE.MeshPhysicalMaterial({
                color: glassTint,
                transparent: true,
                opacity: 0.18,
                roughness: 0.05,
                metalness: 0.04,
                clearcoat: 1.0,
                clearcoatRoughness: 0.04,
                depthWrite: false,
                emissive: new THREE.Color(0x000000),
                emissiveIntensity: 0.0
              });
              glassMesh = new THREE.Mesh(glassGeo, glassMat);
              glassMesh.name = "bulb_glass";
              glassMesh.renderOrder = 2;
              bulbGroup.add(glassMesh);

              // Delicate thin Edison filament coil
              const points = [
                new THREE.Vector3(-0.018, 0.17, 0),
                new THREE.Vector3(-0.070, 0.27, 0),
                new THREE.Vector3(-0.082, 0.325, 0)
              ];
              const turns = 6;
              const steps = 180;
              for (let i = 1; i < steps; i++) {
                const t = i / steps;
                const x = -0.082 + t * 0.164;
                const r = 0.036 * Math.pow(Math.sin(t * Math.PI), 0.3);
                const angle = t * turns * Math.PI * 2 - Math.PI / 2;
                const y = 0.33 + r * Math.sin(angle);
                const z = r * Math.cos(angle);
                points.push(new THREE.Vector3(x, y, z));
              }
              points.push(new THREE.Vector3(0.082, 0.325, 0));
              points.push(new THREE.Vector3(0.070, 0.27, 0));
              points.push(new THREE.Vector3(0.018, 0.17, 0));

              const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.5);
              const coreGeo = new THREE.TubeGeometry(curve, 180, 0.0042, 6, false);
              const coreMat = new THREE.MeshStandardMaterial({
                color: 0x3b2f24,
                emissive: bulbColor.clone().multiplyScalar(0.05),
                emissiveIntensity: 0.05,
                roughness: 0.3,
                metalness: 0.85
              });
              coreMesh = new THREE.Mesh(coreGeo, coreMat);
              coreMesh.name = "bulb_core";
              bulbGroup.add(coreMesh);

              const innerGlowGeo = new THREE.SphereGeometry(0.11, 20, 16);
              const innerGlowMat = new THREE.MeshBasicMaterial({
                color: bulbColor.clone().lerp(new THREE.Color(0xffffff), 0.45),
                transparent: true,
                opacity: 0.0,
                blending: THREE.AdditiveBlending,
                depthWrite: false
              });
              innerGlowMesh = new THREE.Mesh(innerGlowGeo, innerGlowMat);
              innerGlowMesh.position.y = 0.325;
              innerGlowMesh.userData.nonInteractive = true;
              innerGlowMesh.raycast = () => {};
              bulbGroup.add(innerGlowMesh);

              const glowMat = new THREE.SpriteMaterial({
                map: glowTex,
                color: bulbColor,
                transparent: true,
                opacity: 0.0,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                depthTest: true
              });
              glowMesh = new THREE.Sprite(glowMat);
              glowMesh.position.y = 0.325;
              glowMesh.scale.set(0.95, 0.95, 1);
              glowMesh.renderOrder = 4;
              glowMesh.userData.nonInteractive = true;
              glowMesh.raycast = () => {};
              bulbGroup.add(glowMesh);

              if (usePointLight) {
                pointLight = new THREE.PointLight(bulbColor, 0.0, 4.2, 1.1);
                pointLight.position.set(0, 0.33, 0);
                bulbGroup.add(pointLight);
              }

            } else {
              const baseGeo = new THREE.CylinderGeometry(0.17, 0.195, 0.042, 32);
              const baseMat = new THREE.MeshStandardMaterial({
                color: 0x343e50,
                roughness: 0.35,
                metalness: 0.58
              });
              const boxMesh = new THREE.Mesh(baseGeo, baseMat);
              boxMesh.position.y = 0.021;
              bulbGroup.add(boxMesh);

              const socketGeo = new THREE.CylinderGeometry(0.10, 0.115, 0.07, 28);
              const socketMat = new THREE.MeshStandardMaterial({
                color: 0xdcb044,
                metalness: 0.88,
                roughness: 0.2
              });
              baseMesh = new THREE.Mesh(socketGeo, socketMat);
              baseMesh.position.y = 0.075;
              bulbGroup.add(baseMesh);

              const neckGeo = new THREE.CylinderGeometry(0.095, 0.078, 0.06, 24);
              const neckMat = new THREE.MeshStandardMaterial({
                color: 0xffffff,
                transparent: true,
                opacity: 0.24,
                roughness: 0.1,
                depthWrite: false
              });
              const neckMesh = new THREE.Mesh(neckGeo, neckMat);
              neckMesh.position.y = 0.14;
              bulbGroup.add(neckMesh);

              const glassGeo = new THREE.SphereGeometry(0.165, 32, 24);
              const glassTint = bulbColor.clone().lerp(new THREE.Color(0xffffff), 0.72);
              const glassMat = new THREE.MeshPhysicalMaterial({
                color: glassTint,
                transparent: true,
                opacity: 0.18,
                roughness: 0.05,
                metalness: 0.04,
                clearcoat: 1.0,
                clearcoatRoughness: 0.04,
                depthWrite: false,
                emissive: new THREE.Color(0x000000),
                emissiveIntensity: 0.0
              });
              glassMesh = new THREE.Mesh(glassGeo, glassMat);
              glassMesh.position.y = 0.295;
              glassMesh.name = "bulb_glass";
              glassMesh.renderOrder = 2;
              bulbGroup.add(glassMesh);

              const filamentGroup = new THREE.Group();
              filamentGroup.position.y = 0.295;
              bulbGroup.add(filamentGroup);

              const wireGeo = new THREE.CylinderGeometry(0.003, 0.003, 0.10, 8);
              const wireMat = new THREE.MeshStandardMaterial({ color: 0x666666, metalness: 0.85, roughness: 0.35 });
              const w1 = new THREE.Mesh(wireGeo, wireMat); w1.position.set(-0.032, -0.048, 0); w1.rotation.z = 0.2;
              const w2 = new THREE.Mesh(wireGeo, wireMat); w2.position.set(0.032, -0.048, 0); w2.rotation.z = -0.2;
              filamentGroup.add(w1, w2);

              const coreGeo = new THREE.TorusGeometry(0.044, 0.0048, 10, 32, Math.PI * 1.4);
              const coreMat = new THREE.MeshStandardMaterial({
                color: 0x3b2f24,
                emissive: bulbColor.clone().multiplyScalar(0.05),
                emissiveIntensity: 0.05,
                roughness: 0.25
              });
              coreMesh = new THREE.Mesh(coreGeo, coreMat);
              coreMesh.position.y = 0.014;
              coreMesh.rotation.z = -Math.PI * 0.2;
              coreMesh.name = "bulb_core";
              filamentGroup.add(coreMesh);

              const innerGlowGeo = new THREE.SphereGeometry(0.095, 20, 16);
              const innerGlowMat = new THREE.MeshBasicMaterial({
                color: bulbColor.clone().lerp(new THREE.Color(0xffffff), 0.45),
                transparent: true,
                opacity: 0.0,
                blending: THREE.AdditiveBlending,
                depthWrite: false
              });
              innerGlowMesh = new THREE.Mesh(innerGlowGeo, innerGlowMat);
              innerGlowMesh.position.y = 0.295;
              innerGlowMesh.userData.nonInteractive = true;
              innerGlowMesh.raycast = () => {};
              bulbGroup.add(innerGlowMesh);

              const glowMat = new THREE.SpriteMaterial({
                map: glowTex,
                color: bulbColor,
                transparent: true,
                opacity: 0.0,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                depthTest: true
              });
              glowMesh = new THREE.Sprite(glowMat);
              glowMesh.position.y = 0.295;
              glowMesh.scale.set(0.88, 0.88, 1);
              glowMesh.renderOrder = 4;
              glowMesh.userData.nonInteractive = true;
              glowMesh.raycast = () => {};
              bulbGroup.add(glowMesh);

              if (usePointLight) {
                pointLight = new THREE.PointLight(bulbColor, 0.0, 4.2, 1.1);
                pointLight.name = "bulb_light";
                pointLight.position.set(0, 0.295, 0);
                bulbGroup.add(pointLight);
              }
            }

            (options.parent || app.scene).add(bulbGroup);

            return {
              group: bulbGroup,
              baseMesh,
              glassMesh,
              coreMesh,
              innerGlowMesh,
              glowMesh,
              pointLight,
              color: bulbColor,
              subType: subType,
              orientation,
              position: { x: position.x, y: position.y, z: position.z },
              onClick: options.onClick || null
            };
          }
  static createButton(app, options = {}) {
            const THREE = app.THREE;
            const colorHex = options.color !== undefined ? options.color : 0xdd2222;
            const orientation = options.orientation || 'top';
            const position = options.position || { x: 0, y: 0, z: 0 };
            const scaleVal = options.scale !== undefined ? options.scale : 1.0;
            const usePointLight = options.usePointLight !== false;

            const btnColor = new THREE.Color(colorHex);
            const buttonGroup = new THREE.Group();
            buttonGroup.position.set(position.x, position.y, position.z);

            if (typeof scaleVal === 'number') buttonGroup.scale.set(scaleVal, scaleVal, scaleVal);
            else if (scaleVal && typeof scaleVal.x === 'number') buttonGroup.scale.set(scaleVal.x, scaleVal.y, scaleVal.z);

            this.alignGroup(buttonGroup, orientation, THREE);

            // Compact circular base flange seated snugly against the lattice
            const baseGeo = new THREE.CylinderGeometry(0.175, 0.195, 0.032, 32);
            const baseMat = new THREE.MeshStandardMaterial({ color: 0x303846, roughness: 0.42, metalness: 0.45 });
            const baseMesh = new THREE.Mesh(baseGeo, baseMat);
            baseMesh.position.y = 0.016;
            buttonGroup.add(baseMesh);

            const collarGeo = new THREE.CylinderGeometry(0.145, 0.165, 0.056, 32);
            const collarMat = new THREE.MeshStandardMaterial({ color: 0xd4dce6, metalness: 0.85, roughness: 0.2 });
            const collarMesh = new THREE.Mesh(collarGeo, collarMat);
            collarMesh.position.y = 0.058;
            buttonGroup.add(collarMesh);

            const points = [];
            const segments = 12, r = 0.114, h = 0.056, shoulderRadius = r * 0.25;
            points.push(new THREE.Vector2(0, 0));
            points.push(new THREE.Vector2(r, 0));
            points.push(new THREE.Vector2(r, h * 0.6));
            for (let i = 0; i <= segments; i++) {
              const theta = (i / segments) * (Math.PI / 2);
              points.push(new THREE.Vector2(
                r - shoulderRadius + shoulderRadius * Math.cos(theta),
                (h - shoulderRadius) + shoulderRadius * Math.sin(theta)
              ));
            }
            points.push(new THREE.Vector2(0, h * 1.03));

            const plungerGeo = new THREE.LatheGeometry(points, 32);
            const plungerMat = new THREE.MeshPhysicalMaterial({
              color: btnColor,
              roughness: 0.34,
              metalness: 0.04,
              clearcoat: 0.5,
              clearcoatRoughness: 0.18,
              emissive: new THREE.Color(0x000000),
              emissiveIntensity: 0.0
            });

            // Nested deeply inside the metallic collar so button doesn't protrude far out
            const plungerMesh = new THREE.Mesh(plungerGeo, plungerMat);
            plungerMesh.position.y = 0.058;
            plungerMesh.name = "button_plunger";
            buttonGroup.add(plungerMesh);

            let pointLight = null;
            if (usePointLight) {
              pointLight = new THREE.PointLight(btnColor, 0.0, 3.0, 1.2);
              pointLight.position.set(0, 0.07, 0);
              buttonGroup.add(pointLight);
            }

            (options.parent || app.scene).add(buttonGroup);

            return {
              group: buttonGroup,
              baseMesh,
              collarMesh,
              plungerMesh,
              pointLight,
              color: btnColor,
              orientation,
              position: { x: position.x, y: position.y, z: position.z },
              onClick: options.onClick || null
            };
          }
  static alignGroup(group, orientation, THREE) {
      group.quaternion.set(0, 0, 0, 1); // Reset rotation
      switch (orientation.toLowerCase()) {
        case 'top':
          break;
        case 'bottom':
          group.rotateX(Math.PI);
          break;
        case 'front':
          group.rotateX(Math.PI / 2);
          break;
        case 'back':
          group.rotateX(-Math.PI / 2);
          break;
        case 'left':
          group.rotateZ(Math.PI / 2);
          break;
        case 'right':
          group.rotateZ(-Math.PI / 2);
          break;
      }
    }

  static _getBulbGlowTexture(THREE) {
        if (Simple3dShapes._bulbGlowTex) return Simple3dShapes._bulbGlowTex;
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const half = size / 2;
        const img = ctx.createImageData(size, size);
        const data = img.data;

        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            const dx = (x + 0.5 - half) / half;
            const dy = (y + 0.5 - half) / half;
            const r = Math.min(1.0, Math.sqrt(dx * dx + dy * dy));
            // Smooth exponential falloff reaching 0 well before sprite edges
            const falloff = r >= 1.0 ? 0.0 : Math.pow(1.0 - r, 2.8);
            const idx = (y * size + x) * 4;
            data[idx] = 255;
            data[idx + 1] = 255;
            data[idx + 2] = 255;
            data[idx + 3] = Math.round(falloff * 255);
          }
        }

        ctx.putImageData(img, 0, 0);
        const tex = new THREE.CanvasTexture(canvas);
        tex.needsUpdate = true;
        Simple3dShapes._bulbGlowTex = tex;
        return tex;
      }
}

globalThis.Simple3dShapes = Simple3dShapes;
if (typeof module !== "undefined" && module.exports) module.exports = Simple3dShapes;