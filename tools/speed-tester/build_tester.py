#!/usr/bin/env python3
"""Builds the Fancy, the Banana speed tester (one HTML file).

Copyright (c) 2026 LFC Foundry. MIT License.

Usage: python3 -I build_tester.py [--private] <full game html (src/dist/bananafly.full.html)> <out.html> [source commit]
By default the page uses plain labels for the late-game parts, so it can sit in the public
repository without naming the game's hidden parts; --private uses their real names.
It turns on the game's test switches (no #test address is possible inside the tester),
gzips the game, and puts it into template.html next to this script.
"""
import base64, datetime, gzip, pathlib, re, sys
from zoneinfo import ZoneInfo

here = pathlib.Path(__file__).resolve().parent
args = sys.argv[1:]
private = "--private" in args
args = [a for a in args if a != "--private"]
sys.argv = [sys.argv[0]] + args
game = pathlib.Path(sys.argv[1]).read_text(encoding="utf-8")
out = pathlib.Path(sys.argv[2])
commit = sys.argv[3] if len(sys.argv) > 3 else ""
needle = "/[#&]test\\b/.test(location.hash)"
if game.count(needle) != 1:
    sys.exit("could not find the test-switch line in the game; has it changed?")
game = game.replace(needle, "true")
m = re.search(r"20\d\d\.\d\d\.\d\d\.\d{4}", game)
gstamp = m.group(0) if m else "unknown"
stamp = datetime.datetime.now(ZoneInfo("America/New_York")).strftime("%Y.%m.%d.%H%M")
b64 = base64.b64encode(gzip.compress(game.encode("utf-8"), 9, mtime=0)).decode()
t = (here / "template.html").read_text(encoding="utf-8")
t = t.replace("%%STAMP%%", stamp).replace("%%GAME_STAMP%%", gstamp).replace("%%GAME_SRC%%", commit[:12]).replace("%%GAME_B64%%", b64)
if private:
    words = {"FIGHTS_INTRO": "all four Prince Chimp fights",
             "FIGHT_NAMES": "['Fight: Wafer Cannon', 'Fight: Mecha-Chimp', 'Fight: Gorilla Guard', 'Fight: Crown Duel']",
             "FIGHT_WHAT": "'Prince Chimp fight ' + n + ' of 4'",
             "ARENA_WORD": "'the fight arena and crowd'", "CROWN_WORD": "'the crown'"}
else:
    words = {"FIGHTS_INTRO": "four late-game parts",
             "FIGHT_NAMES": "['Late game, part 1', 'Late game, part 2', 'Late game, part 3', 'Late game, part 4']",
             "FIGHT_WHAT": "'late-game part ' + n + ' of 4'",
             "ARENA_WORD": "'a late-game backdrop'", "CROWN_WORD": "'a late-game prop'"}
for k, v in words.items():
    t = t.replace("%%" + k + "%%", v)
if "%%" in t.replace("%%GAME", ""):
    sys.exit("a placeholder was left unfilled")
out.write_text(t, encoding="utf-8")
print(out, len(t), "bytes; tester", stamp, "game", gstamp)
