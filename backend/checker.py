"""
checker.py
----------
Two jobs:

1. concept_checklist(code)  -> which of the taught concepts (variables,
   input(), comparison operators, if/elif/else, nested if, print(), type
   conversion, ...) appear in the student's code. Used to render the green
   checkmarks in the "Programming Concepts Used" panel.

2. get_hints(code)          -> friendly, beginner-oriented hints for the
   classic early mistakes: `=` vs `==`, missing `:`, missing indentation,
   comparing with the wrong type, etc. These run *before* execution so the
   student sees a hint even if they haven't clicked Run yet.
"""

import ast
import re


CONCEPT_DEFS = [
    ("variables", "Variables"),
    ("data_types", "Data Types"),
    ("input", "input()"),
    ("comparison_operators", "Comparison Operators"),
    ("assignment_operators", "Assignment Operators"),
    ("if_stmt", "if"),
    ("elif_stmt", "elif"),
    ("else_stmt", "else"),
    ("nested_if", "Nested if"),
    ("print", "print()"),
    ("type_conversion", "Type Conversion"),
]


def concept_checklist(code: str):
    """Returns a list of {id, label, detected} dicts."""
    found = {key: False for key, _ in CONCEPT_DEFS}

    try:
        tree = ast.parse(code)
    except SyntaxError:
        # Even with broken syntax we can still regex-scan for partial credit
        tree = None

    # --- Regex based, syntax-error tolerant checks ---------------------
    if re.search(r"\binput\s*\(", code):
        found["input"] = True
    if re.search(r"\bprint\s*\(", code):
        found["print"] = True
    if re.search(r"==|!=|<=|>=|(?<![=!<>])<(?!=)|(?<![=!<>])>(?!=)", code):
        found["comparison_operators"] = True
    if re.search(r"[+\-*/%]=|(?<![=!<>])=(?!=)", code):
        found["assignment_operators"] = True
    if re.search(r"\bint\s*\(|\bfloat\s*\(|\bstr\s*\(", code):
        found["type_conversion"] = True
    if re.search(r"^\s*if\b", code, re.MULTILINE):
        found["if_stmt"] = True
    if re.search(r"^\s*elif\b", code, re.MULTILINE):
        found["elif_stmt"] = True
    if re.search(r"^\s*else\s*:", code, re.MULTILINE):
        found["else_stmt"] = True
    if re.search(r"=(?!=)", code):
        found["variables"] = True
    if re.search(r"""["'].*["']|\btrue\b|\bfalse\b|True|False|\d""", code, re.IGNORECASE):
        found["data_types"] = True

    # --- AST based, more precise checks (only if code parses) ----------
    if tree is not None:
        for node in ast.walk(tree):
            if isinstance(node, ast.If):
                found["if_stmt"] = True
                if node.orelse:
                    for sub in node.orelse:
                        if isinstance(sub, ast.If):
                            found["elif_stmt"] = True
                        else:
                            found["else_stmt"] = True
                # nested if detection: an If inside the body of another If
                for child in node.body:
                    if isinstance(child, ast.If):
                        found["nested_if"] = True
            if isinstance(node, ast.Assign):
                found["variables"] = True
            if isinstance(node, ast.AugAssign):
                found["assignment_operators"] = True
            if isinstance(node, ast.Compare):
                found["comparison_operators"] = True
            if isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
                if node.func.id in ("int", "float", "str"):
                    found["type_conversion"] = True
                if node.func.id == "input":
                    found["input"] = True
                if node.func.id == "print":
                    found["print"] = True

    return [
        {"id": key, "label": label, "detected": found[key]}
        for key, label in CONCEPT_DEFS
    ]


def get_hints(code: str):
    """Returns a list of {line, message} beginner hints, checked in a
    deliberate order (syntax-breaking issues first)."""
    hints = []
    lines = code.split("\n")

    for i, raw_line in enumerate(lines, start=1):
        line = raw_line.rstrip()
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue

        # 1. Single `=` used inside an if/elif/while condition -> should be ==
        cond_match = re.match(r"^(if|elif|while)\s+(.+):?\s*$", stripped)
        if cond_match:
            condition = cond_match.group(2)
            # remove string literals so we don't false-positive on "a=b" inside a string
            condition_no_strings = re.sub(r"""(".*?"|'.*?')""", "", condition)
            if re.search(r"(?<![=!<>])=(?!=)", condition_no_strings):
                hints.append({
                    "line": i,
                    "message": "Use == instead of = when comparing values inside "
                                "an if/elif/while condition.",
                })

        # 2. Missing colon at the end of a block-opening statement
        block_match = re.match(r"^(if|elif|else|for|while|def|class)\b.*[^:]$", stripped)
        if block_match and not stripped.endswith(":"):
            hints.append({"line": i, "message": "Missing : at the end of this line."})

        # 3. Block opener followed by a same-indentation / unindented next line
        if stripped.endswith(":") and re.match(r"^(if|elif|else|for|while|def|class)\b", stripped):
            current_indent = len(line) - len(line.lstrip())
            next_line = None
            for j in range(i, len(lines)):
                if lines[j].strip():
                    next_line = lines[j]
                    break
            if next_line is not None:
                next_indent = len(next_line) - len(next_line.lstrip())
                if next_indent <= current_indent:
                    hints.append({
                        "line": i + 1,
                        "message": "Indent the next line — code inside a block must "
                                    "be indented more than the line that opens it.",
                    })

        # 4. Comparing input() directly to a number without int()/float()
        if re.search(r"input\s*\(.*\)\s*(==|!=|<=|>=|<|>)\s*\d", stripped):
            hints.append({
                "line": i,
                "message": "input() always returns text (str). Wrap it with "
                            "int(...) or float(...) before comparing to a number.",
            })

    return hints
