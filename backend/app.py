"""
app.py
------
Flask application entry point for AI Python Learning Lab.

Routes
------
GET  /                  -> serves the frontend (index.html)
GET  /<path>            -> serves any other static frontend file (css/js)
POST /api/run           -> executes student Python code, returns output/errors
POST /api/check         -> returns concept checklist + beginner hints for code
GET  /api/health        -> simple health check
"""

from flask import Flask, request, jsonify, send_from_directory
import os

from executor import run_code
from checker import concept_checklist, get_hints

FRONTEND_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "frontend")

app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path="")


# ---------------------------------------------------------------------------
# Static frontend
# ---------------------------------------------------------------------------
@app.route("/")
def index():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.route("/<path:path>")
def static_files(path):
    return send_from_directory(FRONTEND_DIR, path)


# ---------------------------------------------------------------------------
# API
# ---------------------------------------------------------------------------
@app.route("/api/health")
def health():
    return jsonify({"status": "ok"})


@app.route("/api/run", methods=["POST"])
def api_run():
    """Executes the student's Python code.

    Expected JSON body:
    {
        "code": "print('hello')",
        "inputs": ["Happy"]   # optional, values fed to input() calls in order
                               # (e.g. the AI-detected emotion)
    }
    """
    data = request.get_json(silent=True) or {}
    code = data.get("code", "")
    inputs = data.get("inputs", [])

    if not isinstance(code, str) or not code.strip():
        return jsonify({
            "success": False,
            "output": "",
            "error": "No code to run. Write some Python code first!",
            "error_type": "runtime",
            "line": None,
            "exec_time_ms": 0,
        })

    if not isinstance(inputs, list):
        inputs = []

    result = run_code(code, stdin_values=inputs)
    return jsonify(result)


@app.route("/api/check", methods=["POST"])
def api_check():
    """Returns the concept checklist + hints for the current editor code.
    Called on every editor change (debounced on the frontend)."""
    data = request.get_json(silent=True) or {}
    code = data.get("code", "")

    if not isinstance(code, str):
        code = ""

    return jsonify({
        "concepts": concept_checklist(code),
        "hints": get_hints(code),
    })


if __name__ == "__main__":
    # debug=True is fine for a local learning tool; turn off for any
    # public deployment.
    app.run(host="0.0.0.0", port=5000, debug=True)
