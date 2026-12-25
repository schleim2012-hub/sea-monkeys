// Sea-Monkeys · 1979 (v0.2) — Simulation, 4-Stage Age Growth, Lifelike Aquatic Steering & Social Interactions

const SAVE_KEY = "seamonkeys_1979_v02_save";

const NAMES_M = ["Horst", "Günter", "Manni", "Klaus", "Kalle", "Werner", "Dieter", "Otto", "Heinz", "Rolf", "Uwe", "Bernd", "Jürgen", "Willi"];
const NAMES_F = ["Elfriede", "Hildegard", "Uschi", "Bärbel", "Renate", "Gisela", "Helga", "Gerda", "Ingrid", "Monika", "Traudel", "Waltraud", "Erika", "Lotti"];
const TRAITS = ["Frech", "Fleißig", "Romantisch", "Gemütlich", "Neugierig"];

// Warm translucent retro Sea-Monkey skin tones (classic 1979 coral-amber / golden-peach)
const BODY_PALETTE = [
  "#f4b266", // classic 1979 golden peach
  "#ee9b5c", // warm apricot coral
  "#f8c86c", // sunlit honey gold
  "#ed9872", // soft coral blush
  "#e6b96c", // antique amber sand
  "#f5a982", // warm peach pearl
];
const CREST_PALETTE = [
  "#d96326", // burnt coral orange
  "#cf4b38", // retro vermilion
  "#2d9589", // deep sea-glass turquoise
  "#df6c48", // terracotta fin
  "#c27928", // warm amber fin
  "#4c84c8", // oceanic azure fin
];

export const EPOCHS = [
  {
    id: 1,
    roman: "I",
    name: "Ur-Schwarm",
    short: "I · Ur-Schwarm",
    desc: "Die ersten Sea-Monkeys schlüpfen im klaren Messing-Becken, entdecken Flussbett, Moos-Felsen und Blubberstein.",
    reqText: "Start-Epoche (Aufzucht abschließen)"
  },
  {
    id: 2,
    roman: "II",
    name: "Muschel-Dorf",
    short: "II · Muschel-Dorf",
    desc: "Ausgewachsene Paare ziehen in gemütliche Perlmutt-Muschelhäuser ein und sammeln glänzende Perlen.",
    reqText: "Benötigt: 4 Bewohner & 10 Perlen"
  },
  {
    id: 3,
    roman: "III",
    name: "Königreich der Burg",
    short: "III · Burg-Königreich",
    desc: "Die verwitterte Steinburg wird mit Türmen & Königsspitze ausgebaut — ein Sea-Monkey erhält die goldene Krone!",
    reqText: "Benötigt: 6 Bewohner, 1 Paar & 30 Perlen"
  },
  {
    id: 4,
    roman: "IV",
    name: "Goldenes Retro-Zeitalter",
    short: "IV · Goldenes Zeitalter",
    desc: "Die Eichen-Schatztruhe öffnet sich, warme Burglaternen erhellen das Becken und ganze Dynastien blühen auf.",
    reqText: "Benötigt: 8 Bewohner, Generation 2+ & 60 Perlen"
  }
];

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class SeaMonkeySim {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.resetState(false);
    this.load();
  }

  resetState(clearStorage = true) {
    if (clearStorage) {
      try { localStorage.removeItem(SAVE_KEY); } catch {}
    }
    this.aufzuchtStep = 0; // 0: purifier, 1: eggs, 2: feed, 3: done!
    this.day = 1;
    this.hour = 10.2; // bright sunlit morning
    this.speed = 1;
    this.lampMode = 1; // 0=Dim, 1=Warm, 2=Heat
    this.waterQuality = 97;
    this.temperature = 23.0;
    this.oxygen = 95;
    this.pearls = 0;
    this.epoch = 1;
    this.nextId = 1;
    this.creatures = [];
    this.foodPellets = [];
    this.logs = [];
    this.activeCrisis = null;
    this.snailTamed = false;
    this.crisisCooldown = 38;
    this.saveTimer = 0;
    this.routineTick = 0;
    this.simTime = 0;
  }

  emit(type, payload) {
    if (this.cb && this.cb.onEvent) this.cb.onEvent(type, payload);
  }

  addLog(msg) {
    const stamp = `Tag ${this.day}, ${this.formatTime()}`;
    this.logs.unshift(`${stamp}: ${msg}`);
    if (this.logs.length > 40) this.logs.length = 40;
  }

  formatTime() {
    const h = Math.floor(this.hour) % 24;
    const m = Math.floor((this.hour - Math.floor(this.hour)) * 60);
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  getPhaseInfo() {
    const h = this.hour;
    if (h >= 6 && h < 9) return { id: "morning", label: "Morgen · Aufwachen" };
    if (h >= 9 && h < 13) return { id: "work", label: "Vormittag · Aktivität" };
    if (h >= 13 && h < 17) return { id: "social", label: "Nachmittag · Soziales" };
    if (h >= 17 && h < 21) return { id: "family", label: "Abend · Familienzeit" };
    return { id: "night", label: "Nacht · Schlafenszeit" };
  }

  // ---------- 20-DM AUFZUCHT RITUAL ----------
  advanceAufzucht(skipAll = false) {
    if (skipAll) {
      this.aufzuchtStep = 3;
      if (this.creatures.length === 0) {
        this.spawnStarterColony(true);
      }
      this.addLog("20-DM Komplett-Set angesetzt — deine Sea-Monkey-Familie lebt!");
      this.emit("aufzucht_done", {});
      this.save();
      return;
    }

    if (this.aufzuchtStep === 0) {
      this.aufzuchtStep = 1;
      this.waterQuality = 100;
      this.oxygen = 100;
      this.addLog("Tütchen 1 (Wasserreiniger) ins Becken gestreut — Wasser glitzert kristallklar!");
      this.emit("purifier_wave", {});
    } else if (this.aufzuchtStep === 1) {
      this.aufzuchtStep = 2;
      this.spawnStarterColony(false);
      this.addLog("Tütchen 2 (Eier & Lebensplasma) gestreut — winzige durchscheinende Larven schlüpfen!");
      this.emit("eggs_drop", {});
    } else if (this.aufzuchtStep === 2) {
      this.aufzuchtStep = 3;
      this.dropFood(7);
      // Distinct 4-stage multi-generational showcase right from the start!
      const stagePlan = [
        { stage: "Älteste/r", age: 255, x: -0.65, y: 1.38, z: 0.25 },
        { stage: "Erwachsen", age: 62,  x:  0.15, y: 1.24, z: 0.38 },
        { stage: "Erwachsen", age: 58,  x:  0.62, y: 1.28, z: 0.30 },
        { stage: "Kind",      age: 20,  x: -0.20, y: 0.98, z: 0.65 },
        { stage: "Kind",      age: 16,  x:  0.95, y: 1.05, z: 0.55 },
        { stage: "Larve",     age: 3,   x:  0.38, y: 1.08, z: 0.62 },
      ];
      this.creatures.forEach((c, idx) => {
        const plan = stagePlan[idx] || { stage: "Kind", age: 18, x: 0, y: 1.1, z: 0.4 };
        c.stage = plan.stage;
        c.age = plan.age;
        c.x = plan.x; c.y = plan.y; c.z = plan.z;
        c.hunger = 94;
        c.mood = 92;
      });
      // Pair Horst & Elfriede as loving starter couple with Klein-Lotti as their baby!
      if (this.creatures.length >= 6) {
        const horst = this.creatures[1];
        const elfriede = this.creatures[2];
        const lotti = this.creatures[5];
        horst.partnerId = elfriede.id;
        elfriede.partnerId = horst.id;
        horst.homeSlot = 0;
        elfriede.homeSlot = 0;
        lotti.parentIds = [horst.id, elfriede.id];
        lotti.gen = 2;
        horst.childrenIds.push(lotti.id);
        elfriede.childrenIds.push(lotti.id);
        horst.socialState = "pair_swim";
        horst.socialTargetId = elfriede.id;
        horst.socialTimer = 14;
        elfriede.socialState = "pair_swim";
        elfriede.socialTargetId = horst.id;
        elfriede.socialTimer = 14;
        this.addDiary(horst, "Schwimmt glücklich Seite an Seite mit Elfriede.");
        this.addDiary(elfriede, "Hütet zusammen mit Horst die kleine Larve Lotti.");
      }
      this.pearls += 5;
      this.addLog("Erster Futterlöffel! Alle Altersstufen — von winziger Larve bis zum silbernen Ältesten — tummeln sich im Becken.");
      this.emit("aufzucht_done", {});
    }
    this.save();
  }

  spawnStarterColony(grown = false) {
    const presets = [
      { gender: "M", name: "Werner",   acc: "mustache", body: "#d99a52", crest: "#c27928", trait: "Gemütlich", stage: "Älteste/r", age: 255, x: -0.65, y: 1.38, z: 0.25 },
      { gender: "M", name: "Horst",    acc: "mustache", body: "#f4b266", crest: "#d96326", trait: "Fleißig",   stage: "Erwachsen", age: 62,  x:  0.15, y: 1.24, z: 0.38 },
      { gender: "F", name: "Elfriede", acc: "bow",      body: "#f8c86c", crest: "#2d9589", trait: "Romantisch",stage: "Erwachsen", age: 58,  x:  0.62, y: 1.28, z: 0.30 },
      { gender: "F", name: "Uschi",    acc: "hair",     body: "#f5a982", crest: "#4c84c8", trait: "Neugierig", stage: "Kind",      age: 20,  x: -0.20, y: 0.98, z: 0.65 },
      { gender: "M", name: "Günter",   acc: "none",     body: "#ee9b5c", crest: "#cf4b38", trait: "Frech",     stage: "Kind",      age: 16,  x:  0.95, y: 1.05, z: 0.55 },
      { gender: "F", name: "Lotti",    acc: "none",     body: "#fae09e", crest: "#df6c48", trait: "Neugierig", stage: "Larve",     age: 3,   x:  0.38, y: 1.08, z: 0.62 },
    ];
    for (const p of presets) {
      this.createCreature({
        ...p,
        stage: grown ? p.stage : "Larve",
        age: grown ? p.age : 2,
        gen: p.name === "Lotti" ? 2 : 1,
      });
    }
    if (grown && this.creatures.length >= 6) {
      const horst = this.creatures[1];
      const elfriede = this.creatures[2];
      const lotti = this.creatures[5];
      horst.partnerId = elfriede.id;
      elfriede.partnerId = horst.id;
      horst.homeSlot = 0;
      elfriede.homeSlot = 0;
      lotti.parentIds = [horst.id, elfriede.id];
      horst.childrenIds.push(lotti.id);
      elfriede.childrenIds.push(lotti.id);
      horst.socialState = "pair_swim"; horst.socialTargetId = elfriede.id; horst.socialTimer = 14;
      elfriede.socialState = "pair_swim"; elfriede.socialTargetId = horst.id; elfriede.socialTimer = 14;
    }
  }

  createCreature(opts = {}) {
    const gender = opts.gender || (Math.random() < 0.5 ? "M" : "F");
    const used = new Set(this.creatures.map(c => c.name));
    const pool = gender === "M" ? NAMES_M : NAMES_F;
    const avail = pool.filter(n => !used.has(n));
    const name = opts.name || (avail.length ? pick(avail) : `${pick(pool)} ${this.nextId}`);

    let accessory = opts.acc;
    if (!accessory) {
      const r = Math.random();
      if (gender === "F") accessory = r < 0.48 ? "bow" : (r < 0.85 ? "hair" : "none");
      else accessory = r < 0.48 ? "mustache" : "none";
    }

    const x = opts.x ?? (Math.random() - 0.5) * 3.4;
    const y = opts.y ?? (0.85 + Math.random() * 1.15);
    const z = opts.z ?? ((Math.random() - 0.5) * 1.8 + 0.25);

    const c = {
      id: this.nextId++,
      name,
      gender,
      gen: opts.gen || 1,
      stage: opts.stage || "Larve", // Larve -> Kind -> Erwachsen -> Älteste/r
      age: opts.age ?? 0,
      trait: opts.trait || pick(TRAITS),
      bodyColor: opts.body || pick(BODY_PALETTE),
      crestColor: opts.crest || pick(CREST_PALETTE),
      accessory,
      isRoyal: false,
      hunger: 88,
      mood: 88,
      energy: 92,
      partnerId: null,
      parentIds: opts.parentIds || [],
      childrenIds: [],
      homeSlot: null,
      x, y, z,
      vx: (Math.random() - 0.5) * 0.2,
      vy: 0,
      vz: (Math.random() - 0.5) * 0.2,
      tx: x + (Math.random() - 0.5) * 1.2,
      ty: y + (Math.random() - 0.5) * 0.4,
      tz: z + (Math.random() - 0.5) * 0.9,
      rotY: Math.random() * Math.PI * 2,
      pitch: 0,
      roll: 0,
      turnRate: 0,
      swimSpeed: 0.4,
      swimPhase: Math.random() * Math.PI * 2,
      finFlare: 0,
      burstTimer: 0,
      socialState: "idle", // idle | pair_swim | nuzzle | escort_child | bubble_surf | rivalry | forage | sleep
      socialTargetId: null,
      socialTimer: 0,
      activity: "Erkundet das Flussbett",
      bubbleIcon: null,
      bubbleTimer: 0,
      diary: [`Tag ${this.day}, ${this.formatTime()}: Im Becken geschlüpft!`],
      socialCooldown: 5 + Math.random() * 8,
      retargetTimer: 1.5 + Math.random() * 3,
      phaseOffset: Math.random() * Math.PI * 2,
    };
    this.creatures.push(c);
    this.emit("creature_added", c);
    return c;
  }

  addDiary(c, text) {
    c.diary.unshift(`Tag ${this.day}, ${this.formatTime()}: ${text}`);
    if (c.diary.length > 10) c.diary.length = 10;
  }

  // ---------- PLAYER TOOLS ----------
  dropFood(count = 6) {
    for (let i = 0; i < count; i++) {
      this.foodPellets.push({
        id: Math.random(),
        x: (Math.random() - 0.5) * 3.0,
        y: 2.05 + Math.random() * 0.25,
        z: (Math.random() - 0.5) * 1.5 + 0.2,
        vy: -0.18 - Math.random() * 0.10,
        eaten: false
      });
    }
    this.emit("food_dropped", { count });

    if (this.activeCrisis && this.activeCrisis.type === "clan_zoff") {
      this.resolveCrisis("Der Leckerbissen hat den Clan-Zoff sofort in ein gemeinsames Festmahl verwandelt! (+8 Perlen)", 8);
    }
  }

  cleanWater() {
    this.waterQuality = clamp(this.waterQuality + 22, 0, 100);
    this.oxygen = clamp(this.oxygen + 8, 0, 100);
    this.emit("water_cleaned", {});

    if (this.activeCrisis && this.activeCrisis.type === "algenbluete") {
      this.activeCrisis.progress += 55;
      if (this.activeCrisis.progress >= 100) {
        this.resolveCrisis("Algenblüte beseitigt — das Wasser funkelt wieder kristallklar! (+10 Perlen)", 10);
      } else {
        this.emit("toast", "Algenblüte weicht zurück — noch einmal pflegen oder Lampe dimmen!");
      }
    } else {
      this.emit("toast", "Wasserpflege angewendet · Wasser kristallklar");
    }
  }

  boostBubbles() {
    this.oxygen = clamp(this.oxygen + 24, 0, 100);
    for (const c of this.creatures) {
      c.mood = clamp(c.mood + 10, 0, 100);
      // Encourage playful bubble-stream surfing!
      if (Math.random() < 0.65 && c.socialState !== "rivalry") {
        c.socialState = "bubble_surf";
        c.socialTimer = 7 + Math.random() * 4;
        c.activity = "Surft fröhlich im Blubber-Strom";
      }
    }
    this.emit("bubble_boost", {});

    if (this.activeCrisis && this.activeCrisis.type === "clan_zoff") {
      this.resolveCrisis("Die Blubber-Party hat alle Gemüter beruhigt! (+8 Perlen)", 8);
    } else {
      this.emit("toast", "Blubber-Pumpe aufgedreht · Sauerstoff & Stimmung steigen!");
    }
  }

  cycleLamp() {
    this.lampMode = (this.lampMode + 1) % 3;
    const labels = ["Gedimmt", "Warm", "Wärmelampe"];
    this.emit("lamp_changed", { mode: this.lampMode, label: labels[this.lampMode] });

    if (this.activeCrisis && this.activeCrisis.type === "algenbluete" && this.lampMode === 0) {
      this.activeCrisis.progress += 55;
      if (this.activeCrisis.progress >= 100) {
        this.resolveCrisis("Gedimmtes Licht hat die Algenblüte gestoppt! (+10 Perlen)", 10);
      }
    }
    if (this.activeCrisis && this.activeCrisis.type === "kaeltewelle" && this.lampMode === 2) {
      this.activeCrisis.progress += 65;
      this.temperature = Math.min(23.5, this.temperature + 3.2);
      if (this.activeCrisis.progress >= 100) {
        this.resolveCrisis("Die Wärmelampe hat das Becken gemütlich aufgeheizt! (+10 Perlen)", 10);
      } else {
        this.emit("toast", "Wärmelampe aktiv — Temperatur steigt wieder!");
      }
    }
    return labels[this.lampMode];
  }

  handleSnailChoice(tame) {
    if (!this.activeCrisis || this.activeCrisis.type !== "snail") return;
    if (tame) {
      this.snailTamed = true;
      this.resolveCrisis("Mini-Wasserschnecke „Schnecki“ gezähmt! Sie hält die Scheiben sauber. (+12 Perlen)", 12);
    } else {
      this.resolveCrisis("Die Mini-Wasserschnecke wurde sanft aus dem Becken geleitet. (+5 Perlen)", 5);
    }
  }

  // ---------- CRISES / EVENTS ----------
  triggerCrisis(forcedType = null) {
    if (this.activeCrisis || this.aufzuchtStep < 3) return false;
    const pool = ["algenbluete", "kaeltewelle", "clan_zoff"];
    if (!this.snailTamed) pool.push("snail");
    const type = forcedType || pick(pool);

    if (type === "algenbluete") {
      this.activeCrisis = {
        type, icon: "🌿", title: "Algenblüte!",
        hint: "Wasserpflege nutzen oder Lampe dimmen", progress: 0, timer: 90,
      };
      this.waterQuality = Math.max(42, this.waterQuality - 32);
      this.oxygen = Math.max(55, this.oxygen - 20);
      this.addLog("Krise: Eine Algenblüte trübt das Becken grünlich ein!");
    } else if (type === "kaeltewelle") {
      this.activeCrisis = {
        type, icon: "❄️", title: "Kältewelle im Zimmer!",
        hint: "Schreibtischlampe auf „Wärme“ stellen", progress: 0, timer: 90,
      };
      this.temperature = 16.5;
      this.addLog("Krise: Zimmertemperatur fällt — die Sea-Monkeys kuscheln an der Burg!");
    } else if (type === "clan_zoff") {
      this.activeCrisis = {
        type, icon: "⛈️", title: "Clan-Zoff an der Burg!",
        hint: "Futterlöffel oder Blubber-Pumpe nutzen", progress: 0, timer: 90,
      };
      // Set two adult/older Sea-Monkeys into visible fin-flaring rivalry circling!
      const adults = this.creatures.filter(c => c.stage !== "Larve");
      if (adults.length >= 2) {
        adults[0].socialState = "rivalry"; adults[0].socialTargetId = adults[1].id; adults[0].socialTimer = 20;
        adults[1].socialState = "rivalry"; adults[1].socialTargetId = adults[0].id; adults[1].socialTimer = 20;
        adults[0].activity = `Zankt sich mit ${adults[1].name} um den Burgturm!`;
        adults[1].activity = `Kontert ${adults[0].name} mit gespreizter Rückenflosse!`;
      }
      this.addLog("Ereignis: Zwei Sea-Monkeys zanken sich mit gespreizten Flossen an der Burg!");
    } else if (type === "snail") {
      this.activeCrisis = {
        type, icon: "🐌", title: "Besucher: Wasserschnecke!",
        hint: "Antippen oder zähmen als Algenputzer", progress: 0, timer: 120,
      };
      this.addLog("Besucher: Eine niedliche Mini-Wasserschnecke kriecht über das Flussbett!");
    }

    this.emit("crisis_started", this.activeCrisis);
    return true;
  }

  resolveCrisis(message, rewardPearls = 8) {
    const old = this.activeCrisis;
    this.activeCrisis = null;
    this.crisisCooldown = 55 + Math.random() * 35;
    this.pearls += rewardPearls;
    this.waterQuality = Math.min(100, this.waterQuality + 15);
    this.oxygen = Math.min(100, this.oxygen + 12);
    for (const c of this.creatures) {
      if (c.socialState === "rivalry") {
        c.socialState = "idle";
        c.socialTargetId = null;
        c.finFlare = 0;
      }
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
    if (this.epoch === 1 && pop >= 4 && this.pearls >= 10) next = 2;
    else if (this.epoch === 2 && pop >= 6 && hasCouple && this.pearls >= 30) next = 3;
    else if (this.epoch === 3 && pop >= 8 && hasGen2 && this.pearls >= 60) next = 4;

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
        this.addDiary(adult, "Wurde zum Oberhaupt des Burg-Königreichs gekrönt!");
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

    const algaeDrain = this.activeCrisis?.type === "algenbluete" ? 0.35 : 0.04;
    const snailBonus = this.snailTamed ? 0.06 : 0;
    this.waterQuality = clamp(this.waterQuality + (snailBonus - algaeDrain) * dt, 25, 100);
    this.oxygen = clamp(this.oxygen - 0.03 * dt + 0.02 * dt, 35, 100);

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

    // Food flakes drifting gently down with organic water current
    for (const f of this.foodPellets) {
      if (f.eaten) continue;
      f.y = Math.max(0.28, f.y + f.vy * dt);
      f.x += Math.sin(this.simTime * 1.4 + f.id * 20) * 0.05 * dt;
      f.z += Math.cos(this.simTime * 1.1 + f.id * 17) * 0.04 * dt;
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
      case "Larve":     return { spdMult: 1.24, cadence: 1.65, radius: 0.22 };
      case "Kind":      return { spdMult: 1.12, cadence: 1.32, radius: 0.32 };
      case "Älteste/r": return { spdMult: 0.68, cadence: 0.72, radius: 0.56 };
      default:          return { spdMult: 0.96, cadence: 1.00, radius: 0.45 };
    }
  }

  _updateCreature(c, dt, phase) {
    // 1. Noticeable Age & Growth Progression (Larve -> Kind -> Erwachsen -> Älteste/r)
    c.age += dt * 0.75;
    if (c.stage === "Larve" && c.age >= 18) {
      c.stage = "Kind";
      this.addDiary(c, "Ist zu einem flinken Sea-Monkey-Kind herangewachsen!");
      this.emit("stage_up", c);
    } else if (c.stage === "Kind" && c.age >= 46) {
      c.stage = "Erwachsen";
      this.addDiary(c, "Ist nun ausgewachsen und bereit für Abenteuer & Familie!");
      this.emit("stage_up", c);
    } else if (c.stage === "Erwachsen" && c.age >= 220) {
      c.stage = "Älteste/r";
      this.addDiary(c, "Trägt nun silberne Flossenspitzen als weise/r Älteste/r des Beckens.");
      this.emit("stage_up", c);
    }

    // Needs
    c.hunger = clamp(c.hunger - dt * 0.22, 10, 100);
    const moodTarget = (this.waterQuality * 0.5 + this.oxygen * 0.3 + c.hunger * 0.2);
    c.mood += (moodTarget - c.mood) * dt * 0.08;
    c.energy = phase === "night"
      ? clamp(c.energy + dt * 1.1, 10, 100)
      : clamp(c.energy - dt * 0.14, 15, 100);

    if (c.bubbleTimer > 0) {
      c.bubbleTimer -= dt;
      if (c.bubbleTimer <= 0) c.bubbleIcon = null;
    }

    if (c.socialTimer > 0) {
      c.socialTimer -= dt;
      if (c.socialTimer <= 0 && c.socialState !== "rivalry") {
        c.socialState = "idle";
        c.socialTargetId = null;
      }
    }

    const sp = this._getStageParams(c.stage);
    let desiredSpd = (phase === "night" ? 0.26 : 0.62) * sp.spdMult;
    let targetFlare = 0;

    // 2. Priority 1: Food foraging with quick darting & gentle nibble!
    let targetFood = null;
    if (this.foodPellets.length > 0 && c.hunger < 94) {
      let bestD = 999;
      for (const f of this.foodPellets) {
        if (f.eaten) continue;
        const d = Math.hypot(f.x - c.x, f.y - c.y, f.z - c.z);
        if (d < bestD) { bestD = d; targetFood = f; }
      }
    }

    if (targetFood) {
      c.tx = targetFood.x;
      c.ty = targetFood.y;
      c.tz = targetFood.z;
      desiredSpd = 1.18 * sp.spdMult;
      c.activity = "Flitzt zum Futterflöckchen";
      if (Math.hypot(targetFood.x - c.x, targetFood.y - c.y, targetFood.z - c.z) < 0.30) {
        targetFood.eaten = true;
        c.hunger = clamp(c.hunger + 34, 0, 100);
        c.mood = clamp(c.mood + 8, 0, 100);
        c.burstTimer = 0.6;
        c.bubbleIcon = "food";
        c.bubbleTimer = 1.8;
      }
    } else if (c.socialState === "rivalry" && c.socialTargetId) {
      // Natural Clan-Zoff: fin-flared tight circling face-off!
      const rival = this.creatures.find(o => o.id === c.socialTargetId);
      if (rival) {
        targetFlare = 1.0;
        const ang = this.simTime * 2.4 + (c.id % 2) * Math.PI;
        const mx = (c.x + rival.x) * 0.5;
        const mz = (c.z + rival.z) * 0.5;
        c.tx = clamp(mx + Math.cos(ang) * 0.45, -1.8, 1.8);
        c.ty = 1.25 + Math.sin(this.simTime * 3.0 + c.id) * 0.16;
        c.tz = clamp(mz + Math.sin(ang) * 0.45, -0.8, 1.1);
        desiredSpd = 1.15 * sp.spdMult;
      }
    } else if (c.socialState === "nuzzle" && c.socialTargetId) {
      // Gentle courtship circling & nuzzling face-to-face!
      const partner = this.creatures.find(o => o.id === c.socialTargetId);
      if (partner) {
        const ang = this.simTime * 0.9 + (c.id > partner.id ? Math.PI : 0);
        const mx = clamp((c.x + partner.x) * 0.5, -1.6, 1.6);
        const my = clamp((c.y + partner.y) * 0.5, 0.9, 1.9);
        const mz = clamp((c.z + partner.z) * 0.5, -0.6, 1.1);
        c.tx = mx + Math.cos(ang) * 0.28;
        c.ty = my + Math.sin(this.simTime * 1.3 + c.id) * 0.08;
        c.tz = mz + Math.sin(ang) * 0.28;
        desiredSpd = 0.46 * sp.spdMult;
        c.activity = `Kuschelt & flirtet mit ${partner.name}`;
      }
    } else if (c.socialState === "pair_swim" && c.socialTargetId) {
      // Synchronized side-by-side swimming curve!
      const partner = this.creatures.find(o => o.id === c.socialTargetId);
      if (partner) {
        const leader = c.id < partner.id;
        if (leader) {
          c.retargetTimer -= dt;
          if (c.retargetTimer <= 0) {
            c.retargetTimer = 3.5 + Math.random() * 3.0;
            c.tx = (Math.random() - 0.5) * 3.0;
            c.ty = 0.95 + Math.random() * 0.95;
            c.tz = (Math.random() - 0.5) * 1.6 + 0.2;
          }
        } else {
          // Swim gracefully right beside partner!
          const sideX = Math.cos(partner.rotY) * 0.34;
          const sideZ = -Math.sin(partner.rotY) * 0.34;
          c.tx = clamp(partner.x + sideX, -2.1, 2.1);
          c.ty = clamp(partner.y + 0.06, 0.65, 2.2);
          c.tz = clamp(partner.z + sideZ, -1.0, 1.35);
        }
        desiredSpd = 0.60 * sp.spdMult;
        c.activity = `Schwimmt Seite an Seite mit ${partner.name}`;
      }
    } else if (c.socialState === "escort_child" && c.socialTargetId) {
      // Parent escorts their tiny Larve/Kind gently!
      const child = this.creatures.find(o => o.id === c.socialTargetId);
      if (child) {
        c.tx = clamp(child.x + Math.sin(this.simTime * 0.8) * 0.38, -2.0, 2.0);
        c.ty = clamp(child.y + 0.16, 0.68, 2.1);
        c.tz = clamp(child.z + Math.cos(this.simTime * 0.8) * 0.38, -1.0, 1.3);
        desiredSpd = 0.56 * sp.spdMult;
        c.activity = `Begleitet Klein-${child.name} durchs Becken`;
      }
    } else if (c.socialState === "bubble_surf") {
      // Joyful spiraling up the right-side airstone bubble column (x~1.85, z~-0.65)
      const ang = this.simTime * 2.2 + c.phaseOffset;
      const climb = 0.7 + ((this.simTime * 0.5 + c.phaseOffset) % 1.4);
      c.tx = 1.75 + Math.cos(ang) * 0.38;
      c.ty = climb;
      c.tz = -0.55 + Math.sin(ang) * 0.38;
      desiredSpd = 0.85 * sp.spdMult;
      c.activity = "Surft im aufsteigenden Blubber-Strom";
    } else {
      // Standard daily routine
      c.retargetTimer -= dt;
      if (c.retargetTimer <= 0) {
        c.retargetTimer = (c.stage === "Larve" ? 1.6 : 3.2) + Math.random() * 3.8;
        this._pickRoutineTarget(c, phase);
      }
    }

    c.finFlare += (targetFlare - c.finFlare) * Math.min(1, dt * 4.5);

    // 3. Smooth organic 3D steering + gentle separation from neighbors & back cliffs
    let dx = c.tx - c.x;
    let dy = c.ty - c.y;
    let dz = c.tz - c.z;
    const dist = Math.hypot(dx, dy, dz) || 0.001;

    // Gentle speed burst for tiny Larven/Kinder (authentic wriggle-pause cadence!)
    let burstMult = 1.0;
    if (c.stage === "Larve" || c.stage === "Kind") {
      burstMult = 0.72 + 0.52 * Math.max(0, Math.sin(this.simTime * 2.6 + c.phaseOffset));
    }

    let desiredVx = (dx / dist) * Math.min(desiredSpd * burstMult, dist * 0.95);
    let desiredVy = (dy / dist) * Math.min(desiredSpd * 0.65 * burstMult, dist * 0.75);
    let desiredVz = (dz / dist) * Math.min(desiredSpd * burstMult, dist * 0.95);

    // Soft neighbor separation so creatures never clip through each other
    for (const o of this.creatures) {
      if (o.id === c.id) continue;
      const sx = c.x - o.x;
      const sy = c.y - o.y;
      const sz = c.z - o.z;
      const sd = Math.hypot(sx, sy, sz);
      const minSep = (c.socialState === "nuzzle" && o.id === c.socialTargetId) ? 0.24 : 0.42;
      if (sd > 0.001 && sd < minSep) {
        const push = (minSep - sd) * 1.4;
        desiredVx += (sx / sd) * push;
        desiredVy += (sy / sd) * push * 0.5;
        desiredVz += (sz / sd) * push;
      }
    }

    // Soft avoidance of back-left & back-right craggy cliffs (z < -0.55 and |x| > 1.1)
    if (c.z < -0.45 && Math.abs(c.x) > 1.05) {
      desiredVz += 0.65;
      desiredVx -= Math.sign(c.x) * 0.35;
    }

    const accel = c.stage === "Älteste/r" ? 2.1 : 3.2;
    c.vx += (desiredVx - c.vx) * Math.min(1, dt * accel);
    c.vy += (desiredVy - c.vy) * Math.min(1, dt * accel);
    c.vz += (desiredVz - c.vz) * Math.min(1, dt * accel);

    c.x = clamp(c.x + c.vx * dt, -2.35, 2.35);
    c.y = clamp(c.y + c.vy * dt, 0.44, 2.28);
    c.z = clamp(c.z + c.vz * dt, -1.15, 1.42);

    const horizSpd = Math.hypot(c.vx, c.vz);
    const totalSpd = Math.hypot(c.vx, c.vy, c.vz);
    c.swimSpeed = totalSpd;

    // Advance sinusoidal body-wave phase proportional to true forward speed!
    c.swimPhase += dt * (2.6 + totalSpd * 6.8) * sp.cadence;

    // Smooth yaw + natural banking roll into turns + pitch into climbs/dives!
    if (horizSpd > 0.03) {
      const targetRot = Math.atan2(c.vx, c.vz);
      const diff = wrapAngle(targetRot - c.rotY);
      const turnStep = diff * Math.min(1, dt * (c.stage === "Älteste/r" ? 3.2 : 4.8));
      c.turnRate = turnStep / Math.max(dt, 0.01);
      c.rotY = wrapAngle(c.rotY + turnStep);
    } else {
      c.turnRate *= 0.9;
    }

    const targetPitch = clamp(-Math.atan2(c.vy, Math.max(0.18, horizSpd)) * 0.65, -0.45, 0.45);
    const targetRoll = clamp(-c.turnRate * 0.22, -0.38, 0.38);
    c.pitch += (targetPitch - c.pitch) * Math.min(1, dt * 4.5);
    c.roll += (targetRoll - c.roll) * Math.min(1, dt * 5.0);

    // 4. Periodic Social & Work Events
    c.socialCooldown -= dt;
    if (c.socialCooldown <= 0 && phase !== "night") {
      c.socialCooldown = 9 + Math.random() * 10;
      this._doSocialOrWork(c, phase);
    }
  }

  _pickRoutineTarget(c, phase) {
    if (this.activeCrisis?.type === "kaeltewelle") {
      c.tx = (Math.random() - 0.5) * 1.1;
      c.ty = 0.72 + Math.random() * 0.45;
      c.tz = -0.15 + (Math.random() - 0.5) * 0.7;
      c.activity = "Kuschelt sich wegen Kälte an die Burg";
      return;
    }

    if (phase === "night") {
      const homeX = c.homeSlot === 0 ? -1.45 : c.homeSlot === 1 ? 1.45 : 0.0;
      const homeZ = c.homeSlot !== null ? 0.55 : -0.15;
      c.tx = homeX + (Math.random() - 0.5) * 0.55;
      c.ty = 0.48 + Math.random() * 0.24;
      c.tz = homeZ + (Math.random() - 0.5) * 0.45;
      c.socialState = "sleep";
      c.activity = "Ruht friedlich am Flussbett";
      return;
    }

    if (c.socialState === "sleep") c.socialState = "idle";

    // Tiny Larven & Kinder naturally gravitate near their parents or sunlit valley!
    if ((c.stage === "Larve" || c.stage === "Kind") && c.parentIds.length > 0 && Math.random() < 0.55) {
      const parent = this.creatures.find(o => o.id === c.parentIds[0]);
      if (parent) {
        c.tx = clamp(parent.x + (Math.random() - 0.5) * 0.85, -2.0, 2.0);
        c.ty = clamp(parent.y + (Math.random() - 0.5) * 0.35, 0.55, 1.9);
        c.tz = clamp(parent.z + (Math.random() - 0.5) * 0.75, -0.8, 1.3);
        c.activity = `Tummelt sich neugierig bei ${parent.name}`;
        return;
      }
    }

    if (phase === "morning") {
      c.tx = (Math.random() - 0.5) * 3.4;
      c.ty = 1.15 + Math.random() * 0.85;
      c.tz = (Math.random() - 0.5) * 1.8 + 0.2;
      c.activity = "Gleitflug im warmen Morgenlicht";
    } else if (phase === "work") {
      c.tx = (Math.random() - 0.5) * 3.5;
      c.ty = 0.58 + Math.random() * 0.75;
      c.tz = (Math.random() - 0.5) * 1.9 + 0.15;
      c.activity = c.trait === "Fleißig" ? "Inspiziert die verwitterte Burg" : "Sucht Perlen zwischen Moos & Kieseln";
    } else if (phase === "social") {
      if (Math.random() < 0.38) {
        c.socialState = "bubble_surf";
        c.socialTimer = 7 + Math.random() * 4;
        c.activity = "Surft im Blubber-Strom";
      } else {
        c.tx = (Math.random() - 0.5) * 2.6;
        c.ty = 1.0 + Math.random() * 0.9;
        c.tz = (Math.random() - 0.5) * 1.5 + 0.25;
        c.activity = "Tanzt im warmen Wasserlicht";
      }
    } else {
      const partner = c.partnerId ? this.creatures.find(x => x.id === c.partnerId) : null;
      if (partner) {
        c.socialState = Math.random() < 0.5 ? "pair_swim" : "nuzzle";
        c.socialTargetId = partner.id;
        c.socialTimer = 9 + Math.random() * 5;
        partner.socialState = c.socialState;
        partner.socialTargetId = c.id;
        partner.socialTimer = c.socialTimer;
      } else {
        c.tx = (Math.random() - 0.5) * 2.2;
        c.ty = 0.85 + Math.random() * 0.75;
        c.tz = (Math.random() - 0.5) * 1.2 + 0.2;
        c.activity = "Abendrunde an der Steinburg";
      }
    }
  }

  _doSocialOrWork(c, phase) {
    // 1. Gather a pearl during work/morning
    if (phase === "work" && Math.random() < 0.52) {
      const amt = c.trait === "Fleißig" ? 2 : 1;
      this.pearls += amt;
      c.bubbleIcon = "pearl";
      c.bubbleTimer = 2.0;
      if (Math.random() < 0.32) {
        this.addDiary(c, `Hat ${amt} schimmernde Perle(n) im Flussbett entdeckt.`);
      }
      return;
    }

    // 2. Active Parent-Child Escort!
    if (c.childrenIds.length > 0 && c.socialState === "idle" && Math.random() < 0.38) {
      const child = this.creatures.find(o => c.childrenIds.includes(o.id) && (o.stage === "Larve" || o.stage === "Kind"));
      if (child) {
        c.socialState = "escort_child";
        c.socialTargetId = child.id;
        c.socialTimer = 8 + Math.random() * 4;
        return;
      }
    }

    // 3. Coupled Adults: Courtship Nuzzle or Synchronized Pair-Swim!
    if (c.partnerId && c.socialState === "idle" && Math.random() < 0.45) {
      const partner = this.creatures.find(o => o.id === c.partnerId);
      if (partner && partner.socialState === "idle") {
        const mode = Math.random() < 0.5 ? "nuzzle" : "pair_swim";
        c.socialState = mode; c.socialTargetId = partner.id; c.socialTimer = 9;
        partner.socialState = mode; partner.socialTargetId = c.id; partner.socialTimer = 9;
        if (mode === "nuzzle") {
          c.bubbleIcon = "heart"; c.bubbleTimer = 2.4;
          partner.bubbleIcon = "heart"; partner.bubbleTimer = 2.4;
        }
        return;
      }
    }

    // 4. Romance & Couple formation (for uncoupled adults!)
    if ((c.stage === "Erwachsen" || c.stage === "Älteste/r") && !c.partnerId) {
      const cand = this.creatures.find(o =>
        o.id !== c.id && !o.partnerId &&
        (o.stage === "Erwachsen" || o.stage === "Älteste/r") &&
        o.gender !== c.gender
      );
      if (cand && Math.random() < 0.48) {
        c.partnerId = cand.id;
        cand.partnerId = c.id;
        const slot = this.creatures.filter(x => x.homeSlot !== null).length % 2;
        c.homeSlot = slot;
        cand.homeSlot = slot;
        c.socialState = "nuzzle"; c.socialTargetId = cand.id; c.socialTimer = 10;
        cand.socialState = "nuzzle"; cand.socialTargetId = c.id; cand.socialTimer = 10;
        c.bubbleIcon = "heart"; c.bubbleTimer = 3.2;
        cand.bubbleIcon = "heart"; cand.bubbleTimer = 3.2;
        this.addDiary(c, `Hat sich in ${cand.name} verliebt — ein neues Paar!`);
        this.addDiary(cand, `Hat sich in ${c.name} verliebt — ein neues Paar!`);
        this.addLog(`❤️ ${c.name} & ${cand.name} haben eine Familie gegründet!`);
        this.emit("romance", { a: c, b: cand });
        return;
      }
    }

    // 5. Coupled adults have Sea-Monkey babies (max 14 creatures)
    if (c.partnerId && this.creatures.length < 14 && this.waterQuality > 60 && Math.random() < 0.24) {
      const partner = this.creatures.find(o => o.id === c.partnerId);
      if (partner) {
        const baby = this.createCreature({
          gen: Math.max(c.gen, partner.gen) + 1,
          body: Math.random() < 0.5 ? c.bodyColor : partner.bodyColor,
          crest: Math.random() < 0.5 ? c.crestColor : partner.crestColor,
          parentIds: [c.id, partner.id],
          stage: "Larve",
          age: 0,
          x: (c.x + partner.x) * 0.5,
          y: (c.y + partner.y) * 0.5,
          z: (c.z + partner.z) * 0.5,
        });
        c.childrenIds.push(baby.id);
        partner.childrenIds.push(baby.id);
        c.socialState = "escort_child"; c.socialTargetId = baby.id; c.socialTimer = 10;
        c.bubbleIcon = "heart"; c.bubbleTimer = 2.8;
        this.addDiary(c, `Nachwuchs! Klein-${baby.name} (Gen. ${baby.gen}) ist geschlüpft.`);
        this.addDiary(partner, `Nachwuchs! Klein-${baby.name} (Gen. ${baby.gen}) ist geschlüpft.`);
        this.addLog(`🐣 Nachwuchs im Becken: ${baby.name} (Eltern: ${c.name} & ${partner.name})!`);
        this.emit("baby_born", baby);
      }
    }
  }

  // ---------- PERSISTENCE ----------
  save() {
    try {
      const data = {
        aufzuchtStep: this.aufzuchtStep,
        day: this.day,
        hour: this.hour,
        lampMode: this.lampMode,
        waterQuality: this.waterQuality,
        temperature: this.temperature,
        oxygen: this.oxygen,
        pearls: this.pearls,
        epoch: this.epoch,
        nextId: this.nextId,
        snailTamed: this.snailTamed,
        creatures: this.creatures,
        logs: this.logs,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {}
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (!d || typeof d.aufzuchtStep !== "number") return false;
      this.aufzuchtStep = d.aufzuchtStep;
      this.day = d.day || 1;
      this.hour = d.hour ?? 10.2;
      this.lampMode = d.lampMode ?? 1;
      this.waterQuality = d.waterQuality ?? 97;
      this.temperature = d.temperature ?? 23;
      this.oxygen = d.oxygen ?? 95;
      this.pearls = d.pearls ?? 0;
      this.epoch = d.epoch ?? 1;
      this.nextId = d.nextId ?? 1;
      this.snailTamed = !!d.snailTamed;
      this.creatures = Array.isArray(d.creatures) ? d.creatures : [];
      this.logs = Array.isArray(d.logs) ? d.logs : [];
      return true;
    } catch {
      return false;
    }
  }
}
