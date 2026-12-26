#!/usr/bin/env python3
"""Mechanical RFC-001 coding style, modularity, and strict-TS auditor."""

from __future__ import annotations

import argparse
import json
import os
import re
import sys

DEFAULT_REPOS = ["."]

SKIP_DIRS = {
    "node_modules",
    ".git",
    "dist",
    "dist-lib",
    "dist-workbench",
    "dist-legacy",
    "dist-packages",
    "cdk.out",
    "coverage",
    "assets",
}

TS_ANY_RE = re.compile(r"(?::\s*any\b|\bas\s+any\b|<any>|Array<\s*any\s*>|Record<[^,>]+,\s*any\s*>)")
TS_SUPPRESS_RE = re.compile(r"@ts-(?:ignore|expect-error|nocheck)\b")
FRAMEWORK_IMPORT_RE = re.compile(r"""(?:from\s+['"](?:react|react-dom|vue)(?:/[^'"]*)?['"]|require\(\s*['"](?:react|react-dom|vue)['"]\s*\))""")
RAW_UI_FETCH_RE = re.compile(r"\b(?:window\.|globalThis\.)?fetch\s*\(")
UNSAFE_EVAL_RE = re.compile(r"\b(?:eval\s*\(|new\s+Function\s*\()")
EMPTY_CATCH_RE = re.compile(r"\bcatch\s*(?:\([^)]*\))?\s*\{\s*\}")
LEGACY_SUPER_CAUSE_RE = re.compile(r"\bsuper\s*\([^)]*,\s*[^)]*\bcause\b")
COVERAGE_AUTO_UPDATE_RE = re.compile(r"\bautoUpdate\s*:\s*true\b")
EXPORT_CONTRACT_RE = re.compile(
    r"^export\s+(?:interface\s+(\w+)|type\s+(\w+)\s*=\s*\{|const\s+(\w+)\s*(?::[^=]+)?=\s*(?:Object\.freeze\(\s*)?\{)"
)


def strip_line_comment(line: str) -> str:
    idx = line.find("//")
    return line[:idx] if idx != -1 else line


def strip_strings_and_comment(line: str) -> str:
    code = strip_line_comment(line)
    return re.sub(r"""(['"`])(?:\\.|(?!\1).)*\1""", '""', code)


def has_preceding_jsdoc(lines: list[str], idx_zero_based: int) -> bool:
    j = idx_zero_based - 1
    while j >= 0 and not lines[j].strip():
        return False
    if j < 0 or not lines[j].strip().endswith("*/"):
        return False
    while j >= 0:
        s = lines[j].strip()
        if s.startswith("/**"):
            return True
        if s.startswith("/*"):
            return False
        j -= 1
    return False


def audit_repo(
    repo: str,
    max_loc: int,
    check_ts: bool,
    no_frameworks: bool,
    check_docs: bool = True,
    soft_loc: int = 150,
) -> int:
    name = os.path.basename(os.path.abspath(repo))
    sibling_shims: list[str] = []
    oversized: list[tuple[int, str]] = []
    soft_oversized: list[tuple[int, str]] = []
    raw_state_reads: list[str] = []
    multi_class: list[tuple[str, list[str]]] = []
    vendor_leaks: list[str] = []
    missing_dir_index: list[str] = []
    ts_escapes: list[str] = []
    framework_leaks: list[str] = []
    missing_contract_docs: list[str] = []
    raw_ui_fetches: list[str] = []
    unsafe_evals: list[str] = []
    broken_source_maps: list[str] = []
    empty_catches: list[str] = []
    controller_env_reads: list[str] = []
    unsafe_error_causes: list[str] = []
    coverage_auto_updates: list[str] = []

    for root, dirs, files in os.walk(repo):
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS)
        dir_set = set(dirs)

        for fn in sorted(files):
            stem, ext = os.path.splitext(fn)
            if ext in (".js", ".ts", ".tsx", ".mjs") and stem in dir_set:
                sibling_shims.append(os.path.relpath(os.path.join(root, fn), repo))

        rel_dir = os.path.relpath(root, repo)
        if any(rel_dir.startswith(p) for p in ("src/", "packages/")) and not any(
            x in rel_dir for x in ("__tests__", "__fixtures__", "test", "bin")
        ):
            if any(f.endswith((".js", ".ts", ".tsx")) for f in files) and not any(
                f in ("index.js", "index.ts", "index.tsx") for f in files
            ):
                missing_dir_index.append(rel_dir)

        for fn in sorted(files):
            if fn == "package.json":
                pkg_path = os.path.join(root, fn)
                ts_path = os.path.join(root, "tsconfig.json")
                if os.path.isfile(ts_path):
                    try:
                        pkg_data = json.loads(open(pkg_path, encoding="utf-8").read())
                        ts_text = open(ts_path, encoding="utf-8").read()
                        pkg_files = pkg_data.get("files")
                        if (
                            not pkg_data.get("private")
                            and isinstance(pkg_files, list)
                            and ("declarationMap" in ts_text or "tsconfig.base.json" in ts_text)
                            and "src" not in pkg_files
                        ):
                            broken_source_maps.append(os.path.relpath(pkg_path, repo))
                    except Exception:
                        pass
            if not fn.endswith((".js", ".mjs", ".ts", ".tsx")):
                continue
            full = os.path.join(root, fn)
            rel = os.path.relpath(full, repo)
            is_test = "__tests__" in rel or rel.startswith("tests/") or ".test." in fn
            is_selector = "/selectors/" in f"/{rel}" or rel.endswith("selectors.ts") or rel.endswith("selectors.js")

            with open(full, "r", encoding="utf-8", errors="ignore") as f:
                src = f.read()
            lines = src.splitlines()
            loc = len(lines)

            if not is_test and loc > max_loc:
                oversized.append((loc, rel))
            elif not is_test and loc > soft_loc:
                soft_oversized.append((loc, rel))

            if not is_test:
                classes = re.findall(r"\bexport\s+(?:default\s+)?(?:abstract\s+)?class\s+\w+", src)
                if len(classes) > 1:
                    multi_class.append((rel, classes))

                if not is_selector:
                    for idx, line in enumerate(lines, 1):
                        if re.search(r"store\.getState\(\)\.[a-zA-Z]", strip_line_comment(line)):
                            raw_state_reads.append(f"{rel}:{idx}: {line.strip()}")

                if "/components/" in f"/{rel}" or "/views/" in f"/{rel}":
                    if re.search(r"navigator\.userAgent|window\.(tizen|webOS|VIZIO|Hisense)", src):
                        vendor_leaks.append(rel)
                    for idx, line in enumerate(lines, 1):
                        if RAW_UI_FETCH_RE.search(strip_line_comment(line)):
                            raw_ui_fetches.append(f"{rel}:{idx}: {line.strip()}")

                for idx, line in enumerate(lines, 1):
                    code = strip_line_comment(line)
                    if UNSAFE_EVAL_RE.search(code):
                        unsafe_evals.append(f"{rel}:{idx}: {line.strip()}")
                    if EMPTY_CATCH_RE.search(strip_strings_and_comment(line)):
                        empty_catches.append(f"{rel}:{idx}: {line.strip()}")
                    if "/controllers/" in f"/{rel}" and "process.env" in code:
                        controller_env_reads.append(f"{rel}:{idx}: {line.strip()}")
                    if LEGACY_SUPER_CAUSE_RE.search(code) and "this.cause" not in src:
                        unsafe_error_causes.append(f"{rel}:{idx}: {line.strip()}")
                    if ("vite.config" in fn or "vitest.config" in fn or "jest.config" in fn) and COVERAGE_AUTO_UPDATE_RE.search(code):
                        coverage_auto_updates.append(f"{rel}:{idx}: {line.strip()}")

                if no_frameworks and FRAMEWORK_IMPORT_RE.search(src):
                    framework_leaks.append(rel)

                if check_docs and fn.endswith((".ts", ".tsx")):
                    for idx0, line in enumerate(lines):
                        m = EXPORT_CONTRACT_RE.match(line)
                        if m and not has_preceding_jsdoc(lines, idx0):
                            sym = m.group(1) or m.group(2) or m.group(3)
                            missing_contract_docs.append(f"{rel}:{idx0 + 1}: {sym}")

            if check_ts and fn.endswith((".ts", ".tsx")):
                for idx, line in enumerate(lines, 1):
                    if TS_SUPPRESS_RE.search(line):
                        ts_escapes.append(f"{rel}:{idx}: {line.strip()}")
                    elif TS_ANY_RE.search(strip_line_comment(line)):
                        ts_escapes.append(f"{rel}:{idx}: {line.strip()}")

    total = (
        len(sibling_shims)
        + len(oversized)
        + len(raw_state_reads)
        + len(multi_class)
        + len(missing_dir_index)
        + len(vendor_leaks)
        + len(ts_escapes)
        + len(framework_leaks)
        + len(missing_contract_docs)
        + len(raw_ui_fetches)
        + len(unsafe_evals)
        + len(broken_source_maps)
        + len(empty_catches)
        + len(controller_env_reads)
        + len(unsafe_error_causes)
        + len(coverage_auto_updates)
    )

    status = "PASS" if total == 0 else f"FAIL ({total} findings)"
    print(f"\n=== RFC-001 AUDIT: {name} — {status} ===")
    if soft_oversized:
        print(f"  [advisory] Non-test files between {soft_loc + 1}-{max_loc} LOC ({len(soft_oversized)} — RFC-001 §5.1 soft target):")
        for loc, rel in sorted(soft_oversized, reverse=True)[:15]:
            print(f"    ~ {loc:4d} LOC  {rel}")
    if total == 0:
        return 0

    def report(label: str, items: list) -> None:
        if not items:
            return
        print(f"  {label} ({len(items)}):")
        for item in items[:30]:
            print(f"    - {item}")
        if len(items) > 30:
            print(f"    ... +{len(items) - 30} more")

    report("Duplicate sibling file+folder shims", sibling_shims)
    report(f"Non-test files > {max_loc} LOC", [f"{loc:4d} LOC  {rel}" for loc, rel in sorted(oversized, reverse=True)])
    report("Direct nested store.getState().* reads", raw_state_reads)
    report("Multi-class files", [f"{rel}: {cls}" for rel, cls in multi_class])
    report("Source subdirs missing barrel index.*", missing_dir_index)
    report("Platform leaks in components/views", vendor_leaks)
    report("TypeScript escape hatches (any / @ts-*)", ts_escapes)
    report("Disallowed React/Vue imports", framework_leaks)
    report("Exported object contracts missing JSDoc (RFC-001 §7.5)", missing_contract_docs)
    report("Direct raw fetch() in UI components/views (RFC-003 §2.6)", raw_ui_fetches)
    report("Unsafe eval() / new Function() sinks (RFC-003 §2.6)", unsafe_evals)
    report("Publishable TS packages omitting 'src' from files (breaks .d.ts.map F12; RFC-002 §2.4)", broken_source_maps)
    report("Silent empty catch {} blocks in prod code (RFC-001 §8.2)", empty_catches)
    report("Direct process.env.* reads inside controllers/ (RFC-001 §6.6)", controller_env_reads)
    report("ES2022 super(msg, { cause }) without explicit this.cause assignment (RFC-001 §6.5)", unsafe_error_causes)
    report("Coverage threshold autoUpdate: true drift risk (RFC-001 §10.4)", coverage_auto_updates)
    return total


def main() -> int:
    parser = argparse.ArgumentParser(description="Audit repositories against RFC-001 and strict TypeScript rules.")
    parser.add_argument("repos", nargs="*", help="Repository paths to audit (defaults to the current directory).")
    parser.add_argument("--soft-loc", type=int, default=150, help="Soft cohesion target LOC for non-test files (default: 150).")
    parser.add_argument("--max-loc", type=int, default=250, help="Hard ceiling LOC for non-test files (default: 250).")
    parser.add_argument("--no-ts-checks", action="store_true", help="Disable TypeScript escape-hatch checks.")
    parser.add_argument("--no-frameworks", action="store_true", help="Flag React/Vue imports in audited repos.")
    parser.add_argument("--no-contract-docs", action="store_true", help="Disable RFC-001 §7.5 exported object JSDoc checks.")
    args = parser.parse_args()

    repos = args.repos if args.repos else DEFAULT_REPOS
    grand_total = 0
    for repo in repos:
        if not os.path.isdir(repo):
            print(f"ERROR: Not a directory: {repo}", file=sys.stderr)
            return 2
        grand_total += audit_repo(
            repo,
            args.max_loc,
            not args.no_ts_checks,
            args.no_frameworks,
            not args.no_contract_docs,
            args.soft_loc,
        )

    print(f"\nTOTAL FINDINGS ACROSS {len(repos)} REPO(S): {grand_total}")
    return 0 if grand_total == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
