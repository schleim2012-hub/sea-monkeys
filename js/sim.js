// Sea-Monkeys · 1979 (v0.3) — Simulation, Sims-4 Humanoid Colony, 4 Age Stages,
// Pregnancy, Cooperative Seagrass Farming, Snail Riding & Lifelike Aquatic Steering

const SAVE_KEY = "seamonkeys_1979_v03_save";

const NAMES_M = ["Horst", "Günter", "Manni", "Klaus", "Kalle", "Werner", "Dieter", "Otto", "Heinz", "Rolf", "Uwe", "Bernd", "Jürgen", "Willi"];
const NAMES_F = ["Elfriede", "Hildegard", "Uschi", "Bärbel", "Renate", "Gisela", "Helga", "Gerda", "Ingrid", "Monika", "Traudel", "Waltraud", "Erika", "Lotti"];
const TRAITS = ["Frech", "Fleißig", "Romantisch", "Gemütlich", "Neugierig"];

// Warm natural Sims-4 peach/apricot/coral Sea-Monkey skin tones
const BODY_PALETTE = [
  "#f5d8c4", // warm Sims-4 fair peach
  "#ecc7ae", // sunlit natural apricot
  "#f8e0ce", // soft cream peach
  "#efc0aa", // warm rosy coral-peach
  "#e6c4a8", // golden sand skin
  "#f2cbb8", // warm pearl peach
];
const CREST_PALETTE = [
  "#df6534", // coral orange fin
  "#d44b3c", // vintage vermilion
  "#2f998d", // sea-glass turquoise
  "#e2724e", // terracotta fin
  "#c98434", // amber fin
  "#4c88cc", // ocean azure fin
];


export const SKIN_TONES = [
  { id: "porcelainPeach", label: "Porzellan", hex: 0xfff8f4 },
  { id: "fairWarm",       label: "Hell-Warm", hex: 0xf7e7dc },
  { id: "goldenOlive",    label: "Gold-Olive", hex: 0xe6d0ba },
  { id: "sunKissedTan",   label: "Sonnengebräunt", hex: 0xd4b298 },
  { id: "warmBronze",     label: "Warm-Bronze", hex: 0xbc9478 },
];

export const HAIR_COLORS = [
  { id: "naturalBlonde",    label: "Naturblond",    hex: 0xdcc498 },
  { id: "strawberryAuburn", label: "Kupfer-Blond",  hex: 0xb87654 },
  { id: "richChestnut",     label: "Kastanienbraun", hex: 0x6b4732 },
  { id: "darkEspresso",     label: "Dunkelbraun",   hex: 0x35261e },
  { id: "silverMist",       label: "Silberblond",   hex: 0xd8dce4 },
];

export const EYE_COLORS = [
  { id: "blue",  label: "Ozeanblau" },
  { id: "green", label: "Smaragdgrün" },
  { id: "hazel", label: "Haselnuss" },
  { id: "amber", label: "Bernstein" },
];

export const SKIN_DETAILS = ["freckles", "beautyMark", "clear"];

export const EPOCHS = [
  {
    id: 1,
    roman: "I",
    name: "Ur-Schwarm",
    short: "I · Ur-Schwarm",
    desc: "Die ersten Sea-Monkeys schlüpfen im Messing-Aquarium, erkunden Treibholz & Quarzsand und legen erste Seegras-Felder an.",
    reqText: "Start-Epoche (Aufzucht abschließen)"
  },
  {
    id: 2,
    roman: "II",
    name: "Muschel-Dorf",
    short: "II · Muschel-Dorf",
    desc: "Paare gründen Familien in Perlmutt-Muschelhäusern, züchten Seegras-Wiesen und sammeln schimmernde Perlen.",
    reqText: "Benötigt: 5 Bewohner & 10 Perlen"
  },
  {
    id: 3,
    roman: "III",
    name: "Königreich der Burg",
    short: "III · Burg-Königreich",
    desc: "Die gotische Märchen-Steinburg wächst mit schlankem Spitzturm empor — ein Sea-Monkey erhält die goldene Krone!",
    reqText: "Benötigt: 7 Bewohner, 1 Paar & 30 Perlen"
  },
  {
    id: 4,
    roman: "IV",
    name: "Goldenes Retro-Zeitalter",
    short: "IV · Goldenes Zeitalter",
    desc: "Die Eichen-Schatztruhe öffnet sich, warme Burgfenster leuchten im Dunkeln und ganze Dynastien blühen auf.",
    reqText: "Benötigt: 9 Bewohner, Generation 2+ & 60 Perlen"
  }
];

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class SeaMonkeySim {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.resetState();
  }

  resetState() {
    this.aufzuchtStep = 0;
    this.day = 1;
    this.hour = 10.5;
    this.speed = 1;
    this.lampMode = 1;
    this.temperature = 23.0;
    this.waterQuality = 94;
    this.oxygen = 92;
    this.pearls = 6;
    this.epoch = 1;
    this.snailTamed = true; // Friendly miniature pond snail naturally inhabits the tank!
    this.nextId = 1;
    this.inspectPausedId = null;
    this.nextPlotId = 1;
    this.creatures = [];
    this.foodPellets = [];
    this.seagrassPlots = []; // { id, x, z, growth: 0..1, planters: [names] }
    this.snail = { x: -0.95, z: 0.92, rotY: 0.6, angle: 0.35, active: false, riderId: null };
    this.logs = [];
    this.activeCrisis = null;
    this.crisisCooldown = 48;
    this.simTime = 0;
    this.routineTick = 0;
    this.saveTimer = 0;
  }

  emit(type, payload) {
    if (this.cb.onEvent) this.cb.onEvent(type, payload);
  }

  addLog(text) {
    const hh = String(Math.floor(this.hour)).padStart(2, "0");
    const mm = String(Math.floor((this.hour % 1) * 60)).padStart(2, "0");
    this.logs.unshift({ day: this.day, time: `${hh}:${mm}`, text });
    if (this.logs.length > 45) this.logs.length = 45;
  }

  addDiary(c, text) {
    const hh = String(Math.floor(this.hour)).padStart(2, "0");
    const mm = String(Math.floor((this.hour % 1) * 60)).padStart(2, "0");
    c.diary.unshift(`Tag ${this.day} (${hh}:${mm}) — ${text}`);
    if (c.diary.length > 16) c.diary.length = 16;
  }

  getPhaseInfo() {
    const h = this.hour;
    if (h >= 6 && h < 10)  return { id: "morning", label: "Morgenerwachen", icon: "🌅" };
    if (h >= 10 && h < 17) return { id: "work",    label: "Tagesablauf",    icon: "☀️" };
    if (h >= 17 && h < 21) return { id: "evening", label: "Abendtreff",     icon: "🌇" };
    return { id: "night", label: "Nachtruhe", icon: "🌙" };
  }

  formatTime() { return this.getTimeString(); }
  getTimeString() {
    const hh = String(Math.floor(this.hour)).padStart(2, "0");
    const mm = String(Math.floor((this.hour % 1) * 60)).padStart(2, "0");
    return `Tag ${this.day} · ${hh}:${mm}`;
  }

  // ---------- AUFZUCHT (20-DM START) ----------
  advanceAufzucht(skip = false) {
    if (skip) {
      while (this.aufzuchtStep < 3) this.doAufzuchtStep();
      return;
    }
    this.doAufzuchtStep();
  }

  doAufzuchtStep() {
    if (this.aufzuchtStep === 0) {
      this.aufzuchtStep = 1;
      this.waterQuality = 100;
      this.oxygen = 96;
      this.addLog("Tütchen 1 (Wasserreiniger) ins Becken gegeben — klares, mineralreiches Wasser.");
      this.emit("purifier_wave", {});
    } else if (this.aufzuchtStep === 1) {
      this.aufzuchtStep = 2;
      this.spawnStarterColony(false);
      this.addLog("Tütchen 2 (Eier & Lebensplasma) gestreut — winzige Sea-Monkey-Babys schlüpfen!");
      this.emit("eggs_drop", {});
    } else if (this.aufzuchtStep === 2) {
      this.aufzuchtStep = 3;
      this.dropFood(6);
      this.snail.active = true;
      this.snailTamed = true;

      // Immediate rich showcase: Elder, Adult Male & Expecting Female couple, Non-pregnant Female + Kid planting seagrass, Kid riding snail, Tiny Baby!
      const stagePlan = [
        { stage: "Älteste/r", age: 260, x: -0.92, y: 0.92, z: 0.25 },
        { stage: "Erwachsen", age: 62,  x:  0.14, y: 0.90, z: 0.42 },
        { stage: "Erwachsen", age: 58,  x:  0.50, y: 0.92, z: 0.36, pregnant: true },
        { stage: "Erwachsen", age: 48,  x: -0.34, y: 0.22, z: 0.88 },
        { stage: "Kind",      age: 20,  x: -0.95, y: 0.32, z: 0.92 },
        { stage: "Kind",      age: 18,  x: -0.62, y: 0.22, z: 0.92 },
        { stage: "Larve",     age: 3,   x:  0.30, y: 0.72, z: 0.56 },
      ];
      this.creatures.forEach((c, idx) => {
        const plan = stagePlan[idx] || { stage: "Kind", age: 18, x: 0, y: 0.8, z: 0.4 };
        c.stage = plan.stage;
        c.age = plan.age;
        c.x = plan.x; c.y = plan.y; c.z = plan.z;
        c.hunger = 94;
        c.mood = 92;
        if (plan.pregnant) {
          c.pregnant = true;
          c.pregnancyTimer = 65;
        }
      });

      this._wireStarterRelationships();
      this.pearls += 6;
      this.addLog("Erster Futterlöffel! Deine Sea-Monkeys schwimmen, erwarten Nachwuchs, legen Seegras-Felder an und reiten auf der Wasserschnecke.");
      this.emit("aufzucht_done", {});
    }
    this.save();
  }

  _wireStarterRelationships() {
    if (this.creatures.length < 7) return;
    const horst = this.creatures[1];
    const elfriede = this.creatures[2];
    const baerbel = this.creatures[3];
    const uschi = this.creatures[4];
    const guenter = this.creatures[5];
    const lotti = this.creatures[6];

    // Loving starter couple Horst & Elfriede (expecting!) with baby Lotti
    horst.partnerId = elfriede.id;
    elfriede.partnerId = horst.id;
    horst.homeSlot = 0; elfriede.homeSlot = 0;
    elfriede.pregnant = true;
    elfriede.pregnancyTimer = 70;
    lotti.parentIds = [horst.id, elfriede.id];
    lotti.gen = 2;
    if (!horst.childrenIds.includes(lotti.id)) horst.childrenIds.push(lotti.id);
    if (!elfriede.childrenIds.includes(lotti.id)) elfriede.childrenIds.push(lotti.id);
    horst.socialState = "pair_swim"; horst.socialTargetId = elfriede.id; horst.socialTimer = 18;
    elfriede.socialState = "pair_swim"; elfriede.socialTargetId = horst.id; elfriede.socialTimer = 18;
    this.addDiary(horst, "Schwimmt liebevoll Seite an Seite mit Elfriede.");
    this.addDiary(elfriede, "Erwartet bald Nachwuchs zusammen mit Horst und hütet Baby Lotti!");

    // Initial Co-Op Seagrass Field being planted by Bärbel & Günter!
    if (this.seagrassPlots.length === 0) {
      const plot = { id: this.nextPlotId++, x: -0.48, z: 0.90, growth: 0.55, planters: [baerbel.name, guenter.name] };
      this.seagrassPlots.push(plot);
      baerbel.socialState = "plant_seagrass"; baerbel.plotId = plot.id; baerbel.socialTimer = 20;
      baerbel.tx = plot.x + 0.14; baerbel.ty = 0.22; baerbel.tz = plot.z;
      baerbel.activity = "Pflanzt mit Günter ein Seegras-Feld";
      guenter.socialState = "plant_seagrass"; guenter.plotId = plot.id; guenter.socialTimer = 20;
      guenter.tx = plot.x - 0.14; guenter.ty = 0.22; guenter.tz = plot.z;
      guenter.activity = "Pflanzt mit Bärbel ein Seegras-Feld";
      this.addDiary(baerbel, "Legt zusammen mit Günter ein frisches Seegras-Feld im Quarzsand an.");
      this.addDiary(guenter, "Hilft Bärbel fleißig beim Seegras-Pflanzen!");
    }

    // Uschi joyfully riding the pond snail!
    this.snail.active = true;
    this.snail.riderId = uschi.id;
    uschi.socialState = "snail_ride";
    uschi.socialTimer = 24;
    uschi.activity = "Reitet fröhlich auf der Wasserschnecke!";
    this.addDiary(uschi, "Ist quer durch das Becken auf der Wasserschnecke geritten!");
  }

  spawnStarterColony(grown = false) {
    const presets = [
      { gender: "M", name: "Werner",   acc: "mustache", body: "#dfc2ab", crest: "#c98434", trait: "Gemütlich", stage: "Älteste/r", age: 260, x: -0.92, y: 0.92, z: 0.25 },
      { gender: "M", name: "Horst",    acc: "none",     body: "#f3d3be", crest: "#df6534", trait: "Fleißig",   stage: "Erwachsen", age: 62,  x:  0.14, y: 0.90, z: 0.42 },
      { gender: "F", name: "Elfriede", acc: "bow",      body: "#f7dcc8", crest: "#2f998d", trait: "Romantisch",stage: "Erwachsen", age: 58,  x:  0.50, y: 0.92, z: 0.36, pregnant: true },
      { gender: "F", name: "Bärbel",   acc: "bow",      body: "#f2cbb8", crest: "#e2724e", trait: "Fleißig",   stage: "Erwachsen", age: 48,  x: -0.34, y: 0.22, z: 0.88 },
      { gender: "F", name: "Uschi",    acc: "hair",     body: "#ecc7ae", crest: "#4c88cc", trait: "Neugierig", stage: "Kind",      age: 20,  x: -0.95, y: 0.32, z: 0.92 },
      { gender: "M", name: "Günter",   acc: "none",     body: "#efc0aa", crest: "#d44b3c", trait: "Frech",     stage: "Kind",      age: 18,  x: -0.62, y: 0.22, z: 0.92 },
      { gender: "F", name: "Lotti",    acc: "none",     body: "#fae3d0", crest: "#e2724e", trait: "Neugierig", stage: "Larve",     age: 3,   x:  0.30, y: 0.72, z: 0.56 },
    ];
    for (const p of presets) {
      this.createCreature({
        ...p,
        stage: grown ? p.stage : "Larve",
        age: grown ? p.age : 2,
        gen: p.name === "Lotti" ? 2 : 1,
        pregnant: grown ? !!p.pregnant : false,
      });
    }
    if (grown) this._wireStarterRelationships();
  }

  setInspectPaused(id) {
    this.inspectPausedId = id ?? null;
    for (const c of this.creatures) {
      const want = (id != null && c.id === id);
      c.inspectPaused = want;
      if (want) {
        c.vx *= 0.15;
        c.vy *= 0.15;
        c.vz *= 0.15;
      }
    }
  }

  createCreature(opts = {}) {
    const gender = opts.gender || (Math.random() < 0.5 ? "M" : "F");
    const used = new Set(this.creatures.map(c => c.name));
    const pool = gender === "M" ? NAMES_M : NAMES_F;
    const avail = pool.filter(n => !used.has(n));
    const name = opts.name || (avail.length ? pick(avail) : `${pick(pool)} ${this.nextId}`);

    const c = {
      id: this.nextId++,
      name,
      gender,
      gen: opts.gen || 1,
      stage: opts.stage || "Larve",
      age: opts.age ?? 0,
      trait: opts.trait || pick(TRAITS),
      bodyColor: opts.body || pick(BODY_PALETTE),
      crestColor: opts.crest || pick(CREST_PALETTE),
      accessory: opts.acc ?? (gender === "F" ? "bow" : (Math.random() < 0.35 ? "mustache" : "none")),
      traits: opts.traits || {
        skinTone: SKIN_TONES[(this.nextId + Math.floor(Math.random() * 2)) % SKIN_TONES.length],
        hairColor: HAIR_COLORS[(this.nextId * 2) % HAIR_COLORS.length],
        eyeColor: EYE_COLORS[this.nextId % EYE_COLORS.length],
        skinDetail: SKIN_DETAILS[this.nextId % SKIN_DETAILS.length],
        heightMod: 0.94 + ((this.nextId * 37) % 13) * 0.01,
        accessory: gender === "F"
          ? (this.nextId % 3 === 0 ? "pearlPin" : (this.nextId % 3 === 1 ? "shellNecklace" : "none"))
          : (this.nextId % 4 === 0 ? "shellNecklace" : "none"),
      },
      inspectPaused: false,
      isRoyal: !!opts.isRoyal,
      pregnant: !!opts.pregnant,
      pregnancyTimer: opts.pregnant ? 65 : 0,
      hunger: 88,
      mood: 88,
      energy: 92,
      partnerId: null,
      parentIds: opts.parentIds || [],
      childrenIds: [],
      homeSlot: null,
      x: opts.x ?? (Math.random() - 0.5) * 2.6,
      y: opts.y ?? (0.55 + Math.random() * 0.9),
      z: opts.z ?? (Math.random() - 0.5) * 1.4,
      vx: 0, vy: 0, vz: 0,
      tx: 0, ty: 0.95, tz: 0.25,
      rotY: Math.random() * Math.PI * 2,
      pitch: 0,
      roll: 0,
      turnRate: 0,
      swimSpeed: 0.22,
      swimPhase: Math.random() * Math.PI * 2,
      phaseOffset: Math.random() * Math.PI * 2,
      locomotion: "swim", // "swim" | "walk" | "plant" | "ride"
      socialState: "idle", // idle | pair_swim | flirt | plant_seagrass | snail_ride | play_bubbles | rivalry | sleep
      socialTargetId: null,
      plotId: null,
      socialTimer: 0,
      finFlare: 0,
      activity: "Erkundet das Aquarium",
      bubbleIcon: null,
      bubbleTimer: 0,
      socialCooldown: 4 + Math.random() * 7,
      diary: [],
    };
    c.tx = c.x; c.ty = c.y; c.tz = c.z;
    this.addDiary(c, opts.parentIds?.length
      ? `Als winziges Baby in Generation ${c.gen} geboren!`
      : "Aus dem Lebensplasma im Becken geschlüpft!");
    this.creatures.push(c);
    return c;
  }

  // ---------- PLAYER TOOLS ----------
  dropFood(count = 5) {
    if (this.aufzuchtStep === 2) {
      this.doAufzuchtStep();
      return;
    }
    for (let i = 0; i < count; i++) {
      this.foodPellets.push({
        id: Math.random(),
        x: (Math.random() - 0.5) * 3.0,
        y: 2.25 + Math.random() * 0.2,
        z: (Math.random() - 0.5) * 1.5,
        vy: -0.22 - Math.random() * 0.14,
        eaten: false,
      });
    }
    this.addLog(`Futterlöffel gegeben (${count} Flocken schweben ins Becken).`);
    this.emit("food_dropped", { count });
  }

  cleanWater() {
    this.waterQuality = Math.min(100, this.waterQuality + 28);
    this.oxygen = Math.min(100, this.oxygen + 8);
    this.addLog("Wasserpflege mit der Pipette — kristallklare Sicht!");
    if (this.activeCrisis?.type === "algenbluete") {
      this.resolveCrisis("Die Algenblüte wurde gestoppt! (+10 Perlen)", 10);
    }
    this.emit("water_cleaned", {});
  }

  pumpBubbles() {
    this.oxygen = Math.min(100, this.oxygen + 26);
    for (const c of this.creatures) {
      c.mood = Math.min(100, c.mood + 10);
      if (Math.random() < 0.45 && c.socialState === "idle") {
        c.socialState = "play_bubbles";
        c.socialTimer = 7;
        c.tx = 1.75 + (Math.random() - 0.5) * 0.45;
        c.ty = 0.75 + Math.random() * 0.9;
        c.tz = -0.58 + (Math.random() - 0.5) * 0.45;
        c.activity = "Surft fröhlich im Blubberstrom!";
        this.setBubble(c, "music", 3.5);
      }
    }
    this.addLog("Blubber-Pumpe aktiviert — frischer Sauerstoff steigt auf!");
    if (this.activeCrisis?.type === "clanzoff") {
      this.resolveCrisis("Die frischen Luftblasen haben den Clan-Zoff sofort aufgelockert! (+12 Perlen)", 12);
    }
    this.emit("bubble_boost", {});
  }

  cycleLamp() {
    this.lampMode = (this.lampMode + 1) % 3;
    const names = ["Gedimmt", "Normal", "Warm+"];
    this.addLog(`Schreibtischlampe auf „${names[this.lampMode]}“ gestellt.`);
    if (this.activeCrisis?.type === "algenbluete" && this.lampMode === 0) {
      this.resolveCrisis("Durch das gedimmte Licht geht die Algenblüte zurück! (+10 Perlen)", 10);
    }
    this.emit("lamp_changed", { mode: this.lampMode, label: names[this.lampMode] });
  }

  cycleSpeed() {
    const order = [1, 3, 6, 0];
    const idx = order.indexOf(this.speed);
    this.speed = order[(idx + 1) % order.length];
    return this.speed;
  }

  setBubble(c, icon, dur = 3.2) {
    c.bubbleIcon = icon;
    c.bubbleTimer = dur;
  }

  // ---------- CRISES ----------
  triggerCrisis(forceType = null) {
    if (this.activeCrisis && !forceType) return false;
    const pool = ["algenbluete", "kaeltewelle", "clanzoff", "snail"];
    const type = forceType || pick(pool);

    if (type === "algenbluete") {
      this.activeCrisis = { type, title: "Algenblüte!", icon: "🌿", hint: "Pipette nutzen oder Lampe dimmen", timer: 55, cta: null };
      this.waterQuality = Math.max(40, this.waterQuality - 26);
      this.addLog("KRISE: Algenblüte! Das Wasser färbt sich grünlich.");
    } else if (type === "kaeltewelle") {
      this.activeCrisis = { type, title: "Kältewelle!", icon: "❄️", hint: "Lampe auf Warm+ stellen", timer: 55, cta: null };
      this.temperature = 17.2;
      this.addLog("KRISE: Zimmertemperatur fällt — die Sea-Monkeys frieren!");
    } else if (type === "clanzoff") {
      this.activeCrisis = { type, title: "Clan-Zoff!", icon: "⚡", hint: "Blubber-Pumpe drücken oder Schlichten", timer: 50, cta: "Schlichten" };
      const adults = this.creatures.filter(c => c.stage === "Erwachsen" || c.stage === "Älteste/r");
      if (adults.length >= 2) {
        adults[0].socialState = "rivalry"; adults[0].socialTargetId = adults[1].id; adults[0].socialTimer = 25;
        adults[1].socialState = "rivalry"; adults[1].socialTargetId = adults[0].id; adults[1].socialTimer = 25;
        this.setBubble(adults[0], "angry", 8);
        this.setBubble(adults[1], "angry", 8);
        adults[0].activity = `Zofft sich mit ${adults[1].name} um den Burgturm!`;
        adults[1].activity = `Spreizt die Flossen gegen ${adults[0].name}!`;
      }
      this.addLog("KRISE: Clan-Zoff um den gotischen Burgturm!");
    } else if (type === "snail") {
      this.activeCrisis = { type, title: "Neugierige Schnecke!", icon: "🐌", hint: "Füttern & Zähmen oder Wegschieben", timer: 60, cta: "Zähmen" };
      this.snail.active = true;
      this.addLog("BESUCHER: Die Wasserschnecke knabbert am Seegras — zähmen oder verscheuchen?");
    }
    this.emit("crisis_started", this.activeCrisis);
    return true;
  }

  handleCrisisAction(choice = "primary") {
    if (!this.activeCrisis) return;
    const t = this.activeCrisis.type;
    if (t === "clanzoff") {
      for (const c of this.creatures) {
        c.mood = Math.min(100, c.mood + 15);
        if (c.socialState === "rivalry") { c.socialState = "idle"; c.socialTargetId = null; c.finFlare = 0; }
        this.setBubble(c, "chat", 3);
      }
      this.resolveCrisis("Der Clan-Zoff wurde friedlich geschlichtet! (+12 Perlen)", 12);
    } else if (t === "snail") {
      if (choice === "tame" || choice === "primary") {
        this.snailTamed = true;
        this.snail.active = true;
        this.resolveCrisis("Die Wasserschnecke liebt das Becken — Sea-Monkeys reiten fröhlich auf ihr! (+15 Perlen)", 15);
      } else {
        this.resolveCrisis("Die Schnecke wurde freundlich ans andere Ende geschoben! (+8 Perlen)", 8);
      }
    }
  }

  resolveCrisis(message, rewardPearls = 10) {
    if (!this.activeCrisis) return;
    const old = this.activeCrisis;
    this.activeCrisis = null;
    this.crisisCooldown = 55 + Math.random() * 25;
    this.pearls += rewardPearls;
    this.waterQuality = Math.min(100, this.waterQuality + 16);
    this.oxygen = Math.min(100, this.oxygen + 12);
    for (const c of this.creatures) {
      if (c.socialState === "rivalry") { c.socialState = "idle"; c.socialTargetId = null; c.finFlare = 0; }
    }
    this.addLog(message);
    this.emit("crisis_resolved", { old, message, rewardPearls });
    this.checkEpochProgress();
    this.save();
  }

  // ---------- EPOCHS ----------
  checkEpochProgress() {
    const pop = this.creatures.length;
    const hasCouple = this.creatures.some(c => c.partnerId !== null);
    const hasGen2 = this.creatures.some(c => c.gen >= 2);

    let next = this.epoch;
    if (this.epoch === 1 && pop >= 5 && this.pearls >= 10) next = 2;
    else if (this.epoch === 2 && pop >= 7 && hasCouple && this.pearls >= 30) next = 3;
    else if (this.epoch === 3 && pop >= 9 && hasGen2 && this.pearls >= 60) next = 4;

    if (next > this.epoch) this.setEpoch(next);
  }

  setEpoch(newEpoch) {
    if (newEpoch <= this.epoch || newEpoch > 4) return;
    this.epoch = newEpoch;
    const ep = EPOCHS[newEpoch - 1];
    this.addLog(`NEUE EPOCHE: ${ep.roman} · ${ep.name}!`);

    if (newEpoch === 3) {
      const adult = this.creatures.find(c => c.stage === "Erwachsen" || c.stage === "Älteste/r") || this.creatures[0];
      if (adult) {
        adult.isRoyal = true;
        adult.accessory = "crown";
        this.addDiary(adult, "Wurde zum Oberhaupt des gotischen Burg-Königreichs gekrönt!");
        this.addLog(`${adult.name} trägt nun die goldene Retro-Krone!`);
      }
    }
    this.emit("epoch_changed", { epoch: newEpoch, info: ep });
    this.save();
  }

  // ---------- MAIN TICK ----------
  update(realDt) {
    if (this.speed === 0) return;
    const dt = Math.min(realDt, 0.08) * this.speed;
    this.simTime += dt;

    this.hour += dt * (24 / 210);
    if (this.hour >= 24) {
      this.hour -= 24;
      this.day += 1;
      this.addLog(`Tag ${this.day} bricht an im Sea-Monkey-Becken.`);
    }

    const targetTemp = this.activeCrisis?.type === "kaeltewelle"
      ? (this.lampMode === 2 ? 23.0 : 16.5)
      : (this.lampMode === 0 ? 20.5 : this.lampMode === 1 ? 23.0 : 25.5);
    this.temperature += (targetTemp - this.temperature) * dt * 0.25;

    if (this.activeCrisis?.type === "kaeltewelle" && this.lampMode === 2 && this.temperature >= 21.8) {
      this.resolveCrisis("Das Becken ist wieder wohlig warm! (+10 Perlen)", 10);
    }

    const algaeDrain = this.activeCrisis?.type === "algenbluete" ? 0.35 : 0.035;
    const snailBonus = this.snailTamed ? 0.05 : 0;
    const seagrassBonus = this.seagrassPlots.reduce((acc, p) => acc + p.growth * 0.018, 0);
    this.waterQuality = clamp(this.waterQuality + (snailBonus - algaeDrain) * dt, 25, 100);
    this.oxygen = clamp(this.oxygen + (seagrassBonus - 0.02 + 0.02) * dt, 35, 100);

    // Move pond snail gently along the open sandy riverbed
    if (this.snail.active) {
      this.snail.angle += dt * 0.14;
      const nx = Math.cos(this.snail.angle) * 1.25 - 0.15;
      const nz = 0.85 + Math.sin(this.snail.angle * 1.15) * 0.38;
      const dx = nx - this.snail.x;
      const dz = nz - this.snail.z;
      if (Math.hypot(dx, dz) > 0.0005) {
        this.snail.rotY = Math.atan2(dx, dz);
      }
      this.snail.x = nx;
      this.snail.z = nz;
    }

    // Grow seagrass plots gently over time when tended
    for (const p of this.seagrassPlots) {
      if (p.growth < 1.0) {
        p.growth = Math.min(1.0, p.growth + dt * 0.018);
      }
    }

    if (this.aufzuchtStep >= 3) {
      if (!this.activeCrisis) {
        this.crisisCooldown -= dt;
        if (this.crisisCooldown <= 0) this.triggerCrisis();
      } else {
        this.activeCrisis.timer -= dt;
        if (this.activeCrisis.timer <= 0) {
          this.resolveCrisis("Das Ereignis hat sich von selbst beruhigt.", 2);
        }
      }
    }

    for (const f of this.foodPellets) {
      if (f.eaten) continue;
      f.y = Math.max(0.20, f.y + f.vy * dt);
      f.x += Math.sin(this.simTime * 1.4 + f.id * 20) * 0.04 * dt;
      f.z += Math.cos(this.simTime * 1.1 + f.id * 17) * 0.03 * dt;
    }
    this.foodPellets = this.foodPellets.filter(f => !f.eaten);

    const phase = this.getPhaseInfo().id;
    for (const c of this.creatures) {
      this._updateCreature(c, dt, phase);
    }

    this.routineTick += dt;
    if (this.routineTick >= 2.5) {
      this.routineTick = 0;
      this.checkEpochProgress();
    }

    this.saveTimer += realDt;
    if (this.saveTimer >= 15) {
      this.saveTimer = 0;
      this.save();
    }
  }

  _getStageParams(stage) {
    switch (stage) {
      case "Larve":     return { spdMult: 1.15, cadence: 1.55, radius: 0.14 };
      case "Kind":      return { spdMult: 1.05, cadence: 1.25, radius: 0.22 };
      case "Älteste/r": return { spdMult: 0.70, cadence: 0.78, radius: 0.34 };
      default:          return { spdMult: 0.94, cadence: 1.00, radius: 0.30 };
    }
  }

  _updateCreature(c, dt, phase) {
    c.age += dt;
    const prevStage = c.stage;
    if (c.age >= 240) c.stage = "Älteste/r";
    else if (c.age >= 46) c.stage = "Erwachsen";
    else if (c.age >= 12) c.stage = "Kind";
    else c.stage = "Larve";

    if (c.stage !== prevStage) {
      this.addDiary(c, `Ist herangewachsen: jetzt ${c.stage}!`);
      this.addLog(`${c.name} ist jetzt ${c.stage}!`);
      this.emit("stage_up", { creature: c });
    }

    // Pregnancy progression -> Baby birth!
    if (c.pregnant && c.gender === "F") {
      c.pregnancyTimer -= dt;
      if (c.pregnancyTimer <= 0) {
        c.pregnant = false;
        const partner = this.creatures.find(o => o.id === c.partnerId);
        if (this.creatures.length < 16) {
          const baby = this.createCreature({
            gen: Math.max(c.gen, partner ? partner.gen : c.gen) + 1,
            stage: "Larve",
            age: 0,
            body: Math.random() < 0.5 ? c.bodyColor : (partner ? partner.bodyColor : c.bodyColor),
            crest: Math.random() < 0.5 ? c.crestColor : (partner ? partner.crestColor : c.crestColor),
            parentIds: partner ? [c.id, partner.id] : [c.id],
            x: c.x + (Math.random() - 0.5) * 0.25,
            y: Math.max(0.35, c.y),
            z: c.z + (Math.random() - 0.5) * 0.25,
          });
          c.childrenIds.push(baby.id);
          if (partner) partner.childrenIds.push(baby.id);
          this.pearls += 6;
          this.setBubble(c, "heart", 5);
          this.addDiary(c, `Hat das kleine Baby ${baby.name} zur Welt gebracht!`);
          if (partner) this.addDiary(partner, `Stolzer Vater von Baby ${baby.name}!`);
          this.addLog(`👶 Nachwuchs! ${c.name}${partner ? " & " + partner.name : ""} begrüßen Baby ${baby.name} (Gen ${baby.gen})!`);
          this.emit("birth", { baby, parents: partner ? [c, partner] : [c] });
        }
      }
    }

    if (c.inspectPaused) {
      c.vx *= Math.exp(-dt * 7.5);
      c.vy *= Math.exp(-dt * 7.5);
      c.vz *= Math.exp(-dt * 7.5);
      c.x = clamp(c.x + c.vx * dt, -2.55, 2.55);
      c.y = clamp(c.y + c.vy * dt, 0.24, 2.22);
      c.z = clamp(c.z + c.vz * dt, -1.42, 1.42);
      c.pitch *= Math.exp(-dt * 6.0);
      c.roll *= Math.exp(-dt * 6.0);
      c.swimSpeed = Math.max(0.02, c.swimSpeed * Math.exp(-dt * 6.0));
      c.swimPhase += dt * 1.45;
      c.activity = "Hält still zum Betrachten";
      return;
    }

    c.hunger = clamp(c.hunger - 0.14 * dt, 18, 100);
    const envOk = (this.waterQuality > 60 && this.oxygen > 55 && this.temperature > 19.5);
    c.mood = clamp(c.mood + (envOk ? 0.08 : -0.25) * dt, 20, 100);

    if (c.bubbleTimer > 0) {
      c.bubbleTimer -= dt;
      if (c.bubbleTimer <= 0) c.bubbleIcon = null;
    }

    if (c.socialTimer > 0) {
      c.socialTimer -= dt;
      if (c.socialTimer <= 0) {
        if (c.socialState === "snail_ride" && this.snail.riderId === c.id) {
          this.snail.riderId = null;
        }
        c.socialState = "idle";
        c.socialTargetId = null;
        c.plotId = null;
        c.finFlare = 0;
      }
    }

    const sp = this._getStageParams(c.stage);

    // SPECIAL LOCOMOTION: SNAIL RIDING!
    if (c.socialState === "snail_ride" && this.snail.active) {
      c.locomotion = "ride";
      const targetX = this.snail.x;
      const targetY = 0.29; // right on top of the snail's spiral shell!
      const targetZ = this.snail.z;
      c.x += (targetX - c.x) * Math.min(1, dt * 6.5);
      c.y += (targetY - c.y) * Math.min(1, dt * 6.5);
      c.z += (targetZ - c.z) * Math.min(1, dt * 6.5);
      c.rotY = wrapAngle(c.rotY + wrapAngle(this.snail.rotY - c.rotY) * Math.min(1, dt * 5.0));
      c.pitch += (0 - c.pitch) * Math.min(1, dt * 6);
      c.roll += (0 - c.roll) * Math.min(1, dt * 6);
      c.swimPhase += dt * 4.5;
      c.swimSpeed = 0.15;
      c.activity = "Reitet fröhlich auf der Wasserschnecke!";
      return;
    }

    // 1. Food-seeking
    let targetFood = null;
    if (this.foodPellets.length > 0 && c.hunger < 97 && c.socialState !== "rivalry") {
      let bestD = 999;
      for (const f of this.foodPellets) {
        if (f.eaten) continue;
        const d = Math.hypot(f.x - c.x, f.y - c.y, f.z - c.z);
        if (d < bestD) { bestD = d; targetFood = f; }
      }
      if (targetFood) {
        c.tx = targetFood.x; c.ty = targetFood.y; c.tz = targetFood.z;
        c.activity = "Schwimmt zum Futter";
        if (bestD < 0.22) {
          targetFood.eaten = true;
          c.hunger = Math.min(100, c.hunger + 34);
          c.mood = Math.min(100, c.mood + 8);
          this.setBubble(c, "food", 2.2);
        }
      }
    }

    // 2. Social & Co-Op Steering
    if (!targetFood) {
      if (c.socialState === "plant_seagrass" && c.plotId != null) {
        const plot = this.seagrassPlots.find(p => p.id === c.plotId);
        if (plot) {
          const distP = Math.hypot(c.tx - c.x, c.tz - c.z);
          if (distP < 0.22 && c.y < 0.36) {
            c.locomotion = "plant";
            plot.growth = Math.min(1.0, plot.growth + dt * 0.06);
            c.rotY = wrapAngle(c.rotY + wrapAngle(Math.atan2(plot.x - c.x, plot.z - c.z) - c.rotY) * Math.min(1, dt * 5));
            c.vx *= 0.8; c.vy *= 0.8; c.vz *= 0.8;
            c.y += (0.21 - c.y) * Math.min(1, dt * 4);
            c.pitch += (0 - c.pitch) * Math.min(1, dt * 5);
            c.roll *= 0.85;
            c.swimPhase += dt * 4.2;
            c.swimSpeed = 0.08;
            return;
          }
        }
      } else if (c.socialState === "pair_swim" && c.socialTargetId) {
        const mate = this.creatures.find(o => o.id === c.socialTargetId);
        if (mate) {
          const sideSign = c.id < mate.id ? -1 : 1;
          c.tx = clamp(mate.x + Math.cos(mate.rotY) * 0.26 * sideSign, -2.2, 2.2);
          c.ty = clamp(mate.y + Math.sin(this.simTime * 1.4 + c.phaseOffset) * 0.08, 0.45, 2.1);
          c.tz = clamp(mate.z - Math.sin(mate.rotY) * 0.26 * sideSign, -1.0, 1.35);
          c.activity = `Schwimmt Seite an Seite mit ${mate.name}`;
        }
      } else if (c.socialState === "flirt" && c.socialTargetId) {
        const mate = this.creatures.find(o => o.id === c.socialTargetId);
        if (mate) {
          const ang = this.simTime * 1.9 + (c.id < mate.id ? 0 : Math.PI);
          const midX = (c.x + mate.x) * 0.5;
          const midZ = (c.z + mate.z) * 0.5;
          c.tx = clamp(midX + Math.cos(ang) * 0.34, -2.1, 2.1);
          c.ty = clamp(mate.y + Math.sin(ang * 2) * 0.12, 0.55, 2.0);
          c.tz = clamp(midZ + Math.sin(ang) * 0.34, -0.9, 1.3);
          c.activity = `Tanzt verliebt mit ${mate.name}`;
        }
      } else if (c.socialState === "rivalry" && c.socialTargetId) {
        const foe = this.creatures.find(o => o.id === c.socialTargetId);
        if (foe) {
          const dx = foe.x - c.x;
          const dz = foe.z - c.z;
          const d = Math.hypot(dx, dz) || 0.01;
          const desiredDist = 0.48;
          c.tx = foe.x - (dx / d) * desiredDist;
          c.ty = clamp(foe.y, 0.55, 1.8);
          c.tz = foe.z - (dz / d) * desiredDist;
          c.finFlare = Math.min(1, c.finFlare + dt * 2.5);
        }
      } else {
        const dist = Math.hypot(c.tx - c.x, c.ty - c.y, c.tz - c.z);
        if (dist < 0.28 || Math.random() < 0.008) {
          this._pickRoutineTarget(c, phase);
        }
      }
    }

    // 3. Smooth Organic Aquatic Steering
    const dx = c.tx - c.x;
    const dy = c.ty - c.y;
    const dz = c.tz - c.z;
    const dist = Math.hypot(dx, dy, dz) || 0.001;

    const baseSpd = (targetFood ? 0.85 : (phase === "night" ? 0.16 : 0.42)) * sp.spdMult;
    const speedFactor = clamp(dist / 0.55, 0.22, 1.0);
    let desiredVx = (dx / dist) * baseSpd * speedFactor;
    let desiredVy = (dy / dist) * baseSpd * speedFactor;
    let desiredVz = (dz / dist) * baseSpd * speedFactor;

    const wander = (phase === "night" ? 0.03 : 0.09) * sp.spdMult;
    desiredVx += Math.sin(this.simTime * 0.9 + c.phaseOffset) * wander;
    desiredVy += Math.cos(this.simTime * 0.7 + c.phaseOffset * 1.3) * wander * 0.55;
    desiredVz += Math.cos(this.simTime * 0.8 + c.phaseOffset * 0.7) * wander;

    // Gentle separation
    for (const o of this.creatures) {
      if (o.id === c.id) continue;
      const sx = c.x - o.x, sy = c.y - o.y, sz = c.z - o.z;
      const sd = Math.hypot(sx, sy, sz);
      const minSep = (c.socialState === "pair_swim" && o.id === c.socialTargetId) ? 0.22 : (sp.radius + 0.16);
      if (sd > 0.001 && sd < minSep) {
        const push = (minSep - sd) * 1.6;
        desiredVx += (sx / sd) * push;
        desiredVy += (sy / sd) * push * 0.6;
        desiredVz += (sz / sd) * push;
      }
    }

    if (c.z < -0.55 && Math.abs(c.x) > 1.15) {
      desiredVz += 0.55;
      desiredVx -= Math.sign(c.x) * 0.30;
    }

    const accel = c.stage === "Älteste/r" ? 2.2 : 3.2;
    c.vx += (desiredVx - c.vx) * Math.min(1, dt * accel);
    c.vy += (desiredVy - c.vy) * Math.min(1, dt * accel);
    c.vz += (desiredVz - c.vz) * Math.min(1, dt * accel);

    c.x = clamp(c.x + c.vx * dt, -2.42, 2.42);
    c.y = clamp(c.y + c.vy * dt, 0.21, 2.28);
    c.z = clamp(c.z + c.vz * dt, -1.18, 1.48);

    const horizSpd = Math.hypot(c.vx, c.vz);
    const totalSpd = Math.hypot(c.vx, c.vy, c.vz);
    c.swimSpeed = totalSpd;
    c.locomotion = (c.y <= 0.30 && Math.abs(c.vy) < 0.08) ? "walk" : "swim";

    c.swimPhase += dt * (2.4 + totalSpd * 6.2) * sp.cadence;

    if (horizSpd > 0.025) {
      const targetRot = Math.atan2(c.vx, c.vz);
      const diff = wrapAngle(targetRot - c.rotY);
      const turnStep = diff * Math.min(1, dt * (c.stage === "Älteste/r" ? 3.2 : 4.8));
      c.turnRate = turnStep / Math.max(dt, 0.01);
      c.rotY = wrapAngle(c.rotY + turnStep);
    } else {
      c.turnRate *= 0.9;
    }

    const targetPitch = c.locomotion === "walk" ? 0.05 : clamp(-Math.atan2(c.vy, Math.max(0.18, horizSpd)) * 0.65, -0.45, 0.45);
    const targetRoll = c.locomotion === "walk" ? 0 : clamp(-c.turnRate * 0.20, -0.35, 0.35);
    c.pitch += (targetPitch - c.pitch) * Math.min(1, dt * 4.5);
    c.roll += (targetRoll - c.roll) * Math.min(1, dt * 5.0);

    c.socialCooldown -= dt;
    if (c.socialCooldown <= 0 && phase !== "night") {
      c.socialCooldown = 9 + Math.random() * 10;
      this._doSocialOrWork(c, phase);
    }
  }

  _pickRoutineTarget(c, phase) {
    if (this.activeCrisis?.type === "kaeltewelle") {
      c.tx = 0.35 + (Math.random() - 0.5) * 0.9;
      c.ty = 0.55 + Math.random() * 0.45;
      c.tz = -0.35 + (Math.random() - 0.5) * 0.5;
      c.activity = "Kuschelt sich wegen Kälte an die Burg";
      return;
    }

    if (phase === "night") {
      const homeX = c.homeSlot === 0 ? -1.45 : c.homeSlot === 1 ? 1.45 : 0.35;
      const homeZ = c.homeSlot !== null ? 0.55 : -0.35;
      c.tx = homeX + (Math.random() - 0.5) * 0.55;
      c.ty = 0.25 + Math.random() * 0.22;
      c.tz = homeZ + (Math.random() - 0.5) * 0.45;
      c.socialState = "sleep";
      c.activity = "Ruht friedlich am Flussbett";
      return;
    }

    if (c.socialState === "sleep") c.socialState = "idle";

    if ((c.stage === "Larve" || c.stage === "Kind") && c.parentIds.length > 0 && Math.random() < 0.5) {
      const parent = this.creatures.find(o => o.id === c.parentIds[0]);
      if (parent) {
        c.tx = clamp(parent.x + (Math.random() - 0.5) * 0.75, -2.1, 2.1);
        c.ty = clamp(parent.y + (Math.random() - 0.5) * 0.30, 0.35, 1.9);
        c.tz = clamp(parent.z + (Math.random() - 0.5) * 0.65, -0.8, 1.3);
        c.activity = `Tummelt sich neugierig bei ${parent.name}`;
        return;
      }
    }

    if (phase === "morning") {
      c.tx = (Math.random() - 0.5) * 3.8;
      c.ty = 0.95 + Math.random() * 1.05;
      c.tz = (Math.random() - 0.5) * 2.0 + 0.15;
      c.activity = "Schwimmt durch das warme Morgenlicht";
    } else if (phase === "work") {
      // Mix of graceful mid-water swimming and walking along the sandy riverbed!
      const walkOnSand = Math.random() < 0.35;
      c.tx = (Math.random() - 0.5) * 3.8;
      c.ty = walkOnSand ? 0.22 : (0.65 + Math.random() * 1.15);
      c.tz = (Math.random() - 0.5) * 1.9 + 0.25;
      c.activity = walkOnSand ? "Spaziert über den Quarzsand" : pick(["Sammelt Perlen", "Erkundet das Treibholz", "Inspektiert die Steinburg"]);
    } else {
      c.tx = (Math.random() - 0.5) * 2.4;
      c.ty = 0.65 + Math.random() * 0.75;
      c.tz = 0.25 + (Math.random() - 0.5) * 1.1;
      c.activity = "Abendlicher Schwarmtreff";
    }
  }

  _doSocialOrWork(c, phase) {
    if (c.socialState !== "idle") return;

    // 1. Playful Snail Riding!
    if (this.snail.active && !this.snail.riderId && (c.stage === "Kind" || c.trait === "Frech" || c.trait === "Neugierig") && Math.random() < 0.34) {
      this.snail.riderId = c.id;
      c.socialState = "snail_ride";
      c.socialTimer = 16 + Math.random() * 10;
      c.mood = Math.min(100, c.mood + 12);
      this.setBubble(c, "music", 3.5);
      this.addDiary(c, "Ist quer durch das Becken auf der Wasserschnecke geritten!");
      this.emit("snail_ride", { creature: c });
      return;
    }

    // 2. Cooperative Seagrass Farming! (2 Sea-Monkeys team up to plant/grow a seagrass field)
    if (c.stage !== "Larve" && this.seagrassPlots.length < 6 && Math.random() < 0.28) {
      const helper = this.creatures.find(o => o.id !== c.id && o.stage !== "Larve" && o.socialState === "idle");
      if (helper) {
        let plot = this.seagrassPlots.find(p => p.growth < 0.95);
        if (!plot) {
          // Pick an open sandy spot in the front/mid valley
          const px = (Math.random() - 0.5) * 2.6;
          const pz = 0.55 + Math.random() * 0.75;
          plot = { id: this.nextPlotId++, x: px, z: pz, growth: 0.18, planters: [c.name, helper.name] };
          this.seagrassPlots.push(plot);
          this.pearls += 3;
          this.addLog(`🌱 ${c.name} & ${helper.name} legen zusammen ein neues Seegras-Feld an!`);
        }
        c.socialState = "plant_seagrass"; c.plotId = plot.id; c.socialTimer = 16;
        c.tx = plot.x + 0.14; c.ty = 0.22; c.tz = plot.z;
        c.activity = `Pflanzt mit ${helper.name} ein Seegras-Feld`;
        helper.socialState = "plant_seagrass"; helper.plotId = plot.id; helper.socialTimer = 16;
        helper.tx = plot.x - 0.14; helper.ty = 0.22; helper.tz = plot.z;
        helper.activity = `Pflanzt mit ${c.name} ein Seegras-Feld`;
        this.addDiary(c, `Hat zusammen mit ${helper.name} ein neues Seegras-Feld angelegt!`);
        this.addDiary(helper, `Hat zusammen mit ${c.name} ein neues Seegras-Feld angelegt!`);
        this.emit("seagrass_planted", { plot, a: c, b: helper });
        return;
      }
    }

    // 3. Pearl collecting
    if (phase === "work" && c.stage !== "Larve" && Math.random() < 0.24) {
      this.pearls += 2;
      this.setBubble(c, "pearl", 2.8);
      this.addDiary(c, "Hat 2 glänzende Perlen am Quarzsand gefunden.");
      this.checkEpochProgress();
      return;
    }

    // 4. Romance, Pair-Swimming & Pregnancy
    const isAdult = c.stage === "Erwachsen" || c.stage === "Älteste/r";
    if (isAdult && c.partnerId) {
      const mate = this.creatures.find(o => o.id === c.partnerId);
      if (mate && mate.socialState === "idle") {
        // Chance for female partner to become pregnant!
        const female = c.gender === "F" ? c : (mate.gender === "F" ? mate : null);
        if (female && !female.pregnant && female.stage === "Erwachsen" && this.creatures.length < 14 && Math.random() < 0.22) {
          female.pregnant = true;
          female.pregnancyTimer = 60;
          this.setBubble(female, "heart", 4.5);
          this.setBubble(c === female ? mate : c, "heart", 4.5);
          this.addDiary(female, `Erwartet freudig Nachwuchs mit ${(c === female ? mate : c).name}!`);
          this.addLog(`💛 ${female.name} erwartet ein Sea-Monkey-Baby!`);
        }
        c.socialState = "pair_swim"; c.socialTargetId = mate.id; c.socialTimer = 14;
        mate.socialState = "pair_swim"; mate.socialTargetId = c.id; mate.socialTimer = 14;
        this.setBubble(c, "heart", 2.8);
        return;
      }
    } else if (isAdult && !c.partnerId) {
      const candidate = this.creatures.find(o =>
        o.id !== c.id && o.gender !== c.gender && !o.partnerId &&
        (o.stage === "Erwachsen" || o.stage === "Älteste/r") && o.socialState === "idle"
      );
      if (candidate && Math.random() < 0.35) {
        c.partnerId = candidate.id;
        candidate.partnerId = c.id;
        const slot = this.creatures.filter(x => x.homeSlot !== null).length % 2;
        c.homeSlot = slot; candidate.homeSlot = slot;
        c.socialState = "flirt"; c.socialTargetId = candidate.id; c.socialTimer = 12;
        candidate.socialState = "flirt"; candidate.socialTargetId = c.id; candidate.socialTimer = 12;
        this.setBubble(c, "heart", 4.0);
        this.setBubble(candidate, "heart", 4.0);
        this.addDiary(c, `Hat sich in ${candidate.name} verliebt!`);
        this.addDiary(candidate, `Hat eine Familie mit ${c.name} gegründet!`);
        this.addLog(`❤️ ${c.name} & ${candidate.name} sind jetzt ein Paar!`);
        this.emit("romance", { a: c, b: candidate });
        return;
      }
    }
  }

  // ---------- SAVE / LOAD ----------
  save() {
    try {
      const data = {
        v: 3,
        aufzuchtStep: this.aufzuchtStep,
        day: this.day,
        hour: this.hour,
        lampMode: this.lampMode,
        temperature: this.temperature,
        waterQuality: this.waterQuality,
        oxygen: this.oxygen,
        pearls: this.pearls,
        epoch: this.epoch,
        snailTamed: this.snailTamed,
        snail: this.snail,
        nextId: this.nextId,
        nextPlotId: this.nextPlotId,
        creatures: this.creatures,
        seagrassPlots: this.seagrassPlots,
        logs: this.logs,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch (_) {}
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (!d || d.v !== 3) return false;
      this.aufzuchtStep = d.aufzuchtStep ?? 0;
      this.day = d.day ?? 1;
      this.hour = d.hour ?? 10.5;
      this.lampMode = d.lampMode ?? 1;
      this.temperature = d.temperature ?? 23;
      this.waterQuality = d.waterQuality ?? 94;
      this.oxygen = d.oxygen ?? 92;
      this.pearls = d.pearls ?? 6;
      this.epoch = d.epoch ?? 1;
      this.snailTamed = d.snailTamed ?? true;
      if (d.snail) this.snail = d.snail;
      this.nextId = d.nextId ?? 1;
      this.nextPlotId = d.nextPlotId ?? 1;
      this.creatures = d.creatures || [];
      this.seagrassPlots = d.seagrassPlots || [];
      this.logs = d.logs || [];
      return true;
    } catch (_) {
      return false;
    }
  }

  clearSave() {
    try { localStorage.removeItem(SAVE_KEY); } catch (_) {}
    this.resetState();
  }
}
