"""Count how often each topic was asked and sync the difficulty/frequency labels.

Source of truth: meta/topics.json (difficulty labels + match rules per topic heading).

    python tools/update_meta.py                 # count from the workbook, update topics.json, rewrite badge lines in the .md files
    python tools/update_meta.py --labels-only   # no workbook needed: keep the stored counts, just rewrite the .md badge lines

How a "mention" is counted
  * Every non-empty text cell of every sheet in the workbook is one candidate mention, except:
      - the "Home Page" sheet (it only lists the sheet names),
      - cells that are only links (URLs pasted as study references),
      - single-line cells that look like a line of code (fragments of programs pasted line by line),
      - cells shorter than 4 characters.
  * A cell counts once for a topic when ANY of the topic's "match" regexes is found in it (case-insensitive)
    and none of its optional "exclude" regexes is.
    Repeated questions and duplicate sheets are counted again ("every mention").
  * One cell can count for several topics (e.g. "abstract class vs interface, and DI lifetimes").
Counts are therefore keyword-based and approximate. meta/frequency-audit.txt lists every matched cell per topic so any count
can be checked; it is git-ignored because the workbook rows contain interviewer names.

Requires: pip install openpyxl   (only for counting; --labels-only needs nothing)
"""
import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOPICS = ROOT / "meta" / "topics.json"
AUDIT = ROOT / "meta" / "frequency-audit.txt"
DEFAULT_WORKBOOK = ROOT / "Copy of ProjectInterviewQuestions_V3 (1).xlsx"
SKIP_SHEETS = {"home page"}
BADGE_RE = re.compile(r"^\*\*Difficulty:\*\* ")
CODE_LINE = re.compile(
    r"""^\s*(public|private|protected|internal|static|var|int|string|double|decimal|bool|void|using|namespace|class|interface|
    return|if\s*\(|else|for\s*\(|foreach|while\s*\(|switch|case\s|try\b|catch\b|finally\b|throw\b|new\s|[{}]|//|/\*|\*/|
    Console\.|\#include|cout|cin|let\s|const\s|function\b|import\s|await\s|async\s|List<|Dictionary<|IEnumerable<|\[|\)|=>|
    [A-Za-z_][\w.]*\s*=\s*|[A-Za-z_]\w*(\.\w+)+\(|\.\w+\()""",
    re.X,
)
# words that show a line starting with code is still a question ("string s = ...; write a code to ...")
PROSE = re.compile(r"\b(write|what|how|why|when|find|explain|difference|output|program|query|given|create|implement|print|return the|"
                   r"should|need to|asked|example)\b", re.I)


def load_topics():
    return json.loads(TOPICS.read_text(encoding="utf-8"))


def save_topics(data):
    TOPICS.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def is_mention(text):
    t = text.strip()
    if len(t) < 4:
        return False
    if len(re.sub(r"https?://\S+", "", t).split()) < 2 and "http" in t:
        return False                                    # only a link
    if "\n" not in t and "?" not in t and CODE_LINE.match(t) and not PROSE.search(t):
        return False                                    # one line of pasted code
    return True


def read_cells(workbook):
    try:
        import openpyxl
    except ImportError:
        sys.exit("openpyxl is required for counting: pip install openpyxl  (or run with --labels-only)")
    wb = openpyxl.load_workbook(workbook, read_only=True, data_only=True)
    cells = []
    for ws in wb.worksheets:
        if ws.title.strip().lower() in SKIP_SHEETS:
            continue
        for row in ws.iter_rows(values_only=True):
            for v in row:
                if isinstance(v, str) and is_mention(v):
                    cells.append((ws.title.strip(), v.strip()))
    return cells


def count(data, cells):
    audit = []
    for page in data["pages"]:
        for topic in page["topics"]:
            if not topic.get("difficulty"):
                topic["asked"] = None
                continue
            rx = [re.compile(p, re.I | re.S) for p in topic["match"]]
            ex = [re.compile(p, re.I | re.S) for p in topic.get("exclude", [])]
            hits = [(s, c) for s, c in cells if any(r.search(c) for r in rx) and not any(r.search(c) for r in ex)]
            topic["asked"] = len(hits)
            audit.append(f"\n=== {page['file']} :: {topic['heading']}  [{topic['difficulty']}]  asked={len(hits)}")
            audit += [f"    [{s}] {' '.join(c.split())[:160]}" for s, c in hits]
    AUDIT.write_text("\n".join(audit) + "\n", encoding="utf-8")


def badge(topic):
    n = topic.get("asked")
    asked = "not counted yet" if n is None else f"{n} time{'s' if n != 1 else ''} in the question bank"
    return f"**Difficulty:** {topic['difficulty']} · **Asked:** {asked}"


def write_badges(data):
    for page in data["pages"]:
        path = ROOT / page["file"]
        raw = path.read_text(encoding="utf-8")
        newline = "\r\n" if "\r\n" in raw else "\n"
        lines = raw.replace("\r\n", "\n").split("\n")
        by_heading = {t["heading"]: t for t in page["topics"]}
        out, i, in_fence, seen = [], 0, False, set()
        while i < len(lines):
            line = lines[i]
            if line.startswith("```"):
                in_fence = not in_fence
            out.append(line)
            i += 1
            if in_fence or not line.startswith("## "):
                continue
            heading = line[3:].strip()
            topic = by_heading.get(heading)
            if topic is None:
                sys.exit(f"{page['file']}: heading not in topics.json: {heading!r} (add it, or re-run the generator)")
            seen.add(heading)
            # drop an existing badge block (blank line + badge line) right after the heading
            j = i
            while j < len(lines) and not lines[j].strip():
                j += 1
            if j < len(lines) and BADGE_RE.match(lines[j]):
                i = j + 1
            if topic.get("difficulty"):
                out += ["", badge(topic)]
        missing = set(by_heading) - seen
        if missing:
            sys.exit(f"{page['file']}: topics.json lists headings that are not in the file: {sorted(missing)}")
        path.write_bytes(newline.join(out).encode("utf-8"))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--workbook", type=Path, default=DEFAULT_WORKBOOK)
    ap.add_argument("--labels-only", action="store_true", help="skip counting; only rewrite the .md badge lines")
    args = ap.parse_args()

    data = load_topics()
    for page in data["pages"]:
        for t in page["topics"]:
            if t.get("difficulty") not in (None, "Easy", "Medium", "Hard"):
                sys.exit(f"{page['file']} :: {t['heading']}: difficulty must be Easy, Medium, Hard or null")
    if not args.labels_only:
        if not args.workbook.exists():
            sys.exit(f"Workbook not found: {args.workbook}  (pass --workbook PATH, or use --labels-only)")
        cells = read_cells(args.workbook)
        count(data, cells)
        save_topics(data)
        print(f"Counted {len(cells)} workbook cells; audit written to {AUDIT.relative_to(ROOT)}")
    write_badges(data)
    total = sum(1 for p in data["pages"] for t in p["topics"] if t.get("difficulty"))
    print(f"Badge lines written for {total} topics in {len(data['pages'])} files")


if __name__ == "__main__":
    main()
