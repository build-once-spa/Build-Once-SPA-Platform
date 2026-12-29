#!/usr/bin/env python3
"""Audit centered hero headers and <kbd> navigation tabs across Markdown documentation.

Enforces the OpenClient / jellyfin-web-parity hero layout inside <div align="center">:
  1. # Title (H1) is always first
  2. Optional bold **Subtitle**
  3. Optional Shields.io / CI badge row (e.g., License: MIT)
  4. <kbd> navigation pill tabs at the bottom of the hero block (directly under badges)

Also validates every relative file link and GitHub GFM #anchor inside the <kbd> tab bar.
"""

from __future__ import annotations

import pathlib
import re
import sys

SKIP_DIRS = {
    "node_modules",
    ".git",
    "dist",
    "dist-lib",
    "dist-workbench",
    "coverage",
    ".github",
    ".changeset",
}

TAB_LINK_RE = re.compile(r"\[(?:<kbd>.*?</kbd>|\*\*[^*\]]+\*\*)\]\(([^)]+)\)")
HEADING_RE = re.compile(r"^(#{1,6})\s+(.+?)\s*$")


def gfm_slug(heading_text: str) -> str:
    """Compute GitHub Flavored Markdown anchor slug matching github-slugger."""
    # Strip markdown links [label](url) -> label, inline code backticks, bold/italic markers
    cleaned = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", heading_text)
    cleaned = cleaned.replace("`", "").replace("*", "").replace("_", "")
    cleaned = cleaned.strip().lower()
    out: list[str] = []
    for ch in cleaned:
        if ch.isalnum() or ch in (" ", "-"):
            out.append("-" if ch == " " else ch)
    return "".join(out)


def collect_anchors(md_text: str) -> set[str]:
    """Collect all valid GFM heading anchor slugs in a Markdown document."""
    anchors: set[str] = set()
    counts: dict[str, int] = {}
    in_fence = False
    for line in md_text.splitlines():
        stripped = line.strip()
        if stripped.startswith("```") or stripped.startswith("~~~"):
            in_fence = not in_fence
            continue
        if in_fence:
            continue
        m = HEADING_RE.match(line)
        if not m:
            continue
        base = gfm_slug(m.group(2))
        if not base:
            continue
        idx = counts.get(base, 0)
        counts[base] = idx + 1
        anchors.add(base if idx == 0 else f"{base}-{idx}")
    return anchors


def audit_file(md_path: pathlib.Path) -> tuple[int, list[str]]:
    """Return (tab_count, errors) for a single Markdown file."""
    txt = md_path.read_text(encoding="utf-8")
    errors: list[str] = []

    hero_match = re.match(r"^(<div align=\"center\">\n)(.*?)(\n</div>)", txt, re.S)
    if not hero_match:
        return 0, [f"{md_path}: missing top <div align=\"center\">...</div> hero block"]

    body = hero_match.group(2)
    blocks = [b.strip() for b in re.split(r"\n\s*\n", body.strip()) if b.strip()]
    if not blocks:
        return 0, [f"{md_path}: empty hero block"]

    if not blocks[0].startswith("# "):
        errors.append(f"{md_path}: hero must start with '# Title' (found: {blocks[0][:50]!r})")

    nav_indices = [
        i for i, b in enumerate(blocks)
        if "<kbd>" in b or b.startswith("**Jump to:**") or TAB_LINK_RE.search(b)
    ]
    if len(nav_indices) != 1:
        errors.append(f"{md_path}: expected exactly 1 hero navigation bar block, found {len(nav_indices)}")
        return 0, errors

    kbd_idx = nav_indices[0]
    if kbd_idx != len(blocks) - 1:
        errors.append(
            f"{md_path}: hero navigation bar must sit at the bottom of <div align=\"center\"> "
            f"(below # Title, subtitle, and badges), not at index {kbd_idx}/{len(blocks) - 1}"
        )

    tab_block = blocks[kbd_idx]
    targets = TAB_LINK_RE.findall(tab_block)
    if not targets:
        errors.append(f"{md_path}: hero navigation bar contains no valid markdown links")
        return 0, errors

    self_anchors = collect_anchors(txt)
    for target in targets:
        if target.startswith(("http://", "https://", "mailto:")):
            continue
        if target.startswith("#"):
            anchor = target[1:]
            if anchor not in self_anchors:
                errors.append(f"{md_path}: broken self-anchor tab '{target}'")
            continue

        file_part, _, frag = target.partition("#")
        resolved = (md_path.parent / file_part).resolve()
        if not resolved.exists():
            errors.append(f"{md_path}: broken relative tab link '{target}'")
            continue
        if frag and resolved.is_file() and resolved.suffix.lower() == ".md":
            target_anchors = collect_anchors(resolved.read_text(encoding="utf-8"))
            if frag not in target_anchors:
                errors.append(f"{md_path}: broken cross-file anchor '{target}'")

    return len(targets), errors


def iter_markdown_files(paths: list[pathlib.Path]) -> list[pathlib.Path]:
    """Expand directories and file arguments into sorted documentation .md paths."""
    found: list[pathlib.Path] = []
    for raw in paths:
        if raw.is_file() and raw.suffix.lower() == ".md":
            found.append(raw)
        elif raw.is_dir():
            for md in sorted(raw.rglob("*.md")):
                if any(part in SKIP_DIRS for part in md.parts):
                    continue
                found.append(md)
    return found


def main(argv: list[str]) -> int:
    if len(argv) < 2:
        print("Usage: audit_doc_hero.py <file-or-dir> [...]", file=sys.stderr)
        return 2

    targets = iter_markdown_files([pathlib.Path(a) for a in argv[1:]])
    if not targets:
        print("No Markdown files found to audit.", file=sys.stderr)
        return 2

    total_tabs = 0
    all_errors: list[str] = []
    for md in targets:
        tabs, errs = audit_file(md)
        total_tabs += tabs
        all_errors.extend(errs)

    if all_errors:
        for err in all_errors:
            print(f"[FAIL] {err}", file=sys.stderr)
        print(f"Hero/tab audit failed: {len(all_errors)} error(s) across {len(targets)} file(s).", file=sys.stderr)
        return 1

    print(f"[PASS] Hero/tab audit: {len(targets)}/{len(targets)} files, {total_tabs} tabs valid.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
