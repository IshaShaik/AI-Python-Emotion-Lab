/**
 * emotion.js
 * ----------
 * Loads a PRETRAINED emotion-detection model (face-api.js, built on
 * TensorFlow.js) and uses it to classify a face into one of five
 * emotions: Happy, Sad, Neutral, Surprised, Angry.
 *
 * Students never train anything here — this module only *uses* a model
 * that ships already trained, exactly as the assignment calls for. The
 * detected emotion is then handed to editor.js, which feeds it into the
 * student's Python program wherever they call input().
 */

window.Lab = window.Lab || {};

(function () {
  "use strict";

  // Pretrained, open-licensed weights for face-api.js, served from a CDN.
  const MODEL_URL = "https://justadudewhohacks.github.io/face-api.js/models";

  let modelsReady = false;
  let readyPromise = null;
  let lastPrediction = null; // { label, confidence }

  const EMOTION_META = {
    Happy: { icon: "😄", color: "#2dd4bf" },
    Sad: { icon: "😢", color: "#4f8cff" },
    Neutral: { icon: "😐", color: "#aeb3c9" },
    Surprised: { icon: "😲", color: "#f5b942" },
    Angry: { icon: "😠", color: "#f2545b" },
    Scared: { icon: "😨", color: "#a78bfa" },
    Disgusted: { icon: "🤢", color: "#84cc16" },
  };

  // Maps face-api.js's raw expression keys to the friendly labels shown
  // in the UI. This is the FULL set of 7 emotions the pretrained model
  // supports — face-api.js does not ship a distinct "crying" class, so
  // "Sad" is the closest built-in category for that. Adding a genuinely
  // new emotion class (like a dedicated "crying" detector) would require
  // training a custom model, which is intentionally out of scope here
  // since students are only meant to USE a pretrained model, not train one.
  const LABEL_MAP = {
    happy: "Happy",
    sad: "Sad",
    neutral: "Neutral",
    surprised: "Surprised",
    angry: "Angry",
    fearful: "Scared",
    disgusted: "Disgusted",
  };

  async function loadModels() {
    if (readyPromise) return readyPromise;
    readyPromise = (async () => {
      await faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL);
      await faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL);
      modelsReady = true;
    })();
    return readyPromise;
  }

  function pickTopEmotion(expressions) {
    // Straightforward argmax over the model's 7 native classes — no score
    // mixing between classes. (An earlier version summed fearful+disgusted
    // into neutral to "simplify" the UI, which incorrectly inflated
    // Neutral's score and made Angry/Surprised rarely win. Fixed here.)
    let bestKey = "neutral";
    let bestScore = -1;
    for (const [key, score] of Object.entries(expressions)) {
      if (score > bestScore) {
        bestScore = score;
        bestKey = key;
      }
    }
    return { label: LABEL_MAP[bestKey] || bestKey, confidence: Math.min(bestScore, 1) };
  }

  function updateUI(prediction, box, canvas) {
    lastPrediction = prediction;
    const meta = EMOTION_META[prediction.label];
    const pct = Math.round(prediction.confidence * 100);

    document.getElementById("emotionValue").textContent = `${meta.icon} ${prediction.label}`;
    document.getElementById("confidenceValue").textContent = `${pct}%`;
    document.getElementById("confidenceBar").style.width = `${pct}%`;
    document.getElementById("confidenceBar").style.background = meta.color;
    document.getElementById("dataFlowValue").textContent = `"${prediction.label}"`;
    document.getElementById("useEmotionBtn").disabled = false;

    if (canvas && box) {
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 2;
      ctx.strokeRect(box.x, box.y, box.width, box.height);
      ctx.fillStyle = meta.color;
      ctx.font = "600 13px 'JetBrains Mono', monospace";
      ctx.fillText(`${prediction.label} ${pct}%`, box.x, Math.max(box.y - 8, 12));
    }

    if (!window.Lab.emotion._connectedBadgeGiven) {
      window.Lab.emotion._connectedBadgeGiven = true;
      window.Lab.score.awardBadge("ai_connected");
      window.Lab.score.addScore(10, "first emotion detected");
    }
  }

  function scaleBox(box, sourceW, sourceH, canvas) {
    const scaleX = canvas.width / sourceW;
    const scaleY = canvas.height / sourceH;
    return {
      x: box.x * scaleX,
      y: box.y * scaleY,
      width: box.width * scaleX,
      height: box.height * scaleY,
    };
  }

  async function detectFromVideo(videoEl, canvas) {
    if (!modelsReady) return;
    const result = await faceapi
      .detectSingleFace(videoEl, new faceapi.TinyFaceDetectorOptions({ inputSize: 224 }))
      .withFaceExpressions();

    if (!result) {
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    const prediction = pickTopEmotion(result.expressions);
    const box = scaleBox(result.detection.box, videoEl.videoWidth, videoEl.videoHeight, canvas);
    updateUI(prediction, box, canvas);
  }

  async function detectFromImage(imgEl, canvas) {
    if (!modelsReady) await loadModels();

    // Make sure the browser has fully decoded the pixel data before we
    // hand the <img> to face-api — without this, detection can silently
    // run on a half-loaded image and find nothing.
    if (imgEl.decode) {
      try { await imgEl.decode(); } catch (e) { /* fall through, try anyway */ }
    }

    try {
      // Still photos aren't real-time, so we can afford a bigger input
      // size and a lower confidence threshold than the live video loop —
      // this catches smaller / less-frontal faces that inputSize 224
      // would miss.
      const result = await faceapi
        .detectSingleFace(imgEl, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.3 }))
        .withFaceExpressions();

      if (!result) {
        window.Lab.toast("No face detected in that image — try a clearer, front-facing photo.", "info", "bi-emoji-frown");
        return;
      }
      const prediction = pickTopEmotion(result.expressions);
      const box = scaleBox(result.detection.box, imgEl.naturalWidth, imgEl.naturalHeight, canvas);
      updateUI(prediction, box, canvas);
    } catch (err) {
      console.error("Emotion detection on uploaded image failed:", err);
      window.Lab.toast("Something went wrong analyzing that image — try a different one.", "info", "bi-exclamation-triangle-fill");
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    loadModels().catch(() => {
      window.Lab.toast("Could not load the AI model (check your internet connection).", "info", "bi-wifi-off");
    });

    document.getElementById("useEmotionBtn").addEventListener("click", () => {
      if (!lastPrediction) return;
      window.Lab.editor.insertAtCursor(`"${lastPrediction.label}"`);
      window.Lab.toast(`Inserted "${lastPrediction.label}" into your code`, "info", "bi-code-slash");
    });
  });

  window.Lab.emotion = {
    isReady: () => modelsReady,
    ready: loadModels,
    detectFromVideo,
    detectFromImage,
    getLast: () => lastPrediction,
  };
})();
