"""
executor.py
-----------
Runs a student's Python code in a separate OS process so that:
  * a crash / infinite loop / memory bomb in student code can never take down
    the Flask server itself
  * we can enforce a wall-clock timeout, a CPU-time limit and a memory limit
  * stdout / stderr are fully captured and returned as structured data

IMPORTANT SECURITY NOTE
------------------------
This module gives *classroom-grade* isolation (rlimits + timeout + a
subprocess with no network/file-system tricks blocked). It is good enough
for a single-user / trusted-classroom learning tool. It is **not** a
substitute for a real multi-tenant sandbox (gVisor, Firecracker, Docker
with seccomp, etc). If this app is ever exposed to the public internet
with many simultaneous untrusted users, put the execution step behind a
proper container sandbox.
"""

import subprocess
import sys
import tempfile
import time
import os
import ast

try:
    import resource  # POSIX only (Linux/macOS) — not available on Windows
    HAS_RESOURCE = True
except ImportError:
    HAS_RESOURCE = False

# Limits -----------------------------------------------------------------
MAX_WALL_SECONDS = 6          # hard wall-clock timeout for the whole run
MAX_CPU_SECONDS = 4           # CPU time limit enforced inside the child
MAX_MEMORY_BYTES = 100 * 1024 * 1024   # 100 MB address space
MAX_OUTPUT_CHARS = 8000       # truncate runaway print() spam


def _limit_resources():
    """Runs inside the child process (preexec_fn) right before exec().
    Sets hard OS-level limits so a runaway script can't hurt the host.
    No-op on platforms without the `resource` module (Windows)."""
    if not HAS_RESOURCE:
        return
    try:
        resource.setrlimit(resource.RLIMIT_CPU, (MAX_CPU_SECONDS, MAX_CPU_SECONDS))
        resource.setrlimit(resource.RLIMIT_AS, (MAX_MEMORY_BYTES, MAX_MEMORY_BYTES))
        # No forking / spawning child processes from student code
        resource.setrlimit(resource.RLIMIT_NPROC, (0, 0))
        # No files bigger than 1 MB written to disk
        resource.setrlimit(resource.RLIMIT_FSIZE, (1024 * 1024, 1024 * 1024))
    except Exception:
        # Some limits aren't available on every platform - fail open on those,
        # the wall-clock timeout in run_code() is still an outer safety net.
        pass


def check_syntax(code: str):
    """Pre-flight syntax check using the `ast` module so we can return a
    clean line number instead of a raw traceback for simple mistakes."""
    try:
        ast.parse(code)
        return None
    except SyntaxError as e:
        return {
            "message": e.msg,
            "line": e.lineno,
            "offset": e.offset,
            "text": (e.text or "").strip(),
        }


def run_code(code: str, stdin_values=None):
    """Executes `code` in an isolated subprocess.

    stdin_values: list of strings that will satisfy, in order, any input()
    calls the student's program makes (e.g. the AI-detected emotion).

    Returns a dict:
        {
          success: bool,
          output: str,
          error: str | None,
          error_type: "syntax" | "runtime" | None,
          line: int | None,
          exec_time_ms: int
        }
    """
    stdin_values = stdin_values or []
    stdin_text = "\n".join(str(v) for v in stdin_values) + "\n"

    # 1. Fast syntax pre-check (nicer error messages than a bare traceback)
    syntax_error = check_syntax(code)
    if syntax_error:
        return {
            "success": False,
            "output": "",
            "error": f"SyntaxError: {syntax_error['message']} (line {syntax_error['line']})",
            "error_type": "syntax",
            "line": syntax_error["line"],
            "exec_time_ms": 0,
        }

    # 2. Write the student's code to a throwaway temp file
    with tempfile.NamedTemporaryFile(mode="w", suffix=".py", delete=False) as f:
        f.write(code)
        tmp_path = f.name

    start = time.time()
    try:
        proc = subprocess.run(
            [sys.executable, "-I", tmp_path],   # -I: isolated mode, ignores env/user site
            input=stdin_text,
            capture_output=True,
            text=True,
            timeout=MAX_WALL_SECONDS,
            preexec_fn=_limit_resources if os.name == "posix" else None,
            cwd=tempfile.gettempdir(),
        )
        exec_time_ms = int((time.time() - start) * 1000)

        stdout = proc.stdout[:MAX_OUTPUT_CHARS]
        stderr = proc.stderr.strip()

        if proc.returncode != 0:
            if stderr:
                error_type, line_no, clean_msg = _parse_traceback(stderr)
            elif proc.returncode < 0:
                # Killed by a signal (e.g. SIGXCPU from the CPU-time rlimit,
                # or SIGKILL from the memory rlimit) with no traceback text.
                error_type, line_no = "runtime", None
                clean_msg = (
                    "Your program was stopped because it used too much CPU time "
                    "or memory — check for an infinite loop or runaway recursion."
                )
            else:
                error_type, line_no, clean_msg = "runtime", None, "The program exited with an error."
            return {
                "success": False,
                "output": stdout,
                "error": clean_msg,
                "error_type": error_type,
                "line": line_no,
                "exec_time_ms": exec_time_ms,
            }

        return {
            "success": True,
            "output": stdout if stdout else "(no output)",
            "error": None,
            "error_type": None,
            "line": None,
            "exec_time_ms": exec_time_ms,
        }

    except subprocess.TimeoutExpired:
        return {
            "success": False,
            "output": "",
            "error": "Your program took too long to run (possible infinite loop). "
                      "Execution was stopped after 6 seconds.",
            "error_type": "runtime",
            "line": None,
            "exec_time_ms": MAX_WALL_SECONDS * 1000,
        }
    finally:
        try:
            os.remove(tmp_path)
        except OSError:
            pass


def _parse_traceback(stderr: str):
    """Turns a raw Python traceback into (error_type, line_number, short_message)."""
    lines = [l for l in stderr.strip().splitlines() if l.strip()]
    if not lines:
        return "runtime", None, "Unknown error"

    last_line = lines[-1]
    error_type = "runtime"
    if "SyntaxError" in last_line:
        error_type = "syntax"

    line_no = None
    for l in lines:
        l = l.strip()
        if l.startswith("File ") and ", line " in l:
            try:
                line_no = int(l.split(", line ")[1].split(",")[0])
            except (IndexError, ValueError):
                pass

    # Strip the noisy temp-file path from the message, students only need
    # the exception type + message
    clean_msg = last_line
    return error_type, line_no, clean_msg
