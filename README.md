<<<<<<< HEAD
# AI Python Learning Lab

A beginner-friendly, project-based tool for teaching **Variables, Data Types,
`input()`, Comparison Operators, and Conditional Statements (`if` /
`if-else` / `if-elif-else` / nested `if`)** by having students write real
Python that reacts to an AI-detected facial emotion.

Students **never train a model** — a pretrained emotion classifier runs in
the browser, hands its answer (`"Happy"`, `"Sad"`, `"Neutral"`, `"Surprised"`,
`"Angry"`, `"Scared"`, or `"Disgusted"` — the full set of 7 classes the
pretrained model supports) to the student's program as the value of
`input()`, and the student writes the conditional logic to respond to it.

```
emotion = input()

if emotion == "Happy":
    print("You look Happy today!")
elif emotion == "Sad":
    print("Sending you a smile :)")
else:
    print("Detected emotion:", emotion)
```

---

## 1. Project structure

```
ai-python-learning-lab/
├── frontend/
│   ├── index.html      Four-section layout (AI panel, editor, terminal, concepts)
│   ├── style.css        Dark-theme design system (all styling, no inline CSS)
│   ├── app.js            Score / badges / toasts / theme toggle
│   ├── camera.js         Start/stop camera, image upload
│   ├── emotion.js        Pretrained AI model (face-api.js) + predictions
│   ├── editor.js          Monaco editor, Run/Clear/Reset/Download/Fullscreen
│   ├── terminal.js        VS-Code-style output panel
│   └── checker.js         Concept checklist + hint rendering
├── backend/
│   ├── app.py             Flask app + routes
│   ├── executor.py        Sandboxed Python execution (timeout + rlimits)
│   ├── checker.py         AST-based concept detector & hint engine
│   └── requirements.txt
├── model/
│   └── README.md          Where the pretrained emotion model comes from
└── README.md               (this file)
```

## 2. Running it locally

```bash
cd backend
pip install -r requirements.txt
python app.py
```

Then open **http://localhost:5000** — Flask serves both the API and the
`frontend/` static files, so there's nothing else to configure.

> The emotion model (`face-api.js`) and Monaco Editor are loaded from public
> CDNs at runtime, so you'll need an internet connection in the browser tab.
> The Python code executor itself needs no internet access.

## 3. How each requirement is met

| Requirement | Implementation |
|---|---|
| Camera / upload / live prediction | `camera.js` + `emotion.js`, using `face-api.js`'s pretrained `tiny_face_detector` + `face_expression` models (TensorFlow.js under the hood) |
| VS Code-style editor | Monaco Editor, dark theme, Python syntax highlighting, auto-indent, line numbers |
| Secure-ish Python execution | `backend/executor.py` runs code in an isolated subprocess with a wall-clock timeout, CPU-time limit, memory limit and no forking (see security note below) |
| Terminal (stdout / errors / line numbers) | `terminal.js` renders `/api/run`'s structured `{output, error, error_type, line, exec_time_ms}` response |
| Hint system (`=` vs `==`, missing `:`, missing indent) | `backend/checker.py::get_hints()`, called on every keystroke (debounced) |
| Concept detector with green ticks | `backend/checker.py::concept_checklist()` (AST + regex), rendered in `checker.js` |
| AI → Python variable connection | The last detected emotion is automatically sent as the `input()` value when the code calls `input()`; students can also click "Use as input()" to paste it as a string literal |
| Score / badges / autosave / download / fullscreen | `app.js`, `editor.js` |

## 4. Security note on code execution

`executor.py` gives **classroom-grade isolation**: a separate OS process,
a hard wall-clock timeout, CPU-time and memory `rlimits`, and no ability to
spawn children. That's sufficient for a trusted classroom / single-user
learning tool.

It is **not** a substitute for a real multi-tenant sandbox. If you deploy
this where many untrusted users share a server, put the execution step
behind a proper container sandbox (Docker + seccomp, gVisor, Firecracker,
or a hosted code-execution API) instead of running `python` directly on
the host, and consider network-isolating that process too.

## 5. Extending it

- Swap in more emotions or a custom-trained TF.js model by changing
  `MODEL_URL` in `frontend/emotion.js` (see `model/README.md`).
- Add more concepts to teach by extending `CONCEPT_DEFS` in
  `backend/checker.py` and `CONCEPT_ICONS` in `frontend/checker.js`.
- Add more hint rules in `backend/checker.py::get_hints()`.
=======
# AI-Python-Emotion-Lab
AI-powered facial emotion detection project for learning Python programming concepts.
>>>>>>> e1784f472d48817a0aa7cc71f924738d84273774
