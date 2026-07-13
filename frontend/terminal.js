/**
 * terminal.js
 * -----------
 * Small helper module that appends styled lines to the terminal panel:
 * prompts, stdout, syntax errors, runtime errors, and success/meta lines.
 */

window.Lab = window.Lab || {};

(function () {
  "use strict";

  function el() {
    return document.getElementById("terminalBody");
  }

  function appendLine(text, cssClass) {
    const body = el();
    const line = document.createElement("div");
    line.className = `terminal-line ${cssClass}`;
    line.textContent = text;
    body.appendChild(line);
    body.scrollTop = body.scrollHeight;
  }

  function logPrompt(cmd) {
    appendLine(`$ ${cmd}`, "terminal-line--prompt");
  }

  function logOutput(text) {
    appendLine(text, "terminal-line--stdout");
  }

  function logSuccess(text) {
    appendLine(`✓ ${text}`, "terminal-line--success");
  }

  function logError(message, errorType, line) {
    const prefix = errorType === "syntax" ? "SyntaxError" : "Error";
    const suffix = line ? ` (line ${line})` : "";
    appendLine(`✗ ${prefix}: ${message}${suffix}`,
      errorType === "syntax" ? "terminal-line--syntax" : "terminal-line--error");
  }

  function logMeta(text) {
    appendLine(text, "terminal-line--meta");
  }

  function clear() {
    el().innerHTML = "";
    appendLine("Terminal cleared.", "terminal-line--muted");
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("clearTerminalBtn").addEventListener("click", clear);
  });

  window.Lab.terminal = { logPrompt, logOutput, logSuccess, logError, logMeta, clear };
})();
