# Chess the Infinity

[![Tests](https://github.com/KRMRGold/Chess-The-Infinity/actions/workflows/test.yml/badge.svg)](https://github.com/KRMRGold/Chess-The-Infinity/actions/workflows/test.yml)

Branching chess where every node in the move tree is a playable board. Explore alternate moves from any position without losing the lines you've already played.

**[Play on My Website](https://www.kieramoon.com/projects/chessinfinity/)** · [GitHub Pages](https://krmrgold.github.io/Chess-The-Infinity/)

https://github.com/user-attachments/assets/9064ba5a-b56a-4f71-8b3b-43ef0269e72e

## Core mechanics

- Play directly on any board in the branching move tree.
- Explore, replay, promote, and annotate alternate lines.
- Load openings and famous games, or import and export PGN and JSON.
- Play manually or against a computer opponent; watch the computer play both sides.
- Queue premoves and undo or redo changes.

Inspired by *5D Chess With Multiverse Time Travel*, but built around standard chess rules and branching move histories.

## Play locally

Download the repository and open `index.html` in a browser. No installation or build step required. See the [playing guide](PLAYING.md) for controls and offline play.

## Development

Browser JavaScript, HTML, CSS, and bundled chess libraries. The current repository source is [index.html](./index.html) (v1.56.4), with shared helpers in [tree-utils.js](./tree-utils.js).

This is where I learned to build with AI and developed [MetaModules](https://github.com/KRMRGold/MetaModules). Most code was AI-generated; I directed the design, requirements, testing, and iteration.

- [Maintenance](ChessTheInfinity-Maintenance.md) — project state and verification.
- [Milestone specification](ChessTheInfinity-Milestone.md) — an experiment in reconstructing the application from a written specification alone.
- [Regression tests](tests/) — run `npm test` with Node.js 20+; no dependencies to install.

## License

[GNU GPL v3 or later](LICENSE) (`GPL-3.0-or-later`) for original project material to the extent the relevant rights are held. Third-party libraries retain their own terms; see [third-party notices](THIRD_PARTY_NOTICES.md) for attribution and unresolved distribution checks. Previously published MIT-licensed revisions retain their original grants.
