
import { SeaMonkeySim, EPOCHS } from "./sim.js";
import { AquariumScene } from "./scene.js";
import { SoundEngine } from "./audio.js";

const $ = (id) => document.getElementById(id);

const audio = new SoundEngine();
window.SeaMonkeysAudio = audio;

let selectedCreatureId = null;
let toastTimer = null;

function showToast(msg, ms = 3200) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), ms);
}

const sim = new SeaMonkeySim({
  onEvent(type, payload) {
    if (type === "purifier_wave") {
      audio.playChime([523.25, 659.25, 783.99]);
      scene.spawnPurifierSparkles();
      showToast("✨ Wasserreiniger wirkt — Wasser glitzert kristallklar!");
    } else if (type === "eggs_drop") {
      audio.playChime([440, 554.37, 659.25]);
      scene.spawnEggDrop();
      showToast("🥚 Sea-Monkey-Eier schlüpfen zu winzigen Larven!");
    } else if (type === "aufzucht_done") {
      audio.playEpoch();
      showToast("👑 Deine Retro-Sea-Monkeys leben! Tippe eins an für 1:1 Nahzoom.");
    } else if (type === "food_dropped") {
      audio.playBubble(1.1);
    } else if (type === "water_cleaned") {
      audio.playChime([587.33, 783.99]);
      scene.spawnPurifierSparkles();
    } else if (type === "bubble_boost") {
      audio.playBubble(0.85);
      setTimeout(() => audio.playBubble(1.15), 90);
      setTimeout(() => audio.playBubble(1.35), 180);
    } else if (type === "lamp_changed") {
      $("lbl-lamp").textContent = payload.label;
      showToast(`💡 Schreibtischlampe: ${payload.label}`);
    } else if (type === "seagrass_planted") {
      audio.playChime([440, 554.37, 659.25]);
      showToast(`🌱 ${payload.a.name} & ${payload.b.name} legen ein neues Seegras-Feld an!`);
    } else if (type === "snail_ride") {
      audio.playBubble(1.25);
      showToast(`🐌 ${payload.creature.name} reitet auf der Wasserschnecke!`);
    } else if (type === "romance") {
      audio.playChime([523.25, 659.25, 783.99, 987.77]);
      showToast(`❤️ ${payload.a.name} & ${payload.b.name} sind ein Paar!`);
    } else if (type === "baby_born") {
      audio.playChime([659.25, 783.99, 1046.5]);
      showToast(`🐣 Nachwuchs: ${payload.name} (Gen. ${payload.gen}) ist geschlüpft!`);
    } else if (type === "epoch_changed") {
      audio.playEpoch();
      scene.syncEpochProps();
      showToast(`🏰 Neue Epoche: ${payload.info.roman} · ${payload.info.name}!`, 4500);
    } else if (type === "crisis_started") {
      audio.playWarning();
      updateCrisisPill();
    } else if (type === "crisis_resolved") {
      audio.playEpoch();
      updateCrisisPill();
      showToast(payload.message, 4200);
    } else if (type === "toast") {
      showToast(payload);
    }
    updateAufzuchtUI();
  }
});

const scene = new AquariumScene($("gl"), sim, {
  onSelectCreature(id) {
    selectedCreatureId = id;
    sim.setInspectPaused(id);
    scene.focusCreature(id);
    audio.playBubble(1.25);
    renderInspector();
  },
  onTapEmpty() {
    if (selectedCreatureId != null) {
      selectedCreatureId = null;
      sim.setInspectPaused(null);
      renderInspector();
    }
  },
  onSelectSnail() {
    if (sim.activeCrisis?.type === "snail") {
      sim.handleSnailChoice(true);
    } else if (sim.snailTamed) {
      showToast("🐌 Schnecki putzt fleißig deine Aquarienscheiben!");
    }
  },
  onZoomState(isMacro) {
    $("macro-pill").classList.toggle("hidden", !isMacro);
    $("tool-zoom").classList.toggle("active", isMacro);
    if (isMacro && selectedCreatureId != null) {
      const c = sim.creatures.find(x => x.id === selectedCreatureId);
      $("macro-label").textContent = c ? `1:1 Augenhöhe · ${c.name}` : "1:1 Nahzoom";
    } else {
      $("macro-label").textContent = "1:1 Nahzoom";
    }
  }
});

// ---------- UI SYNC ----------
function updateAufzuchtUI() {
  const card = $("aufzucht-card");
  if (sim.aufzuchtStep >= 3) {
    card.classList.add("hidden");
    return;
  }
  card.classList.remove("hidden");
  if (sim.aufzuchtStep === 0) {
    $("aufzucht-title").textContent = "Schritt 1: Tütchen 1 · Wasserreiniger";
    $("aufzucht-desc").textContent = "Streue den Wasserreiniger ins frische Becken, um das Wasser kristallklar & sauerstoffreich zu machen.";
    $("btn-aufzucht-step").textContent = "Tütchen 1 einstreuen";
  } else if (sim.aufzuchtStep === 1) {
    $("aufzucht-title").textContent = "Schritt 2: Tütchen 2 · Eier & Lebensplasma";
    $("aufzucht-desc").textContent = "Jetzt kommen die getrockneten Sea-Monkey-Eier ins Becken — die ersten Larven erwachen zum Leben!";
    $("btn-aufzucht-step").textContent = "Tütchen 2 einstreuen";
  } else if (sim.aufzuchtStep === 2) {
    $("aufzucht-title").textContent = "Schritt 3: Erster Futterlöffel";
    $("aufzucht-desc").textContent = "Gib den ersten Löffel goldenes Algenfutter hinein, damit deine Sea-Monkeys kräftig heranwachsen!";
    $("btn-aufzucht-step").textContent = "Futterlöffel geben";
  }
}

function updateCrisisPill() {
  const pill = $("crisis-pill");
  const cta = $("crisis-action-btn");
  const cr = sim.activeCrisis;
  if (!cr) {
    pill.classList.add("hidden");
    return;
  }
  pill.classList.remove("hidden");
  $("crisis-icon").textContent = cr.icon;
  $("crisis-title").textContent = cr.title;
  $("crisis-hint").textContent = cr.hint;
  if (cr.type === "snail") {
    cta.textContent = "Zähmen";
    cta.classList.remove("hidden");
  } else {
    cta.classList.add("hidden");
  }
}

function renderInspector() {
  const box = $("inspector");
  if (selectedCreatureId == null) {
    box.classList.add("hidden");
    return;
  }
  const c = sim.creatures.find(x => x.id === selectedCreatureId);
  if (!c) {
    selectedCreatureId = null;
    box.classList.add("hidden");
    return;
  }
  box.classList.remove("hidden");
  $("insp-name").textContent = (c.isRoyal ? "👑 " : "") + c.name;
  $("insp-badge").textContent = (c.pregnant ? `${c.stage} · 🤰 Erwartet Baby` : c.stage);
  $("insp-sub").textContent = `${c.trait} · ${c.gender === "M" ? "Männchen" : "Weibchen"} · Generation ${c.gen}`;
  $("insp-routine").textContent = `Aktuell: ${c.activity}`;
  $("bar-hunger").style.width = `${Math.round(c.hunger)}%`;
  $("bar-mood").style.width = `${Math.round(c.mood)}%`;
  $("bar-energy").style.width = `${Math.round(c.energy)}%`;

  const partner = c.partnerId ? sim.creatures.find(x => x.id === c.partnerId) : null;
  const parents = c.parentIds.map(pid => sim.creatures.find(x => x.id === pid)?.name).filter(Boolean);
  $("insp-family").textContent =
    `Partner: ${partner ? partner.name : "ledig"} · Kinder: ${c.childrenIds.length}` +
    (parents.length ? ` · Eltern: ${parents.join(" & ")}` : "");

  const ul = $("insp-diary");
  ul.innerHTML = "";
  for (const line of c.diary.slice(0, 4)) {
    const li = document.createElement("li");
    li.textContent = "• " + line;
    ul.appendChild(li);
  }
}

function renderChronicleModal() {
  // 1. Epochs
  const epWrap = $("tab-epochs");
  epWrap.innerHTML = "";
  for (const ep of EPOCHS) {
    const unlocked = sim.epoch >= ep.id;
    const div = document.createElement("div");
    div.className = "epoch-card" + (unlocked ? " unlocked" : "");
    div.innerHTML = `
      <div class="epoch-head">
        <span>Epoche ${ep.roman}: ${ep.name}</span>
        <span>${unlocked ? "✓ Aktiv" : "🔒"}</span>
      </div>
      <div class="epoch-desc">${ep.desc}<br/><small style="color:#c8a96e">${ep.reqText}</small></div>
    `;
    epWrap.appendChild(div);
  }

  // 2. Stammbaum
  const treeWrap = $("tab-tree");
  treeWrap.innerHTML = "";
  if (sim.creatures.length === 0) {
    treeWrap.innerHTML = '<div class="log-item">Noch keine Sea-Monkeys geschlüpft.</div>';
  } else {
    for (const c of sim.creatures) {
      const partner = c.partnerId ? sim.creatures.find(x => x.id === c.partnerId) : null;
      const row = document.createElement("div");
      row.className = "tree-row";
      row.innerHTML = `
        <div>
          <div class="tree-name">${c.isRoyal ? "👑 " : ""}${c.name} <small style="color:#c8a96e">(Gen. ${c.gen})</small></div>
          <div class="tree-meta">${c.stage} · ${c.trait} · ${partner ? "❤️ " + partner.name : "ledig"} · Kinder: ${c.childrenIds.length}</div>
        </div>
        <span class="small-gold-btn">1:1</span>
      `;
      row.addEventListener("click", () => {
        $("modal-chronicle").classList.add("hidden");
        selectedCreatureId = c.id;
        scene.enterMacro(c.id);
        renderInspector();
      });
      treeWrap.appendChild(row);
    }
  }

  // 3. Log
  const logWrap = $("tab-log");
  logWrap.innerHTML = "";
  for (const item of sim.logs) {
    const d = document.createElement("div");
    d.className = "log-item";
    d.textContent = item;
    logWrap.appendChild(d);
  }
}

// ---------- BUTTON BINDINGS ----------
$("btn-start-game").addEventListener("click", () => {
  audio.ensure();
  audio.playChime([523.25, 659.25]);
  $("title-overlay").classList.add("hidden");
  updateAufzuchtUI();
  updateCrisisPill();
});

$("btn-aufzucht-step").addEventListener("click", () => {
  audio.ensure();
  sim.advanceAufzucht(false);
});
$("btn-aufzucht-skip").addEventListener("click", () => {
  audio.ensure();
  sim.advanceAufzucht(true);
});

$("btn-audio").addEventListener("click", () => {
  const m = audio.toggleMute();
  $("btn-audio").textContent = m ? "🔇" : "🔊";
});

$("btn-menu").addEventListener("click", () => $("modal-menu").classList.remove("hidden"));
$("btn-close-menu").addEventListener("click", () => $("modal-menu").classList.add("hidden"));
$("btn-menu-crisis").addEventListener("click", () => {
  $("modal-menu").classList.add("hidden");
  if (sim.aufzuchtStep < 3) sim.advanceAufzucht(true);
  if (!sim.triggerCrisis()) showToast("Es läuft bereits ein Ereignis!");
});
$("btn-menu-reset").addEventListener("click", () => {
  $("modal-menu").classList.add("hidden");
  selectedCreatureId = null;
  renderInspector();
  sim.resetState(true);
  scene.syncEpochProps();
  scene.syncCreatures();
  scene.exitMacro();
  updateAufzuchtUI();
  updateCrisisPill();
  showToast("Neues Becken bereit — starte mit Tütchen 1!");
});

// Speed controls
document.querySelectorAll(".spd-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    sim.speed = Number(btn.dataset.speed);
    document.querySelectorAll(".spd-btn").forEach(b => b.classList.toggle("active", b === btn));
  });
});

// Bottom Tool Dock
$("tool-feed").addEventListener("click", () => {
  audio.ensure();
  if (sim.aufzuchtStep === 2) { sim.advanceAufzucht(false); return; }
  sim.dropFood(5);
  showToast("🥄 Futterlöffel: Goldene Algenflocken rieseln herab!");
});
$("tool-clean").addEventListener("click", () => {
  audio.ensure();
  if (sim.aufzuchtStep === 0) { sim.advanceAufzucht(false); return; }
  sim.cleanWater();
});
$("tool-bubble").addEventListener("click", () => {
  audio.ensure();
  sim.boostBubbles();
});
$("tool-lamp").addEventListener("click", () => {
  audio.ensure();
  sim.cycleLamp();
});
$("tool-zoom").addEventListener("click", () => {
  audio.ensure();
  if (scene.isMacro) {
    scene.exitMacro();
  } else {
    scene.enterMacro(selectedCreatureId);
  }
});
$("btn-exit-macro").addEventListener("click", () => {
  sim.setInspectPaused(null);
  scene.exitMacro();
});

$("tool-chronicle").addEventListener("click", () => {
  renderChronicleModal();
  $("modal-chronicle").classList.remove("hidden");
});
$("btn-close-chronicle").addEventListener("click", () => $("modal-chronicle").classList.add("hidden"));

document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    const t = btn.dataset.tab;
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.toggle("active", b === btn));
    ["epochs", "tree", "log"].forEach(k => $("tab-" + k).classList.toggle("hidden", k !== t));
  });
});

// Inspector controls
$("btn-insp-close").addEventListener("click", () => {
  selectedCreatureId = null;
  sim.setInspectPaused(null);
  renderInspector();
});
$("btn-insp-follow").addEventListener("click", () => {
  if (selectedCreatureId != null) scene.enterMacro(selectedCreatureId);
});

// Crisis CTA
$("crisis-action-btn").addEventListener("click", (e) => {
  e.stopPropagation();
  if (sim.activeCrisis?.type === "snail") {
    sim.handleSnailChoice(true);
  }
});

// ---------- E2E TEST HOOK (non-intrusive) ----------
window.__SM_DEBUG__ = {
  sim,
  scene,
  selectFirstCreature() {
    if (!sim.creatures.length) return null;
    selectedCreatureId = sim.creatures[0].id;
    sim.setInspectPaused(selectedCreatureId);
    scene.enterMacro(selectedCreatureId);
    renderInspector();
    return sim.creatures[0].name;
  },
  selectCreatureById(id) {
    const c = sim.creatures.find(x => x.id === id);
    if (!c) return null;
    selectedCreatureId = c.id;
    sim.setInspectPaused(c.id);
    scene.enterMacro(c.id);
    renderInspector();
    return c.name;
  },
  releaseInspect() {
    selectedCreatureId = null;
    sim.setInspectPaused(null);
    renderInspector();
  },
  triggerCrisis(type) {
    return sim.triggerCrisis(type);
  },
  advanceToEpoch(ep) {
    sim.pearls = Math.max(sim.pearls, 65);
    sim.setEpoch(ep);
    scene.syncEpochProps();
    return sim.epoch;
  }
};

// ---------- BOOT ----------
let lastTs = performance.now();
let hudAccum = 0;

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;

  sim.update(dt);
  scene.update(dt);

  hudAccum += dt;
  if (hudAccum >= 0.25) {
    hudAccum = 0;
    $("clock-time").textContent = sim.formatTime();
    $("clock-day").textContent = `Tag ${sim.day}`;
    $("clock-phase").textContent = sim.getPhaseInfo().label;
    $("pearl-count").textContent = String(sim.pearls);
    $("eco-epoch").textContent = EPOCHS[sim.epoch - 1].short;
    $("eco-temp").textContent = `${Math.round(sim.temperature)}°`;
    $("eco-water").textContent = `${Math.round(sim.waterQuality)}%`;
    $("eco-o2").textContent = `${Math.round(sim.oxygen)}%`;
    $("eco-pop").textContent = String(sim.creatures.length);
    if (selectedCreatureId != null) renderInspector();
  }
}

scene.loadAssets().then(() => {
  scene.resize();
  const labels = ["Gedimmt", "Warm", "Wärme"];
  $("lbl-lamp").textContent = labels[sim.lampMode] || "Warm";
  requestAnimationFrame(tick);
}).catch(err => {
  console.error("Asset load failed:", err);
  showToast("Fehler beim Laden der 3D-Modelle!");
});
