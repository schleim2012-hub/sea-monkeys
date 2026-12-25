
const SAVE_KEY = "seamonkeys_1979_v01_save";

const NAMES_M = ["Horst", "Günter", "Manni", "Klaus", "Kalle", "Werner", "Dieter", "Otto", "Heinz", "Rolf", "Uwe", "Bernd", "Jürgen", "Willi"];
const NAMES_F = ["Elfriede", "Hildegard", "Uschi", "Bärbel", "Renate", "Gisela", "Helga", "Gerda", "Ingrid", "Monika", "Traudel", "Waltraud", "Erika", "Lotti"];
const TRAITS = ["Frech", "Fleißig", "Romantisch", "Gemütlich", "Neugierig"];

const BODY_PALETTE = [
  "#f7b65b", // classic 1979 golden peach
  "#f4a261", // warm apricot
  "#ffd166", // sunny retro gold
  "#f29e74", // coral blush
  "#e9c46a", // honey sand
  "#ffaf87", // peach pop
];
const CREST_PALETTE = [
  "#df6a28", // burnt orange
  "#d94e3b", // coral red
  "#2a9d8f", // retro turquoise
  "#e76f51", // terracotta
  "#c97b2b", // amber
  "#5a8fd6", // sky fin
];

export const EPOCHS = [
  {
    id: 1,
    roman: "I",
    name: "Ur-Schwarm",
    short: "I · Ur-Schwarm",
    desc: "Die ersten Sea-Monkeys schlüpfen im klaren Messing-Becken, entdecken Sand, Wasserpflanzen und Blubberstein.",
    reqText: "Start-Epoche (Aufzucht abschließen)"
  },
  {
    id: 2,
    roman: "II",
    name: "Muschel-Dorf",
    short: "II · Muschel-Dorf",
    desc: "Ausgewachsene Paare ziehen in gemütliche 3D-Muschelhäuser ein und sammeln glänzende Perlen.",
    reqText: "Benötigt: 4 Bewohner & 10 Perlen"
  },
  {
    id: 3,
    roman: "III",
    name: "Königreich der Burg",
    short: "III · Burg-Königreich",
    desc: "Die versunkene Retro-Burg wird mit Türmen & Königsspitze ausgebaut — ein Sea-Monkey erhält die goldene Krone!",
    reqText: "Benötigt: 6 Bewohner, 1 Paar & 30 Perlen"
  },
  {
    id: 4,
    roman: "IV",
    name: "Goldenes Retro-Zeitalter",
    short: "IV · Goldenes Zeitalter",
    desc: "Die blubbernde Schatztruhe öffnet sich, festliche Lichter erhellen das Becken und ganze Dynastien blühen auf.",
    reqText: "Benötigt: 8 Bewohner, Generation 2+ & 60 Perlen"
  }
];

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

export class SeaMonkeySim {
  constructor(callbacks = {}) {
    this.cb = callbacks; // onEvent(type, payload)
    this.resetState(false);
    this.load();
  }

  resetState(clearStorage = true) {
    if (clearStorage) {
      try { localStorage.removeItem(SAVE_KEY); } catch {}
    }
    this.aufzuchtStep = 0; // 0: purifier, 1: eggs, 2: feed, 3: done!
    this.day = 1;
    this.hour = 8.5; // 0..24
    this.speed = 1;  // 0, 1, 3, 6
    this.lampMode = 1; // 0=Dim (Moon/Cool), 1=Warm (Normal), 2=Heat (Wärmelampe)
    this.waterQuality = 96;
    this.temperature = 23.0; // ideal 21..25 C
    this.oxygen = 94;
    this.pearls = 0;
    this.epoch = 1;
    this.nextId = 1;
    this.creatures = [];
    this.foodPellets = []; // { id, x, y, z, vy, eaten }
    this.logs = [];
    this.activeCrisis = null; // { type, title, hint, progress, timer, snailPos }
    this.snailTamed = false;
    this.crisisCooldown = 36; // sim seconds before first random crisis
    this.saveTimer = 0;
    this.routineTick = 0;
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
      this.addLog("20-DM Komplett-Set angesetzt — die ersten Sea-Monkeys leben!");
      this.emit("aufzucht_done", {});
      this.save();
      return;
    }

    if (this.aufzuchtStep === 0) {
      this.aufzuchtStep = 1;
      this.waterQuality = 100;
      this.oxygen = 100;
      this.addLog("Tütchen 1 (Wasserreiniger) ins Becken gestreut — Wasser glitzert!");
      this.emit("purifier_wave", {});
    } else if (this.aufzuchtStep === 1) {
      this.aufzuchtStep = 2;
      this.spawnStarterColony(false);
      this.addLog("Tütchen 2 (Eier & Lebensplasma) gestreut — winzige Larven schlüpfen!");
      this.emit("eggs_drop", {});
    } else if (this.aufzuchtStep === 2) {
      this.aufzuchtStep = 3;
      this.dropFood(6);
      // Fast-track 3 starters into young adults so Pete immediately sees iconic 3D retro Sea-Monkeys!
      this.creatures.forEach((c, idx) => {
        if (idx < 3) {
          c.age = 48;
          c.stage = "Erwachsen";
        } else {
          c.age = 16;
          c.stage = "Kind";
        }
        c.hunger = 95;
        c.mood = 92;
      });
      this.pearls += 4;
      this.addLog("Erster Futterlöffel! Deine Sea-Monkeys wachsen prächtig heran.");
      this.emit("aufzucht_done", {});
    }
    this.save();
  }

  spawnStarterColony(grown = false) {
    const presets = [
      { gender: "M", name: "Horst",  acc: "mustache", body: "#f7b65b", crest: "#df6a28", trait: "Fleißig" },
      { gender: "F", name: "Elfriede", acc: "bow",    body: "#ffd166", crest: "#2a9d8f", trait: "Romantisch" },
      { gender: "M", name: "Günter", acc: "none",     body: "#f4a261", crest: "#d94e3b", trait: "Frech" },
      { gender: "F", name: "Uschi",  acc: "hair",     body: "#ffaf87", crest: "#5a8fd6", trait: "Neugierig" },
      { gender: "M", name: "Manni",  acc: "none",     body: "#e9c46a", crest: "#e76f51", trait: "Gemütlich" },
    ];
    for (const p of presets) {
      this.createCreature({
        ...p,
        stage: grown ? "Erwachsen" : "Larve",
        age: grown ? 45 : 2,
        gen: 1,
      });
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
      if (gender === "F") accessory = r < 0.45 ? "bow" : (r < 0.85 ? "hair" : "none");
      else accessory = r < 0.45 ? "mustache" : "none";
    }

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
      accessory, // none | bow | mustache | hair | crown
      isRoyal: false,
      hunger: 88,
      mood: 86,
      energy: 92,
      partnerId: null,
      parentIds: opts.parentIds || [],
      childrenIds: [],
      homeSlot: null, // 0,1,2 shell or 'castle'
      x: (Math.random() - 0.5) * 4.0,
      y: 0.7 + Math.random() * 1.5,
      z: (Math.random() - 0.5) * 2.4,
      vx: 0, vy: 0, vz: 0,
      tx: (Math.random() - 0.5) * 4.2,
      ty: 0.8 + Math.random() * 1.6,
      tz: (Math.random() - 0.5) * 2.4,
      rotY: Math.random() * Math.PI * 2,
      activity: "Erkundet das Becken",
      bubbleIcon: null, // heart | music | chat | pearl | storm | zzz | food
      bubbleTimer: 0,
      diary: [`Tag ${this.day}, ${this.formatTime()}: Im Becken geschlüpft!`],
      socialCooldown: 6 + Math.random() * 10,
      retargetTimer: 1 + Math.random() * 3,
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
  dropFood(count = 5) {
    for (let i = 0; i < count; i++) {
      this.foodPellets.push({
        id: Math.random(),
        x: (Math.random() - 0.5) * 3.6,
        y: 2.15 + Math.random() * 0.20,
        z: (Math.random() - 0.5) * 2.0,
        vy: -0.22 - Math.random() * 0.12,
        eaten: false
      });
    }
    this.emit("food_dropped", { count });

    // Resolves Clan-Zoff crisis!
    if (this.activeCrisis && this.activeCrisis.type === "clan_zoff") {
      this.resolveCrisis("Der Leckerbissen hat den Clan-Zoff sofort in eine Party verwandelt! (+8 Perlen)", 8);
    }
  }

  cleanWater() {
    this.waterQuality = clamp(this.waterQuality + 22, 0, 100);
    this.oxygen = clamp(this.oxygen + 8, 0, 100);
    this.emit("water_cleaned", {});

    if (this.activeCrisis && this.activeCrisis.type === "algenbluete") {
      this.activeCrisis.progress += 55;
      if (this.activeCrisis.progress >= 100) {
        this.resolveCrisis("Algenblüte beseitigt — das Wasser funkelt wieder! (+10 Perlen)", 10);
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
      if (Math.random() < 0.5) {
        c.bubbleIcon = "music";
        c.bubbleTimer = 3.2;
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
        type,
        icon: "🌿",
        title: "Algenblüte!",
        hint: "Wasserpflege nutzen oder Lampe dimmen",
        progress: 0,
        timer: 90,
      };
      this.waterQuality = Math.max(42, this.waterQuality - 32);
      this.oxygen = Math.max(55, this.oxygen - 20);
      this.addLog("Krise: Eine Algenblüte trübt das Becken grünlich ein!");
    } else if (type === "kaeltewelle") {
      this.activeCrisis = {
        type,
        icon: "❄️",
        title: "Kältewelle im Zimmer!",
        hint: "Schreibtischlampe auf „Wärme“ stellen",
        progress: 0,
        timer: 90,
      };
      this.temperature = 16.5;
      this.addLog("Krise: Zimmertemperatur fällt — die Sea-Monkeys kuscheln an der Burg!");
    } else if (type === "clan_zoff") {
      this.activeCrisis = {
        type,
        icon: "⛈️",
        title: "Clan-Zoff an der Burg!",
        hint: "Futterlöffel oder Blubber-Pumpe nutzen",
        progress: 0,
        timer: 90,
      };
      this.creatures.slice(0, 3).forEach(c => {
        c.bubbleIcon = "storm";
        c.bubbleTimer = 10;
      });
      this.addLog("Ereignis: Zwei Sea-Monkey-Familien zanken sich um den Burgturm!");
    } else if (type === "snail") {
      this.activeCrisis = {
        type,
        icon: "🐌",
        title: "Besucher: Wasserschnecke!",
        hint: "Antippen oder zähmen als Algenputzer",
        progress: 0,
        timer: 120,
      };
      this.addLog("Besucher: Eine niedliche Mini-Wasserschnecke kriecht über den Sand!");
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

    if (next > this.epoch) {
      this.setEpoch(next);
    }
  }

  setEpoch(newEpoch) {
    if (newEpoch <= this.epoch || newEpoch > 4) return;
    this.epoch = newEpoch;
    const ep = EPOCHS[newEpoch - 1];
    this.addLog(`NEUE EPOCHE: ${ep.roman} · ${ep.name}!`);

    if (newEpoch === 3) {
      // Elect a crowned King/Queen!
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

    // 24h Aquarium Clock: 1 full day = ~3.5 minutes at 1x speed
    this.hour += dt * (24 / 210);
    if (this.hour >= 24) {
      this.hour -= 24;
      this.day += 1;
      this.addLog(`Tag ${this.day} bricht an im Sea-Monkey-Becken.`);
    }

    // Ecosystem physics
    const targetTemp = this.activeCrisis?.type === "kaeltewelle"
      ? (this.lampMode === 2 ? 23.0 : 16.5)
      : (this.lampMode === 0 ? 20.5 : this.lampMode === 1 ? 23.0 : 25.5);
    this.temperature += (targetTemp - this.temperature) * dt * 0.25;

    // Auto-resolve kaeltewelle once warm enough
    if (this.activeCrisis?.type === "kaeltewelle" && this.lampMode === 2 && this.temperature >= 21.8) {
      this.resolveCrisis("Das Becken ist wieder wohlig warm! (+10 Perlen)", 10);
    }

    // Water quality & O2 drift
    const algaeDrain = this.activeCrisis?.type === "algenbluete" ? 0.35 : 0.04;
    const snailBonus = this.snailTamed ? 0.06 : 0;
    this.waterQuality = clamp(this.waterQuality + (snailBonus - algaeDrain) * dt, 25, 100);
    this.oxygen = clamp(this.oxygen - 0.03 * dt + 0.02 * dt, 35, 100);

    // Crisis timer
    if (this.aufzuchtStep >= 3) {
      if (!this.activeCrisis) {
        this.crisisCooldown -= dt;
        if (this.crisisCooldown <= 0) {
          this.triggerCrisis();
        }
      } else {
        this.activeCrisis.timer -= dt;
        if (this.activeCrisis.timer <= 0) {
          this.resolveCrisis("Das Ereignis hat sich von selbst beruhigt.", 2);
        }
      }
    }

    // Food pellets falling
    for (const f of this.foodPellets) {
      if (f.eaten) continue;
      f.y = Math.max(0.28, f.y + f.vy * dt);
      f.x += Math.sin(this.hour * 10 + f.id * 20) * 0.04 * dt;
    }
    this.foodPellets = this.foodPellets.filter(f => !f.eaten);

    // Update creatures
    const phase = this.getPhaseInfo().id;
    for (const c of this.creatures) {
      this._updateCreature(c, dt, phase);
    }

    // Periodic social & epoch checks
    this.routineTick += dt;
    if (this.routineTick >= 2.5) {
      this.routineTick = 0;
      this.checkEpochProgress();
    }

    // Auto-save every 15 real seconds
    this.saveTimer += realDt;
    if (this.saveTimer >= 15) {
      this.saveTimer = 0;
      this.save();
    }
  }

  _updateCreature(c, dt, phase) {
    // Age & growth
    c.age += dt * 0.55;
    if (c.stage === "Larve" && c.age >= 14) {
      c.stage = "Kind";
      this.addDiary(c, "Ist zu einem neugierigen Sea-Monkey-Kind herangewachsen!");
      this.emit("stage_up", c);
    } else if (c.stage === "Kind" && c.age >= 38) {
      c.stage = "Erwachsen";
      this.addDiary(c, "Ist nun ausgewachsen und bereit für Abenteuer & Familie!");
      this.emit("stage_up", c);
    } else if (c.stage === "Erwachsen" && c.age >= 240) {
      c.stage = "Älteste/r";
      this.addDiary(c, "Gilt nun als weise/r Älteste/r des Beckens.");
    }

    // Needs
    c.hunger = clamp(c.hunger - dt * 0.22, 10, 100);
    const moodTarget = (this.waterQuality * 0.5 + this.oxygen * 0.3 + c.hunger * 0.2);
    c.mood += (moodTarget - c.mood) * dt * 0.08;
    if (phase === "night") {
      c.energy = clamp(c.energy + dt * 1.1, 10, 100);
    } else {
      c.energy = clamp(c.energy - dt * 0.14, 15, 100);
    }

    if (c.bubbleTimer > 0) {
      c.bubbleTimer -= dt;
      if (c.bubbleTimer <= 0) c.bubbleIcon = null;
    }

    // Seek food if available & hungry
    let targetFood = null;
    if (this.foodPellets.length > 0 && c.hunger < 92) {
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
      c.activity = "Schwimmt zum Futter";
      if (Math.hypot(targetFood.x - c.x, targetFood.y - c.y, targetFood.z - c.z) < 0.35) {
        targetFood.eaten = true;
        c.hunger = clamp(c.hunger + 34, 0, 100);
        c.mood = clamp(c.mood + 8, 0, 100);
        c.bubbleIcon = "food";
        c.bubbleTimer = 2.2;
      }
    } else {
      c.retargetTimer -= dt;
      if (c.retargetTimer <= 0) {
        c.retargetTimer = 2.8 + Math.random() * 4.2;
        this._pickRoutineTarget(c, phase);
      }
    }

    // Smooth steering inside tank interior (x in [-2.55, 2.55], y in [0.48, 2.65], z in [-1.55, 1.55])
    const dx = c.tx - c.x;
    const dy = c.ty - c.y;
    const dz = c.tz - c.z;
    const dist = Math.hypot(dx, dy, dz) || 0.001;
    const spd = phase === "night" ? 0.32 : (targetFood ? 1.15 : 0.68);
    const desiredVx = (dx / dist) * Math.min(spd, dist * 0.9);
    const desiredVy = (dy / dist) * Math.min(spd * 0.7, dist * 0.7);
    const desiredVz = (dz / dist) * Math.min(spd, dist * 0.9);

    c.vx += (desiredVx - c.vx) * Math.min(1, dt * 2.8);
    c.vy += (desiredVy - c.vy) * Math.min(1, dt * 2.8);
    c.vz += (desiredVz - c.vz) * Math.min(1, dt * 2.8);

    c.x = clamp(c.x + c.vx * dt, -2.55, 2.55);
    c.y = clamp(c.y + c.vy * dt, 0.45, 2.68);
    c.z = clamp(c.z + c.vz * dt, -1.55, 1.55);

    if (Math.hypot(c.vx, c.vz) > 0.04) {
      const targetRot = Math.atan2(c.vx, c.vz);
      let diff = targetRot - c.rotY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      c.rotY += diff * Math.min(1, dt * 4.5);
    }

    // Social interactions, pearl gathering & family building
    c.socialCooldown -= dt;
    if (c.socialCooldown <= 0 && phase !== "night") {
      c.socialCooldown = 10 + Math.random() * 12;
      this._doSocialOrWork(c, phase);
    }
  }

  _pickRoutineTarget(c, phase) {
    if (this.activeCrisis?.type === "kaeltewelle") {
      // Huddle near castle!
      c.tx = -0.2 + (Math.random() - 0.5) * 1.1;
      c.ty = 0.75 + Math.random() * 0.55;
      c.tz = -0.3 + (Math.random() - 0.5) * 0.8;
      c.activity = "Kuschelt sich wegen Kälte an die Burg";
      return;
    }

    if (phase === "night") {
      // Sleep near shell home or castle
      const homeX = c.homeSlot === 0 ? -1.85 : c.homeSlot === 1 ? 1.85 : 0.0;
      const homeZ = c.homeSlot !== null ? 0.55 : -0.4;
      c.tx = homeX + (Math.random() - 0.5) * 0.65;
      c.ty = 0.55 + Math.random() * 0.35;
      c.tz = homeZ + (Math.random() - 0.5) * 0.55;
      c.activity = "Schläft friedlich";
      c.bubbleIcon = "zzz";
      c.bubbleTimer = 4.5;
    } else if (phase === "morning") {
      c.tx = (Math.random() - 0.5) * 4.2;
      c.ty = 1.4 + Math.random() * 1.0;
      c.tz = (Math.random() - 0.5) * 2.4;
      c.activity = "Streckt sich & sucht Frühstück";
    } else if (phase === "work") {
      // Gather pearls near castle/sand/kelp
      c.tx = (Math.random() - 0.5) * 4.4;
      c.ty = 0.55 + Math.random() * 0.85;
      c.tz = (Math.random() - 0.5) * 2.5;
      c.activity = c.trait === "Fleißig" ? "Werkelt an der Retro-Burg" : "Sammelt schimmernde Perlen";
    } else if (phase === "social") {
      // Play near air-stone bubbler (right front x~1.9, z~-0.8) or center
      if (Math.random() < 0.45) {
        c.tx = 1.7 + (Math.random() - 0.5) * 0.9;
        c.ty = 1.0 + Math.random() * 1.2;
        c.tz = -0.6 + (Math.random() - 0.5) * 0.9;
        c.activity = "Spielt im Blubber-Strudel";
      } else {
        c.tx = (Math.random() - 0.5) * 3.0;
        c.ty = 1.1 + Math.random() * 1.1;
        c.tz = (Math.random() - 0.5) * 1.8;
        c.activity = "Tratscht & tanzt mit Freunden";
      }
    } else {
      // Family time near castle / partner
      const partner = c.partnerId ? this.creatures.find(x => x.id === c.partnerId) : null;
      if (partner) {
        c.tx = clamp(partner.x + (Math.random() - 0.5) * 0.6, -2.4, 2.4);
        c.ty = clamp(partner.y + (Math.random() - 0.5) * 0.3, 0.6, 2.4);
        c.tz = clamp(partner.z + (Math.random() - 0.5) * 0.6, -1.4, 1.4);
        c.activity = `Verbringt Familienzeit mit ${partner.name}`;
      } else {
        c.tx = (Math.random() - 0.5) * 2.4;
        c.ty = 0.8 + Math.random() * 0.9;
        c.tz = -0.2 + (Math.random() - 0.5) * 1.2;
        c.activity = "Lauscht Geschichten an der Burg";
      }
    }
  }

  _doSocialOrWork(c, phase) {
    // 1. Gather a pearl during work/morning
    if (phase === "work" && Math.random() < 0.55) {
      const amt = c.trait === "Fleißig" ? 2 : 1;
      this.pearls += amt;
      c.bubbleIcon = "pearl";
      c.bubbleTimer = 2.6;
      if (Math.random() < 0.35) {
        this.addDiary(c, `Hat ${amt} glänzende Perle(n) im Sand gefunden.`);
      }
      return;
    }

    // 2. Romance & Couple formation (for adults!)
    if ((c.stage === "Erwachsen" || c.stage === "Älteste/r") && !c.partnerId) {
      const cand = this.creatures.find(o =>
        o.id !== c.id &&
        !o.partnerId &&
        (o.stage === "Erwachsen" || o.stage === "Älteste/r") &&
        o.gender !== c.gender
      );
      if (cand && Math.random() < 0.45) {
        c.partnerId = cand.id;
        cand.partnerId = c.id;
        const slot = this.creatures.filter(x => x.homeSlot !== null).length % 2;
        c.homeSlot = slot;
        cand.homeSlot = slot;
        c.bubbleIcon = "heart"; c.bubbleTimer = 4.0;
        cand.bubbleIcon = "heart"; cand.bubbleTimer = 4.0;
        this.addDiary(c, `Hat sich in ${cand.name} verliebt — ein neues Paar!`);
        this.addDiary(cand, `Hat sich in ${c.name} verliebt — ein neues Paar!`);
        this.addLog(`❤️ ${c.name} & ${cand.name} haben eine Familie gegründet!`);
        this.emit("romance", { a: c, b: cand });
        return;
      }
    }

    // 3. Coupled adults have Sea-Monkey babies (max 14 creatures for crisp 60 FPS on mobile)
    if (c.partnerId && this.creatures.length < 14 && this.waterQuality > 60 && Math.random() < 0.22) {
      const partner = this.creatures.find(o => o.id === c.partnerId);
      if (partner) {
        const baby = this.createCreature({
          gen: Math.max(c.gen, partner.gen) + 1,
          body: Math.random() < 0.5 ? c.bodyColor : partner.bodyColor,
          crest: Math.random() < 0.5 ? c.crestColor : partner.crestColor,
          parentIds: [c.id, partner.id],
          stage: "Larve",
          age: 0,
        });
        c.childrenIds.push(baby.id);
        partner.childrenIds.push(baby.id);
        c.bubbleIcon = "heart"; c.bubbleTimer = 3.5;
        this.addDiary(c, `Nachwuchs! Klein-${baby.name} (Gen. ${baby.gen}) ist geschlüpft.`);
        this.addDiary(partner, `Nachwuchs! Klein-${baby.name} (Gen. ${baby.gen}) ist geschlüpft.`);
        this.addLog(`🐣 Nachwuchs im Becken: ${baby.name} (Eltern: ${c.name} & ${partner.name})!`);
        this.emit("baby_born", baby);
        return;
      }
    }

    // 4. Casual social chat
    if (Math.random() < 0.45) {
      c.bubbleIcon = Math.random() < 0.5 ? "chat" : "music";
      c.bubbleTimer = 2.8;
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
      this.hour = d.hour ?? 8.5;
      this.lampMode = d.lampMode ?? 1;
      this.waterQuality = d.waterQuality ?? 96;
      this.temperature = d.temperature ?? 23;
      this.oxygen = d.oxygen ?? 94;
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
