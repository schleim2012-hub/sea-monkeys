
import * as THREE from "three";
import { GLTFLoader } from "../lib/GLTFLoader.js";
import { RoomEnvironment } from "../lib/RoomEnvironment.js";

const TANK_W = 6.0;
const TANK_H = 3.4;
const TANK_D = 3.8;
const SUBSTRATE_H = 0.62;
const WATER_TOP = 3.05;

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }

// ---------- PROCEDURAL TEXTURES (NO EXTERNAL IMAGES) ----------
function makeWoodTexture() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 512;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, "#2b190f");
  grad.addColorStop(0.5, "#3a2214");
  grad.addColorStop(1, "#24140b");
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 160; i++) {
    const y = (i / 160) * 512;
    g.strokeStyle = i % 3 === 0 ? "rgba(18,9,4,0.28)" : "rgba(95,56,30,0.16)";
    g.lineWidth = 1 + (i % 4);
    g.beginPath();
    g.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) {
      g.lineTo(x, y + Math.sin(x * 0.015 + i * 0.2) * 5);
    }
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBrassPlaqueTexture() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 512, 128);
  grad.addColorStop(0, "#b89044");
  grad.addColorStop(0.35, "#e6c97f");
  grad.addColorStop(0.65, "#c59e50");
  grad.addColorStop(1, "#9a7430");
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 128);

  // Subtle brushed metal lines
  g.strokeStyle = "rgba(255,255,255,0.08)";
  for (let y = 0; y < 128; y += 3) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke();
  }

  // Border + rivets
  g.strokeStyle = "#5a3f15";
  g.lineWidth = 5;
  g.strokeRect(8, 8, 496, 112);
  for (const [rx, ry] of [[24, 64], [488, 64]]) {
    g.fillStyle = "#5a3f15";
    g.beginPath(); g.arc(rx, ry, 7, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#f2dca0";
    g.beginPath(); g.arc(rx - 1.5, ry - 1.5, 3, 0, Math.PI * 2); g.fill();
  }

  g.fillStyle = "#2b1c08";
  g.font = "bold 36px Georgia, serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("SEA-MONKEYS · 1979", 256, 66);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSubstrateCrossSectionTexture() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 128;
  const g = c.getContext("2d");

  // Top cream sand layer
  g.fillStyle = "#d9c298";
  g.fillRect(0, 0, 512, 50);

  // Wavy pebble & gravel middle strata (Terrarium style!)
  g.fillStyle = "#6e5a46";
  g.beginPath();
  g.moveTo(0, 44);
  for (let x = 0; x <= 512; x += 16) {
    g.lineTo(x, 44 + Math.sin(x * 0.03) * 8 + Math.cos(x * 0.07) * 4);
  }
  g.lineTo(512, 128); g.lineTo(0, 128); g.closePath();
  g.fill();

  // Dark rich bottom sediment
  g.fillStyle = "#2b1e14";
  g.beginPath();
  g.moveTo(0, 86);
  for (let x = 0; x <= 512; x += 16) {
    g.lineTo(x, 86 + Math.cos(x * 0.025) * 7);
  }
  g.lineTo(512, 128); g.lineTo(0, 128); g.closePath();
  g.fill();

  // Speckled pebbles in middle strata
  for (let i = 0; i < 240; i++) {
    const px = Math.random() * 512;
    const py = 46 + Math.random() * 44;
    const r = 2 + Math.random() * 5.5;
    const shades = ["#b5a48a", "#8f7d66", "#d0c1a8", "#544535", "#9f8e76"];
    g.fillStyle = shades[i % shades.length];
    g.beginPath();
    g.ellipse(px, py, r * 1.2, r * 0.85, Math.random() * 3, 0, Math.PI * 2);
    g.fill();
  }
  // Fine sand grain at top
  for (let i = 0; i < 400; i++) {
    g.fillStyle = i % 2 === 0 ? "rgba(255,245,220,0.35)" : "rgba(130,100,60,0.28)";
    g.fillRect(Math.random() * 512, Math.random() * 46, 2, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCausticTexture() {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#000000";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 38; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 18 + Math.random() * 44;
    const grad = g.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, "rgba(155, 245, 238, 0.20)");
    grad.addColorStop(0.55, "rgba(120, 230, 225, 0.08)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(x, y, r * 1.35, r * 0.7, Math.random() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 1.8);
  return tex;
}

function makeIconSpriteMaterial(emoji, bg = "rgba(18, 14, 10, 0.82)") {
  const c = document.createElement("canvas");
  c.width = 96; c.height = 96;
  const g = c.getContext("2d");
  g.fillStyle = bg;
  g.beginPath();
  g.arc(48, 44, 34, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#e6c97f";
  g.lineWidth = 4;
  g.stroke();
  // Little speech pointer
  g.fillStyle = bg;
  g.beginPath(); g.moveTo(40, 75); g.lineTo(48, 90); g.lineTo(56, 75); g.closePath(); g.fill();
  g.font = "40px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(emoji, 48, 46);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
}

export class AquariumScene {
  constructor(canvas, sim, callbacks = {}) {
    this.canvas = canvas;
    this.sim = sim;
    this.cb = callbacks; // onSelectCreature(id), onSelectSnail(), onZoomState(isMacro, dist)

    this.models = {};
    this.creatureMeshes = new Map(); // id -> { group, parts, stage, iconSprite, lastIcon }
    this.foodMeshes = new Map();
    this.iconMats = {
      heart: makeIconSpriteMaterial("❤️"),
      music: makeIconSpriteMaterial("🎵"),
      chat:  makeIconSpriteMaterial("💬"),
      pearl: makeIconSpriteMaterial("💎"),
      storm: makeIconSpriteMaterial("⛈️", "rgba(55, 22, 18, 0.88)"),
      zzz:   makeIconSpriteMaterial("💤"),
      food:  makeIconSpriteMaterial("🍖"),
    };

    // Camera Orbit + Seamless 1:1 Macro State
    this.camYaw = 0.38;
    this.camPitch = 0.34;
    this.camDist = 12.6;
    this.targetYaw = 0.38;
    this.targetPitch = 0.34;
    this.targetDist = 12.6;
    this.lookAt = new THREE.Vector3(0, 1.45, 0);
    this.targetLookAt = new THREE.Vector3(0, 1.45, 0);
    this.followId = null;
    this.isMacro = false;

    this.glassPanes = [];
    this.kelpGroups = [];
    this.bubbles = [];
    this.motes = null;
    this.sparkleParticles = [];
    this.eggParticles = [];
    this.snailMesh = null;
    this.castleObj = null;
    this.shellHouses = [];
    this.chestObj = null;
    this.chestLid = null;
    this.time = 0;

    this._initRenderer();
    this._initLights();
    this._buildDeskAndAquarium();
    this._buildParticles();
    this._initControls();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: "high-performance",
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#130d08");
    this.scene.fog = new THREE.FogExp2("#130d08", 0.032);

    // Subtle IBL reflections on brass & glass!
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;

    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.08, 60);
    window.addEventListener("resize", () => this.resize());
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    // Slightly widen FOV on narrow portrait phone screens so the whole brass tank frames gorgeously!
    this.camera.fov = w < h ? 53 : 40;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _initLights() {
    this.hemi = new THREE.HemisphereLight(0xffe7c2, 0x1a282a, 0.55);
    this.scene.add(this.hemi);

    // Main warm vintage desk lamp spotlight (Terrarium signature look!)
    this.lampSpot = new THREE.SpotLight(0xffdfb0, 38, 22, Math.PI * 0.36, 0.62, 1.35);
    this.lampSpot.position.set(-2.2, 7.6, 2.0);
    this.lampSpot.target.position.set(0, 1.0, 0);
    this.lampSpot.castShadow = true;
    this.lampSpot.shadow.mapSize.set(1024, 1024);
    this.lampSpot.shadow.bias = -0.0005;
    this.scene.add(this.lampSpot);
    this.scene.add(this.lampSpot.target);

    // Underwater turquoise fill light so 3D Sea-Monkeys pop crisply in 1:1 macro zoom!
    this.aquaLight = new THREE.PointLight(0x52e0d4, 3.8, 10, 1.2);
    this.aquaLight.position.set(0.4, 2.75, 0.6);
    this.scene.add(this.aquaLight);

    // Subtle warm rim backlight from behind desk
    this.rimLight = new THREE.DirectionalLight(0xffb86c, 0.65);
    this.rimLight.position.set(4.5, 3.5, -5.0);
    this.scene.add(this.rimLight);
  }

  _buildDeskAndAquarium() {
    const woodTex = makeWoodTexture();
    const deskMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.72, metalness: 0.05 });
    const plinthMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0x6b4228, roughness: 0.45, metalness: 0.08 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd6b267, roughness: 0.26, metalness: 0.88 });
    const tealEdgeMat = new THREE.MeshStandardMaterial({
      color: 0x45c8be,
      emissive: 0x165a56,
      emissiveIntensity: 0.45,
      roughness: 0.15,
      metalness: 0.1,
      transparent: true,
      opacity: 0.72,
    });

    // 1. Dark Collector's Desk Surface
    const desk = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 0.4, 40), deskMat);
    desk.position.set(0, -0.58, 0);
    desk.receiveShadow = true;
    this.scene.add(desk);

    // 2. Stepped Walnut Wooden Plinth (Terrarium base!)
    const plinthLower = new THREE.Mesh(new THREE.BoxGeometry(TANK_W + 0.72, 0.20, TANK_D + 0.72), plinthMat);
    plinthLower.position.set(0, -0.28, 0);
    plinthLower.receiveShadow = true;
    plinthLower.castShadow = true;
    this.scene.add(plinthLower);

    const plinthUpper = new THREE.Mesh(new THREE.BoxGeometry(TANK_W + 0.42, 0.18, TANK_D + 0.42), plinthMat);
    plinthUpper.position.set(0, -0.09, 0);
    plinthUpper.receiveShadow = true;
    plinthUpper.castShadow = true;
    this.scene.add(plinthUpper);

    // Engraved Brass Nameplate on front of plinth!
    const plaqueTex = makeBrassPlaqueTexture();
    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.16, 0.03),
      new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.28, metalness: 0.78 })
    );
    plaque.position.set(0, -0.10, (TANK_D + 0.42) / 2 + 0.015);
    this.scene.add(plaque);

    // 3. Vintage Brass Desk Lamp Fixture (top-left, visible in overview!)
    const lampGroup = new THREE.Group();
    lampGroup.position.set(-4.35, -0.38, -1.65);
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.14, 24), brassMat);
    lampBase.position.y = 0.07;
    lampGroup.add(lampBase);
    const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 5.4, 14), brassMat);
    lampStem.position.set(0.15, 2.7, 0.15);
    lampStem.rotation.z = -0.14;
    lampGroup.add(lampStem);
    const lampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.4, 12), brassMat);
    lampArm.position.set(1.45, 5.65, 0.9);
    lampArm.rotation.z = -1.15;
    lampArm.rotation.y = -0.45;
    lampGroup.add(lampArm);
    const shadeMat = new THREE.MeshStandardMaterial({ color: 0x204034, roughness: 0.3, metalness: 0.35, side: THREE.DoubleSide });
    const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.65, 24, 1, true), shadeMat);
    lampShade.position.set(2.35, 5.9, 1.55);
    lampShade.rotation.z = 0.38;
    lampShade.rotation.x = -0.22;
    lampGroup.add(lampShade);
    this.lampBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffd27a, emissiveIntensity: 2.2 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.20, 14, 12), this.lampBulbMat);
    bulb.position.set(2.32, 5.68, 1.52);
    lampGroup.add(bulb);
    this.scene.add(lampGroup);

    // 4. Layered Geological Substrate Cross-Section + Sculpted 3D Sandbed!
    const strataTex = makeSubstrateCrossSectionTexture();
    const strataMat = new THREE.MeshStandardMaterial({ map: strataTex, roughness: 0.88, metalness: 0.02 });
    const sandBox = new THREE.Mesh(new THREE.BoxGeometry(TANK_W - 0.08, SUBSTRATE_H, TANK_D - 0.08), strataMat);
    sandBox.position.set(0, SUBSTRATE_H / 2, 0);
    sandBox.receiveShadow = true;
    this.scene.add(sandBox);

    // Sculpted rolling top sandbed surface with caustics!
    const sandGeo = new THREE.PlaneGeometry(TANK_W - 0.1, TANK_D - 0.1, 32, 22);
    sandGeo.rotateX(-Math.PI / 2);
    const pos = sandGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const mound = Math.sin(x * 0.9) * 0.07 + Math.cos(z * 1.1) * 0.05 + Math.exp(-(x*x + z*z)*0.35) * 0.08;
      pos.setY(i, mound);
    }
    sandGeo.computeVertexNormals();
    const sandTopMat = new THREE.MeshStandardMaterial({ color: 0xdcc596, roughness: 0.85, metalness: 0.02 });
    const sandTop = new THREE.Mesh(sandGeo, sandTopMat);
    sandTop.position.set(0, SUBSTRATE_H, 0);
    sandTop.receiveShadow = true;
    this.scene.add(sandTop);

    // Animated Caustic Shimmer Overlay on Sandbed
    this.causticTex = makeCausticTexture();
    this.causticMat = new THREE.MeshBasicMaterial({
      map: this.causticTex,
      color: 0x7ef7eb,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const causticMesh = new THREE.Mesh(sandGeo, this.causticMat);
    causticMesh.position.set(0, SUBSTRATE_H + 0.015, 0);
    this.scene.add(causticMesh);

    // Decorative smooth river pebbles on the sandbed
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x6c675d, roughness: 0.78 });
    const rockCoords = [
      [-2.1, -1.1, 0.26], [-1.7, -1.2, 0.18], [1.9, 1.1, 0.24],
      [2.2, 0.7, 0.16], [-0.9, 1.25, 0.22], [1.1, -1.2, 0.20]
    ];
    for (const [rx, rz, rs] of rockCoords) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rs, 1), rockMat);
      rock.scale.set(1.25, 0.55, 0.95);
      rock.position.set(rx, SUBSTRATE_H + rs * 0.22, rz);
      rock.receiveShadow = true;
      rock.castShadow = true;
      this.scene.add(rock);
    }

    // 5. Volumetric Water Feeling (subtle tinted volume + animated water surface + god-rays!)
    this.waterVolMat = new THREE.MeshPhysicalMaterial({
      color: 0x2ec4b6,
      transparent: true,
      opacity: 0.075,
      roughness: 0.1,
      depthWrite: false,
      side: THREE.BackSide,
    });
    const waterVol = new THREE.Mesh(
      new THREE.BoxGeometry(TANK_W - 0.08, WATER_TOP - SUBSTRATE_H, TANK_D - 0.08),
      this.waterVolMat
    );
    waterVol.position.set(0, SUBSTRATE_H + (WATER_TOP - SUBSTRATE_H) / 2, 0);
    this.scene.add(waterVol);

    // Animated Water Surface Meniscus
    this.waterSurfGeo = new THREE.PlaneGeometry(TANK_W - 0.08, TANK_D - 0.08, 28, 18);
    this.waterSurfGeo.rotateX(-Math.PI / 2);
    this.waterSurfMat = new THREE.MeshPhysicalMaterial({
      color: 0x76e8df,
      transparent: true,
      opacity: 0.24,
      roughness: 0.08,
      metalness: 0.05,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.waterSurf = new THREE.Mesh(this.waterSurfGeo, this.waterSurfMat);
    this.waterSurf.position.set(0, WATER_TOP, 0);
    this.scene.add(this.waterSurf);

    // Subtle Underwater God-Ray Light Shafts from Desk Lamp
    this.godRays = [];
    const rayMat = new THREE.MeshBasicMaterial({
      color: 0xfff0c4,
      transparent: true,
      opacity: 0.055,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 3; i++) {
      const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.72, 2.4, 12, 1, true), rayMat);
      ray.position.set(-1.0 + i * 1.15, 1.85, -0.2 + (i % 2) * 0.45);
      ray.rotation.z = -0.22;
      this.scene.add(ray);
      this.godRays.push(ray);
    }

    // 6. Thick Glass Walls with Glowing Turquoise Edges + Brass Corner Brackets!
    const hw = TANK_W / 2, hd = TANK_D / 2;
    const makePane = (w, h, x, y, z, ry, normalDir) => {
      const mat = new THREE.MeshPhysicalMaterial({
        color: 0xdffaf8,
        transparent: true,
        opacity: 0.12,
        roughness: 0.06,
        metalness: 0.05,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      mesh.position.set(x, y, z);
      mesh.rotation.y = ry;
      this.scene.add(mesh);
      this.glassPanes.push({ mesh, mat, normal: normalDir });
    };
    makePane(TANK_W, TANK_H, 0, TANK_H / 2, hd, 0, new THREE.Vector3(0, 0, 1));
    makePane(TANK_W, TANK_H, 0, TANK_H / 2, -hd, Math.PI, new THREE.Vector3(0, 0, -1));
    makePane(TANK_D, TANK_H, hw, TANK_H / 2, 0, Math.PI / 2, new THREE.Vector3(1, 0, 0));
    makePane(TANK_D, TANK_H, -hw, TANK_H / 2, 0, -Math.PI / 2, new THREE.Vector3(-1, 0, 0));

    // Turquoise-tinted glass cut edges along the 4 vertical corners + top rim
    const edgeThick = 0.055;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const vEdge = new THREE.Mesh(new THREE.BoxGeometry(edgeThick, TANK_H, edgeThick), tealEdgeMat);
        vEdge.position.set(sx * hw, TANK_H / 2, sz * hd);
        this.scene.add(vEdge);

        // Delicate brass L-corner brackets (top & bottom!)
        for (const by of [0.08, TANK_H - 0.08]) {
          const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.07), brassMat);
          b1.position.set(sx * (hw - 0.11), by, sz * (hd + 0.02));
          this.scene.add(b1);
          const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.28), brassMat);
          b2.position.set(sx * (hw + 0.02), by, sz * (hd - 0.11));
          this.scene.add(b2);
        }
      }
    }
    // Slim brass horizontal rails top & bottom
    for (const by of [0.025, TANK_H + 0.01]) {
      for (const sz of [-1, 1]) {
        const r = new THREE.Mesh(new THREE.BoxGeometry(TANK_W + 0.08, 0.045, 0.055), brassMat);
        r.position.set(0, by, sz * hd);
        this.scene.add(r);
      }
      for (const sx of [-1, 1]) {
        const r = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, TANK_D + 0.08), brassMat);
        r.position.set(sx * hw, by, 0);
        this.scene.add(r);
      }
    }
  }

  _buildParticles() {
    // Rising translucent air-stone bubbles
    const bGeo = new THREE.SphereGeometry(0.045, 8, 6);
    const bMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6ffff,
      transparent: true,
      opacity: 0.55,
      roughness: 0.05,
    });
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(bGeo, bMat);
      const s = 0.45 + Math.random() * 1.1;
      m.scale.setScalar(s);
      m.position.set(2.0 + (Math.random() - 0.5) * 0.35, SUBSTRATE_H + Math.random() * 2.2, -0.75 + (Math.random() - 0.5) * 0.35);
      m.userData = { speed: 0.45 + Math.random() * 0.55, wobble: Math.random() * 6.28 };
      this.scene.add(m);
      this.bubbles.push(m);
    }

    // Subtle underwater bokeh/motes (visible especially in 1:1 macro zoom!)
    const moteCount = 110;
    const mPos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      mPos[i * 3]     = (Math.random() - 0.5) * (TANK_W - 0.4);
      mPos[i * 3 + 1] = SUBSTRATE_H + 0.15 + Math.random() * (WATER_TOP - SUBSTRATE_H - 0.3);
      mPos[i * 3 + 2] = (Math.random() - 0.5) * (TANK_D - 0.4);
    }
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute("position", new THREE.BufferAttribute(mPos, 3));
    const mc = document.createElement("canvas");
    mc.width = 64; mc.height = 64;
    const mg = mc.getContext("2d");
    const mGrad = mg.createRadialGradient(32, 32, 2, 32, 32, 30);
    mGrad.addColorStop(0, "rgba(255,255,255,0.95)");
    mGrad.addColorStop(0.45, "rgba(210,255,248,0.45)");
    mGrad.addColorStop(1, "rgba(210,255,248,0)");
    mg.fillStyle = mGrad;
    mg.fillRect(0, 0, 64, 64);
    const moteTex = new THREE.CanvasTexture(mc);
    this.moteMat = new THREE.PointsMaterial({
      color: 0xdffcf7,
      map: moteTex,
      size: 0.085,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.motes = new THREE.Points(mGeo, this.moteMat);
    this.scene.add(this.motes);
  }

  // ---------- LOAD ALL 7 BLENDER .GLB MODELS ----------
  async loadAssets() {
    const loader = new GLTFLoader();
    const loadOne = (name) => new Promise((resolve, reject) => {
      loader.load(`./assets/models/${name}.glb`, resolve, undefined, reject);
    });

    const [sm, larva, castle, shell, chest, foliage, props] = await Promise.all([
      loadOne("seamonkey"),
      loadOne("larva"),
      loadOne("castle"),
      loadOne("shell_house"),
      loadOne("chest"),
      loadOne("foliage"),
      loadOne("airstone_snail"),
    ]);

    this.models = { sm, larva, castle, shell, chest, foliage, props };
    this._placeStaticProps();
    this.syncEpochProps();
    this.syncCreatures();
  }

  _placeStaticProps() {
    // 1. Sunken Retro Castle (center-back)
    this.castleObj = this.models.castle.scene.clone(true);
    this.castleObj.position.set(-0.15, SUBSTRATE_H - 0.03, -0.72);
    this.castleObj.scale.setScalar(0.95);
    this.castleObj.traverse(o => {
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = true;
        if (o.material && o.material.name === "Castle_Stone") {
          o.material = o.material.clone();
          o.material.color.setHex(0x8a8474);
        }
      }
    });
    this.scene.add(this.castleObj);

    // 2. Shell Houses (unlocked in Epoch II)
    const shellCoords = [
      [-1.95, SUBSTRATE_H - 0.02, 0.55, 0.45],
      [1.82,  SUBSTRATE_H - 0.02, 0.68, -0.55],
    ];
    for (const [x, y, z, ry] of shellCoords) {
      const sh = this.models.shell.scene.clone(true);
      sh.position.set(x, y, z);
      sh.rotation.y = ry;
      sh.scale.setScalar(0.85);
      sh.visible = false;
      sh.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      this.scene.add(sh);
      this.shellHouses.push(sh);
    }

    // 3. Bubbling Treasure Chest (unlocked in Epoch IV)
    this.chestObj = this.models.chest.scene.clone(true);
    this.chestObj.position.set(-1.35, SUBSTRATE_H - 0.02, -0.95);
    this.chestObj.rotation.y = 0.45;
    this.chestObj.scale.setScalar(0.75);
    this.chestObj.visible = false;
    this.chestObj.traverse(o => {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
      if (o.name === "Chest_Lid") this.chestLid = o;
    });
    this.scene.add(this.chestObj);

    // 4. Kelp & Coral clusters from foliage.glb
    const kelpTemplate = this.models.foliage.scene.getObjectByName("Kelp_Cluster");
    const coralTemplate = this.models.foliage.scene.getObjectByName("Coral_Cluster");
    if (kelpTemplate) {
      const kSpots = [
        [-2.42, -1.25, 0.85, 0.2],
        [-2.35,  1.15, 0.72, 1.4],
        [ 2.38, -1.20, 0.80, 2.3],
        [ 1.35, -1.35, 0.65, 3.8],
        [-1.30,  1.32, 0.58, 0.9],
      ];
      for (const [kx, kz, ks, kr] of kSpots) {
        const k = kelpTemplate.clone(true);
        k.position.set(kx, SUBSTRATE_H - 0.05, kz);
        k.scale.setScalar(ks);
        k.rotation.y = kr;
        k.userData.phase = kr;
        this.scene.add(k);
        this.kelpGroups.push(k);
      }
    }
    if (coralTemplate) {
      const cSpots = [
        [-2.10, -0.35, 0.78, 0.5],
        [ 2.15,  0.15, 0.72, 2.1],
        [ 0.85, -1.10, 0.62, 1.2],
      ];
      for (const [cx, cz, cs, cr] of cSpots) {
        const co = coralTemplate.clone(true);
        co.position.set(cx, SUBSTRATE_H - 0.04, cz);
        co.scale.setScalar(cs);
        co.rotation.y = cr;
        this.scene.add(co);
      }
    }

    // 5. AirStone & Mini Sea-Snail from airstone_snail.glb
    const airT = this.models.props.scene.getObjectByName("AirStone");
    if (airT) {
      const air = airT.clone(true);
      air.position.set(2.0, SUBSTRATE_H - 0.02, -0.75);
      air.rotation.y = -0.35;
      air.scale.setScalar(0.9);
      this.scene.add(air);
    }
    const snailT = this.models.props.scene.getObjectByName("Snail");
    if (snailT) {
      this.snailMesh = snailT.clone(true);
      this.snailMesh.position.set(0.4, SUBSTRATE_H + 0.02, 1.15);
      this.snailMesh.scale.setScalar(0.88);
      this.snailMesh.visible = false;
      this.snailMesh.userData.isSnail = true;
      this.snailMesh.traverse(o => { o.userData.isSnail = true; });
      this.scene.add(this.snailMesh);
    }
  }

  syncEpochProps() {
    const ep = this.sim.epoch;
    if (this.castleObj) {
      const towers = this.castleObj.getObjectByName("Castle_Towers");
      const spire = this.castleObj.getObjectByName("Castle_Spire");
      if (towers) towers.visible = ep >= 3;
      if (spire) spire.visible = ep >= 3;
    }
    this.shellHouses.forEach(sh => { sh.visible = ep >= 2; });
    if (this.chestObj) {
      this.chestObj.visible = ep >= 4;
    }
  }

  // ---------- CREATURE MESH SYNC ----------
  syncCreatures() {
    if (!this.models.sm || !this.models.larva) return;
    const aliveIds = new Set(this.sim.creatures.map(c => c.id));

    // Remove deleted
    for (const [id, entry] of this.creatureMeshes.entries()) {
      if (!aliveIds.has(id)) {
        this.scene.remove(entry.group);
        this.creatureMeshes.delete(id);
      }
    }

    // Add or upgrade stage
    for (const c of this.sim.creatures) {
      const existing = this.creatureMeshes.get(c.id);
      const wantLarva = c.stage === "Larve";
      if (!existing || existing.isLarva !== wantLarva) {
        if (existing) this.scene.remove(existing.group);
        const entry = this._buildCreatureMesh(c, wantLarva);
        this.creatureMeshes.set(c.id, entry);
        this.scene.add(entry.group);
      } else if (!wantLarva) {
        // Sync crown if newly elected royal!
        const crown = existing.group.getObjectByName("Acc_Crown");
        if (crown) crown.visible = c.accessory === "crown" || c.isRoyal;
      }
    }
  }

  _buildCreatureMesh(c, isLarva) {
    const group = new THREE.Group();
    const src = isLarva ? this.models.larva.scene : this.models.sm.scene;
    const model = src.clone(true);

    // Clone materials so each Sea-Monkey has its own inherited retro colors!
    const bodyCol = new THREE.Color(c.bodyColor);
    const crestCol = new THREE.Color(c.crestColor);
    model.traverse(o => {
      o.userData.creatureId = c.id;
      if (o.isMesh) {
        o.castShadow = true;
        if (o.material) {
          o.material = o.material.clone();
          if (o.material.name === "SM_Skin" || o.material.name === "Larva_Body") {
            o.material.color.copy(bodyCol);
          } else if (o.material.name === "SM_Crest" || o.material.name === "Larva_Fin") {
            o.material.color.copy(crestCol);
          }
        }
      }
    });

    if (!isLarva) {
      const accCrown = model.getObjectByName("Acc_Crown");
      const accBow = model.getObjectByName("Acc_Bow");
      const accStache = model.getObjectByName("Acc_Mustache");
      const accHair = model.getObjectByName("Acc_Hair");
      if (accCrown) accCrown.visible = c.accessory === "crown" || c.isRoyal;
      if (accBow) accBow.visible = c.accessory === "bow";
      if (accStache) accStache.visible = c.accessory === "mustache";
      if (accHair) accHair.visible = c.accessory === "hair" || c.accessory === "bow";
    }

    // Invisible slightly larger tap hitbox for effortless mobile tapping!
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 8, 6),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.userData.creatureId = c.id;
    group.add(hit);
    group.add(model);

    // Floating retro comic status icon sprite
    const iconSprite = new THREE.Sprite(this.iconMats.chat);
    iconSprite.scale.set(0.38, 0.38, 1);
    iconSprite.position.set(0, 0.62, 0);
    iconSprite.visible = false;
    group.add(iconSprite);

    const parts = {
      torso: model.getObjectByName("Torso"),
      head: model.getObjectByName("Head"),
      armL: model.getObjectByName("ArmL"),
      armR: model.getObjectByName("ArmR"),
      tail: model.getObjectByName("Tail"),
    };

    group.position.set(c.x, SUBSTRATE_H + c.y, c.z);
    return { group, model, parts, isLarva, iconSprite, lastIcon: null };
  }

  // ---------- VISUAL FX TRIGGERS ----------
  spawnPurifierSparkles() {
    const geo = new THREE.SphereGeometry(0.035, 6, 5);
    const mat = new THREE.MeshBasicMaterial({ color: 0xa6fff8 });
    for (let i = 0; i < 45; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set((Math.random() - 0.5) * 4.8, WATER_TOP - 0.25, (Math.random() - 0.5) * 2.8);
      m.userData = { vy: -0.6 - Math.random() * 0.6, life: 2.2 + Math.random() * 1.0 };
      this.scene.add(m);
      this.sparkleParticles.push(m);
    }
  }

  spawnEggDrop() {
    const geo = new THREE.SphereGeometry(0.048, 8, 6);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffde7a, emissive: 0xffaa2b, emissiveIntensity: 0.9 });
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set((Math.random() - 0.5) * 3.6, WATER_TOP - 0.25, (Math.random() - 0.5) * 2.2);
      m.userData = { vy: -0.45 - Math.random() * 0.35, life: 2.6 + Math.random() * 0.8 };
      this.scene.add(m);
      this.eggParticles.push(m);
    }
  }

  // ---------- CAMERA & 1:1 MACRO CONTROLS ----------
  enterMacro(creatureId = null) {
    if (creatureId != null) {
      this.followId = creatureId;
      this.targetDist = 1.08;
      this.targetPitch = 0.08;
    } else if (this.sim.creatures.length > 0) {
      this.followId = this.sim.creatures[0].id;
      this.targetDist = 1.15;
      this.targetPitch = 0.10;
    } else {
      this.followId = null;
      this.targetLookAt.set(0, 1.55, 0);
      this.targetDist = 2.0;
      this.targetPitch = 0.08;
    }
  }

  exitMacro() {
    this.followId = null;
    this.targetLookAt.set(0, 1.45, 0);
    this.targetDist = 12.6;
    this.targetPitch = 0.34;
  }

  _initControls() {
    const pointers = new Map();
    let lastPinchDist = 0;
    let downPos = null;
    let moved = false;

    const onDown = (e) => {
      if (e.target !== this.canvas) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        downPos = { x: e.clientX, y: e.clientY };
        moved = false;
      } else if (pointers.size === 2) {
        const pts = Array.from(pointers.values());
        lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        moved = true;
      }
    };

    const onMove = (e) => {
      if (!pointers.has(e.pointerId)) return;
      const prev = pointers.get(e.pointerId);
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers.size === 1) {
        if (downPos && Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 8) {
          moved = true;
        }
        this.targetYaw -= dx * 0.0068;
        this.targetPitch = clamp(this.targetPitch + dy * 0.0055, -0.18, 1.08);
      } else if (pointers.size === 2) {
        const pts = Array.from(pointers.values());
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lastPinchDist > 0) {
          const delta = lastPinchDist - d;
          this.targetDist = clamp(this.targetDist + delta * 0.022, 0.85, 15.5);
          if (this.targetDist > 4.8) this.followId = null;
        }
        lastPinchDist = d;
      }
    };

    const onUp = (e) => {
      if (pointers.size === 1 && !moved && e.target === this.canvas) {
        this._handleTap(e.clientX, e.clientY);
      }
      pointers.delete(e.pointerId);
      if (pointers.size < 2) lastPinchDist = 0;
    };

    this.canvas.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);

    this.canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.targetDist = clamp(this.targetDist + e.deltaY * 0.005, 0.85, 15.5);
      if (this.targetDist > 4.8) this.followId = null;
    }, { passive: false });
  }

  _handleTap(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);

    const targets = [];
    for (const entry of this.creatureMeshes.values()) targets.push(entry.group);
    if (this.snailMesh && this.snailMesh.visible) targets.push(this.snailMesh);

    const hits = ray.intersectObjects(targets, true);
    if (hits.length > 0) {
      let obj = hits[0].object;
      while (obj) {
        if (obj.userData.isSnail) {
          if (this.cb.onSelectSnail) this.cb.onSelectSnail();
          return;
        }
        if (obj.userData.creatureId != null) {
          const id = obj.userData.creatureId;
          this.enterMacro(id);
          if (this.cb.onSelectCreature) this.cb.onSelectCreature(id);
          return;
        }
        obj = obj.parent;
      }
    }
  }

  // ---------- FRAME UPDATE ----------
  update(dt) {
    this.time += dt;

    // 1. Dynamic Lighting (Day/Night + Lamp Mode + Crises!)
    const h = this.sim.hour;
    const isNight = h < 6 || h >= 21;
    const lampMult = this.sim.lampMode === 0 ? 0.35 : this.sim.lampMode === 1 ? 1.0 : 1.55;
    const dayMult = isNight ? 0.42 : 1.0;

    this.lampSpot.intensity = lerp(this.lampSpot.intensity, 38 * lampMult * dayMult, dt * 3);
    if (this.sim.lampMode === 2) {
      this.lampSpot.color.lerp(new THREE.Color(0xffb86b), dt * 3);
      this.lampBulbMat.emissiveIntensity = 3.2;
    } else if (this.sim.lampMode === 0 || isNight) {
      this.lampSpot.color.lerp(new THREE.Color(0x9bc4ff), dt * 3);
      this.lampBulbMat.emissiveIntensity = 0.7;
    } else {
      this.lampSpot.color.lerp(new THREE.Color(0xffdfb0), dt * 3);
      this.lampBulbMat.emissiveIntensity = 2.1;
    }

    // Water color reacts clearly to Algenblüte & Kältewelle!
    const wantWaterCol = this.sim.activeCrisis?.type === "algenbluete"
      ? new THREE.Color(0x3a9436)
      : this.sim.activeCrisis?.type === "kaeltewelle"
      ? new THREE.Color(0x3c8dd6)
      : new THREE.Color(0x2ec4b6);
    this.waterVolMat.color.lerp(wantWaterCol, dt * 2.5);
    this.waterVolMat.opacity = lerp(
      this.waterVolMat.opacity,
      this.sim.activeCrisis?.type === "algenbluete" ? 0.24 : 0.08,
      dt * 2.5
    );
    this.aquaLight.color.lerp(wantWaterCol, dt * 2.5);

    // 2. Caustics & Water Surface Ripples
    this.causticTex.offset.x = (this.time * 0.03) % 1;
    this.causticTex.offset.y = (this.time * 0.022) % 1;
    const wPos = this.waterSurfGeo.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const x = wPos.getX(i), z = wPos.getZ(i);
      wPos.setY(i, Math.sin(x * 2.1 + this.time * 2.0) * 0.02 + Math.cos(z * 2.4 + this.time * 1.7) * 0.018);
    }
    wPos.needsUpdate = true;

    // 3. Swaying Kelp & Opening Treasure Chest
    for (const k of this.kelpGroups) {
      k.rotation.z = Math.sin(this.time * 1.4 + k.userData.phase) * 0.065;
    }
    if (this.chestLid && this.chestObj && this.chestObj.visible) {
      this.chestLid.rotation.x = -0.55 - Math.sin(this.time * 1.5) * 0.12;
    }

    // 4. Bubbles & FX particles
    const bubbleSpdMult = this.sim.oxygen > 96 ? 1.7 : 1.0;
    for (const b of this.bubbles) {
      b.position.y += b.userData.speed * bubbleSpdMult * dt;
      b.position.x += Math.sin(this.time * 3 + b.userData.wobble) * 0.004;
      if (b.position.y > WATER_TOP - 0.05) {
        b.position.y = SUBSTRATE_H + 0.1;
        b.position.x = 2.0 + (Math.random() - 0.5) * 0.35;
        b.position.z = -0.75 + (Math.random() - 0.5) * 0.35;
      }
    }
    for (const list of [this.sparkleParticles, this.eggParticles]) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.position.y = Math.max(SUBSTRATE_H + 0.05, p.position.y + p.userData.vy * dt);
        p.userData.life -= dt;
        if (p.userData.life <= 0) {
          this.scene.remove(p);
          list.splice(i, 1);
        }
      }
    }

    // 5. Food pellets
    const activeFoodIds = new Set(this.sim.foodPellets.map(f => f.id));
    for (const [id, mesh] of this.foodMeshes.entries()) {
      if (!activeFoodIds.has(id)) {
        this.scene.remove(mesh);
        this.foodMeshes.delete(id);
      }
    }
    for (const f of this.sim.foodPellets) {
      let m = this.foodMeshes.get(f.id);
      if (!m) {
        m = new THREE.Mesh(
          new THREE.SphereGeometry(0.052, 8, 6),
          new THREE.MeshStandardMaterial({ color: 0xe6c35c, roughness: 0.4, emissive: 0x5c4408, emissiveIntensity: 0.35 })
        );
        this.scene.add(m);
        this.foodMeshes.set(f.id, m);
      }
      m.position.set(f.x, SUBSTRATE_H + f.y, f.z);
    }

    // 6. Mini Sea-Snail Visitor (visible during snail event OR permanently once tamed!)
    if (this.snailMesh) {
      const showSnail = this.sim.snailTamed || this.sim.activeCrisis?.type === "snail";
      this.snailMesh.visible = showSnail;
      if (showSnail) {
        const t = this.time * 0.14;
        this.snailMesh.position.x = Math.sin(t) * 1.9;
        this.snailMesh.position.z = 1.25 + Math.cos(t * 1.3) * 0.35;
        this.snailMesh.rotation.y = Math.cos(t) >= 0 ? Math.PI / 2 : -Math.PI / 2;
      }
    }

    // 7. Animate Sea-Monkeys!
    this.syncCreatures();
    for (const c of this.sim.creatures) {
      const entry = this.creatureMeshes.get(c.id);
      if (!entry) continue;

      const stageScale = c.stage === "Larve" ? 0.36 : c.stage === "Kind" ? 0.44 : c.stage === "Älteste/r" ? 0.66 : 0.58;
      entry.group.scale.setScalar(stageScale);
      const bob = Math.sin(this.time * 3.4 + c.phaseOffset) * 0.045;
      entry.group.position.set(c.x, SUBSTRATE_H + c.y + bob, c.z);
      entry.group.rotation.y = c.rotY;

      // Expressive articulated swimming animation!
      if (!entry.isLarva) {
        const spd = Math.hypot(c.vx, c.vz);
        const freq = 5.5 + spd * 6.0;
        const t = this.time * freq + c.phaseOffset;
        if (entry.parts.tail) entry.parts.tail.rotation.x = Math.sin(t) * 0.28;
        if (entry.parts.armL) entry.parts.armL.rotation.z = Math.sin(t * 0.9) * 0.38;
        if (entry.parts.armR) entry.parts.armR.rotation.z = -Math.sin(t * 0.9) * 0.38;
        if (entry.parts.head) entry.parts.head.rotation.z = Math.sin(t * 0.45) * 0.12;
        if (entry.parts.torso) entry.parts.torso.rotation.x = clamp(spd * 0.25, 0, 0.32);
      } else {
        entry.model.rotation.z = Math.sin(this.time * 9 + c.phaseOffset) * 0.2;
      }

      // Floating retro comic status icon
      if (c.bubbleIcon && this.iconMats[c.bubbleIcon]) {
        if (entry.lastIcon !== c.bubbleIcon) {
          entry.iconSprite.material = this.iconMats[c.bubbleIcon];
          entry.lastIcon = c.bubbleIcon;
        }
        entry.iconSprite.visible = true;
      } else {
        entry.iconSprite.visible = false;
      }
    }

    // 8. Smooth Camera & Seamless 1:1 Macro Dive!
    if (this.followId != null) {
      const targetC = this.sim.creatures.find(c => c.id === this.followId);
      if (targetC) {
        this.targetLookAt.set(targetC.x, SUBSTRATE_H + targetC.y + 0.12, targetC.z);
      } else {
        this.followId = null;
      }
    }

    const k = Math.min(1, dt * 6.5);
    this.camYaw = lerp(this.camYaw, this.targetYaw, k);
    this.camPitch = lerp(this.camPitch, this.targetPitch, k);
    this.camDist = lerp(this.camDist, this.targetDist, k);
    this.lookAt.lerp(this.targetLookAt, k);

    const cx = this.lookAt.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
    const cy = this.lookAt.y + Math.sin(this.camPitch) * this.camDist;
    const cz = this.lookAt.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
    this.camera.position.set(cx, Math.max(0.15, cy), cz);
    this.camera.lookAt(this.lookAt);

    // Seamless glass fade when entering 1:1 Macro Zoom so front glass NEVER blocks!
    const macroFactor = clamp((4.8 - this.camDist) / 2.6, 0, 1);
    const camDir = new THREE.Vector3().subVectors(this.camera.position, new THREE.Vector3(0, 1.5, 0)).normalize();
    for (const p of this.glassPanes) {
      const facingCam = camDir.dot(p.normal) > 0.15;
      const baseOp = 0.11;
      p.mat.opacity = facingCam ? baseOp * (1 - macroFactor) : baseOp * (1 - macroFactor * 0.5);
    }
    this.moteMat.opacity = 0.22 + macroFactor * 0.42;

    const nowMacro = this.camDist < 3.6;
    if (nowMacro !== this.isMacro) {
      this.isMacro = nowMacro;
      if (this.cb.onZoomState) this.cb.onZoomState(nowMacro, this.camDist);
    }

    this.renderer.render(this.scene, this.camera);
  }
}
