/**
 * editor.js
 * ---------
 * Boots the Monaco (VS Code) editor in Python mode, wires up the
 * Run / Clear / Reset / Download / Fullscreen toolbar, autosaves to
 * localStorage, and sends code to the Flask backend on Run.
 */

window.Lab = window.Lab || {};

(function () {
  "use strict";

  const STORAGE_KEY = "aiPythonLab.code.v1";
  const DEFAULT_CODE = [
    "# Welcome to AI Python Learning Lab!",
    "# Detect an emotion on the left, then use it right here.",
    "",
    "emotion = input()",
    "",
    "if emotion == \"Happy\":",
    "    print(\"You look Happy today!\")",
    "elif emotion == \"Sad\":",
    "    print(\"Sending you a smile :)\")",
    "else:",
    "    print(\"Detected emotion:\", emotion)",
    "",
  ].join("\n");

  let editor = null;
  let autosaveTimer = null;

  function getSavedCode() {
    return localStorage.getItem(STORAGE_KEY) || DEFAULT_CODE;
  }

  function scheduleAutosave() {
    const indicator = document.getElementById("autosaveIndicator");
    indicator.textContent = "Saving…";
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => {
      localStorage.setItem(STORAGE_KEY, editor.getValue());
      indicator.textContent = "Saved";
      window.Lab.checker && window.Lab.checker.analyze(editor.getValue());
    }, 500);
  }

  function insertAtCursor(text) {
    const selection = editor.getSelection();
    editor.executeEdits("insert-emotion", [
      { range: selection, text, forceMoveMarkers: true },
    ]);
    editor.focus();
  }

  function initMonaco() {
    require(["vs/editor/editor.main"], function () {
      editor = monaco.editor.create(document.getElementById("monacoEditor"), {
        value: getSavedCode(),
        language: "python",
        theme: "vs-dark",
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 14,
        automaticLayout: true,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        tabSize: 4,
        insertSpaces: true,
        autoIndent: "full",
        renderLineHighlight: "gutter",
        cursorBlinking: "smooth",
        padding: { top: 14 },
      });

      editor.onDidChangeModelContent(scheduleAutosave);
      // Run initial concept analysis
      window.Lab.checker && window.Lab.checker.analyze(editor.getValue());

      wireToolbar();
    });
  }

  function wireToolbar() {
    document.getElementById("runBtn").addEventListener("click", runCode);
    document.getElementById("clearBtn").addEventListener("click", () => {
      editor.setValue("");
      editor.focus();
    });
    document.getElementById("resetBtn").addEventListener("click", () => {
      if (confirm("Reset the editor to the starter template? This clears your current code.")) {
        editor.setValue(DEFAULT_CODE);
      }
    });
    document.getElementById("downloadBtn").addEventListener("click", downloadCode);
    document.getElementById("fullscreenBtn").addEventListener("click", toggleFullscreen);

    // Ctrl/Cmd + Enter to run, like most code editors
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, runCode);
  }

  async function runCode() {
    const code = editor.getValue();
    const runBtn = document.getElementById("runBtn");
    const execTimeEl = document.getElementById("execTime");

    runBtn.disabled = true;
    runBtn.innerHTML = '<i class="bi bi-hourglass-split"></i> Running…';
    window.Lab.terminal.logPrompt("python3 main.py");

    // If the code calls input(), feed it the last detected emotion (if any)
    const inputs = [];
    if (/\binput\s*\(/.test(code) && window.Lab.emotion && window.Lab.emotion.getLast()) {
      inputs.push(window.Lab.emotion.getLast().label);
    }

    try {
      const res = await fetch("/api/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, inputs }),
      });
      const data = await res.json();

      if (data.success) {
        window.Lab.terminal.logOutput(data.output);
        window.Lab.terminal.logSuccess(`Program finished in ${data.exec_time_ms} ms`);
        window.Lab.score.addScore(5, "successful run");
      } else {
        window.Lab.terminal.logError(data.error, data.error_type, data.line);
      }
      execTimeEl.textContent = `${data.exec_time_ms} ms`;
      window.Lab.score.trackRun(data.success);
    } catch (err) {
      window.Lab.terminal.logError("Could not reach the backend. Is the Flask server running?", "runtime", null);
    } finally {
      runBtn.disabled = false;
      runBtn.innerHTML = '<i class="bi bi-play-fill"></i> Run';
    }
  }

  function downloadCode() {
    const blob = new Blob([editor.getValue()], { type: "text/x-python" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "main.py";
    a.click();
    URL.revokeObjectURL(url);
  }

  function toggleFullscreen() {
    document.querySelector(".editor-panel").classList.toggle("fullscreen");
    setTimeout(() => editor && editor.layout(), 200);
  }

  document.addEventListener("DOMContentLoaded", initMonaco);

  window.Lab.editor = {
    getValue: () => (editor ? editor.getValue() : ""),
    insertAtCursor,
  };
})();
