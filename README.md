# Mirror hands

A 5-minute daily trainer for drawing while you only see a mirrored view of your own hand, the way dentists work with a mouth mirror.

**[Try it here](https://melonhuai.github.io/mirror-hands/)** (the mouse demo needs no camera)

![Mirror hands after a mouse run](screenshot.png)

You put a real sheet of paper under a camera. The page shows it flipped, with a shape to trace on top. When you're done, it finds your pen marks, scores them and keeps your streak.

## Why

I'm a pre-dental student. Dentists often work by indirect vision, looking in a small mirror while their hands move the "wrong" way. Two studies suggest mirror practice helps dental students:

- [Jumpstart Mirror Trainer study](https://pubmed.ncbi.nlm.nih.gov/31182623/): first-year students practiced 15 minutes a day for ten days, and one of the two trainers tested improved cavity-preparation scores significantly.
- [Mirrosistant study](https://pmc.ncbi.nlm.nih.gov/articles/PMC10163732/): 72 students, and mirror training improved scores on a dental simulator.

Those studies used purpose-built mirror devices. **This webcam version has not been tested in a study**, and it is a practice game, not dental training.

## Run it

Open the link above in Chrome, or download the repo and open `index.html`. There is nothing to install. If the camera is blocked when opened as a file, run `python3 -m http.server` in the folder and go to `http://localhost:8000`.

1. **Mouse demo** works right away, with no camera.
2. **Paper + camera**: point any camera straight down at your page. A phone used as a webcam works well.
3. **Paper + Desk View**: on a Mac [that supports it](https://support.apple.com/guide/mac-help/mchl06927be8/mac), open Desk View, then pick that window.

Tape the page down and use a dark pen. Keys: Space starts and finishes, Esc cancels.

## How the scoring works

No AI model is involved, just image maths in [`js/scoring.js`](js/scoring.js):

1. Take a photo of the blank page and another after drawing.
2. Divide each pixel by the average brightness around it, so a change in room light doesn't look like ink.
3. Pixels that got darker are ink. Tiny specks are removed as noise.
4. Measure how far each ink pixel is from the target line, and how far each part of the line is from the ink.
5. Combine accuracy (how close your ink is to the line) and coverage (how much of the line you followed), so neither a tiny perfect dash nor a big scribble wins.

| File | What it does |
|---|---|
| `js/shapes.js` | The 10 shapes |
| `js/scoring.js` | Finds the ink and scores it |
| `js/log.js` | Streaks, today's shape, checking backups |
| `js/app.js` | The page, camera and buttons |
| `test/all.test.js` | 12 tests: `node --test` |

Scores and photos stay in your browser. Nothing is uploaded.

## Known limits

- If the page moves during a run, the score is wrong or the run is rejected.
- A strong shadow over the page gets the run rejected, so use even light.
- Tooth shapes are simplified, not exact anatomy.

## Ideas for v2

- DAT-style spatial puzzles after each trace
- A hand-tracked instrument menu
- Tooth numbering on X-rays with YOLO and the DENTEX dataset

## Progress log

- 2026-12-28: v1. Mirrored camera, 10 shapes, scoring, streak, mouse demo and tests.
- 2026-12-28: Made scoring stricter after simulated camera tests, because shaky lines were scoring 96. Put the app online.
- 2026-12-28: First real use showed a cliff: a slightly-off line scored 23. Scores now fade smoothly, and the ink turns green or orange to show why.

---

Built with AI help (Claude).
