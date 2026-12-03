# Building the built-in set

`sets/best-in-jest.js` and `img/` are generated. Not loaded by the app.

- `data/rounds.json` – every round (hint + both characters) read from the captions of The Best in Jest's
  "GUESS THE CHARACTER" episodes 1–32.
- `data/image-sources.json` – where each character's picture came from (mostly Fandom wikis and Wikipedia).
- `candidates.py <slug> "<name>" [--fandom sub --fandom-title "Page"] [--wiki "Title"] [--url URL]` –
  downloads candidate pictures for a character so a person (or agent) can pick the most recognizable one.
- `build-set.py <workdir> <app dir>` – reads `<workdir>/final-rounds.json` and `<workdir>/imgs/picks-*.json`
  (`{slug: {file, url, quality}}`), converts the picked pictures to 800px WebP in `img/`, and writes the set.
