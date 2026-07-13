/**
 * checker.js
 * ----------
 * Sends the current editor code to /api/check (debounced) and renders:
 *  - the "Programming Concepts Used" checklist (green tick when detected)
 *  - live beginner hints (== vs =, missing colon, missing indentation, ...)
 */

window.Lab = window.Lab || {};

(function () {
  "use strict";

  const CONCEPT_ICONS = {
    variables: "bi-box-seam",
    data_types: "bi-tags",
    input: "bi-keyboard",
    comparison_operators: "bi-sliders",
    assignment_operators: "bi-arrow-left-right",
    if_stmt: "bi-signpost-split",
    elif_stmt: "bi-signpost-split-fill",
    else_stmt: "bi-signpost",
    nested_if: "bi-diagram-3",
    print: "bi-terminal",
    type_conversion: "bi-arrow-repeat",
  };

  let debounceTimer = null;
  let allDetectedOnce = false;

  function renderConcepts(concepts) {
    const grid = document.getElementById("conceptsGrid");
    grid.innerHTML = "";
    concepts.forEach((c) => {
      const chip = document.createElement("div");
      chip.className = "concept-chip" + (c.detected ? " detected" : "");
      chip.innerHTML = `
        <span class="chip-dot">${c.detected ? '<i class="bi bi-check-lg"></i>' : ""}</span>
        <i class="bi ${CONCEPT_ICONS[c.id] || "bi-dot"}"></i>
        <span>${c.label}</span>
      `;
      grid.appendChild(chip);
    });

    const allDetected = concepts.every((c) => c.detected);
    if (allDetected && !allDetectedOnce) {
      allDetectedOnce = true;
      window.Lab.score.awardBadge("concept_master");
      window.Lab.score.addScore(20, "used every concept");
    }
  }

  function renderHints(hints) {
    const box = document.getElementById("hintsBox");
    const list = document.getElementById("hintsList");
    list.innerHTML = "";

    if (!hints.length) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    hints.slice(0, 5).forEach((h) => {
      const li = document.createElement("li");
      li.textContent = `Line ${h.line}: ${h.message}`;
      list.appendChild(li);
    });
  }

  async function analyze(code) {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(async () => {
      try {
        const res = await fetch("/api/check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code }),
        });
        const data = await res.json();
        renderConcepts(data.concepts);
        renderHints(data.hints);
      } catch (e) {
        // Silent fail - checker is a nice-to-have, not critical path
      }
    }, 450);
  }

  window.Lab.checker = { analyze };
})();
