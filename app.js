const STORAGE_KEY = "studysprout_netrix_v1";

const DEFAULT_STATE = {
  streakDays: 5,
  points: 350,
  weeklyHours: [1.5, 2.2, 1.8, 2.8, 2.0, 1.0, 0.5],
  notes: [
    "Grade 11 Physics — Waves & Sound (3 key formulas)",
    "English Lit — Imagery & Tone checklist"
  ],
  vault: [
    "Math_CheatSheet.pdf",
    "History_Notes.docx"
  ],
  episodes: [
    { day: "Day 3", title: "Ep. 3 — Trailer & Recap", unlocked: true },
    { day: "Day 4", title: "Ep. 4 — Watchlist Pass", unlocked: true },
    { day: "Day 5", title: "Ep. 5 — 2h 15m left", unlocked: false }
  ],
  snoozedUntil: 0
};

const REMINDERS = [
  "Take a 5-min stretch!",
  "Hydrate before your next quiz.",
  "Quick recap: write 2 lines in your own words."
];

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...DEFAULT_STATE, ...JSON.parse(raw) } : structuredClone(DEFAULT_STATE);
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

let state = loadState();
let secondsLeft = 25 * 60;
let timerId = null;
let reminderIndex = 0;

// --- Pet Pop-up Controls ---
const petPopup = document.getElementById("pet-popup");
const petMessage = document.getElementById("pet-message");

function showPetReminder(customText) {
  if (Date.now() < state.snoozedUntil) return;
  petMessage.textContent = customText || REMINDERS[reminderIndex % REMINDERS.length];
  reminderIndex += 1;
  petPopup.classList.add("show");
}

function hidePetReminder() {
  petPopup.classList.remove("show");
}

document.getElementById("test-pet-btn").addEventListener("click", () => {
  state.snoozedUntil = 0;
  showPetReminder();
});

document.getElementById("pet-dismiss").addEventListener("click", hidePetReminder);

document.getElementById("pet-snooze").addEventListener("click", () => {
  state.snoozedUntil = Date.now() + 10 * 60 * 1000;
  saveState();
  hidePetReminder();
});

// --- Renderers ---
function renderTopbar() {
  document.getElementById("streak-pill").textContent = `🔥 ${state.streakDays} Days`;
  document.getElementById("points-pill").textContent = `⭐ ${state.points} Points`;
}

function renderBars() {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const container = document.getElementById("weekly-bars");
  container.innerHTML = "";
  const max = Math.max(...state.weeklyHours, 3);

  state.weeklyHours.forEach((hrs, idx) => {
    const col = document.createElement("div");
    col.className = "bar-col";
    const fill = document.createElement("div");
    fill.className = "bar-fill";
    fill.style.height = `${Math.max(12, (hrs / max) * 100)}%`;
    const label = document.createElement("span");
    label.className = "bar-label";
    label.textContent = days[idx];
    col.append(fill, label);
    container.appendChild(col);
  });
}

// --- Syllabus-to-Notebook & Summary Generator ---
function parseSyllabusToNotebook(title, rawText) {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\d.\-*•]+\s*/, "").trim())
    .filter(Boolean);

  const sections = lines.map((topic) => ({ topic, done: false }));
  const previewTopics = sections.slice(0, 3).map((s) => s.topic).join(", ");
  const extra = sections.length > 3 ? ` (+${sections.length - 3} more)` : "";

  return {
    id: `nb-${Date.now()}`,
    title,
    summary: `Structured into ${sections.length} study section${sections.length === 1 ? "" : "s"}: ${previewTopics}${extra}.`,
    sections
  };
}

function renderNotebooks() {
  const list = document.getElementById("notebook-list");
  const count = document.getElementById("notebook-count");
  if (!list || !count) return;

  list.innerHTML = "";
  const notebooks = state.notebooks || [];
  count.textContent = `${notebooks.length} notebook${notebooks.length === 1 ? "" : "s"}`;

  if (notebooks.length === 0) {
    list.innerHTML = `<div class="output-box">No notebooks yet. Paste a syllabus on the left to generate one.</div>`;
    return;
  }

  notebooks.forEach((nb) => {
    const completed = nb.sections.filter((s) => s.done).length;
    const card = document.createElement("div");
    card.className = "notebook-item";

    const sectionItems = nb.sections
      .map(
        (sec, idx) => `
        <li>
          <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
            <input type="checkbox" data-nb="${nb.id}" data-idx="${idx}" ${sec.done ? "checked" : ""} style="width:auto;" />
            <span style="${sec.done ? "text-decoration:line-through;color:var(--muted);" : ""}">${sec.topic}</span>
          </label>
        </li>`
      )
      .join("");

    card.innerHTML = `
      <div class="notebook-item-head">
        <strong>${nb.title}</strong>
        <span class="tag">${completed}/${nb.sections.length} done</span>
      </div>
      <p class="notebook-summary">${nb.summary}</p>
      <ul class="notebook-sections">${sectionItems}</ul>
      <div class="notebook-item-actions">
        <button class="btn btn-secondary" type="button" data-delete-nb="${nb.id}">Delete</button>
      </div>
    `;

    card.querySelectorAll('input[type="checkbox"]').forEach((box) => {
      box.addEventListener("change", (e) => {
        const idx = Number(e.target.dataset.idx);
        nb.sections[idx].done = e.target.checked;
        saveState();
        renderNotebooks();

        // Reward points + optional pet pop-up when a section is checked off
        if (e.target.checked) {
          state.points += 10;
          saveState();
          renderTopbar();
          showPetReminder(`Nice! Completed "${nb.sections[idx].topic}" (+10 pts)`);
        }
      });
    });

    card.querySelector("[data-delete-nb]").addEventListener("click", () => {
      state.notebooks = state.notebooks.filter((item) => item.id !== nb.id);
      saveState();
      renderNotebooks();
    });

    list.appendChild(card);
  });
}

document.getElementById("load-sample-syllabus")?.addEventListener("click", () => {
  document.getElementById("syllabus-title").value = "Grade 10 English Lit — Poetry";
  document.getElementById("syllabus-raw").value = [
    "1. Theme & Imagery in The Eagle",
    "2. Contrast & Tone in Farewell to Barn and Stack and Tree",
    "3. Personification in To the Evening Star",
    "4. Practice comparison paragraph"
  ].join("\n");
});

document.getElementById("generate-notes-btn")?.addEventListener("click", () => {
  const titleEl = document.getElementById("syllabus-title");
  const rawEl = document.getElementById("syllabus-raw");
  const title = titleEl.value.trim();
  const raw = rawEl.value.trim();

  if (!title || !raw) {
    showPetReminder("Add both a title and at least one syllabus point!");
    return;
  }

  const notebook = parseSyllabusToNotebook(title, raw);
  state.notebooks = state.notebooks || [];
  state.notebooks.unshift(notebook);
  titleEl.value = "";
  rawEl.value = "";
  saveState();
  renderNotebooks();
  showPetReminder(`Generated "${notebook.title}" with ${notebook.sections.length} sections!`);
});


function renderVault() {
  const list = document.getElementById("vault-list");
  list.innerHTML = "";
  state.vault.forEach((file) => {
    const li = document.createElement("li");
    li.textContent = file;
    list.appendChild(li);
  });
  document.getElementById("vault-count").textContent = `${state.vault.length} items`;
}

function renderEpisodes() {
  const container = document.getElementById("movie-passes");
  container.innerHTML = "";
  state.episodes.forEach((ep, idx) => {
    const card = document.createElement("div");
    card.className = `pass ${ep.unlocked ? "unlocked" : ""}`;
    card.innerHTML = `
      <strong>${ep.day}</strong>
      <span>${ep.title}</span>
      <button class="btn btn-secondary" type="button" data-idx="${idx}">
        ${ep.unlocked ? "Open Pass" : "Unlock (50 pts)"}
      </button>
    `;
    card.querySelector("button").addEventListener("click", () => {
      if (ep.unlocked) {
        showPetReminder(`Enjoy ${ep.day}'s trailer/watchlist pass!`);
      } else if (state.points >= 50) {
        state.points -= 50;
        ep.unlocked = true;
        ep.title = `Unlocked — Ready to Watch`;
        saveState();
        renderTopbar();
        renderEpisodes();
      } else {
        showPetReminder("Need 50 points — finish a focus round!");
      }
    });
    container.appendChild(card);
  });
}

// --- Timer ---
function renderTimer() {
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");
  document.getElementById("timer-display").textContent = `${mins}:${secs}`;
}

document.getElementById("start-btn").addEventListener("click", () => {
  if (timerId) return;
  timerId = setInterval(() => {
    secondsLeft -= 1;
    if (secondsLeft <= 0) {
      clearInterval(timerId);
      timerId = null;
      secondsLeft = 25 * 60;
      state.points += 50;
      state.weeklyHours[0] = Number((state.weeklyHours[0] + 0.5).toFixed(1));
      saveState();
      renderTopbar();
      renderBars();
      showPetReminder("Session complete! +50 points earned.");
    }
    renderTimer();
  }, 1000);
});

document.getElementById("pause-btn").addEventListener("click", () => {
  clearInterval(timerId);
  timerId = null;
});

document.getElementById("reset-btn").addEventListener("click", () => {
  clearInterval(timerId);
  timerId = null;
  secondsLeft = 25 * 60;
  renderTimer();
});

// --- Feature Actions (swap with backend/AI gateway later) ---
document.getElementById("polish-btn").addEventListener("click", () => {
  const raw = document.getElementById("grammar-input").value.trim();
  if (!raw) return;
  const cleaned = raw.charAt(0).toUpperCase() + raw.slice(1).replace(/\s+/g, " ");
  document.getElementById("grammar-output").textContent = `Draft check: ${cleaned}`;
});

document.getElementById("generate-notes-btn").addEventListener("click", () => {
  const input = document.getElementById("syllabus-input");
  const topic = input.value.trim();
  if (!topic) return;
  state.notes.unshift(`${topic} — Summary & Key Terms`);
  input.value = "";
  saveState();
  renderNotes();
});

document.getElementById("vault-add-btn").addEventListener("click", () => {
  const input = document.getElementById("vault-name");
  const name = input.value.trim();
  if (!name) return;
  state.vault.unshift(name);
  input.value = "";
  saveState();
  renderVault();
});

function runAiQuestion(question) {
  document.getElementById("ai-output").textContent =
    `Queued "${question}" — connect /api/ai to return grounded answers from your vault.`;
}

document.getElementById("ai-send-btn").addEventListener("click", () => {
  const input = document.getElementById("ai-input");
  const q = input.value.trim();
  if (!q) return;
  runAiQuestion(q);
  input.value = "";
});

document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => runAiQuestion(chip.dataset.q));
});

// Sidebar quick-scroll / highlight
document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const targetId = btn.dataset.section;
    if (targetId !== "dashboard") {
      document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });
});

// Init
renderTopbar();
renderBars();
renderNotes();
renderVault();
renderEpisodes();
renderTimer();
