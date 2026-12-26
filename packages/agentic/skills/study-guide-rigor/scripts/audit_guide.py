#!/usr/bin/env python3
"""Mechanical rigor & formatting auditor for technical/CS Markdown guides."""

from __future__ import annotations

import argparse
import os
import re
import sys

SUPPORTED_MERMAID = (
    "flowchart",
    "graph",
    "sequenceDiagram",
    "stateDiagram",
    "stateDiagram-v2",
    "classDiagram",
    "erDiagram",
    "xychart-beta",
)

MATH_SYMBOLS = [
    ("Θ", "Theta"),
    ("Ω", "Omega"),
    ("Φ", "Phi"),
    ("Ψ", "Psi"),
    ("Σ", "Sigma"),
    ("Π", "Pi"),
    ("Δ", "Delta"),
    ("Λ", "Lambda"),
    ("Γ", "Gamma"),
    ("α", "alpha"),
    ("β", "beta"),
    ("γ", "gamma"),
    ("δ", "delta"),
    ("ε", "epsilon"),
    ("λ", "lambda"),
    ("μ", "mu"),
    ("π", "pi"),
    ("σ", "sigma"),
    ("τ", "tau"),
    ("φ", "phi"),
    ("ω", "omega"),
    ("∀", "for all"),
    ("∃", "there exists"),
    ("∈", "element of"),
    ("∉", "not in"),
    ("⊆", "subset"),
    ("⊔", "disjoint union"),
    ("∪", "union"),
    ("∩", "intersection"),
    ("∅", "empty set"),
    ("ℕ", "natural numbers"),
    ("ℤ", "integers"),
    ("ℝ", "real numbers"),
]

PRONOUNCE_HINT_RE = re.compile(r"(?:pronounc|read as|spoken|say\s+['\"]|\"[a-z -]+\"|/[a-zˈˌ -]+/)", re.I)
DEFAULT_FORBIDDEN_REFS: tuple[str, ...] = ()


def audit_guide(path: str, max_para_words: int, check_isolation: bool, forbidden_refs: tuple[str, ...] = DEFAULT_FORBIDDEN_REFS) -> int:
    with open(path, "r", encoding="utf-8") as f:
        text = f.read()
    lines = text.splitlines()

    mermaid_issues: list[str] = []
    dense_paras: list[str] = []
    unpronounced_symbols: list[str] = []
    broken_links: list[str] = []
    isolation_leaks: list[str] = []

    # 1. Scan code blocks (Mermaid validation) and prose paragraphs
    in_code = False
    code_lang = ""
    mermaid_start = 0
    mermaid_lines: list[tuple[int, str]] = []
    para_lines: list[str] = []
    para_start = 1

    def flush_para() -> None:
        nonlocal para_lines
        if not para_lines:
            return
        words = " ".join(para_lines).split()
        if len(words) > max_para_words:
            dense_paras.append(f"L{para_start}: {len(words)} words — consider bulleting")
        para_lines = []

    for idx, line in enumerate(lines, 1):
        stripped = line.strip()

        if check_isolation:
            for ref in forbidden_refs:
                if ref in line:
                    isolation_leaks.append(f"L{idx}: references '{ref}'")

        if stripped.startswith("```"):
            flush_para()
            if not in_code:
                in_code = True
                code_lang = stripped[3:].strip().lower()
                if code_lang == "mermaid":
                    mermaid_start = idx
                    mermaid_lines = []
            else:
                if code_lang == "mermaid":
                    validate_mermaid(mermaid_start, mermaid_lines, mermaid_issues)
                in_code = False
                code_lang = ""
            continue

        if in_code:
            if code_lang == "mermaid":
                mermaid_lines.append((idx, line))
            continue

        # Paragraph boundary detection
        if (
            not stripped
            or stripped.startswith(("#", "|", ">", "---", "- ", "* "))
            or re.match(r"^\d+\.\s+", stripped)
        ):
            flush_para()
        else:
            if not para_lines:
                para_start = idx
            para_lines.append(stripped)

        # Check relative file links
        for m in re.finditer(r"\[[^\]]+\]\(([^)]+)\)", line):
            target = m.group(1).strip()
            if target.startswith(("http://", "https://", "mailto:", "#", "file://")):
                continue
            target_path = target.split("#")[0]
            if target_path:
                resolved = os.path.normpath(os.path.join(os.path.dirname(path), target_path))
                if not os.path.exists(resolved):
                    broken_links.append(f"L{idx}: broken relative link '{target}'")

    flush_para()

    # 2. Check first occurrence of non-Latin math symbols for pronunciation note nearby
    for sym, name in MATH_SYMBOLS:
        pos = text.find(sym)
        if pos == -1:
            continue
        line_no = text.count("\n", 0, pos) + 1
        window = text[max(0, pos - 120) : min(len(text), pos + 220)]
        if not PRONOUNCE_HINT_RE.search(window) and name.lower() not in window.lower():
            unpronounced_symbols.append(f"L{line_no}: '{sym}' ({name}) has no pronunciation/name note at first use")

    total = (
        len(mermaid_issues)
        + len(dense_paras)
        + len(unpronounced_symbols)
        + len(broken_links)
        + len(isolation_leaks)
    )
    status = "PASS" if total == 0 else f"FINDINGS ({total})"
    print(f"\n=== GUIDE AUDIT: {os.path.basename(path)} — {status} ===")

    def report(title: str, items: list[str]) -> None:
        if not items:
            return
        print(f"  {title} ({len(items)}):")
        for item in items[:25]:
            print(f"    - {item}")
        if len(items) > 25:
            print(f"    ... +{len(items) - 25} more")

    report("Mermaid syntax issues", mermaid_issues)
    report(f"Dense paragraphs (> {max_para_words} words)", dense_paras)
    report("First-use symbols missing pronunciation/name", unpronounced_symbols)
    report("Broken relative links", broken_links)
    report("Guide isolation leaks", isolation_leaks)
    return total


def validate_mermaid(start_line: int, mlines: list[tuple[int, str]], issues: list[str]) -> None:
    first_non_empty = next(((ln, s.strip()) for ln, s in mlines if s.strip() and not s.strip().startswith("%%")), None)
    if not first_non_empty:
        issues.append(f"L{start_line}: empty mermaid block")
        return
    ln0, header = first_non_empty
    if not any(header.startswith(t) for t in SUPPORTED_MERMAID):
        issues.append(f"L{ln0}: unsupported Mermaid diagram header '{header}'")

    for ln, raw in mlines:
        s = raw.strip()
        if s.startswith("%%"):
            continue
        if re.search(r"</?(?:br|b|i|strong|em|span|div)\b", s, re.I):
            issues.append(f"L{ln}: HTML tag inside Mermaid block: {s[:80]}")
        # Unquoted square-bracket node label containing parens or nested brackets
        for m in re.finditer(r"\b[A-Za-z0-9_]+\[([^\"\]]+)\]", s):
            label = m.group(1)
            if any(ch in label for ch in "()[]{}"):
                issues.append(f"L{ln}: unquoted special chars in Mermaid node '[{label[:60]}]'")


def main() -> int:
    parser = argparse.ArgumentParser(description="Audit Markdown study guides for rigor and formatting.")
    parser.add_argument("files", nargs="+", help="Markdown file path(s) to audit.")
    parser.add_argument("--max-para-words", type=int, default=120, help="Max words in a single paragraph (default: 120).")
    parser.add_argument("--no-isolation-check", action="store_true", help="Disable forbidden repository reference scanning.")
    parser.add_argument("--forbidden-ref", action="append", default=[], dest="forbidden_refs", help="Repository or external token to flag if referenced (repeatable).")
    args = parser.parse_args()

    total = 0
    for fpath in args.files:
        if not os.path.isfile(fpath):
            print(f"ERROR: File not found: {fpath}", file=sys.stderr)
            return 2
        total += audit_guide(fpath, args.max_para_words, not args.no_isolation_check, tuple(args.forbidden_refs))
    return 0 if total == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
