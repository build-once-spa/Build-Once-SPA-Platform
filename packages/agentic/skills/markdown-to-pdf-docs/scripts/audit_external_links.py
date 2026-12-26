#!/usr/bin/env python3
"""Audit Markdown guides for broken relative links, blocked file:// links, and dead HTTP URLs.

Usage:
  python3 audit_external_links.py <file-or-dir> [--check-http]
"""

from __future__ import annotations

import argparse
import os
import re
import ssl
import sys
import urllib.error
import urllib.request
from pathlib import Path

USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
)
MD_LINK_RE = re.compile(r"\[([^\]]+)\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")


def collect_md_files(target: Path) -> list[Path]:
    if target.is_file():
        return [target]
    return sorted(p for p in target.glob("*.md") if p.is_file())


def check_http_url(url: str, ctx: ssl.SSLContext) -> str | None:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=10, context=ctx) as resp:
            final_url = resp.geturl()
            if resp.status >= 400:
                return f"HTTP {resp.status}"
            if "/404" in final_url:
                return f"Soft-404 redirect -> {final_url}"
            return None
    except urllib.error.HTTPError as exc:
        if exc.code in (404, 410, 500, 502, 503):
            return f"HTTP {exc.code}"
        return None
    except Exception as exc:
        return f"Network/DNS error: {exc}"


def audit_files(files: list[Path], check_http: bool) -> int:
    failures: list[str] = []
    http_urls: dict[str, set[str]] = {}

    for md_path in files:
        text = md_path.read_text(encoding="utf-8")
        for label, href in MD_LINK_RE.findall(text):
            if href.startswith("file://"):
                failures.append(
                    f"[FILE-URI] {md_path.name}: [{label}]({href}) — use relative ./ path inside Markdown for VS Code compatibility"
                )
                continue

            if href.startswith(("http://", "https://")):
                http_urls.setdefault(href.rstrip(".,;"), set()).add(md_path.name)
                continue

            if href.startswith(("#", "mailto:")):
                continue

            rel_path = href.split("#", 1)[0]
            resolved = (md_path.parent / rel_path).resolve()
            if not resolved.exists():
                failures.append(
                    f"[MISSING-REL] {md_path.name}: [{label}]({href}) -> not found on disk"
                )

    if check_http and http_urls:
        ctx = ssl.create_default_context()
        for url, sources in sorted(http_urls.items()):
            err = check_http_url(url, ctx)
            if err:
                failures.append(f"[DEAD-URL] {url} ({err}) in {sorted(sources)}")

    for item in failures:
        print(item)

    print(
        f"Audited {len(files)} file(s), {len(http_urls)} unique HTTP URL(s) "
        f"(http_check={'on' if check_http else 'off'}) | failures={len(failures)}"
    )
    return 1 if failures else 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Audit Markdown links and HTTP URLs.")
    parser.add_argument("target", help="Markdown file or directory containing .md guides")
    parser.add_argument(
        "--check-http",
        action="store_true",
        help="Verify external HTTP/HTTPS URLs return live non-404 responses",
    )
    args = parser.parse_args()

    target = Path(os.path.expanduser(args.target)).resolve()
    if not target.exists():
        print(f"Target not found: {target}", file=sys.stderr)
        return 2

    return audit_files(collect_md_files(target), check_http=args.check_http)


if __name__ == "__main__":
    raise SystemExit(main())
