/**
 * app.js
 * ------
 * Application shell: shared state (score / badges), toast notifications,
 * dark-mode toggle. Other modules (editor.js, terminal.js, checker.js,
 * camera.js, emotion.js) register themselves on `window.Lab` so they can
 * call into each other without tangled globals.
 */

window.Lab = window.Lab || {};

(function () {
  "use strict";

  const STORAGE_KEY = "aiPythonLab.state.v1";

  const state = {
    score: 0,
    badges: new Set(),
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        state.score = parsed.score || 0;
        state.badges = new Set(parsed.badges || []);
      }
    } catch (e) { /* ignore corrupt storage */ }
    renderStats();
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      score: state.score,
      badges: Array.from(state.badges),
    }));
  }

  function renderStats() {
    document.getElementById("scoreValue").textContent = state.score;
    document.getElementById("badgeCount").textContent = state.badges.size;
  }

  function addScore(points, reason) {
    state.score += points;
    renderStats();
    saveState();
    if (reason) showToast(`+${points} pts — ${reason}`, "score");
  }

  const BADGES = {
    first_run: { label: "First Run", icon: "bi-rocket-takeoff-fill" },
    ai_connected: { label: "AI Whisperer", icon: "bi-camera-video-fill" },
    concept_master: { label: "Concept Master", icon: "bi-mortarboard-fill" },
    bug_squasher: { label: "Bug Squasher", icon: "bi-bug-fill" },
    ten_runs: { label: "Persistent Coder", icon: "bi-fire" },
  };

  function awardBadge(id) {
    if (state.badges.has(id) || !BADGES[id]) return;
    state.badges.add(id);
    renderStats();
    saveState();
    const b = BADGES[id];
    showToast(`Badge unlocked: ${b.label}`, "badge", b.icon);
  }

  let runCount = 0;
  function trackRun(success) {
    runCount += 1;
    if (runCount === 1) awardBadge("first_run");
    if (runCount === 10) awardBadge("ten_runs");
    if (!success) awardBadge("bug_squasher");
  }

  // ---- Toasts -------------------------------------------------------
  function showToast(message, type = "info", icon = "bi-check-circle-fill") {
    const tray = document.getElementById("toastTray");
    const el = document.createElement("div");
    el.className = "toast-item" + (type === "badge" ? " badge-toast" : "");
    el.innerHTML = `<i class="bi ${icon}"></i><span>${message}</span>`;
    tray.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateX(20px)";
      setTimeout(() => el.remove(), 300);
    }, 3200);
  }

  // ---- Dark / light mode ---------------------------------------------
  function initThemeToggle() {
    const btn = document.getElementById("darkModeToggle");
    const saved = localStorage.getItem("aiPythonLab.theme");
    if (saved === "light") document.body.classList.add("light-mode");
    updateThemeIcon();

    btn.addEventListener("click", () => {
      document.body.classList.toggle("light-mode");
      localStorage.setItem(
        "aiPythonLab.theme",
        document.body.classList.contains("light-mode") ? "light" : "dark"
      );
      updateThemeIcon();
    });

    function updateThemeIcon() {
      const icon = btn.querySelector("i");
      icon.className = document.body.classList.contains("light-mode")
        ? "bi bi-sun-fill"
        : "bi bi-moon-stars-fill";
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    loadState();
    initThemeToggle();
  });

  // Public API
  window.Lab.score = { addScore, awardBadge, trackRun };
  window.Lab.toast = showToast;
})();
