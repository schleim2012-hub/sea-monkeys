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

function cloneSkinned(source) {
  const clone = source.clone(true);
  const sourceBones = new Map();
  const cloneBones = new Map();
  source.traverse(o => { if (o.isBone) sourceBones.set(o.name, o); });
  clone.traverse(o => { if (o.isBone) cloneBones.set(o.name, o); });
  const sourceSkinned = [];
  const cloneSkinnedMeshes = [];
  source.traverse(o => { if (o.isSkinnedMesh) sourceSkinned.push(o); });
  clone.traverse(o => { if (o.isSkinnedMesh) cloneSkinnedMeshes.push(o); });
  for (let i = 0; i < cloneSkinnedMeshes.length; i++) {
    const sm = cloneSkinnedMeshes[i];
    const origSm = sourceSkinned[i];
    if (!origSm || !origSm.skeleton) continue;
    const newBones = origSm.skeleton.bones.map(b => cloneBones.get(b.name) || b);
    const inverses = origSm.skeleton.boneInverses.map(m => m.clone());
    sm.bind(new THREE.Skeleton(newBones, inverses), sm.matrixWorld);
  }
  return clone;
}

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
    this.seagrassMeshes = new Map();
    this.tiltShiftStrength = 0.05;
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
    for (const k of ["heart", "music", "chat", "pearl", "storm", "zzz", "food", "angry"]) {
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
    this.renderer.toneMappingExposure = 1.00;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x130c07);
    this.scene.fog = new THREE.FogExp2(0x130c07, 0.020);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.025, 65);
    this._initTiltShift();
    window.addEventListener("resize", () => this.onResize());
  }

  _initTiltShift() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(window.innerWidth * dpr));
    const h = Math.max(1, Math.floor(window.innerHeight * dpr));
    const bw = Math.max(1, Math.floor(w * 0.5));
    const bh = Math.max(1, Math.floor(h * 0.5));

    const rtOpts = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat };
    this.sceneRT = new THREE.WebGLRenderTarget(w, h, { ...rtOpts, samples: 4 });
    this.blurRT1 = new THREE.WebGLRenderTarget(bw, bh, rtOpts);
    this.blurRT2 = new THREE.WebGLRenderTarget(bw, bh, rtOpts);

    this.postScene = new THREE.Scene();
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadGeo = new THREE.PlaneGeometry(2, 2);

    const blurVert = `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
    `;
    const blurFrag = `
      uniform sampler2D tDiffuse;
      uniform vec2 uDir;
      varying vec2 vUv;
      void main() {
        vec4 sum = texture2D(tDiffuse, vUv) * 0.227027;
        sum += texture2D(tDiffuse, vUv + uDir * 1.384615) * 0.316216;
        sum += texture2D(tDiffuse, vUv - uDir * 1.384615) * 0.316216;
        sum += texture2D(tDiffuse, vUv + uDir * 3.230769) * 0.070270;
        sum += texture2D(tDiffuse, vUv - uDir * 3.230769) * 0.070270;
        gl_FragColor = sum;
      }
    `;
    this.blurHMat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2(1.8 / bw, 0) } },
      vertexShader: blurVert,
      fragmentShader: blurFrag,
      depthTest: false, depthWrite: false,
    });
    this.blurVMat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2(0, 1.8 / bh) } },
      vertexShader: blurVert,
      fragmentShader: blurFrag,
      depthTest: false, depthWrite: false,
    });

    // Dynamic Macro Tilt-Shift Depth-of-Field Composite Shader
    const compFrag = `
      uniform sampler2D tSharp;
      uniform sampler2D tBlur;
      uniform float uStrength;
      uniform float uFocusY;
      varying vec2 vUv;
      void main() {
        vec4 sharp = texture2D(tSharp, vUv);
        vec4 blurred = texture2D(tBlur, vUv);
        // Smooth macro tilt-shift focus band centered on the Sea-Monkey + gentle radial vignette bokeh
        float dy = abs(vUv.y - uFocusY);
        float dx = abs(vUv.x - 0.5) * 0.42;
        float distBand = smoothstep(0.14, 0.46, dy + dx * dx);
        float mixAmt = clamp(distBand * uStrength, 0.0, 0.88);
        vec4 col = mix(sharp, blurred, mixAmt);
        // Subtle macro lens warmth & gentle edge vignette when zoomed in
        float vig = 1.0 - smoothstep(0.55, 1.15, length((vUv - 0.5) * vec2(1.1, 1.35))) * (0.12 * uStrength);
        col.rgb *= vig;
        gl_FragColor = col;
      }
    `;
    this.compMat = new THREE.ShaderMaterial({
      uniforms: {
        tSharp: { value: this.sceneRT.texture },
        tBlur: { value: this.blurRT2.texture },
        uStrength: { value: 0.05 },
        uFocusY: { value: 0.50 },
      },
      vertexShader: blurVert,
      fragmentShader: compFrag,
      depthTest: false, depthWrite: false,
    });
    this.postQuad = new THREE.Mesh(quadGeo, this.compMat);
    this.postScene.add(this.postQuad);
  }

  resize() { this.onResize(); }
  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    if (this.sceneRT) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.max(1, Math.floor(w * dpr));
      const ph = Math.max(1, Math.floor(h * dpr));
      const bw = Math.max(1, Math.floor(pw * 0.5));
      const bh = Math.max(1, Math.floor(ph * 0.5));
      this.sceneRT.setSize(pw, ph);
      this.blurRT1.setSize(bw, bh);
      this.blurRT2.setSize(bw, bh);
      this.blurHMat.uniforms.uDir.value.set(1.8 / bw, 0);
      this.blurVMat.uniforms.uDir.value.set(0, 1.8 / bh);
    }
  }

  _initLighting() {
    this.hemiLight = new THREE.HemisphereLight(0xa4dbd4, 0x2a1d12, 0.54);
    this.scene.add(this.hemiLight);

    this.lampLight = new THREE.SpotLight(0xffdca0, 40, 24, Math.PI * 0.42, 0.52, 1.38);
    this.lampLight.position.set(-2.2, 6.2, 2.3);
    this.lampLight.target.position.set(0, 0.9, 0);
    this.lampLight.castShadow = true;
    this.lampLight.shadow.mapSize.set(1024, 1024);
    this.lampLight.shadow.camera.near = 1.5;
    this.lampLight.shadow.camera.far = 16;
    this.lampLight.shadow.bias = -0.0005;
    this.scene.add(this.lampLight);
    this.scene.add(this.lampLight.target);

    this.fillLight = new THREE.DirectionalLight(0xe4f5f0, 0.54);
    this.fillLight.position.set(2.4, 4.6, 4.8);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight(0x5ac6be, 0.58);
    this.rimLight.position.set(0.5, 4.2, -4.5);
    this.scene.add(this.rimLight);

    this.castleGlow = new THREE.PointLight(0xffb85c, 0.9, 4.5);
    this.castleGlow.position.set(0.35, 1.55, -0.75);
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
    substrateBox.position.set(0, SUBSTRATE_H * 0.5 - 0.048, 0);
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
    const moteCanvas = document.createElement("canvas");
    moteCanvas.width = moteCanvas.height = 64;
    const mg = moteCanvas.getContext("2d");
    const mGrad = mg.createRadialGradient(32, 32, 2, 32, 32, 30);
    mGrad.addColorStop(0.0, "rgba(255, 250, 232, 1.0)");
    mGrad.addColorStop(0.38, "rgba(255, 246, 218, 0.65)");
    mGrad.addColorStop(0.75, "rgba(220, 244, 238, 0.18)");
    mGrad.addColorStop(1.0, "rgba(220, 244, 238, 0.0)");
    mg.fillStyle = mGrad;
    mg.fillRect(0, 0, 64, 64);
    const moteTex = new THREE.CanvasTexture(moteCanvas);
    this.moteMat = new THREE.PointsMaterial({
      color: 0xfff6dc,
      map: moteTex,
      size: 0.036,
      transparent: true,
      opacity: 0.34,
      alphaTest: 0.01,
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
    const [terrain, smFemale, smMale, smBaby, castle, driftwood, shell, chest, foliage, airSnail] = await Promise.all([
      loadOne("assets/models/terrain.glb"),
      loadOne("assets/models/seamonkey_female.glb"),
      loadOne("assets/models/seamonkey_male.glb"),
      loadOne("assets/models/seamonkey_baby.glb"),
      loadOne("assets/models/castle.glb"),
      loadOne("assets/models/driftwood.glb"),
      loadOne("assets/models/shell_house.glb"),
      loadOne("assets/models/chest.glb"),
      loadOne("assets/models/foliage.glb"),
      loadOne("assets/models/airstone_snail.glb"),
    ]);

    this.models = { terrain, smFemale, smMale, smBaby, castle, driftwood, shell, chest, foliage, airSnail };
    this._placeStaticProps();
    this.syncEpochVisuals();
    this.syncSeagrassPlots();
    this.syncCreatures();
    this.ready = true;
  }

  _placeStaticProps() {
    // 1. Natural Quartz Riverbed & Mossy River Rocks
    this.terrainObj = this.models.terrain.scene.clone(true);
    this.terrainObj.position.set(0, SUBSTRATE_H, 0);
    this.terrainObj.traverse(o => {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    });
    this.scene.add(this.terrainObj);

    // 2. Sculpted Weathered Driftwood Root with attached glossy Anubias leaves!
    this.driftwoodObj = this.models.driftwood.scene.clone(true);
    this.driftwoodObj.position.set(-1.12, SUBSTRATE_H + 0.04, -0.18);
    this.driftwoodObj.rotation.y = 0.28;
    this.driftwoodObj.scale.setScalar(0.92);
    this.driftwoodObj.traverse(o => {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    });
    this.scene.add(this.driftwoodObj);

    // 3. Tall Gothic Fairy-Tale Stone Aquarium Castle (inspired by classic 1970s Sea-Monkey ads!)
    this.castleObj = this.models.castle.scene.clone(true);
    this.castleObj.position.set(0.55, SUBSTRATE_H + 0.14, -0.82);
    this.castleObj.rotation.y = -0.14;
    this.castleObj.scale.setScalar(0.94);
    this.castleObj.traverse(o => {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    });
    this.scene.add(this.castleObj);

    // 4. Pearlescent Nautilus Shell Houses (Epoch II+)
    this.shellHouses = [];
    const shellPositions = [
      { pos: [-1.72, SUBSTRATE_H + 0.05, 0.52], rotY:  0.62, scale: 0.78 },
      { pos: [ 1.68, SUBSTRATE_H + 0.05, 0.58], rotY: -0.72, scale: 0.76 },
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

    // 5. Weathered Oak Treasure Chest (Epoch IV)
    this.chestObj = this.models.chest.scene.clone(true);
    this.chestObj.position.set(1.18, SUBSTRATE_H + 0.04, 0.85);
    this.chestObj.rotation.y = -0.55;
    this.chestObj.scale.setScalar(0.82);
    this.chestObj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.scene.add(this.chestObj);

    // 6. Multi-Species Realistic Aquatic Flora (Vallisneria ribbons + glossy Anubias + Red Rotala)
    const kelpProto = this.models.foliage.scene.getObjectByName("Kelp_Cluster");
    const anubiasProto = this.models.foliage.scene.getObjectByName("Anubias_Cluster");
    const coralProto = this.models.foliage.scene.getObjectByName("Coral_Cluster");

    const valSpots = [
      [-2.38, -0.55, 1.18, 0.2],
      [-1.85, -1.08, 1.28, 1.1],
      [-1.08, -1.24, 1.08, 2.0],
      [ 1.32, -1.16, 1.12, 0.8],
      [ 2.34, -0.45, 1.15, 1.9],
      [-2.46,  0.88, 0.84, 2.6],
      [ 2.42,  0.82, 0.86, 0.4],
    ];
    for (const [x, z, sc, ry] of valSpots) {
      if (!kelpProto) break;
      const k = kelpProto.clone(true);
      const lift = Math.max(0, (-z + 0.3) / 2.2) ** 1.55 * 0.26;
      k.position.set(x, SUBSTRATE_H + lift, z);
      k.scale.setScalar(sc);
      k.rotation.y = ry;
      k.userData.phase = Math.random() * Math.PI * 2;
      k.traverse(o => { if (o.isMesh) o.castShadow = true; });
      this.scene.add(k);
      this.kelpObjects.push(k);
    }

    const anubiasSpots = [
      [-1.62,  0.12, 0.95, 0.4],
      [-0.58, -0.62, 0.88, 1.5],
      [ 1.48, -0.22, 0.92, 2.2],
      [ 1.92,  0.22, 0.82, 0.9],
      [-2.05,  0.72, 0.80, 1.8],
    ];
    for (const [x, z, sc, ry] of anubiasSpots) {
      if (!anubiasProto) break;
      const a = anubiasProto.clone(true);
      const lift = Math.max(0, (-z + 0.3) / 2.2) ** 1.55 * 0.22;
      a.position.set(x, SUBSTRATE_H + lift, z);
      a.scale.setScalar(sc);
      a.rotation.y = ry;
      a.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      this.scene.add(a);
    }

    const rotalaSpots = [
      [-1.35, 1.02, 0.78],
      [ 1.42, 1.04, 0.75],
    ];
    for (const [x, z, sc] of rotalaSpots) {
      if (!coralProto) break;
      const cr = coralProto.clone(true);
      cr.position.set(x, SUBSTRATE_H + 0.02, z);
      cr.scale.setScalar(sc);
      cr.rotation.y = Math.random() * Math.PI * 2;
      this.scene.add(cr);
    }

    // 7. Porous River-Stone Bubbler & Miniature Pond Snail (for Snail Riding!)
    const airProto = this.models.airSnail.scene.getObjectByName("Airstone");
    if (airProto) {
      const air = airProto.clone(true);
      air.position.set(1.85, SUBSTRATE_H + 0.05, -0.65);
      this.scene.add(air);
    }
    const snailProto = this.models.airSnail.scene.getObjectByName("Snail");
    if (snailProto) {
      this.snailObj = snailProto.clone(true);
      this.snailObj.position.set(-0.95, SUBSTRATE_H + 0.02, 0.92);
      this.snailObj.scale.setScalar(1.18);
      this.snailObj.visible = false;
      this.snailObj.traverse(o => {
        o.userData.isSnail = true;
        if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
      });
      this.scene.add(this.snailObj);
    }
  }

  syncSeagrassPlots() {
    if (!this.models?.foliage) return;
    const proto = this.models.foliage.scene.getObjectByName("Seagrass_Patch");
    if (!proto) return;

    const activeIds = new Set(this.sim.seagrassPlots.map(p => p.id));
    for (const [id, mesh] of this.seagrassMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(mesh);
        this.seagrassMeshes.delete(id);
      }
    }
    for (const p of this.sim.seagrassPlots) {
      let m = this.seagrassMeshes.get(p.id);
      if (!m) {
        m = proto.clone(true);
        const lift = Math.max(0, (-p.z + 0.3) / 2.2) ** 1.55 * 0.22;
        m.position.set(p.x, SUBSTRATE_H + lift, p.z);
        m.rotation.y = p.id * 1.37;
        m.userData.phase = p.id * 0.9;
        m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        this.scene.add(m);
        this.seagrassMeshes.set(p.id, m);
      }
      const g = clamp(p.growth, 0.15, 1.0);
      m.scale.set(0.65 + g * 0.45, 0.20 + g * 0.85, 0.65 + g * 0.45);
      m.rotation.z = Math.sin(this.time * 1.3 + m.userData.phase) * 0.065;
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

  // ---------- SIMS-4 HUMANOID CREATURE MESHES (FEMALE, MALE, BABY) ----------
  syncCreatures() {
    if (!this.models?.smFemale || !this.models?.smMale || !this.models?.smBaby) return;

    const aliveIds = new Set(this.sim.creatures.map(c => c.id));
    for (const [id, entry] of this.creatureMeshes.entries()) {
      if (!aliveIds.has(id)) {
        this.scene.remove(entry.group);
        this.creatureMeshes.delete(id);
      }
    }

    for (const c of this.sim.creatures) {
      const existing = this.creatureMeshes.get(c.id);
      const wantBaby = c.stage === "Larve";
      if (!existing || existing.isBaby !== wantBaby || existing.stage !== c.stage) {
        if (existing) this.scene.remove(existing.group);
        const entry = this._buildCreatureMesh(c, wantBaby);
        this.creatureMeshes.set(c.id, entry);
        this.scene.add(entry.group);
      } else if (!wantBaby) {
        const crown = existing.group.getObjectByName("Acc_Crown");
        if (crown) crown.visible = (c.stage === "Erwachsen" || c.stage === "Älteste/r") && (c.accessory === "crown" || c.isRoyal);
        const bodyMesh = existing.group.getObjectByName("SM_Body");
        if (bodyMesh && bodyMesh.morphTargetInfluences && bodyMesh.morphTargetInfluences.length > 0) {
          bodyMesh.morphTargetInfluences[0] = (c.gender === "F" && c.stage === "Erwachsen" && c.pregnant) ? 1.0 : 0.0;
        }
      }
    }
  }

  _buildCreatureMesh(c, isBaby) {
    const group = new THREE.Group();
    const isFemale = c.gender === "F";
    const isChild = c.stage === "Kind";
    const isElder = c.stage === "Älteste/r";

    const src = isBaby
      ? this.models.smBaby.scene
      : (isFemale ? this.models.smFemale.scene : this.models.smMale.scene);
    const model = cloneSkinned(src);

    const bodyCol = new THREE.Color(c.bodyColor || "#f4b892");
    const skinTint = new THREE.Color(0xfffaf6).lerp(bodyCol, 0.04);
    if (isElder) skinTint.lerp(new THREE.Color(0xefe6df), 0.18);
    const crestCol = new THREE.Color(c.crestColor || "#df6534");
    if (isElder) crestCol.lerp(new THREE.Color(0xd8e2ec), 0.45);

    // v0.4: Preserve 1024x1024 UV painted skin, glossy blue eyes & wavy hair strand textures!
    const femaleHairPalette = [0xffffff, 0xf3c6a0, 0xffe9b8, 0xe8a878];
    const maleHairPalette = [0xffffff, 0xd8b490, 0xe6c8a4, 0xc49c76];
    const hairTintHex = isElder
      ? 0xe8eef6
      : (isFemale
          ? femaleHairPalette[(c.id || 0) % femaleHairPalette.length]
          : maleHairPalette[(c.id || 0) % maleHairPalette.length]);

    model.traverse(o => {
      o.userData.creatureId = c.id;
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        if (o.material) {
          const mName = o.material.name || "";
          if (mName === "SM_Skin" || mName === "SM_BabySkin") {
            const mat = o.material.clone();
            mat.color.copy(skinTint);
            mat.roughness = isBaby ? 0.44 : 0.48;
            mat.metalness = 0.0;
            mat.emissive = new THREE.Color(0x2e241e);
            mat.emissiveIntensity = 0.05;
            o.material = mat;
          } else if (mName === "SM_Eye") {
            const mat = o.material.clone();
            mat.roughness = 0.06;
            mat.metalness = 0.0;
            mat.emissive = new THREE.Color(0x182a3c);
            mat.emissiveIntensity = 0.10;
            o.material = mat;
          } else if (mName === "SM_Fin" || mName === "SM_BabyFin") {
            o.material = new THREE.MeshPhysicalMaterial({
              color: crestCol,
              roughness: 0.24,
              metalness: 0.04,
              iridescence: 0.36,
              transparent: true,
              opacity: 0.80,
              side: THREE.DoubleSide,
              emissive: crestCol,
              emissiveIntensity: 0.06,
            });
          } else if (mName === "SM_Hair") {
            const mat = o.material.clone();
            mat.color.setHex(hairTintHex);
            if (isElder) {
              mat.map = null;
              mat.color.setHex(0xe2eaf2);
              mat.needsUpdate = true;
            }
            mat.roughness = 0.38;
            mat.metalness = 0.04;
            o.material = mat;
          } else {
            o.material = o.material.clone();
          }
        }
      }
    });

    const parts = {
      pelvis: model.getObjectByName("Pelvis"),
      torso: model.getObjectByName("Torso"),
      neck: model.getObjectByName("Neck"),
      head: model.getObjectByName("Head"),
      upperArmL: model.getObjectByName("UpperArm_L"),
      upperArmR: model.getObjectByName("UpperArm_R"),
      forearmL: model.getObjectByName("Forearm_L"),
      forearmR: model.getObjectByName("Forearm_R"),
      thighL: model.getObjectByName("Thigh_L"),
      thighR: model.getObjectByName("Thigh_R"),
      shinL: model.getObjectByName("Shin_L"),
      shinR: model.getObjectByName("Shin_R"),
      tail1: model.getObjectByName("Tail1"),
      tail2: model.getObjectByName("Tail2"),
      tailFan: model.getObjectByName("TailFan"),
      dorsal: model.getObjectByName("DorsalFin"),
    };

    if (!isBaby) {
      const showBow = isFemale && !isElder && (c.accessory === "bow" || isChild);
      const showStache = !isFemale && !isChild && (isElder || c.accessory === "mustache");
      for (const n of ["Acc_Bow_Knot", "Acc_Bow_L", "Acc_Bow_R"]) {
        const o = model.getObjectByName(n);
        if (o) o.visible = showBow;
      }
      for (const n of ["Acc_Mustache_L", "Acc_Mustache_R"]) {
        const o = model.getObjectByName(n);
        if (o) o.visible = showStache;
      }
      const accCrown = model.getObjectByName("Acc_Crown");
      const elderBeard = model.getObjectByName("Elder_Beard");
      const elderBrowL = model.getObjectByName("Elder_Brow_L");
      const elderBrowR = model.getObjectByName("Elder_Brow_R");
      const browL = model.getObjectByName("Brow_L");
      const browR = model.getObjectByName("Brow_R");
      if (accCrown) accCrown.visible = !isChild && (c.accessory === "crown" || c.isRoyal);
      if (elderBeard) elderBeard.visible = !isFemale && isElder;
      if (elderBrowL) elderBrowL.visible = isElder;
      if (elderBrowR) elderBrowR.visible = isElder;
      if (browL) browL.visible = !isElder;
      if (browR) browR.visible = !isElder;

      // Seamless Pregnant Shape Key on SM_Body!
      const bodyMesh = model.getObjectByName("SM_Body");
      if (bodyMesh && bodyMesh.morphTargetInfluences && bodyMesh.morphTargetInfluences.length > 0) {
        bodyMesh.morphTargetInfluences[0] = (isFemale && c.stage === "Erwachsen" && c.pregnant) ? 1.0 : 0.0;
      }

      if (isChild && parts.head) {
        parts.head.scale.setScalar(1.14);
      } else if (isElder && parts.tailFan) {
        parts.tailFan.scale.set(1.05, 1.20, 1.25);
      }
    }

    // Generous invisible mobile tap hitbox so tapping tiny creatures is effortless
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 8, 6),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.userData.creatureId = c.id;
    group.add(hit);
    group.add(model);

    const iconSprite = new THREE.Sprite(this.iconMats.chat);
    iconSprite.scale.set(0.32, 0.32, 1);
    iconSprite.position.set(0, 0.68, 0);
    iconSprite.visible = false;
    group.add(iconSprite);

    group.position.set(c.x, SUBSTRATE_H + c.y, c.z);
    const rest = {};
    for (const [k, b] of Object.entries(parts)) {
      if (b) rest[k] = { x: b.rotation.x, y: b.rotation.y, z: b.rotation.z };
    }
    return { group, model, parts, rest, isBaby, stage: c.stage, iconSprite, lastIcon: null };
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
      m.position.set((Math.random() - 0.5) * 2.4, WATER_TOP - 0.14, (Math.random() - 0.5) * 1.4);
      m.userData = { vy: -0.40 - Math.random() * 0.35, life: 1.6 + Math.random() * 0.6 };
      this.scene.add(m);
      this.eggParticles.push(m);
    }
  }

  // ---------- CAMERA & 1:1 MACRO EYE-LEVEL ZOOM ----------
  focusCreature(id) {
    this.followId = id;
    const c = this.sim.creatures.find(x => x.id === id);
    const macroD = c && (c.stage === "Larve" || c.stage === "Kind") ? 0.28 : 0.38;
    this.targetDist = macroD;
    this.targetPitch = 0.06;
    if (c) {
      // Gently swing around to face the creature's front 3/4 portrait view!
      this.targetYaw = c.rotY + 0.30;
    }
  }

  resetCamera() {
    this.followId = null;
    this.targetYaw = 0.08;
    this.targetPitch = 0.30;
    this.targetDist = 11.4;
    this.targetLookAt.set(0, 1.48, 0);
  }

  toggleMacroZoom(preferredId = null) {
    if (this.targetDist < 2.2) {
      this.resetCamera();
      return false;
    }
    const targetId = preferredId ?? (this.sim.creatures[1]?.id ?? this.sim.creatures[0]?.id ?? null);
    if (targetId != null) {
      this.focusCreature(targetId);
    } else {
      this.targetDist = 1.65;
      this.targetPitch = 0.10;
      this.targetLookAt.set(0, 1.25, 0.25);
    }
    return true;
  }

  _initControls() {
    const pointers = new Map();
    let lastPinchDist = 0;
    let moved = false;
    let downPos = null;

    const getPinchDist = () => {
      const pts = Array.from(pointers.values());
      if (pts.length < 2) return 0;
      return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    };

    this.canvas.addEventListener("pointerdown", (e) => {
      this.canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        moved = false;
        downPos = { x: e.clientX, y: e.clientY };
      } else if (pointers.size === 2) {
        moved = true;
        lastPinchDist = getPinchDist();
      }
    });

    this.canvas.addEventListener("pointermove", (e) => {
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
        this.targetPitch = clamp(this.targetPitch + dy * 0.0052, -0.18, 0.92);
      } else if (pointers.size === 2) {
        const d = getPinchDist();
        const delta = lastPinchDist - d;
        lastPinchDist = d;
        this.targetDist = clamp(this.targetDist + delta * 0.018, 0.18, 16.5);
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
      this.targetDist = clamp(this.targetDist + e.deltaY * 0.005, 0.18, 16.5);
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

  // ---------- MAIN RENDER & FLUID HUMANOID ANIMATION LOOP ----------
  update(dt) { this.render(dt); }
  render(dt) {
    this.time += dt;

    // 1. Dynamic 24h Day/Night + Crisp Desk Lamp Lighting + Algae/Cold Tint
    const h = this.sim.hour;
    const dayFactor = clamp(Math.sin(((h - 5.5) / 15.0) * Math.PI), 0.25, 1.0);
    const lampMult = this.sim.lampMode === 0 ? 0.52 : (this.sim.lampMode === 2 ? 1.38 : 1.05);
    this.lampLight.intensity = (20 + dayFactor * 22) * lampMult;
    this.lampLight.color.setHex(
      this.sim.lampMode === 2 ? 0xffbb6e : (this.sim.lampMode === 0 ? 0x9cd2e8 : 0xffe4ad)
    );
    this.lampBulbMat.color.copy(this.lampLight.color);
    this.hemiLight.intensity = 0.36 + dayFactor * 0.24;
    this.fillLight.intensity = 0.34 + dayFactor * 0.24;
    this.castleGlow.intensity = 0.55 + (1 - dayFactor) * 1.45;

    if (this.sim.activeCrisis?.type === "algenbluete") {
      this.waterMat.color.setHex(0x3a9445);
      this.waterMat.opacity = 0.22;
    } else if (this.sim.activeCrisis?.type === "kaeltewelle") {
      this.waterMat.color.setHex(0x529fd4);
      this.waterMat.opacity = 0.13;
    } else {
      this.waterMat.color.setHex(0x3ea8a6);
      this.waterMat.opacity = 0.062 + (100 - this.sim.waterQuality) * 0.0014;
    }

    // 2. Underwater caustics & shimmering water surface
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

    // 3. Swaying Vallisneria & Co-Op Planted Seagrass Fields
    for (const k of this.kelpObjects) {
      k.rotation.z = Math.sin(this.time * 1.15 + k.userData.phase) * 0.085;
      k.rotation.x = Math.cos(this.time * 0.85 + k.userData.phase) * 0.05;
    }
    this.syncSeagrassPlots();

    // 4. Rising air bubbles
    const bubbleBoost = this.sim.oxygen > 95 ? 1.35 : 1.0;
    for (const b of this.bubbles) {
      b.position.y += dt * b.userData.speed * bubbleBoost;
      b.position.x = b.userData.baseX + Math.sin(this.time * 2.6 + b.userData.phase) * 0.09;
      if (b.position.y > WATER_TOP - 0.06) b.position.y = SUBSTRATE_H + 0.14;
    }

    // 5. Floating micro-plankton motes
    this.motes.position.y = Math.sin(this.time * 0.4) * 0.04;

    // 6. Pond Snail synced from sim.snail (for Snail Riding!)
    if (this.snailObj) {
      const showSnail = this.sim.snail.active || this.sim.activeCrisis?.type === "snail";
      this.snailObj.visible = showSnail;
      if (showSnail) {
        this.snailObj.position.set(this.sim.snail.x, SUBSTRATE_H + 0.02, this.sim.snail.z);
        this.snailObj.rotation.y = this.sim.snail.rotY;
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
          new THREE.DodecahedronGeometry(0.030, 0),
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

    // 9. FLUID SIMS-4 HUMANOID SWIMMING, SEABED WALKING, SEAGRASS PLANTING & SNAIL RIDING!
    this.syncCreatures();
    for (const c of this.sim.creatures) {
      const entry = this.creatureMeshes.get(c.id);
      if (!entry) continue;

      // v0.4: 50% smaller realistic scale (huge spacious aquarium + gorgeous 1:1 macro zoom!)
      const stageScale =
        c.stage === "Larve" ? 0.095 :
        c.stage === "Kind" ? 0.145 :
        c.stage === "Älteste/r" ? 0.24 : 0.21;
      entry.group.scale.setScalar(stageScale);

      const p = c.swimPhase;
      const spdAmp = clamp(0.45 + c.swimSpeed * 1.15, 0.35, 1.35);
      const loco = c.locomotion || "swim";
      const isSleeping = c.socialState === "sleep";

      const bob = loco === "ride" ? Math.sin(this.time * 3.5) * 0.006 :
                  loco === "plant" ? Math.sin(p * 0.8) * 0.008 :
                  Math.sin(p * 0.45) * (isSleeping ? 0.008 : 0.018);
      entry.group.position.set(c.x, SUBSTRATE_H + c.y + bob, c.z);

      entry.group.rotation.order = "YXZ";
      entry.group.rotation.y = c.rotY;

      // Natural posture tilt: graceful forward glide when swimming, upright when walking/planting/riding
      const swimTilt = loco === "swim" ? clamp(0.24 + c.swimSpeed * 0.85, 0.18, 0.78) + c.pitch : (loco === "plant" ? 0.22 : 0.04);
      entry.group.rotation.x = isSleeping ? 0.18 : swimTilt;
      entry.group.rotation.z = loco === "swim" ? c.roll : 0;

      const pt = entry.parts;
      const rs = entry.rest || {};
      const setRot = (key, dx = 0, dy = 0, dz = 0) => {
        const b = pt[key];
        const r = rs[key];
        if (b && r) {
          b.rotation.x = r.x + dx;
          b.rotation.y = r.y + dy;
          b.rotation.z = r.z + dz;
        }
      };

      if (loco === "ride") {
        setRot("torso", 0.06 + Math.sin(p * 0.8) * 0.05, 0, 0);
        setRot("head", -0.06, Math.sin(this.time * 1.8 + c.phaseOffset) * 0.22, 0);
        setRot("thighL", -0.95, 0,  0.35);
        setRot("thighR", -0.95, 0, -0.35);
        setRot("shinL",  1.05, 0, 0);
        setRot("shinR",  1.05, 0, 0);
        setRot("upperArmL", -0.35, 0,  0.85 + Math.sin(p * 1.4) * 0.30);
        setRot("upperArmR", -0.35, 0, -0.85 - Math.cos(p * 1.4) * 0.30);
        setRot("forearmL", -0.25, 0, 0.15);
        setRot("forearmR", -0.25, 0, -0.15);
        setRot("tail1", 0, Math.sin(p * 0.9) * 0.24, 0);
        setRot("tail2", 0, Math.sin(p * 0.9 - 0.8) * 0.32, 0);
      } else if (loco === "plant") {
        setRot("torso", 0.28 + Math.sin(p * 1.2) * 0.08, 0, 0);
        setRot("head", -0.18, Math.sin(p * 0.6) * 0.14, 0);
        setRot("thighL", -0.78, 0,  0.12);
        setRot("thighR", -0.78, 0, -0.12);
        setRot("shinL",  1.10, 0, 0);
        setRot("shinR",  1.10, 0, 0);
        setRot("upperArmL", -0.65 + Math.sin(p * 1.5) * 0.22, 0, -0.12);
        setRot("upperArmR", -0.65 + Math.cos(p * 1.5) * 0.22, 0,  0.12);
        setRot("forearmL", -0.35 + Math.sin(p * 1.5) * 0.18, 0, 0);
        setRot("forearmR", -0.35 + Math.cos(p * 1.5) * 0.18, 0, 0);
        setRot("tail1", 0, Math.sin(p * 0.7) * 0.18, 0);
        setRot("tail2", 0, Math.sin(p * 0.7 - 0.7) * 0.24, 0);
      } else if (loco === "walk") {
        const stride = Math.sin(p * 1.1) * 0.34;
        setRot("torso", 0.05, 0, 0);
        setRot("head", -0.04, Math.sin(this.time * 1.2 + c.phaseOffset) * 0.12, 0);
        setRot("thighL",  stride, 0, 0);
        setRot("thighR", -stride, 0, 0);
        setRot("shinL", Math.max(0, -stride * 0.75) + 0.08, 0, 0);
        setRot("shinR", Math.max(0,  stride * 0.75) + 0.08, 0, 0);
        setRot("upperArmL", -stride * 0.55, 0, 0.06);
        setRot("upperArmR",  stride * 0.55, 0, -0.06);
        setRot("forearmL", -0.22, 0, 0);
        setRot("forearmR", -0.22, 0, 0);
        setRot("tail1", 0, Math.sin(p * 1.1) * 0.22, 0);
        setRot("tail2", 0, Math.sin(p * 1.1 - 0.8) * 0.30, 0);
      } else {
        const kick = Math.sin(p * 1.15) * 0.30 * spdAmp;
        const stroke = Math.sin(p * 0.85);
        const sweep = Math.cos(p * 0.85);
        setRot("torso", -0.08 + stroke * 0.06 * spdAmp, stroke * 0.05 * spdAmp, 0);
        setRot("head", -swimTilt * 0.55 + Math.sin(p * 0.5) * 0.04, Math.sin(this.time * 1.3 + c.phaseOffset) * 0.10, 0);
        setRot("upperArmL", -0.35 + stroke * 0.36 * spdAmp, 0,  0.18 + (sweep * 0.5 + 0.5) * 0.32 * spdAmp);
        setRot("upperArmR", -0.35 + stroke * 0.36 * spdAmp, 0, -0.18 - (sweep * 0.5 + 0.5) * 0.32 * spdAmp);
        setRot("forearmL", -0.28 - Math.max(0, stroke) * 0.28, 0, 0);
        setRot("forearmR", -0.28 - Math.max(0, stroke) * 0.28, 0, 0);
        setRot("thighL", 0.10 + kick, 0, 0);
        setRot("thighR", 0.10 - kick, 0, 0);
        setRot("shinL", 0.16 + Math.max(0, -kick) * 0.72, 0, 0);
        setRot("shinR", 0.16 + Math.max(0,  kick) * 0.72, 0, 0);
        setRot("tail1", Math.sin(p * 1.15 - 0.5) * 0.12 * spdAmp, Math.sin(p - 0.8) * 0.20 * spdAmp, 0);
        setRot("tail2", Math.sin(p * 1.15 - 1.2) * 0.18 * spdAmp, Math.sin(p - 1.6) * 0.28 * spdAmp, 0);
        setRot("tailFan", 0, Math.sin(p - 2.3) * 0.34 * spdAmp, 0);
        if (pt.dorsal && c.finFlare > 0.01) pt.dorsal.scale.z = 1.0 + c.finFlare * 0.45;
      }

      // Subtle floating status sparkle
      if (c.bubbleIcon && this.iconMats[c.bubbleIcon]) {
        if (entry.lastIcon !== c.bubbleIcon) {
          entry.iconSprite.material = this.iconMats[c.bubbleIcon];
          entry.lastIcon = c.bubbleIcon;
        }
        entry.iconSprite.visible = true;
        entry.iconSprite.position.y = 0.68 + Math.sin(this.time * 4.5 + c.phaseOffset) * 0.05;
      } else {
        entry.iconSprite.visible = false;
      }
    }

    // 10. Smooth Camera & Seamless 1:1 Macro Eye-Level Dive!
    if (this.followId != null) {
      const targetC = this.sim.creatures.find(c => c.id === this.followId);
      if (targetC) {
        const yOff = targetC.stage === "Larve" ? 0.015 : (targetC.stage === "Kind" ? 0.024 : 0.038);
        this.targetLookAt.set(targetC.x, SUBSTRATE_H + targetC.y + yOff, targetC.z);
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
    this.camera.position.set(cx, Math.max(0.22, cy), cz);
    this.camera.lookAt(this.lookAt);

    // Seamless front glass fade when diving into 1:1 macro zoom!
    const macroFactor = clamp((4.2 - this.camDist) / 2.6, 0, 1);
    const camDir = new THREE.Vector3().subVectors(this.camera.position, new THREE.Vector3(0, 1.5, 0)).normalize();
    for (const p of this.glassPanes) {
      const facingCam = camDir.dot(p.normal) > 0.15;
      const baseOp = 0.08;
      p.mat.opacity = facingCam ? baseOp * (1 - macroFactor) : baseOp * (1 - macroFactor * 0.5);
    }
    this.moteMat.opacity = 0.22 + macroFactor * 0.34;

    const nowMacro = this.camDist < 3.2;
    if (nowMacro !== this.isMacro) {
      this.isMacro = nowMacro;
      if (this.cb.onZoomState) this.cb.onZoomState(nowMacro, this.camDist);
    }

    // 11. DYNAMIC MACRO TILT-SHIFT DEPTH-OF-FIELD RENDER PASS!
    const targetTilt = lerp(0.04, 0.58, clamp((2.6 - this.camDist) / 2.1, 0, 1));
    this.tiltShiftStrength = lerp(this.tiltShiftStrength, targetTilt, Math.min(1, dt * 6));

    if (this.sceneRT && this.tiltShiftStrength > 0.07) {
      // Pass 1: Render 3D aquarium to full-res MSAA RenderTarget
      this.renderer.setRenderTarget(this.sceneRT);
      this.renderer.render(this.scene, this.camera);

      // Pass 2: Horizontal Gaussian Bokeh Blur (half-res)
      this.postQuad.material = this.blurHMat;
      this.blurHMat.uniforms.tDiffuse.value = this.sceneRT.texture;
      this.renderer.setRenderTarget(this.blurRT1);
      this.renderer.render(this.postScene, this.postCam);

      // Pass 3: Vertical Gaussian Bokeh Blur (half-res)
      this.postQuad.material = this.blurVMat;
      this.blurVMat.uniforms.tDiffuse.value = this.blurRT1.texture;
      this.renderer.setRenderTarget(this.blurRT2);
      this.renderer.render(this.postScene, this.postCam);

      // Pass 4: Tilt-Shift Composite to Screen
      this.postQuad.material = this.compMat;
      this.compMat.uniforms.tSharp.value = this.sceneRT.texture;
      this.compMat.uniforms.tBlur.value = this.blurRT2.texture;
      this.compMat.uniforms.uStrength.value = this.tiltShiftStrength;
      this.compMat.uniforms.uFocusY.value = 0.50;
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.postScene, this.postCam);
    } else {
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
    }
  }
}
