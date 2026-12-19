const STORAGE_KEY = "pocketpets-v4";
const MIGRATION_SOURCE_KEY = "pocketpets-v3";
const RETIRED_STORAGE_KEYS = ["pocketpets-v1", "pocketpets-v2", "pokepocket-v1"];

RETIRED_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));

const SPECIES = [
  { id: "sparkfox", name: "Sparkfox", type: "Electric fox", color: "#ffe870", sprite: "assets/sprites/voltbit.svg" },
  { id: "mossbun", name: "Mossbun", type: "Leaf bunny", color: "#bff0c4", sprite: "assets/sprites/leaflet.svg" },
  { id: "flamecat", name: "Flamecat", type: "Fire cat", color: "#ffc7a7", sprite: "assets/sprites/emberling.svg" },
  { id: "rippleotter", name: "Rippleotter", type: "Water otter", color: "#bde8ff", sprite: "assets/sprites/tidepaw.svg" },
  { id: "moonmoth", name: "Moonmoth", type: "Glow moth", color: "#efd3b1", sprite: "assets/sprites/glowmoth.svg" }
];

const EGG_SPRITE = "assets/sprites/egg.svg";

const $ = (selector) => document.querySelector(selector);
const today = () => {
  const date = new Date();
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
};
const futureDate = (days) => { const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString().slice(0, 10); };
const clamp = (value, min = 0, max = 100) => Math.max(min, Math.min(max, value));
const money = (value) => `$${Number(value || 0).toFixed(2)}`;
const formatDate = (value) => new Date(`${value}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

function freshPet(species, unlocked = true) {
  return { id: species.id, unlocked, egg: true, hatchClicks: 0, health: 100, hunger: 82, joy: 82, badDays: 0, lastCare: today(), dead: false, needsReearn: false, reearnProgress: 0 };
}

function defaultState() {
  return {
    goal: { name: "Something awesome", target: 100, deadline: futureDate(30) },
    transactions: [],
    petCoins: 0,
    coinProgress: 0,
    loginStreak: 0,
    lastLoginDate: null,
    lastBonusDate: null,
    pets: [freshPet(SPECIES[0])],
    activePetId: SPECIES[0].id,
    milestonesClaimed: 0,
    lastSaveDate: null
  };
}

function carePurchaseCost(name) {
  const match = String(name || "").match(/'s (berry snack|favorite toy|health potion)$/i);
  if (!match) return 0;
  return { "berry snack": 3, "favorite toy": 5, "health potion": 10 }[match[1].toLowerCase()] || 0;
}

function loadState() {
  try {
    const currentSaved = localStorage.getItem(STORAGE_KEY);
    const migrationSaved = localStorage.getItem(MIGRATION_SOURCE_KEY);
    const saved = JSON.parse(currentSaved || migrationSaved);
    if (!saved) return defaultState();
    const base = defaultState();
    const oldIds = { voltbit: "sparkfox", leaflet: "mossbun", emberling: "flamecat", tidepaw: "rippleotter", glowmoth: "moonmoth" };
    const result = {
      ...base,
      ...saved,
      goal: { ...base.goal, ...(saved.goal || {}) },
      transactions: Array.isArray(saved.transactions) ? saved.transactions : [],
      petCoins: Math.max(0, Number(saved.petCoins ?? base.petCoins) || 0),
      coinProgress: Math.max(0, Number(saved.coinProgress ?? base.coinProgress) || 0),
      loginStreak: Math.max(0, Number(saved.loginStreak ?? base.loginStreak) || 0),
      lastLoginDate: saved.lastLoginDate || base.lastLoginDate,
      lastBonusDate: saved.lastBonusDate || base.lastBonusDate,
      pets: Array.isArray(saved.pets) && saved.pets.length ? saved.pets.map((pet) => ({
        ...pet,
        id: oldIds[pet.id] || pet.id,
        egg: typeof pet.egg === "boolean" ? pet.egg : false,
        hatchClicks: Number(pet.hatchClicks || 0),
        needsReearn: Boolean(pet.needsReearn),
        reearnProgress: Number(pet.reearnProgress || 0)
      })) : base.pets,
      activePetId: oldIds[saved.activePetId] || saved.activePetId || base.activePetId
    };
    const cleanTransactions = result.transactions.filter((transaction) => !carePurchaseCost(transaction.name));
    const currencyMigrated = cleanTransactions.length !== result.transactions.length;
    if (currencyMigrated) result.transactions = cleanTransactions;
    if (!currentSaved && migrationSaved) {
      const currentPet = result.pets.find((pet) => pet.id === result.activePetId) || result.pets[0];
      if (currentPet) {
        currentPet.health = 5;
        currentPet.hunger = 5;
        currentPet.joy = 5;
        currentPet.badDays = 4;
        currentPet.lastCare = today();
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(result));
      localStorage.removeItem(MIGRATION_SOURCE_KEY);
    } else if (currencyMigrated) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(result));
    }
    return result;
  } catch (error) {
    return defaultState();
  }
}

let state = loadState();
let selectedType = "in";
let toastTimer;

if (new URLSearchParams(window.location.search).has("set-low-stats")) {
  const currentPet = state.pets.find((pet) => pet.id === state.activePetId) || state.pets[0];
  if (currentPet) {
    currentPet.health = 5;
    currentPet.hunger = 5;
    currentPet.joy = 5;
    currentPet.badDays = 4;
    currentPet.lastCare = today();
    saveState();
  }
  window.history.replaceState({}, "", window.location.pathname);
}

if (new URLSearchParams(window.location.search).has("set-sparkfox-low-stats")) {
  const sparkfox = state.pets.find((pet) => pet.id === "sparkfox");
  if (sparkfox) {
    sparkfox.health = 5;
    sparkfox.hunger = 5;
    sparkfox.joy = 5;
    sparkfox.badDays = 4;
    sparkfox.lastCare = today();
    state.activePetId = sparkfox.id;
    saveState();
  }
  window.history.replaceState({}, "", window.location.pathname);
}

if (new URLSearchParams(window.location.search).has("set-goal-85")) {
  state.goal = { ...state.goal, target: 100 };
  state.transactions = [{
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    name: "Starting savings",
    amount: 85,
    type: "in",
    date: today()
  }];
  state.lastSaveDate = today();
  state.coinProgress = 5;
  saveState();
  window.history.replaceState({}, "", window.location.pathname);
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function activePet() {
  return state.pets.find((pet) => pet.id === state.activePetId) || state.pets[0];
}

function speciesFor(pet) {
  return SPECIES.find((species) => species.id === pet.id) || SPECIES[0];
}

function totals() {
  return state.transactions.reduce((result, transaction) => {
    result[transaction.type] += Number(transaction.amount);
    return result;
  }, { in: 0, out: 0 });
}

function balance() {
  const total = totals();
  return Math.max(0, total.in - total.out);
}

function markPetDead(pet) {
  pet.dead = true;
  pet.unlocked = false;
  pet.needsReearn = true;
  pet.reearnProgress = 0;
  pet.egg = true;
  pet.hatchClicks = 0;
  pet.health = 0;
  if (state.activePetId === pet.id) {
    const next = state.pets.find((item) => item.unlocked && !item.dead);
    if (next) state.activePetId = next.id;
  }
}

function applyTimeDecay() {
  const currentDay = new Date(`${today()}T12:00:00`);
  let changed = false;
  state.pets.forEach((pet) => {
    if (!pet.lastCare) pet.lastCare = today();
    if (pet.egg || pet.dead || !pet.unlocked) return;
    const caredDay = new Date(`${pet.lastCare}T12:00:00`);
    const elapsed = Math.floor((currentDay - caredDay) / 86400000);
    const badPeriods = Math.floor(elapsed / 2);
    if (badPeriods > 0 && !pet.dead) {
      pet.badDays = clamp((pet.badDays || 0) + badPeriods, 0, 5);
      pet.health = clamp((pet.health ?? 100) - badPeriods * 18);
      pet.hunger = clamp((pet.hunger ?? 80) - badPeriods * 24);
      pet.joy = clamp((pet.joy ?? 80) - badPeriods * 17);
      pet.lastCare = today();
      if (pet.badDays >= 5 || pet.health <= 0) {
        markPetDead(pet);
        showToast(`${speciesFor(pet).name} fainted. Earn $10 more to get its egg back.`);
      }
      changed = true;
    }
  });
  if (changed) saveState();
}

function hatchPet(pet) {
  if (!pet || !pet.unlocked || pet.dead || !pet.egg) return;
  pet.hatchClicks = Math.min(3, (pet.hatchClicks || 0) + 1);
  if (pet.hatchClicks >= 3) {
    pet.egg = false;
    pet.lastCare = today();
    showToast(`${speciesFor(pet).name} hatched. Care for it to keep it healthy.`);
  } else {
    showToast(`${speciesFor(pet).name}'s egg cracked. ${3 - pet.hatchClicks} more click${pet.hatchClicks === 2 ? "" : "s"} remain.`);
  }
  saveState();
  render();
}

function processReearn(amount) {
  let remaining = Number(amount) || 0;
  let recovered = false;
  state.pets.filter((pet) => pet.needsReearn).forEach((pet) => {
    if (remaining <= 0) return;
    const needed = Math.max(0, 10 - (pet.reearnProgress || 0));
    const contribution = Math.min(remaining, needed);
    pet.reearnProgress = (pet.reearnProgress || 0) + contribution;
    remaining -= contribution;
    if (pet.reearnProgress >= 10) {
      pet.needsReearn = false;
      pet.unlocked = true;
      pet.dead = false;
      pet.egg = true;
      pet.hatchClicks = 0;
      pet.health = 100;
      pet.hunger = 82;
      pet.joy = 82;
      pet.badDays = 0;
      pet.lastCare = today();
      pet.reearnProgress = 0;
      state.activePetId = pet.id;
      recovered = true;
      showToast(`${speciesFor(pet).name}'s egg was earned again!`);
    }
  });
  return recovered;
}

function awardPetCoins(amount) {
  const combined = Math.max(0, Number(state.coinProgress) || 0) + (Number(amount) || 0);
  const earned = Math.floor(combined / 10);
  state.petCoins = Math.max(0, Number(state.petCoins) || 0) + earned;
  state.coinProgress = combined - earned * 10;
  return earned;
}

function dailyBonusAmount() {
  return Math.min(10, Math.max(1, Number(state.loginStreak) || 1));
}

function syncDailyLogin() {
  const loginDate = today();
  if (!state.lastLoginDate) {
    state.loginStreak = 1;
    state.lastLoginDate = loginDate;
    return true;
  }
  if (state.lastLoginDate === loginDate) return false;
  const previous = new Date(`${state.lastLoginDate}T12:00:00`);
  const current = new Date(`${loginDate}T12:00:00`);
  const gap = Math.floor((current - previous) / 86400000);
  state.loginStreak = gap === 1 ? Math.max(1, Number(state.loginStreak) || 1) + 1 : 1;
  state.lastLoginDate = loginDate;
  return true;
}

function unlockPets(showMessage = true) {
  const earned = Math.floor(totals().in / 10);
  const maxUnlocks = Math.min(SPECIES.length - 1, earned);
  if (maxUnlocks > state.milestonesClaimed) {
    for (let index = state.milestonesClaimed + 1; index <= maxUnlocks; index += 1) {
      const species = SPECIES[index];
      const existing = state.pets.find((pet) => pet.id === species.id);
      if (existing) existing.unlocked = true;
      else state.pets.push(freshPet(species));
      if (showMessage) showToast(`${species.name} was added to your team.`);
    }
    state.milestonesClaimed = maxUnlocks;
    saveState();
  }
}

function render() {
  applyTimeDecay();
  unlockPets(false);
  const total = totals();
  const currentBalance = balance();
  const target = Math.max(1, Number(state.goal.target) || 1);
  const progress = clamp((currentBalance / target) * 100);
  const remaining = Math.max(0, target - currentBalance);
  const pet = activePet();
  const species = speciesFor(pet);
  const stage = progress >= 100 ? 2 : progress >= 50 ? 1 : 0;
  const deadline = state.goal.deadline ? new Date(`${state.goal.deadline}T12:00:00`) : null;
  const dayDiff = deadline ? Math.ceil((deadline - new Date(`${today()}T12:00:00`)) / 86400000) : null;
  const isLivingCompanion = !pet.egg && !pet.dead;
  const lowHunger = isLivingCompanion && pet.hunger <= 30;
  const lowJoy = isLivingCompanion && pet.joy <= 30;
  const badDayWarning = isLivingCompanion && pet.badDays >= 4;

  $("#balance-value").textContent = money(currentBalance);
  $("#target-value").textContent = money(target);
  $("#remaining-value").textContent = money(remaining);
  $("#balance-progress").style.width = `${progress}%`;
  $("#balance-progress-copy").textContent = `${Math.round(progress)}% of your goal complete`;
  $("#deadline-copy").textContent = deadline ? (dayDiff < 0 ? `The deadline passed on ${formatDate(state.goal.deadline)}.` : `${dayDiff} day${dayDiff === 1 ? "" : "s"} remain before ${formatDate(state.goal.deadline)}.`) : "Choose a deadline.";
  $("#remaining-copy").textContent = remaining === 0 ? "The goal has been reached." : `${money(total.in)} is recorded as saved.`;
  $("#shop-coins").textContent = Math.floor(state.petCoins || 0);

  $("#goal-name").value = state.goal.name || "";
  $("#goal-target").value = state.goal.target || "";
  $("#goal-deadline").value = state.goal.deadline || "";

  $("#pet-heading").textContent = pet.dead ? `${species.name} needs to be earned again.` : `${species.name} is helping you monitor the goal.`;
  $("#pet-status").textContent = pet.dead ? "Fainted" : pet.egg ? "Waiting to hatch" : pet.health < 40 ? "Needs care" : pet.joy < 40 ? "Mood is low" : "Doing well";
  $("#pet-status").className = `status-pill${pet.dead || pet.health < 25 ? " danger" : pet.egg || pet.health < 55 || pet.joy < 40 ? " warning" : ""}`;
  $("#pet-avatar").className = `pet-avatar stage-${stage}${pet.egg ? ` egg hatch-${pet.hatchClicks || 0}` : ""}${pet.dead ? " dead" : pet.health < 40 ? " sad" : ""}`;
  $("#pet-avatar").style.background = pet.dead ? "#bec0cf" : species.color;
  $("#pet-avatar").setAttribute("aria-label", pet.dead ? `${species.name} needs to be re-earned` : pet.egg ? `Hatch the ${species.name} egg` : `${species.name}, active creature`);
  $("#pet-art").src = pet.egg || pet.dead ? EGG_SPRITE : species.sprite;
  $("#pet-art").alt = pet.egg || pet.dead ? `${species.name} egg` : species.name;
  $("#pet-name").textContent = species.name;
  $("#pet-level").textContent = pet.dead ? `Fainted. Earn again: ${Math.round(pet.reearnProgress || 0)} / 10.` : pet.egg ? "Egg. Three clicks are required to hatch it." : `Level ${stage + 1}. ${stage === 2 ? "The goal is complete." : stage === 1 ? "The companion is growing." : "This is the starting companion."}`;
  $("#hatch-prompt").textContent = pet.dead ? `Earn $10 more to bring back this egg. Progress: ${Math.round(pet.reearnProgress || 0)} / 10.` : pet.egg ? `Click the egg to hatch it. Progress: ${pet.hatchClicks || 0} / 3.` : "The companion is hatched. Care for it to maintain its health.";
  $("#evolution-copy").textContent = stage === 2 ? "The goal is complete." : stage === 1 ? "The companion is growing." : "This is the starting companion.";
  $("#evolution-progress").style.width = `${progress}%`;
  $("#evolution-percent").textContent = `${Math.round(progress)}%`;

  $("#pet-scene").className = `pet-scene${lowHunger ? " low-hunger" : ""}${lowJoy ? " low-joy" : ""}${pet.health <= 20 && isLivingCompanion ? " health-critical" : ""}`;
  $("#hunger-alert-copy").textContent = pet.hunger <= 10 ? "Grrr... tummy is really rumbling." : "Grrr... tummy is rumbling.";
  $("#joy-alert-copy").textContent = pet.joy <= 10 ? "Rainy mood. The companion needs playtime." : "Rainy mood. Playtime would help.";
  $("#care-warning").classList.toggle("visible", badDayWarning);
  $("#care-warning-copy").textContent = pet.badDays >= 5
    ? "Danger: your companion has reached 5/5 bad days."
    : "Warning: one more bad day could make your companion faint.";

  $("#health-value").textContent = `${Math.round(pet.health)}%`;
  $("#health-progress").style.width = `${pet.health}%`;
  $("#health-progress").className = pet.health < 40 ? "low" : "";
  $("#hunger-value").textContent = `${Math.round(pet.hunger)}%`;
  $("#joy-value").textContent = `${Math.round(pet.joy)}%`;
  $("#bad-days-value").textContent = `${pet.badDays || 0} / 5`;
  $("#team-count").textContent = `${state.pets.filter((item) => item.unlocked).length} / ${SPECIES.length} active`;
  const nextSpecies = SPECIES[state.milestonesClaimed + 1];
  $("#team-hint").textContent = nextSpecies
    ? `Save $${((state.milestonesClaimed + 1) * 10).toFixed(0)} total to add ${nextSpecies.name} to your team.`
    : "Every creature is on your team. Continue saving to develop the active companion.";

  renderTeam();
  renderHistory();
  renderMilestone(total.in);
  renderStreak();
  updateShopButtons(pet);
}

function renderTeam() {
  const team = $("#team-list");
  team.innerHTML = "";
  SPECIES.forEach((species, index) => {
    const pet = state.pets.find((item) => item.id === species.id);
    const unlocked = pet?.unlocked && !pet?.needsReearn;
    const item = document.createElement("div");
    item.className = `team-item${state.activePetId === species.id ? " active" : ""}${unlocked ? "" : " locked"}${pet?.needsReearn ? " reearn" : ""}`;
    const button = document.createElement("button");
    button.type = "button";
    button.disabled = !unlocked;
    button.title = unlocked ? `Choose ${species.name} as your active pet` : pet?.needsReearn ? `Earn $10 more to bring back ${species.name}` : `Save $${(index * 10) || 10} more to add ${species.name}`;
    const icon = pet?.needsReearn || pet?.egg ? EGG_SPRITE : species.sprite;
    button.innerHTML = pet
      ? `<span class="team-icon"><img class="team-sprite" src="${icon}" alt="${pet.needsReearn || pet.egg ? `${species.name} egg` : species.name}" /></span><small>${pet.needsReearn ? `${species.name} egg` : pet.egg ? `${species.name} egg` : species.name}</small>`
      : `<span class="team-icon">?</span><small>${species.name}</small>`;
    button.addEventListener("click", () => {
      state.activePetId = species.id;
      if (pet.egg) {
        hatchPet(pet);
      } else {
        saveState();
        render();
        showToast(`${species.name} is now your active companion.`);
      }
    });
    item.append(button);
    team.append(item);
  });
}

function renderHistory() {
  const list = $("#history-list");
  const recent = [...state.transactions].reverse().slice(0, 7);
  $("#activity-count").textContent = state.transactions.length;
  if (!recent.length) {
    list.innerHTML = `<div class="history-empty"><div><span class="empty-mark" aria-hidden="true"></span><strong>Your activity will appear here.</strong><br />Record allowance, gifts, or spending to begin.</div></div>`;
    return;
  }
  list.innerHTML = recent.map((transaction) => {
    const isIn = transaction.type === "in";
    return `<div class="history-item"><span class="history-icon ${isIn ? "" : "out"}">${isIn ? "+" : "-"}</span><span><strong>${escapeHtml(transaction.name)}</strong><small>${formatDate(transaction.date)}</small></span><span class="history-amount ${isIn ? "in" : "out"}">${isIn ? "+" : "-"}${money(transaction.amount)}</span></div>`;
  }).join("");
}

function renderMilestone(totalIn) {
  const next = (state.milestonesClaimed + 1) * 10;
  const remaining = Math.max(0, next - totalIn);
  if (state.milestonesClaimed >= SPECIES.length - 1) {
    $("#milestone-title").textContent = "Your whole team is unlocked!";
    $("#milestone-copy").textContent = "Now keep saving to evolve your active creature.";
  } else if (remaining === 0) {
    $("#milestone-title").textContent = "A new teammate is ready!";
    $("#milestone-copy").textContent = "Your new creature is now in the team collection above.";
  } else {
    $("#milestone-title").textContent = `Next unlock at $${next} saved`;
    $("#milestone-copy").textContent = `$${remaining.toFixed(2)} more in to add ${SPECIES[state.milestonesClaimed + 1].name} to your team.`;
  }
}

function renderStreak() {
  if (syncDailyLogin()) saveState();
  const streak = Math.max(1, Number(state.loginStreak) || 1);
  const bonus = dailyBonusAmount();
  const claimed = state.lastBonusDate === today();
  $("#streak-value").textContent = `${streak} day${streak === 1 ? "" : "s"}`;
  $("#streak-copy").textContent = claimed ? `+${bonus} Pet Coins claimed today` : `Claim +${bonus} Pet Coin${bonus === 1 ? "" : "s"} today`;
  $("#claim-bonus").textContent = claimed ? "Claimed today" : `Claim ${bonus} Pet Coin${bonus === 1 ? "" : "s"}`;
  $("#claim-bonus").disabled = claimed;
}

function updateShopButtons(pet) {
  document.querySelectorAll(".shop-item").forEach((button) => {
    const type = button.dataset.care;
    const cost = type === "food" ? 3 : type === "toy" ? 5 : 10;
    const coins = Math.floor(state.petCoins || 0);
    button.disabled = coins < cost || pet.dead || pet.egg;
    button.title = pet.dead ? "Earn this creature again first" : pet.egg ? "Hatch your companion first" : coins < cost ? `You need ${cost - coins} more Pet Coins` : "Use this care item";
  });
}

function addTransaction(name, amount, type) {
  state.transactions.push({ id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), name, amount: Number(amount), type, date: today() });
  let earnedCoins = 0;
  if (type === "in") {
    state.lastSaveDate = today();
    processReearn(amount);
    earnedCoins = awardPetCoins(amount);
  }
  saveState();
  unlockPets(true);
  render();
  return earnedCoins;
}

function focusCompanion() {
  setTimeout(() => $("#companion-panel").scrollIntoView({ behavior: "smooth", block: "center" }), 160);
}

function animateCare(sprite, reactionClass) {
  const animation = $("#care-animation");
  $("#care-animation-art").src = sprite;
  animation.classList.remove("show", "care-bounce");
  void animation.offsetWidth;
  animation.classList.add("show", "care-bounce", reactionClass);
  $("#pet-avatar").classList.remove("care-reaction");
  void $("#pet-avatar").offsetWidth;
  $("#pet-avatar").classList.add("care-reaction");
  setTimeout(() => animation.classList.remove("show", "care-bounce", reactionClass), 1700);
  setTimeout(() => $("#pet-avatar").classList.remove("care-reaction"), 1000);
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3200);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[character]));
}

$("#goal-form").addEventListener("submit", (event) => {
  event.preventDefault();
  state.goal = { name: $("#goal-name").value.trim() || "Something awesome", target: Number($("#goal-target").value), deadline: $("#goal-deadline").value };
  saveState();
  render();
  showToast("Savings goal updated.");
});

document.querySelectorAll(".type-button").forEach((button) => button.addEventListener("click", () => {
  selectedType = button.dataset.type;
  document.querySelectorAll(".type-button").forEach((item) => item.classList.toggle("active", item === button));
  $("#transaction-submit").textContent = selectedType === "in" ? "Add money" : "Record spending";
  $("#transaction-name").placeholder = selectedType === "in" ? "Allowance" : "Movie snack";
}));

$("#pet-avatar").addEventListener("click", () => {
  const pet = activePet();
  if (pet?.egg && pet?.unlocked) hatchPet(pet);
});

$("#pet-avatar").addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    const pet = activePet();
    if (pet?.egg && pet?.unlocked) hatchPet(pet);
  }
});

$("#transaction-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = $("#transaction-name").value.trim();
  const amount = Number($("#transaction-amount").value);
  if (!name || !amount || amount <= 0) return;
  const earnedCoins = addTransaction(name, amount, selectedType);
  event.target.reset();
  showToast(selectedType === "in"
    ? `${money(amount)} was added.${earnedCoins ? ` You received ${earnedCoins} Pet Coin${earnedCoins === 1 ? "" : "s"}.` : ""}`
    : `${money(amount)} of spending was recorded.`);
});

document.querySelectorAll(".shop-item").forEach((button) => button.addEventListener("click", () => {
  const pet = activePet();
  const type = button.dataset.care;
  const details = {
    food: { name: `${speciesFor(pet).name}'s berry snack`, cost: 3, sprite: "assets/sprites/berry.svg", reaction: "food-reaction", message: "The companion's hunger increased." },
    toy: { name: `${speciesFor(pet).name}'s favorite toy`, cost: 5, sprite: "assets/sprites/toy.svg", reaction: "toy-reaction", message: "The companion's joy increased." },
    potion: { name: `${speciesFor(pet).name}'s health potion`, cost: 10, sprite: "assets/sprites/potion.svg", reaction: "potion-reaction", message: "The companion's health increased." }
  }[type];
  if ((state.petCoins || 0) < details.cost || pet.dead || pet.egg) return;
  state.petCoins -= details.cost;
  if (type === "food") { pet.hunger = clamp(pet.hunger + 35); pet.health = clamp(pet.health + 5); }
  if (type === "toy") { pet.joy = clamp(pet.joy + 35); pet.health = clamp(pet.health + 8); }
  if (type === "potion") { pet.health = clamp(pet.health + 25); pet.badDays = Math.max(0, pet.badDays - 1); }
  pet.lastCare = today();
  saveState();
  render();
  focusCompanion();
  animateCare(details.sprite, details.reaction);
  showToast(`${details.message} Pet Coins were used. Savings were unchanged.`);
}));

$("#claim-bonus").addEventListener("click", () => {
  if (state.lastBonusDate === today()) return;
  const bonus = dailyBonusAmount();
  state.petCoins = Math.max(0, Number(state.petCoins) || 0) + bonus;
  state.lastBonusDate = today();
  saveState();
  render();
  showToast(`Daily bonus claimed. You received ${bonus} Pet Coin${bonus === 1 ? "" : "s"}.`);
});

$("#reset-button").addEventListener("click", () => {
  if (!window.confirm("Reset your goal, team, and activity? This cannot be undone.")) return;
  state = defaultState();
  saveState();
  render();
  showToast("The budget was reset.");
});

render();
