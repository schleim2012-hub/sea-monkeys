// Sea-Monkeys · 1979 (v0.2) — Terrarium-Grade 3D Diorama, PBR Terrain, Instanced Micro-Flora,
// Semi-Realistic Translucent Retro Sea-Monkeys, 4 Age Stages & Sinusoidal S-Curve Swimming

import * as THREE from "three";
import { GLTFLoader } from "../lib/GLTFLoader.js";
import { RoomEnvironment } from "../lib/RoomEnvironment.js";

const TANK_W = 6.0;
const TANK_H = 3.4;
const TANK_D = 3.8;
const SUBSTRATE_H = 0.56;
const WATER_TOP = 3.08;

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }

// ---------- PROCEDURAL STUDIO & WATER TEXTURES ----------
function makeWoodTexture(dark = false) {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 512;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 512, 512);
  if (dark) {
    grad.addColorStop(0, "#1c120b");
    grad.addColorStop(0.5, "#26180e");
    grad.addColorStop(1, "#160d07");
  } else {
    grad.addColorStop(0, "#352013");
    grad.addColorStop(0.5, "#4a2d1a");
    grad.addColorStop(1, "#2a180d");
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 180; i++) {
    const y = (i / 180) * 512;
    g.strokeStyle = i % 3 === 0 ? "rgba(12,6,2,0.30)" : "rgba(115,72,40,0.14)";
    g.lineWidth = 1 + (i % 3);
    g.beginPath();
    g.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) {
      g.lineTo(x, y + Math.sin(x * 0.015 + i * 0.22) * 4);
    }
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWoodPanelBackdropTexture() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#180f09";
  g.fillRect(0, 0, 512, 512);
  // Subtle vertical dark wood slats like Terrarium's cozy study wall
  const slats = 16;
  const sw = 512 / slats;
  for (let i = 0; i < slats; i++) {
    const x = i * sw;
    const gr = g.createLinearGradient(x, 0, x + sw, 0);
    gr.addColorStop(0, "#120a05");
    gr.addColorStop(0.15, "#23150c");
    gr.addColorStop(0.85, "#1d110a");
    gr.addColorStop(1, "#0e0704");
    g.fillStyle = gr;
    g.fillRect(x, 0, sw, 512);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBrassPlaqueTexture() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 512, 128);
  grad.addColorStop(0, "#b58d42");
  grad.addColorStop(0.35, "#ebd088");
  grad.addColorStop(0.65, "#c69f52");
  grad.addColorStop(1, "#956f2c");
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 128);

  g.strokeStyle = "rgba(255,255,255,0.09)";
  for (let y = 0; y < 128; y += 3) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke();
  }
  g.strokeStyle = "#5a3f15";
  g.lineWidth = 5;
  g.strokeRect(8, 8, 496, 112);
  for (const [rx, ry] of [[24, 64], [488, 64]]) {
    g.fillStyle = "#5a3f15";
    g.beginPath(); g.arc(rx, ry, 7, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#f4dfa4";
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

  // Top natural riverbed sand + moss tint
  g.fillStyle = "#b8a87e";
  g.fillRect(0, 0, 512, 42);

  // Dark rich soil strata (Terrarium signature cutaway!)
  g.fillStyle = "#3a2515";
  g.beginPath();
  g.moveTo(0, 32);
  for (let x = 0; x <= 512; x += 16) {
    g.lineTo(x, 32 + Math.sin(x * 0.03) * 7 + Math.cos(x * 0.07) * 4);
  }
  g.lineTo(512, 128); g.lineTo(0, 128); g.closePath();
  g.fill();

  // Wavy gravel/pebble drainage band
  g.fillStyle = "#6c5d4c";
  g.beginPath();
  g.moveTo(0, 68);
  for (let x = 0; x <= 512; x += 16) {
    g.lineTo(x, 68 + Math.cos(x * 0.025) * 6);
  }
  g.lineTo(512, 108);
  for (let x = 512; x >= 0; x -= 16) {
    g.lineTo(x, 108 + Math.sin(x * 0.03) * 5);
  }
  g.closePath();
  g.fill();

  // Deep bottom sediment
  g.fillStyle = "#1f150e";
  g.fillRect(0, 106, 512, 22);

  // Crisp speckled pebbles in drainage band
  for (let i = 0; i < 300; i++) {
    const px = Math.random() * 512;
    const py = 66 + Math.random() * 42;
    const r = 2 + Math.random() * 5.2;
    const shades = ["#c4b79e", "#8f816c", "#dcd0b8", "#504436", "#a8987e"];
    g.fillStyle = shades[i % shades.length];
    g.beginPath();
    g.ellipse(px, py, r * 1.25, r * 0.85, Math.random() * 3, 0, Math.PI * 2);
    g.fill();
  }
  // Fine organic sand/moss flecks at top
  for (let i = 0; i < 360; i++) {
    g.fillStyle = i % 3 === 0 ? "rgba(100,130,68,0.45)" : (i % 2 === 0 ? "rgba(235,222,190,0.4)" : "rgba(90,68,42,0.35)");
    g.fillRect(Math.random() * 512, Math.random() * 36, 2, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCausticsTexture() {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#000000";
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "rgba(175, 245, 235, 0.42)";
  g.lineWidth = 2.2;
  // Organic cellular caustic ribbons
  for (let i = 0; i < 28; i++) {
    const cx = (Math.sin(i * 12.7) * 0.5 + 0.5) * 256;
    const cy = (Math.cos(i * 7.3) * 0.5 + 0.5) * 256;
    const rx = 20 + (i % 5) * 10;
    const ry = 16 + ((i * 3) % 5) * 9;
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, i * 0.4, 0, Math.PI * 2);
    g.stroke();
  }
  g.filter = "blur(3px)";
  g.drawImage(c, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 1.8);
  return tex;
}

function makeSubtleSparkleTexture(type) {
  const c = document.createElement("canvas");
  c.width = 96; c.height = 96;
  const g = c.getContext("2d");
  g.clearRect(0, 0, 96, 96);

  // Soft glowing golden-cream halo (refined & subtle, NOT chunky comic block!)
  const grad = g.createRadialGradient(48, 48, 4, 48, 48, 40);
  if (type === "heart") {
    grad.addColorStop(0, "rgba(255, 165, 175, 0.92)");
    grad.addColorStop(0.55, "rgba(255, 120, 140, 0.35)");
    grad.addColorStop(1, "rgba(255, 120, 140, 0)");
  } else if (type === "pearl") {
    grad.addColorStop(0, "rgba(255, 248, 215, 0.95)");
    grad.addColorStop(0.55, "rgba(235, 200, 115, 0.35)");
    grad.addColorStop(1, "rgba(235, 200, 115, 0)");
  } else if (type === "storm") {
    grad.addColorStop(0, "rgba(255, 155, 95, 0.92)");
    grad.addColorStop(0.6, "rgba(220, 85, 55, 0.30)");
    grad.addColorStop(1, "rgba(220, 85, 55, 0)");
  } else {
    grad.addColorStop(0, "rgba(220, 250, 245, 0.85)");
    grad.addColorStop(0.55, "rgba(140, 225, 215, 0.25)");
    grad.addColorStop(1, "rgba(140, 225, 215, 0)");
  }
  g.fillStyle = grad;
  g.beginPath();
  g.arc(48, 48, 40, 0, Math.PI * 2);
  g.fill();

  const map = { heart: "♥", music: "♪", chat: "✦", pearl: "◉", storm: "⚡", zzz: "z", food: "✦" };
  g.font = "bold 30px Georgia, serif";
  g.fillStyle = "#fff9ec";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(map[type] || "✦", 48, 49);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class AquariumScene {
  constructor(canvas, sim, callbacks = {}) {
    this.canvas = canvas;
    this.sim = sim;
    this.cb = callbacks;

    this.models = {};
    this.creatureMeshes = new Map();
    this.foodMeshes = new Map();
    this.bubbles = [];
    this.sparkleParticles = [];
    this.eggParticles = [];
    this.kelpObjects = [];
    this.glassPanes = [];

    // Camera Orbit & Seamless 1:1 Macro State
    this.camYaw = 0.08;
    this.camPitch = 0.30;
    this.camDist = 11.4;
    this.targetYaw = 0.08;
    this.targetPitch = 0.30;
    this.targetDist = 11.4;
    this.lookAt = new THREE.Vector3(0, 1.48, 0);
    this.targetLookAt = new THREE.Vector3(0, 1.48, 0);
    this.followId = null;
    this.isMacro = false;

    this.time = 0;
    this.ready = false;
    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();

    this.iconMats = {};
    for (const k of ["heart", "music", "chat", "pearl", "storm", "zzz", "food"]) {
      this.iconMats[k] = new THREE.SpriteMaterial({
        map: makeSubtleSparkleTexture(k),
        transparent: true,
        depthWrite: false,
        opacity: 0.88,
      });
    }

    this._initRenderer();
    this._initLighting();
    this._buildDeskAndTank();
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
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96; // Rich, crisp Terrarium miniature contrast!
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x130c07);
    this.scene.fog = new THREE.FogExp2(0x130c07, 0.022);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.36;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.06, 65);
    window.addEventListener("resize", () => this.onResize());
  }

  resize() { this.onResize(); }
  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  _initLighting() {
    // Rich balanced lighting: warm sunlit desk lamp + cool aquatic turquoise fill
    this.hemiLight = new THREE.HemisphereLight(0x9ed6cf, 0x261b10, 0.48);
    this.scene.add(this.hemiLight);

    // Main warm golden desk lamp key light casting crisp soft shadows into the diorama
    this.lampLight = new THREE.SpotLight(0xffd796, 38, 24, Math.PI * 0.40, 0.52, 1.40);
    this.lampLight.position.set(-2.3, 6.2, 2.2);
    this.lampLight.target.position.set(0, 0.9, 0);
    this.lampLight.castShadow = true;
    this.lampLight.shadow.mapSize.set(1024, 1024);
    this.lampLight.shadow.camera.near = 1.5;
    this.lampLight.shadow.camera.far = 16;
    this.lampLight.shadow.bias = -0.0005;
    this.scene.add(this.lampLight);
    this.scene.add(this.lampLight.target);

    // Crisp front-top aquarium fill light so every creature & stone texture pops cleanly
    this.fillLight = new THREE.DirectionalLight(0xdaf0eb, 0.46);
    this.fillLight.position.set(2.4, 4.8, 4.6);
    this.scene.add(this.fillLight);

    // Back-top turquoise underwater rim light (makes translucent Sea-Monkey fins glow!)
    this.rimLight = new THREE.DirectionalLight(0x52bfb8, 0.58);
    this.rimLight.position.set(0.5, 4.2, -4.5);
    this.scene.add(this.rimLight);

    // Subtle warm interior hearth glow near the sunken stone castle
    this.castleGlow = new THREE.PointLight(0xffb85c, 0.9, 4.5);
    this.castleGlow.position.set(0, 1.45, -0.55);
    this.scene.add(this.castleGlow);
  }

  _buildDeskAndTank() {
    const woodTex = makeWoodTexture(false);
    const darkWoodTex = makeWoodTexture(true);
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xcba14f,
      metalness: 0.84,
      roughness: 0.28,
    });

    // Cozy dark vertical wood-paneled backdrop behind the tank (Terrarium study atmosphere!)
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 22),
      new THREE.MeshStandardMaterial({
        map: makeWoodPanelBackdropTexture(),
        roughness: 0.88,
        metalness: 0.04,
      })
    );
    wall.position.set(0, 5.2, -7.2);
    this.scene.add(wall);

    // Dark walnut study desk
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(28, 0.6, 18),
      new THREE.MeshStandardMaterial({ map: darkWoodTex, roughness: 0.72, metalness: 0.05 })
    );
    desk.position.set(0, -0.68, 0);
    desk.receiveShadow = true;
    this.scene.add(desk);

    // Beveled wooden diorama plinth (Terrarium signature!)
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(TANK_W + 0.56, 0.42, TANK_D + 0.56),
      new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.50, metalness: 0.08 })
    );
    plinth.position.set(0, -0.21, 0);
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    this.scene.add(plinth);

    // Engraved brass plaque on front of plinth
    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.24, 0.04),
      new THREE.MeshStandardMaterial({
        map: makeBrassPlaqueTexture(),
        metalness: 0.76,
        roughness: 0.30,
      })
    );
    plaque.position.set(0, -0.20, (TANK_D + 0.56) * 0.5 + 0.012);
    this.scene.add(plaque);

    // Vintage banker's desk lamp on left side
    const lampGrp = new THREE.Group();
    lampGrp.position.set(-4.25, -0.38, -0.45);
    const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.56, 0.14, 24), brassMat);
    lBase.position.y = 0.07;
    lampGrp.add(lBase);
    const lStem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 4.7, 14), brassMat);
    lStem.position.set(0.18, 2.4, 0.08);
    lStem.rotation.z = -0.07;
    lampGrp.add(lStem);
    const lArm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.55, 12), brassMat);
    lArm.position.set(0.95, 4.65, 0.28);
    lArm.rotation.z = -1.25;
    lampGrp.add(lArm);
    const shadeMat = new THREE.MeshStandardMaterial({
      color: 0x1a5c3c, roughness: 0.25, metalness: 0.18, side: THREE.DoubleSide
    });
    const lShade = new THREE.Mesh(new THREE.ConeGeometry(0.84, 0.62, 24, 1, true), shadeMat);
    lShade.position.set(1.62, 4.46, 0.42);
    lShade.rotation.z = -0.42;
    lampGrp.add(lShade);
    this.lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfff3cc });
    const lBulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), this.lampBulbMat);
    lBulb.position.set(1.56, 4.30, 0.42);
    lampGrp.add(lBulb);
    this.scene.add(lampGrp);

    // Layered cross-section substrate block visible through all 4 glass walls!
    const subTex = makeSubstrateCrossSectionTexture();
    const sideSubMat = new THREE.MeshStandardMaterial({ map: subTex, roughness: 0.90 });
    const topDarkMat = new THREE.MeshStandardMaterial({ color: 0x4a3d2b, roughness: 0.92 });
    const substrateBox = new THREE.Mesh(
      new THREE.BoxGeometry(TANK_W - 0.08, SUBSTRATE_H, TANK_D - 0.08),
      [sideSubMat, sideSubMat, topDarkMat, sideSubMat, sideSubMat, sideSubMat]
    );
    substrateBox.position.set(0, SUBSTRATE_H * 0.5, 0);
    substrateBox.receiveShadow = true;
    this.scene.add(substrateBox);

    // Animated underwater caustics overlay plane just above the sand clearing
    this.causticsTex = makeCausticsTexture();
    const causticsPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(TANK_W - 0.22, TANK_D - 0.22),
      new THREE.MeshBasicMaterial({
        map: this.causticsTex,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    causticsPlane.rotation.x = -Math.PI / 2;
    causticsPlane.position.set(0, SUBSTRATE_H + 0.055, 0);
    this.scene.add(causticsPlane);

    // Subtle translucent aquatic water volume (clear enough to read every micro-detail!)
    this.waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x3ea8a6,
      transparent: true,
      opacity: 0.075,
      roughness: 0.08,
      depthWrite: false,
      side: THREE.BackSide,
    });
    const waterBox = new THREE.Mesh(
      new THREE.BoxGeometry(TANK_W - 0.10, WATER_TOP - SUBSTRATE_H, TANK_D - 0.10),
      this.waterMat
    );
    waterBox.position.set(0, SUBSTRATE_H + (WATER_TOP - SUBSTRATE_H) * 0.5, 0);
    this.scene.add(waterBox);

    // Shimmering water surface meniscus
    this.waterSurfaceGeo = new THREE.PlaneGeometry(TANK_W - 0.10, TANK_D - 0.10, 28, 18);
    this.waterSurfaceGeo.rotateX(-Math.PI / 2);
    this.waterSurfaceMat = new THREE.MeshPhysicalMaterial({
      color: 0x7ae2dc,
      transparent: true,
      opacity: 0.26,
      roughness: 0.07,
      metalness: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.waterSurface = new THREE.Mesh(this.waterSurfaceGeo, this.waterSurfaceMat);
    this.waterSurface.position.set(0, WATER_TOP, 0);
    this.scene.add(this.waterSurface);

    // Soft underwater volumetric sunbeam shafts from the desk lamp
    this.godRays = new THREE.Group();
    const rayMat = new THREE.MeshBasicMaterial({
      color: 0xffeec2,
      transparent: true,
      opacity: 0.018,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    for (let i = 0; i < 3; i++) {
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.95 + i * 0.28, 2.8, 12, 1, true), rayMat);
      ray.position.set(-0.9 + i * 0.95, 1.88, -0.15 + (i % 2) * 0.35);
      ray.rotation.z = -0.22;
      this.godRays.add(ray);
    }
    this.scene.add(this.godRays);

    // Thick glass walls with signature Terrarium glowing turquoise edges!
    const edgeMat = new THREE.MeshBasicMaterial({
      color: 0x4fd4c6,
      transparent: true,
      opacity: 0.72,
    });
    const hw = TANK_W * 0.5;
    const hd = TANK_D * 0.5;
    const paneDefs = [
      { w: TANK_W, h: TANK_H, pos: [0, TANK_H * 0.5,  hd], rotY: 0, normal: new THREE.Vector3(0, 0, 1) },
      { w: TANK_W, h: TANK_H, pos: [0, TANK_H * 0.5, -hd], rotY: Math.PI, normal: new THREE.Vector3(0, 0, -1) },
      { w: TANK_D, h: TANK_H, pos: [-hw, TANK_H * 0.5, 0], rotY: -Math.PI * 0.5, normal: new THREE.Vector3(-1, 0, 0) },
      { w: TANK_D, h: TANK_H, pos: [ hw, TANK_H * 0.5, 0], rotY:  Math.PI * 0.5, normal: new THREE.Vector3(1, 0, 0) },
    ];
    for (const def of paneDefs) {
      const gMat = new THREE.MeshPhysicalMaterial({
        color: 0xbaf5ee,
        transparent: true,
        opacity: 0.08,
        roughness: 0.05,
        metalness: 0.08,
        depthWrite: false,
      });
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(def.w, def.h), gMat);
      pane.position.set(...def.pos);
      pane.rotation.y = def.rotY;
      this.scene.add(pane);
      this.glassPanes.push({ mesh: pane, mat: gMat, normal: def.normal });
    }

    // Crisp turquoise glass thickness bevel strips along top, bottom & corners
    const addEdge = (sx, sy, sz, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), edgeMat);
      m.position.set(x, y, z);
      this.scene.add(m);
    };
    const t = 0.048;
    addEdge(TANK_W + t, t, t, 0, TANK_H, hd);
    addEdge(TANK_W + t, t, t, 0, TANK_H, -hd);
    addEdge(t, t, TANK_D + t, -hw, TANK_H, 0);
    addEdge(t, t, TANK_D + t,  hw, TANK_H, 0);
    addEdge(TANK_W + t, t, t, 0, 0.02, hd);
    addEdge(TANK_W + t, t, t, 0, 0.02, -hd);
    addEdge(t, t, TANK_D + t, -hw, 0.02, 0);
    addEdge(t, t, TANK_D + t,  hw, 0.02, 0);
    for (const cx of [-hw, hw]) {
      for (const cz of [-hd, hd]) {
        addEdge(t, TANK_H, t, cx, TANK_H * 0.5, cz);
        // Brass corner brackets
        const topBr = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.16), brassMat);
        topBr.position.set(cx, TANK_H, cz);
        this.scene.add(topBr);
        const botBr = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.16), brassMat);
        botBr.position.set(cx, 0.04, cz);
        this.scene.add(botBr);
      }
    }

    // Rising glossy air bubbles from right-side river-stone bubbler
    const bGeo = new THREE.SphereGeometry(0.036, 8, 7);
    const bMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6ffff,
      transparent: true,
      opacity: 0.62,
      roughness: 0.05,
    });
    for (let i = 0; i < 40; i++) {
      const b = new THREE.Mesh(bGeo, bMat);
      b.userData = {
        baseX: 1.80 + (Math.random() - 0.5) * 0.24,
        baseZ: -0.62 + (Math.random() - 0.5) * 0.24,
        speed: 0.45 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        scale: 0.45 + Math.random() * 1.15,
      };
      b.position.set(b.userData.baseX, SUBSTRATE_H + Math.random() * 2.2, b.userData.baseZ);
      b.scale.setScalar(b.userData.scale);
      this.scene.add(b);
      this.bubbles.push(b);
    }

    // Delicate floating underwater micro-plankton specks
    const moteCount = 130;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * (TANK_W - 0.6);
      motePos[i * 3 + 1] = SUBSTRATE_H + 0.18 + Math.random() * 2.25;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * (TANK_D - 0.6);
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
    this.moteMat = new THREE.PointsMaterial({
      color: 0xfff5d6,
      size: 0.028,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.motes = new THREE.Points(moteGeo, this.moteMat);
    this.scene.add(this.motes);

    // Dense Instanced Terrarium Micro-Flora (pebbles + moss tufts + miniature grass blades!)
    this._buildInstancedMicroDiorama();
  }

  _buildInstancedMicroDiorama() {
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    // 1. 380 fine tactile river pebbles across the sculpted riverbed
    const pebbleGeo = new THREE.DodecahedronGeometry(0.028, 0);
    const pebbleMat = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.02 });
    const pebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, 380);
    pebbles.receiveShadow = true;
    const pebbleShades = [0x827560, 0x5c5243, 0x9c8e78, 0x453e33, 0x706452, 0x4e593a];
    for (let i = 0; i < 380; i++) {
      const x = (Math.random() - 0.5) * 5.4;
      const z = (Math.random() - 0.5) * 3.3;
      const backLift = Math.max(0, (-z + 0.3) / 2.2) ** 1.6 * 0.30;
      dummy.position.set(x, SUBSTRATE_H + 0.015 + backLift * 0.72, z);
      dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      const s = 0.45 + Math.random() * 1.15;
      dummy.scale.set(s * 1.25, s * 0.52, s * 0.95);
      dummy.updateMatrix();
      pebbles.setMatrixAt(i, dummy.matrix);
      col.setHex(pebbleShades[i % pebbleShades.length]);
      pebbles.setColorAt(i, col);
    }
    pebbles.instanceMatrix.needsUpdate = true;
    pebbles.instanceColor.needsUpdate = true;
    this.scene.add(pebbles);

    // 2. 680 fine organic miniature moss micro-tufts (clustered organically like Terrarium!)
    const mossGeo = new THREE.DodecahedronGeometry(0.024, 1);
    const mossMat = new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0.0 });
    const mossMesh = new THREE.InstancedMesh(mossGeo, mossMat, 680);
    mossMesh.receiveShadow = true;
    const mossShades = [0x2c4a1f, 0x395c26, 0x476b2d, 0x223b18, 0x527532, 0x304d24];
    // Cluster around 24 natural moss patches so the sand clearing breathes naturally!
    const patches = [];
    for (let p = 0; p < 24; p++) {
      patches.push([(Math.random() - 0.5) * 4.9, (Math.random() - 0.5) * 2.9]);
    }
    for (let i = 0; i < 680; i++) {
      const [px, pz] = patches[i % patches.length];
      const x = clamp(px + (Math.random() - 0.5) * 0.65, -2.65, 2.65);
      const z = clamp(pz + (Math.random() - 0.5) * 0.55, -1.55, 1.55);
      const backLift = Math.max(0, (-z + 0.3) / 2.2) ** 1.6 * 0.32;
      dummy.position.set(x, SUBSTRATE_H + 0.015 + backLift * 0.78, z);
      dummy.rotation.set(Math.random(), Math.random() * Math.PI * 2, Math.random());
      const s = 0.55 + Math.random() * 1.15;
      dummy.scale.set(s * 1.15, s * 0.65, s * 1.05);
      dummy.updateMatrix();
      mossMesh.setMatrixAt(i, dummy.matrix);
      col.setHex(mossShades[i % mossShades.length]);
      mossMesh.setColorAt(i, col);
    }
    mossMesh.instanceMatrix.needsUpdate = true;
    mossMesh.instanceColor.needsUpdate = true;
    this.scene.add(mossMesh);

    // 3. 340 ultra-delicate slender miniature aquatic grass blades clustered near rocks & banks
    const sprigGeo = new THREE.ConeGeometry(0.008, 0.16, 4);
    sprigGeo.translate(0, 0.08, 0);
    const sprigMat = new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0.0 });
    const sprigs = new THREE.InstancedMesh(sprigGeo, sprigMat, 340);
    const sprigShades = [0x295424, 0x36662c, 0x204521, 0x457533, 0x2b5930];
    for (let i = 0; i < 340; i++) {
      // Cluster near side cliffs, boulders, and back banks — keep center valley crisp!
      const side = Math.random() < 0.5 ? -1 : 1;
      const x = (i % 4 === 0) ? (Math.random() - 0.5) * 4.8 : side * (1.05 + Math.random() * 1.55);
      const z = (i % 3 === 0) ? (-0.25 - Math.random() * 1.30) : ((Math.random() - 0.5) * 2.9);
      const backLift = Math.max(0, (-z + 0.3) / 2.2) ** 1.6 * 0.32;
      dummy.position.set(clamp(x, -2.65, 2.65), SUBSTRATE_H + 0.015 + backLift * 0.80, z);
      dummy.rotation.set((Math.random() - 0.5) * 0.55, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.55);
      const s = 0.60 + Math.random() * 1.25;
      dummy.scale.set(s, s * (0.75 + Math.random() * 0.85), s);
      dummy.updateMatrix();
      sprigs.setMatrixAt(i, dummy.matrix);
      col.setHex(sprigShades[i % sprigShades.length]);
      sprigs.setColorAt(i, col);
    }
    sprigs.instanceMatrix.needsUpdate = true;
    sprigs.instanceColor.needsUpdate = true;
    this.scene.add(sprigs);
  }

  async loadAssets() { return this.loadModels(); }
  async loadModels() {
    const loader = new GLTFLoader();
    const loadOne = (url) => new Promise((res, rej) => loader.load(url, res, undefined, rej));
    const [terrain, sm, larva, castle, shell, chest, foliage, airSnail] = await Promise.all([
      loadOne("assets/models/terrain.glb"),
      loadOne("assets/models/seamonkey.glb"),
      loadOne("assets/models/larva.glb"),
      loadOne("assets/models/castle.glb"),
      loadOne("assets/models/shell_house.glb"),
      loadOne("assets/models/chest.glb"),
      loadOne("assets/models/foliage.glb"),
      loadOne("assets/models/airstone_snail.glb"),
    ]);

    this.models = { terrain, sm, larva, castle, shell, chest, foliage, airSnail };
    this._placeStaticProps();
    this.syncEpochVisuals();
    this.syncCreatures();
    this.ready = true;
  }

  _placeStaticProps() {
    // 1. Sculpted Terrarium Terrain & Craggy Mossy Cliffs!
    this.terrainObj = this.models.terrain.scene.clone(true);
    this.terrainObj.position.set(0, SUBSTRATE_H, 0);
    this.terrainObj.traverse(o => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    this.scene.add(this.terrainObj);

    // 2. Weathered Miniature Stone Castle nestled in central-back valley!
    this.castleObj = this.models.castle.scene.clone(true);
    this.castleObj.position.set(0.0, SUBSTRATE_H + 0.14, -0.78);
    this.castleObj.scale.setScalar(0.95);
    this.castleObj.traverse(o => {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    });
    this.scene.add(this.castleObj);

    // 3. Pearlescent Nautilus Shell Houses (Epoch II+)
    this.shellHouses = [];
    const shellPositions = [
      { pos: [-1.55, SUBSTRATE_H + 0.06, 0.42], rotY:  0.55, scale: 0.92 },
      { pos: [ 1.52, SUBSTRATE_H + 0.06, 0.55], rotY: -0.68, scale: 0.88 },
    ];
    for (const sp of shellPositions) {
      const sh = this.models.shell.scene.clone(true);
      sh.position.set(...sp.pos);
      sh.rotation.y = sp.rotY;
      sh.scale.setScalar(sp.scale);
      sh.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      this.scene.add(sh);
      this.shellHouses.push(sh);
    }

    // 4. Weathered Oak Treasure Chest (Epoch IV)
    this.chestObj = this.models.chest.scene.clone(true);
    this.chestObj.position.set(0.92, SUBSTRATE_H + 0.04, 0.88);
    this.chestObj.rotation.y = -0.55;
    this.chestObj.scale.setScalar(0.92);
    this.chestObj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.scene.add(this.chestObj);

    // 5. Lush Swaying Underwater Kelp & Coral Clusters framing the cliffs
    const kelpProto = this.models.foliage.scene.getObjectByName("Kelp_Cluster");
    const coralProto = this.models.foliage.scene.getObjectByName("Coral_Cluster");
    const kelpSpots = [
      [-2.30, -0.35, 1.15, 0.2],
      [-1.75, -0.95, 1.25, 1.1],
      [-1.12, -1.15, 1.00, 2.0],
      [ 1.15, -1.12, 1.05, 0.8],
      [ 2.28, -0.25, 1.12, 1.9],
      [-2.42,  0.85, 0.82, 2.6],
      [ 2.38,  0.82, 0.86, 0.4],
    ];
    for (const [x, z, sc, ry] of kelpSpots) {
      if (!kelpProto) break;
      const k = kelpProto.clone(true);
      const lift = Math.max(0, (-z + 0.3) / 2.2) ** 1.6 * 0.26;
      k.position.set(x, SUBSTRATE_H + lift, z);
      k.scale.setScalar(sc);
      k.rotation.y = ry;
      k.userData.phase = Math.random() * Math.PI * 2;
      k.traverse(o => { if (o.isMesh) o.castShadow = true; });
      this.scene.add(k);
      this.kelpObjects.push(k);
    }

    const coralSpots = [
      [-1.18, 0.92, 0.92],
      [ 1.35, 0.98, 0.88],
      [-0.65, 1.18, 0.72],
      [ 0.65, -0.38, 0.82],
    ];
    for (const [x, z, sc] of coralSpots) {
      if (!coralProto) break;
      const cr = coralProto.clone(true);
      cr.position.set(x, SUBSTRATE_H + 0.03, z);
      cr.scale.setScalar(sc);
      cr.rotation.y = Math.random() * Math.PI * 2;
      this.scene.add(cr);
    }

    // 6. Porous River-Stone Bubbler & Miniature Pond Snail
    const airProto = this.models.airSnail.scene.getObjectByName("Airstone");
    if (airProto) {
      const air = airProto.clone(true);
      air.position.set(1.80, SUBSTRATE_H + 0.05, -0.62);
      this.scene.add(air);
    }
    const snailProto = this.models.airSnail.scene.getObjectByName("Snail");
    if (snailProto) {
      this.snailObj = snailProto.clone(true);
      this.snailObj.position.set(-1.1, SUBSTRATE_H + 0.04, 1.12);
      this.snailObj.scale.setScalar(1.15);
      this.snailObj.visible = false;
      this.snailObj.traverse(o => {
        o.userData.isSnail = true;
        if (o.isMesh) o.castShadow = true;
      });
      this.scene.add(this.snailObj);
    }
  }

  syncEpochProps() { this.syncEpochVisuals(); }
  syncEpochVisuals() {
    if (!this.castleObj) return;
    const ep = this.sim.epoch;
    const towers = this.castleObj.getObjectByName("Castle_Towers");
    const spire = this.castleObj.getObjectByName("Castle_Spire");
    const lanterns = this.castleObj.getObjectByName("Castle_Lanterns");
    if (towers) towers.visible = ep >= 2;
    if (spire) spire.visible = ep >= 3;
    if (lanterns) lanterns.visible = ep >= 4;

    if (this.shellHouses) {
      this.shellHouses.forEach(sh => { sh.visible = ep >= 2; });
    }
    if (this.chestObj) {
      this.chestObj.visible = ep >= 4;
    }
  }

  // ---------- CREATURE MESH MANAGEMENT & 4 UNMISTAKABLE AGE STAGES ----------
  syncCreatures() {
    if (!this.models.sm || !this.models.larva) return;

    const aliveIds = new Set(this.sim.creatures.map(c => c.id));
    for (const [id, entry] of this.creatureMeshes.entries()) {
      if (!aliveIds.has(id)) {
        this.scene.remove(entry.group);
        this.creatureMeshes.delete(id);
      }
    }

    for (const c of this.sim.creatures) {
      const existing = this.creatureMeshes.get(c.id);
      const wantLarva = c.stage === "Larve";
      if (!existing || existing.isLarva !== wantLarva || existing.stage !== c.stage) {
        if (existing) this.scene.remove(existing.group);
        const entry = this._buildCreatureMesh(c, wantLarva);
        this.creatureMeshes.set(c.id, entry);
        this.scene.add(entry.group);
      } else if (!wantLarva) {
        const crown = existing.group.getObjectByName("Acc_Crown");
        if (crown) crown.visible = (c.stage === "Erwachsen" || c.stage === "Älteste/r") && (c.accessory === "crown" || c.isRoyal);
      }
    }
  }

  _buildCreatureMesh(c, isLarva) {
    const group = new THREE.Group();
    const src = isLarva ? this.models.larva.scene : this.models.sm.scene;
    const model = src.clone(true);

    const isChild = c.stage === "Kind";
    const isElder = c.stage === "Älteste/r";

    // Age-specific warm translucent skin & fin colors!
    const bodyCol = new THREE.Color(c.bodyColor);
    const crestCol = new THREE.Color(c.crestColor);
    const edgeCol = new THREE.Color(c.crestColor).lerp(new THREE.Color(0xffe0a8), 0.35);

    if (isChild) {
      // Lighter, more delicate pearlescent juvenile skin!
      bodyCol.lerp(new THREE.Color(0xfff1dc), 0.34);
      crestCol.lerp(new THREE.Color(0xffe5c8), 0.25);
    } else if (isElder) {
      // Deeper antique-amber elder patina + unmistakable SILVERY-WHITE fin edges!
      bodyCol.lerp(new THREE.Color(0x9e6a34), 0.28);
      crestCol.lerp(new THREE.Color(0xc8d4e0), 0.38);
      edgeCol.setHex(0xedf4fc); // luminous platinum-silver fin edge!
    }

    // Upgrade to semi-realistic translucent MeshPhysicalMaterial!
    model.traverse(o => {
      o.userData.creatureId = c.id;
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = false;
        if (o.material) {
          const mName = o.material.name;
          if (mName === "SM_Skin" || mName === "Larva_Body") {
            const pMat = new THREE.MeshPhysicalMaterial({
              color: bodyCol,
              map: o.material.map || null,
              normalMap: o.material.normalMap || null,
              roughness: isLarva ? 0.18 : 0.30,
              metalness: 0.02,
              sheen: 0.55,
              sheenColor: new THREE.Color(isElder ? 0xdbe6f2 : 0xffe4bd),
              sheenRoughness: 0.45,
              transparent: isLarva || isChild,
              opacity: isLarva ? 0.78 : (isChild ? 0.93 : 1.0),
              emissive: bodyCol,
              emissiveIntensity: isLarva ? 0.22 : 0.07,
            });
            o.material = pMat;
          } else if (mName === "SM_Fin" || mName === "Larva_Fin") {
            o.material = new THREE.MeshPhysicalMaterial({
              color: crestCol,
              roughness: 0.20,
              metalness: 0.05,
              iridescence: 0.45,
              transparent: true,
              opacity: isLarva ? 0.68 : 0.84,
              side: THREE.DoubleSide,
              emissive: crestCol,
              emissiveIntensity: 0.09,
            });
          } else if (mName === "SM_FinEdge") {
            o.material = new THREE.MeshPhysicalMaterial({
              color: edgeCol,
              roughness: 0.18,
              metalness: isElder ? 0.25 : 0.05,
              iridescence: 0.6,
              transparent: true,
              opacity: isElder ? 0.95 : 0.86,
              side: THREE.DoubleSide,
              emissive: edgeCol,
              emissiveIntensity: isElder ? 0.22 : 0.08,
            });
          } else {
            o.material = o.material.clone();
          }
        }
      }
    });

    const parts = {
      upperTorso: model.getObjectByName("UpperTorso"),
      head: model.getObjectByName("Head"),
      armL: model.getObjectByName("ArmL"),
      armR: model.getObjectByName("ArmR"),
      midTorso: model.getObjectByName("MidTorso"),
      tail1: model.getObjectByName("Tail1"),
      tail2: model.getObjectByName("Tail2"),
      tail3: model.getObjectByName("Tail3"),
      dorsalUpper: model.getObjectByName("DorsalFin_Upper"),
      dorsalMid: model.getObjectByName("DorsalFin_Mid"),
    };

    if (!isLarva) {
      const accCrown = model.getObjectByName("Acc_Crown");
      const accBow = model.getObjectByName("Acc_Bow");
      const accStache = model.getObjectByName("Acc_Mustache");
      const accHair = model.getObjectByName("Acc_Hair");
      const accChildTuft = model.getObjectByName("Acc_ChildTuft");
      const accElder = model.getObjectByName("Acc_Elder");

      // Clear visual age-stage accessories!
      if (accChildTuft) accChildTuft.visible = isChild;
      if (accElder) accElder.visible = isElder;
      if (accCrown) accCrown.visible = !isChild && (c.accessory === "crown" || c.isRoyal);
      if (accBow) accBow.visible = !isChild && !isElder && c.accessory === "bow";
      if (accStache) accStache.visible = !isChild && !isElder && c.accessory === "mustache";
      if (accHair) accHair.visible = !isChild && (c.accessory === "hair" || c.accessory === "bow");

      // Juvenile vs Elder anatomical proportions!
      if (isChild && parts.head) {
        parts.head.scale.setScalar(1.16); // Adorable big-headed juvenile look!
      } else if (isElder && parts.tail3) {
        parts.tail3.scale.set(1.0, 1.18, 1.28); // Long stately flowing veil-like elder tail!
      }
    }

    // Effortless mobile tap hitbox
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 8, 6),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.userData.creatureId = c.id;
    group.add(hit);
    group.add(model);

    // Subtle refined status sparkle (smaller & cleaner than v0.1!)
    const iconSprite = new THREE.Sprite(this.iconMats.chat);
    iconSprite.scale.set(0.24, 0.24, 1);
    iconSprite.position.set(0, 0.44, 0);
    iconSprite.visible = false;
    group.add(iconSprite);

    group.position.set(c.x, SUBSTRATE_H + c.y, c.z);
    return { group, model, parts, isLarva, stage: c.stage, iconSprite, lastIcon: null };
  }

  // ---------- VISUAL FX ----------
  spawnPurifierSparkles() {
    const geo = new THREE.SphereGeometry(0.012, 6, 5);
    const mat = new THREE.MeshBasicMaterial({ color: 0x9efcf4 });
    for (let i = 0; i < 45; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set((Math.random() - 0.5) * 4.6, WATER_TOP - 0.22, (Math.random() - 0.5) * 2.6);
      m.userData = { vy: -0.55 - Math.random() * 0.55, life: 1.1 + Math.random() * 0.4 };
      this.scene.add(m);
      this.sparkleParticles.push(m);
    }
  }

  spawnEggDrop() {
    const geo = new THREE.SphereGeometry(0.016, 6, 5);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffdf80, emissive: 0xffaa2b, emissiveIntensity: 0.9 });
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set((Math.random() - 0.5) * 3.4, WATER_TOP - 0.22, (Math.random() - 0.5) * 2.0);
      m.userData = { vy: -0.42 - Math.random() * 0.30, life: 1.2 + Math.random() * 0.4 };
      this.scene.add(m);
      this.eggParticles.push(m);
    }
  }

  // ---------- CAMERA & SEAMLESS 1:1 MACRO ZOOM ----------
  enterMacro(creatureId = null) {
    if (creatureId != null) {
      this.followId = creatureId;
      this.targetDist = 1.48;
      this.targetPitch = 0.12;
      this.targetYaw = 0.42; // Flattering 3/4 side-front angle showing face + undulating mermaid tail!
    } else if (this.sim.creatures.length > 0) {
      // Pick an adult or elder for immediate wow-factor macro framing
      const pickC = this.sim.creatures.find(c => c.stage === "Erwachsen") || this.sim.creatures[0];
      this.followId = pickC.id;
      this.targetDist = 1.48;
      this.targetPitch = 0.12;
      this.targetYaw = 0.42;
    } else {
      this.followId = null;
      this.targetLookAt.set(0, 1.48, 0);
      this.targetDist = 2.0;
      this.targetPitch = 0.10;
    }
  }

  exitMacro() {
    this.followId = null;
    this.targetLookAt.set(0, 1.48, 0);
    this.targetDist = 11.4;
    this.targetPitch = 0.30;
    this.targetYaw = 0.08;
  }

  _initControls() {
    const pointers = new Map();
    let lastPinchDist = 0;
    let downPos = null;
    let moved = false;

    const getPinchDist = () => {
      const pts = [...pointers.values()];
      return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    };

    this.canvas.addEventListener("pointerdown", (e) => {
      this.canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        downPos = { x: e.clientX, y: e.clientY };
        moved = false;
      } else if (pointers.size === 2) {
        lastPinchDist = getPinchDist();
        moved = true;
      }
    });

    this.canvas.addEventListener("pointermove", (e) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers.size === 1) {
        if (downPos && Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 8) {
          moved = true;
        }
        this.targetYaw -= dx * 0.0068;
        this.targetPitch = clamp(this.targetPitch + dy * 0.0052, -0.18, 0.92);
      } else if (pointers.size === 2) {
        const d = getPinchDist();
        const delta = lastPinchDist - d;
        lastPinchDist = d;
        this.targetDist = clamp(this.targetDist + delta * 0.022, 0.85, 16.5);
        if (this.targetDist > 4.6) {
          this.followId = null;
          this.targetLookAt.set(0, 1.48, 0);
        }
      }
    });

    const endPtr = (e) => {
      const wasSingleTap = pointers.size === 1 && !moved;
      pointers.delete(e.pointerId);
      if (wasSingleTap) this._handleTap(e.clientX, e.clientY);
    };
    this.canvas.addEventListener("pointerup", endPtr);
    this.canvas.addEventListener("pointercancel", endPtr);

    this.canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.targetDist = clamp(this.targetDist + e.deltaY * 0.008, 0.85, 16.5);
      if (this.targetDist > 4.6) {
        this.followId = null;
        this.targetLookAt.set(0, 1.48, 0);
      }
    }, { passive: false });
  }

  _handleTap(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);

    const targets = [];
    for (const entry of this.creatureMeshes.values()) targets.push(entry.group);
    if (this.snailObj && this.snailObj.visible) targets.push(this.snailObj);

    const hits = this.raycaster.intersectObjects(targets, true);
    if (hits.length > 0) {
      let o = hits[0].object;
      while (o) {
        if (o.userData.isSnail) {
          if (this.cb.onSelectSnail) this.cb.onSelectSnail();
          return;
        }
        if (o.userData.creatureId != null) {
          if (this.cb.onSelectCreature) this.cb.onSelectCreature(o.userData.creatureId);
          return;
        }
        o = o.parent;
      }
    }
    if (this.cb.onTapEmpty) this.cb.onTapEmpty();
  }

  // ---------- MAIN RENDER & LIFELIKE ANIMATION LOOP ----------
  update(dt) { this.render(dt); }
  render(dt) {
    this.time += dt;

    // 1. Dynamic 24h Day/Night + Crisp Desk Lamp Lighting + Algae/Cold Tint
    const h = this.sim.hour;
    const dayFactor = clamp(Math.sin(((h - 5.5) / 15.0) * Math.PI), 0.25, 1.0);
    const lampMult = this.sim.lampMode === 0 ? 0.52 : (this.sim.lampMode === 2 ? 1.38 : 1.05);
    this.lampLight.intensity = (18 + dayFactor * 22) * lampMult;
    this.lampLight.color.setHex(
      this.sim.lampMode === 2 ? 0xffbb6e : (this.sim.lampMode === 0 ? 0x9cd2e8 : 0xffe4ad)
    );
    this.lampBulbMat.color.copy(this.lampLight.color);
    this.hemiLight.intensity = 0.32 + dayFactor * 0.24;
    this.fillLight.intensity = 0.28 + dayFactor * 0.24;
    this.castleGlow.intensity = 0.55 + (1 - dayFactor) * 1.45;

    // Water clarity & crisis tints
    if (this.sim.activeCrisis?.type === "algenbluete") {
      this.waterMat.color.setHex(0x3a9445);
      this.waterMat.opacity = 0.22;
    } else if (this.sim.activeCrisis?.type === "kaeltewelle") {
      this.waterMat.color.setHex(0x529fd4);
      this.waterMat.opacity = 0.13;
    } else {
      this.waterMat.color.setHex(0x3ea8a6);
      this.waterMat.opacity = 0.068 + (100 - this.sim.waterQuality) * 0.0014;
    }

    // 2. Animate underwater caustics & shimmering water surface
    if (this.causticsTex) {
      this.causticsTex.offset.x = (this.time * 0.028) % 1;
      this.causticsTex.offset.y = Math.sin(this.time * 0.35) * 0.06;
    }
    const pos = this.waterSurfaceGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = Math.sin(x * 1.5 + this.time * 1.7) * 0.018 + Math.cos(z * 1.9 + this.time * 1.3) * 0.015;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;

    // 3. Swaying underwater kelp fronds
    for (const k of this.kelpObjects) {
      k.rotation.z = Math.sin(this.time * 1.15 + k.userData.phase) * 0.085;
      k.rotation.x = Math.cos(this.time * 0.85 + k.userData.phase) * 0.05;
    }

    // 4. Rising air bubbles
    const bubbleBoost = this.sim.oxygen > 95 ? 1.35 : 1.0;
    for (const b of this.bubbles) {
      b.position.y += dt * b.userData.speed * bubbleBoost;
      b.position.x = b.userData.baseX + Math.sin(this.time * 2.6 + b.userData.phase) * 0.09;
      if (b.position.y > WATER_TOP - 0.06) {
        b.position.y = SUBSTRATE_H + 0.14;
      }
    }

    // 5. Floating micro-plankton motes
    this.motes.position.y = Math.sin(this.time * 0.4) * 0.04;

    // 6. Snail visibility & crawling
    if (this.snailObj) {
      const showSnail = this.sim.snailTamed || this.sim.activeCrisis?.type === "snail";
      this.snailObj.visible = showSnail;
      if (showSnail) {
        const a = this.time * 0.16;
        this.snailObj.position.x = Math.cos(a) * 1.45;
        this.snailObj.position.z = 0.85 + Math.sin(a * 1.2) * 0.42;
        this.snailObj.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a * 1.2));
      }
    }

    // 7. Food flakes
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
          new THREE.DodecahedronGeometry(0.036, 0),
          new THREE.MeshStandardMaterial({ color: 0xe6a84c, roughness: 0.6, emissive: 0x6b4310, emissiveIntensity: 0.25 })
        );
        m.scale.set(1.2, 0.45, 0.9);
        this.scene.add(m);
        this.foodMeshes.set(f.id, m);
      }
      m.position.set(f.x, SUBSTRATE_H + f.y, f.z);
      m.rotation.y += dt * 1.8;
    }

    // 8. FX particles
    const tickParticles = (arr) => {
      for (let i = arr.length - 1; i >= 0; i--) {
        const p = arr[i];
        p.userData.life -= dt;
        p.position.y += p.userData.vy * dt;
        p.position.x += Math.sin(this.time * 5 + i) * 0.005;
        if (p.userData.life <= 0 || p.position.y < SUBSTRATE_H + 0.05) {
          this.scene.remove(p);
          arr.splice(i, 1);
        }
      }
    };
    tickParticles(this.sparkleParticles);
    tickParticles(this.eggParticles);

    // 9. LIFELIKE SINUSOIDAL S-CURVE SEA-MONKEY ANIMATION!
    this.syncCreatures();
    for (const c of this.sim.creatures) {
      const entry = this.creatureMeshes.get(c.id);
      if (!entry) continue;

      // Unmistakable 4-Stage Age Scale!
      const stageScale =
        c.stage === "Larve" ? 0.22 :
        c.stage === "Kind" ? 0.38 :
        c.stage === "Älteste/r" ? 0.84 : 0.64;
      entry.group.scale.setScalar(stageScale);

      const p = c.swimPhase;
      const spdAmp = clamp(0.45 + c.swimSpeed * 0.85, 0.35, 1.35);
      const isSleeping = c.socialState === "sleep";

      // Gentle buoyant hover + position
      const bob = Math.sin(p * 0.45) * (isSleeping ? 0.012 : 0.028);
      entry.group.position.set(c.x, SUBSTRATE_H + c.y + bob, c.z);

      // Natural 3D orientation: yaw + dive/climb pitch + turn banking roll!
      entry.group.rotation.order = "YXZ";
      entry.group.rotation.y = c.rotY;
      entry.group.rotation.x = isSleeping ? 0.08 : c.pitch;
      entry.group.rotation.z = isSleeping ? 0.0 : c.roll;

      // Articulated traveling S-curve wave along the 5-segment spine & mermaid tail!
      const pt = entry.parts;
      if (!entry.isLarva) {
        const waveAmp = isSleeping ? 0.05 : 0.14 * spdAmp;
        if (pt.upperTorso) {
          pt.upperTorso.rotation.y = Math.sin(p) * waveAmp * 0.55;
        }
        if (pt.head) {
          // Subtle counter-stabilization so head looks forward smoothly while body undulates!
          pt.head.rotation.y = -Math.sin(p) * waveAmp * 0.35 + Math.sin(this.time * 1.4 + c.phaseOffset) * 0.06;
          pt.head.rotation.x = Math.sin(p * 0.5) * 0.05;
        }
        if (pt.midTorso) {
          pt.midTorso.rotation.y = Math.sin(p - 0.85) * waveAmp * 1.15;
          pt.midTorso.rotation.x = Math.sin(p * 0.6 - 0.5) * 0.05 * spdAmp;
        }
        if (pt.tail1) {
          pt.tail1.rotation.y = Math.sin(p - 1.65) * waveAmp * 1.65;
          pt.tail1.rotation.x = Math.sin(p * 0.6 - 1.1) * 0.07 * spdAmp;
        }
        if (pt.tail2) {
          pt.tail2.rotation.y = Math.sin(p - 2.45) * waveAmp * 2.15;
        }
        if (pt.tail3) {
          pt.tail3.rotation.y = Math.sin(p - 3.25) * waveAmp * 2.55;
        }
        // Graceful organic swimming arm strokes
        if (pt.armL) {
          pt.armL.rotation.x = Math.sin(p * 0.85) * 0.24 * spdAmp;
          pt.armL.rotation.z = 0.10 + Math.cos(p * 0.85) * 0.16 * spdAmp;
        }
        if (pt.armR) {
          pt.armR.rotation.x = Math.sin(p * 0.85 + 0.5) * 0.24 * spdAmp;
          pt.armR.rotation.z = -0.10 - Math.cos(p * 0.85 + 0.5) * 0.16 * spdAmp;
        }
        // Dorsal fin flare during Clan-Zoff rivalry!
        if (pt.dorsalUpper && c.finFlare > 0.01) {
          pt.dorsalUpper.scale.y = 1.0 + c.finFlare * 0.45;
        }
        if (pt.dorsalMid && c.finFlare > 0.01) {
          pt.dorsalMid.scale.y = 1.0 + c.finFlare * 0.40;
        }
      } else {
        // Brisk darting wriggle for tiny translucent Larven!
        if (pt.tail1) pt.tail1.rotation.y = Math.sin(p * 1.35) * 0.48;
        if (pt.armL) pt.armL.rotation.z = Math.sin(p * 1.5) * 0.35;
        if (pt.armR) pt.armR.rotation.z = -Math.sin(p * 1.5) * 0.35;
      }

      // Subtle floating status sparkle only for meaningful moments
      if (c.bubbleIcon && this.iconMats[c.bubbleIcon]) {
        if (entry.lastIcon !== c.bubbleIcon) {
          entry.iconSprite.material = this.iconMats[c.bubbleIcon];
          entry.lastIcon = c.bubbleIcon;
        }
        entry.iconSprite.visible = true;
        entry.iconSprite.position.y = 0.40 + Math.sin(this.time * 4.5 + c.phaseOffset) * 0.04;
      } else {
        entry.iconSprite.visible = false;
      }
    }

    // 10. Smooth Camera & Seamless 1:1 Macro Dive!
    if (this.followId != null) {
      const targetC = this.sim.creatures.find(c => c.id === this.followId);
      if (targetC) {
        this.targetLookAt.set(targetC.x, SUBSTRATE_H + targetC.y + 0.05, targetC.z);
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
    this.camera.position.set(cx, Math.max(0.20, cy), cz);
    this.camera.lookAt(this.lookAt);

    // Seamless front glass fade when diving into 1:1 macro zoom!
    const macroFactor = clamp((4.8 - this.camDist) / 2.6, 0, 1);
    const camDir = new THREE.Vector3().subVectors(this.camera.position, new THREE.Vector3(0, 1.5, 0)).normalize();
    for (const p of this.glassPanes) {
      const facingCam = camDir.dot(p.normal) > 0.15;
      const baseOp = 0.08;
      p.mat.opacity = facingCam ? baseOp * (1 - macroFactor) : baseOp * (1 - macroFactor * 0.5);
    }
    this.moteMat.opacity = 0.22 + macroFactor * 0.36;

    const nowMacro = this.camDist < 3.6;
    if (nowMacro !== this.isMacro) {
      this.isMacro = nowMacro;
      if (this.cb.onZoomState) this.cb.onZoomState(nowMacro, this.camDist);
    }

    this.renderer.render(this.scene, this.camera);
  }
}
