/**
 * camera.js
 * ---------
 * Controls the "Start Camera / Stop Camera / Upload Image" buttons,
 * manages the <video> stream, and drives a detection loop that calls
 * into emotion.js for each frame. Also handles single-image uploads.
 */

window.Lab = window.Lab || {};

(function () {
  "use strict";

  let stream = null;
  let detectLoopId = null;

  const video = () => document.getElementById("cameraFeed");
  const uploadedPreview = () => document.getElementById("uploadedPreview");
  const placeholder = () => document.getElementById("aiPlaceholder");
  const scanLine = () => document.getElementById("scanLine");
  const statusDot = () => document.getElementById("statusDot");
  const statusText = () => document.getElementById("statusText");

  function setStatus(state, label) {
    statusDot().dataset.state = state;
    statusText().textContent = label;
  }

  async function startCamera() {
    if (!window.Lab.emotion || !window.Lab.emotion.isReady()) {
      window.Lab.toast("AI model is still loading, one second…", "info", "bi-hourglass-split");
      await window.Lab.emotion.ready();
    }

    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: 480, height: 360 } });
      video().srcObject = stream;
      video().hidden = false;
      uploadedPreview().hidden = true;
      placeholder().style.display = "none";
      scanLine().classList.add("active");
      setStatus("live", "Camera live");

      document.getElementById("startCameraBtn").disabled = true;
      document.getElementById("stopCameraBtn").disabled = false;

      video().addEventListener("loadedmetadata", () => {
        runDetectLoop();
      }, { once: true });
    } catch (err) {
      window.Lab.toast("Camera access was denied or unavailable.", "info", "bi-exclamation-triangle-fill");
      setStatus("error", "Camera error");
    }
  }

  function stopCamera() {
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    cancelAnimationFrame(detectLoopId);
    video().hidden = true;
    video().srcObject = null;
    scanLine().classList.remove("active");
    placeholder().style.display = "flex";
    setStatus("idle", "Idle");

    document.getElementById("startCameraBtn").disabled = false;
    document.getElementById("stopCameraBtn").disabled = true;
    clearOverlay();
  }

  function clearOverlay() {
    const canvas = document.getElementById("overlayCanvas");
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  async function runDetectLoop() {
    const v = video();
    const stage = document.querySelector(".ai-panel__stage");
    const canvas = document.getElementById("overlayCanvas");
    canvas.width = stage.clientWidth;
    canvas.height = stage.clientHeight;

    const loop = async () => {
      if (!stream) return; // camera was stopped
      await window.Lab.emotion.detectFromVideo(v, canvas);
      detectLoopId = requestAnimationFrame(loop);
    };
    detectLoopId = requestAnimationFrame(loop);
  }

  function handleUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    stopCamera(); // uploaded image takes over the stage

    const img = uploadedPreview();
    placeholder().style.display = "none";
    setStatus("live", "Analyzing image");

    // IMPORTANT: attach onload/onerror BEFORE setting src. Setting src
    // first can (rarely, but especially with cached/instant blob loads)
    // fire the load event before the handler is attached, silently
    // skipping detection entirely — which looked like "upload does nothing".
    img.onload = async () => {
      try {
        const stage = document.querySelector(".ai-panel__stage");
        const canvas = document.getElementById("overlayCanvas");
        canvas.width = stage.clientWidth;
        canvas.height = stage.clientHeight;
        await window.Lab.emotion.detectFromImage(img, canvas);
      } catch (err) {
        console.error("Upload detection failed:", err);
        window.Lab.toast("Could not analyze that image.", "info", "bi-exclamation-triangle-fill");
      } finally {
        setStatus("idle", "Image analyzed");
      }
    };
    img.onerror = () => {
      window.Lab.toast("Could not load that image file.", "info", "bi-exclamation-triangle-fill");
      setStatus("error", "Upload failed");
    };

    const url = URL.createObjectURL(file);
    img.src = url;
    img.hidden = false;
    e.target.value = ""; // allow selecting the same file again later
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("startCameraBtn").addEventListener("click", startCamera);
    document.getElementById("stopCameraBtn").addEventListener("click", stopCamera);
    document.getElementById("uploadInput").addEventListener("change", handleUpload);
  });

  window.Lab.camera = { stopCamera };
})();
