# Speed tester

**What it is.** One HTML page that plays Fancy, the Banana by itself for about a minute and a half and says, in plain words, how smoothly it ran in the browser that opened it. **How it does it:** the page carries a test copy of the game, built from `src/`, and an autopilot flies it through the title screen, the launch loop, all six stages, the water level and four late-game parts while the page times every frame, counts what is drawn and watches for freezes. **Why it exists.** So anyone can check smoothness on their own computer with one button, and so a slowdown can be traced to a part of the game.

Copyright (c) 2026 LFC Foundry. Released under the MIT License (see `LICENSE` at the top of the repository).

## Use it

Open `fancy-banana-speed-tester.html` in a browser, from the file or from GitHub Pages, and press **Run the speed test**. Leave the window in front until it finishes. The result is a verdict, a short list of what slows the game down most, a part-by-part table, and the full report, which you can save as a `.md` file or copy.

Nothing is sent anywhere and nothing is saved in the browser: the test copy runs with its saving turned off, so a real save in the same browser is never touched.

## What it measures

- **Frames on time:** how many frames arrived within one and a half screen refreshes of the last one, against the screen's own measured refresh rate.
- **Game work:** the time the game's own code spends on each frame, split into updating and drawing.
- **Freezes:** any pause over 140 ms, and the browser's long-task reports where it gives them.
- **Drawing:** what is drawn on screen per picture and which drawing functions take the longest.
- **Memory:** the size of the pictures the game keeps ready, and the browser's memory figure where it gives one.
- **A title-button check:** the title screen is run a second time with its HTML buttons hidden, to show what those buttons cost.

## Rebuild it

The page has to be rebuilt when the game changes, since it carries its own copy:

    cd src && STAMP=<game stamp> python3 build.py
    python3 -I ../tools/speed-tester/build_tester.py dist/bananafly.full.html ../tools/speed-tester/fancy-banana-speed-tester.html <source commit>

The default build gives the late-game parts plain labels, so the page can stay public without naming the game's hidden parts. Add `--private` for a copy that uses their real names.

## Run it without a screen

`run.mjs` opens the page with `?auto`, which starts the test by itself, and prints the Markdown report:

    CHROMIUM=<chrome binary> node run.mjs chromium <full path to the page>
    FIREFOX=<firefox binary> node run.mjs firefox <full path to the page>
    node run.mjs webkit <full path to the page>

Chromium needs Playwright. WebKitGTK uses `WebKitWebDriver` under `xvfb-run`; a virtual screen makes WebKitGTK look much slower than it is on a real computer. Run one browser at a time, as with all timing checks.
