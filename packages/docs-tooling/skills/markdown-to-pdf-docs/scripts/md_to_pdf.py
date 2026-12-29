#!/usr/bin/env python3
"""Convert a GitHub-Flavored Markdown file to a print-styled PDF via headless Chrome."""

from __future__ import annotations

import argparse
import html
import os
import re
import shutil
import subprocess
import sys
import tempfile

CHROME_CANDIDATES = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    shutil.which("google-chrome"),
    shutil.which("chromium"),
    shutil.which("chromium-browser"),
]


def inline_md(text: str) -> str:
    t = html.escape(text)
    code_placeholders: list[str] = []

    def repl_code(m: re.Match[str]) -> str:
        code_placeholders.append(f"<code>{m.group(1)}</code>")
        return f"\x00CODE{len(code_placeholders) - 1}\x00"

    t = re.sub(r"`([^`]+)`", repl_code, t)
    t = re.sub(r"\[([^\]]+)\]\((https?://[^\)]+)\)", r'<a href="\2">\1</a>', t)
    t = re.sub(r"\*\*\*([^*]+)\*\*\*", r"<strong><em>\1</em></strong>", t)
    t = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", t)
    t = re.sub(r"(?<!\*)\*([^*]+)\*(?!\*)", r"<em>\1</em>", t)
    for idx, ch in enumerate(code_placeholders):
        if ch == "<code>[ ]</code>":
            t = t.replace(f"\x00CODE{idx}\x00", '<span class="chk">&#9744;</span>')
        elif ch in ("<code>[x]</code>", "<code>[X]</code>"):
            t = t.replace(f"\x00CODE{idx}\x00", '<span class="chk">&#9745;</span>')
        else:
            t = t.replace(f"\x00CODE{idx}\x00", ch)
    return t


def md_to_html_body(md: str) -> tuple[str, str]:
    lines = md.splitlines()
    out: list[str] = []
    first_h1 = ""
    i = 0
    n = len(lines)

    while i < n:
        line = lines[i]
        s = line.strip()

        if not s:
            i += 1
            continue

        # Fenced code block
        if s.startswith("```"):
            lang = html.escape(s[3:].strip())
            code_lines: list[str] = []
            i += 1
            while i < n and not lines[i].strip().startswith("```"):
                code_lines.append(html.escape(lines[i]))
                i += 1
            if i < n:
                i += 1
            cls = f' class="lang-{lang}"' if lang else ""
            out.append(f"<pre><code{cls}>" + "\n".join(code_lines) + "</code></pre>")
            continue

        if s == "---":
            out.append("<hr>")
            i += 1
            continue

        m = re.match(r"^(#{1,4})\s+(.*)$", s)
        if m:
            lvl = len(m.group(1))
            if lvl == 1 and not first_h1:
                first_h1 = m.group(2).strip()
            out.append(f"<h{lvl}>{inline_md(m.group(2))}</h{lvl}>")
            i += 1
            continue

        if s.startswith(">"):
            bq_lines: list[str] = []
            while i < n and lines[i].strip().startswith(">"):
                bq_lines.append(re.sub(r"^>\s?", "", lines[i].strip()))
                i += 1
            out.append(f'<blockquote>{"<br>".join(inline_md(x) for x in bq_lines)}</blockquote>')
            continue

        if s.startswith("|") and i + 1 < n and re.match(r"^\|[\s:\-|]+\|$", lines[i + 1].strip()):
            headers = [c.strip() for c in s.strip("|").split("|")]
            aligns_raw = [c.strip() for c in lines[i + 1].strip().strip("|").split("|")]
            aligns = [
                "center" if a.startswith(":") and a.endswith(":") else ("right" if a.endswith(":") else "left")
                for a in aligns_raw
            ]
            i += 2
            rows: list[list[str]] = []
            while i < n and lines[i].strip().startswith("|"):
                rows.append([c.strip() for c in lines[i].strip().strip("|").split("|")])
                i += 1
            tbl = ["<table><thead><tr>"]
            for idx, h in enumerate(headers):
                al = aligns[idx] if idx < len(aligns) else "left"
                tbl.append(f'<th style="text-align:{al}">{inline_md(h)}</th>')
            tbl.append("</tr></thead><tbody>")
            for r in rows:
                tbl.append("<tr>")
                for idx in range(len(headers)):
                    val = r[idx] if idx < len(r) else ""
                    al = aligns[idx] if idx < len(aligns) else "left"
                    tbl.append(f'<td style="text-align:{al}">{inline_md(val) or "&nbsp;"}</td>')
                tbl.append("</tr>")
            tbl.append("</tbody></table>")
            out.append("".join(tbl))
            continue

        if re.match(r"^(\*|-|\d+\.)\s+", s):
            stack: list[tuple[int, str]] = []

            def close_to(target_indent: int) -> None:
                while stack and stack[-1][0] > target_indent:
                    out.append("</li>")
                    out.append(f"</{stack.pop()[1]}>")

            while i < n:
                raw = lines[i]
                st = raw.strip()
                if not st:
                    if i + 1 < n and re.match(r"^(\s*)(\*|-|\d+\.)\s+", lines[i + 1]):
                        i += 1
                        continue
                    break
                m_li = re.match(r"^( *)(\*|-|\d+\.)\s+(.*)$", raw)
                m_bq = re.match(r"^( +)>\s?(.*)$", raw)
                if m_li:
                    ind = len(m_li.group(1))
                    ltag = "ol" if re.match(r"^\d+\.", m_li.group(2)) else "ul"
                    content = inline_md(m_li.group(3))
                    if not stack or ind > stack[-1][0]:
                        out.append(f"<{ltag}>")
                        out.append(f"<li>{content}")
                        stack.append((ind, ltag))
                    else:
                        close_to(ind)
                        if stack and stack[-1][0] == ind and stack[-1][1] == ltag:
                            out.append(f"</li><li>{content}")
                        else:
                            if stack:
                                out.append("</li>")
                                out.append(f"</{stack.pop()[1]}>")
                            out.append(f"<{ltag}>")
                            out.append(f"<li>{content}")
                            stack.append((ind, ltag))
                    i += 1
                elif m_bq:
                    bqs: list[str] = []
                    while i < n:
                        mb = re.match(r"^( +)>\s?(.*)$", lines[i])
                        if not mb:
                            break
                        bqs.append(mb.group(2))
                        i += 1
                    out.append(f'<blockquote>{"<br>".join(inline_md(x) for x in bqs)}</blockquote>')
                elif raw.startswith("  ") and not st.startswith("|"):
                    out.append(" " + inline_md(st))
                    i += 1
                else:
                    break
            while stack:
                out.append("</li>")
                out.append(f"</{stack.pop()[1]}>")
            continue

        p_lines = [s]
        i += 1
        while (
            i < n
            and lines[i].strip()
            and not lines[i].strip().startswith(("#", "|", ">", "---", "```"))
            and not re.match(r"^(\*|-|\d+\.)\s+", lines[i].strip())
        ):
            p_lines.append(lines[i].strip())
            i += 1
        out.append(f"<p>{inline_md(' '.join(p_lines))}</p>")

    return "\n".join(out), first_h1


def wrap_html(body_html: str, title: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>{html.escape(title)}</title>
<style>
  @page {{ size: letter; margin: 0.48in 0.5in 0.5in 0.5in; }}
  * {{ box-sizing: border-box; }}
  body {{
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    font-size: 8.8pt; line-height: 1.38; color: #1a202c; margin: 0; padding: 0;
  }}
  h1 {{ font-size: 16pt; color: #1e3a5f; border-bottom: 2.5px solid #1e3a5f; padding-bottom: 5px; margin: 0 0 8px 0; }}
  h2 {{ font-size: 11.2pt; color: #1e3a5f; border-bottom: 1.2px solid #cbd5e0; padding-bottom: 2px; margin: 13px 0 6px 0; page-break-after: avoid; }}
  h3 {{ font-size: 9.8pt; color: #2b4c7e; margin: 10px 0 4px 0; page-break-after: avoid; }}
  h4 {{ font-size: 9pt; color: #2d3748; margin: 8px 0 3px 0; page-break-after: avoid; }}
  p {{ margin: 4px 0 6px 0; }}
  hr {{ border: none; border-top: 1px solid #e2e8f0; margin: 10px 0; }}
  a {{ color: #1d4ed8; text-decoration: none; font-weight: 500; }}
  code {{ font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 7.8pt; background: #edf2f7; padding: 1px 3px; border-radius: 2px; }}
  pre {{ background: #f8fafc; border: 1px solid #cbd5e0; border-radius: 4px; padding: 7px 9px; overflow-x: auto; break-inside: avoid; margin: 6px 0 8px 0; }}
  pre code {{ background: none; padding: 0; font-size: 7.5pt; line-height: 1.32; }}
  blockquote {{ background: #f7fafc; border-left: 3.5px solid #2b6cb0; border: 1px solid #e2e8f0; border-left-width: 3.5px; padding: 6px 10px; margin: 5px 0 7px 0; font-size: 8.4pt; color: #2d3748; break-inside: avoid; }}
  ul, ol {{ margin: 3px 0 6px 0; padding-left: 18px; }}
  li {{ margin-bottom: 3px; break-inside: avoid; }}
  table {{ width: 100%; border-collapse: collapse; margin: 6px 0 9px 0; font-size: 7.8pt; line-height: 1.28; }}
  thead {{ display: table-header-group; }}
  tr {{ break-inside: avoid; }}
  th {{ background: #1e3a5f; color: #ffffff; padding: 4px 6px; font-weight: 600; border: 1px solid #1e3a5f; }}
  td {{ border: 1px solid #cbd5e0; padding: 3.5px 6px; vertical-align: top; word-wrap: break-word; }}
  tbody tr:nth-child(even) td {{ background: #f8fafc; }}
  .chk {{ font-size: 9.5pt; color: #4a5568; }}
</style>
</head>
<body>
{body_html}
</body>
</html>
"""


def find_chrome(override: str | None) -> str:
    if override and os.path.isfile(override):
        return override
    for cand in CHROME_CANDIDATES:
        if cand and os.path.isfile(cand):
            return cand
    raise FileNotFoundError("Google Chrome / Chromium binary not found. Pass --chrome <path>.")


def main() -> int:
    parser = argparse.ArgumentParser(description="Convert Markdown to print-styled PDF via headless Chrome.")
    parser.add_argument("input_md", help="Input Markdown path.")
    parser.add_argument("output_pdf", help="Output PDF path.")
    parser.add_argument("--title", help="HTML document title (defaults to first H1 or filename).")
    parser.add_argument("--keep-html", action="store_true", help="Keep intermediate HTML next to output PDF.")
    parser.add_argument("--chrome", help="Explicit path to Chrome/Chromium executable.")
    args = parser.parse_args()

    with open(args.input_md, "r", encoding="utf-8") as f:
        md = f.read()

    body_html, first_h1 = md_to_html_body(md)
    title = args.title or first_h1 or os.path.splitext(os.path.basename(args.input_md))[0]
    full_html = wrap_html(body_html, title)

    out_pdf = os.path.abspath(args.output_pdf)
    os.makedirs(os.path.dirname(out_pdf), exist_ok=True)

    chrome = find_chrome(args.chrome)
    if args.keep_html:
        html_path = os.path.splitext(out_pdf)[0] + ".html"
        with open(html_path, "w", encoding="utf-8") as f:
            f.write(full_html)
        cleanup = False
    else:
        tf = tempfile.NamedTemporaryFile(mode="w", suffix=".html", delete=False, encoding="utf-8")
        tf.write(full_html)
        tf.close()
        html_path = tf.name
        cleanup = True

    try:
        cmd = [
            chrome,
            "--headless=new",
            "--disable-gpu",
            "--no-pdf-header-footer",
            f"--print-to-pdf={out_pdf}",
            f"file://{html_path}",
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0 or not os.path.isfile(out_pdf) or os.path.getsize(out_pdf) == 0:
            print("Chrome PDF export failed:", res.stderr, file=sys.stderr)
            return 1
        print(f"Generated {out_pdf} ({os.path.getsize(out_pdf):,} bytes)")
        return 0
    finally:
        if cleanup and os.path.exists(html_path):
            os.remove(html_path)


if __name__ == "__main__":
    raise SystemExit(main())
