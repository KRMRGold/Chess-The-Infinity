# Chess the Infinity

Explore chess as a branching tree rather than a single game record. Return to earlier positions, play alternate moves, and compare different lines without losing the original path.

**Status:** Browser application; current candidate and verification notes are linked below.

**Core mechanics:** Branching game history, tree and card views, computer opponents, move annotations, PGN import and JSON export.

**Development:** Human-directed interaction design and AI-assisted development using browser JavaScript, HTML, CSS, and bundled chess libraries.


![chess the infinity picture](./chessinfinity.png)

## Run and play offline

Play on my website:

https://www.kieramoon.com/projects/chessinfinity/

or

download and:

Open `index.html` in a browser with the rest of the project folder in place. The chess rules, computer opponent, and PGN parser are bundled locally. On an HTTPS host, load the app once online so the browser can cache it for offline visits. If the browser clears site data, open the hosted app online again to rebuild the cache.

- On narrow screens, the board sits above Tree View or Card View. Tap a piece to highlight it and see legal moves. A dot marks an empty destination, and a ring marks an occupied capture square.
- Choose **Computer plays White** or **Computer plays Black** to assign the computer a color. A short thinking pause precedes each move, and the board highlights the two squares the computer used. Use **Manual play** to control both sides. **Suggest Move** draws a mint arrow to the recommended square. Jumping to another position pauses the computer so you can explore that line. Use **Resume Computer** when you’re ready.
- In **Card View**, the current line appears first, with alternate lines labeled by their fork below. Scroll each row independently or select a card to jump to that position.
- Click or drag a piece to a legal destination. Click the selected piece again, an invalid square, or outside the board to cancel selection. Tree View follows each completed move at its current zoom; Card View retains its existing active-card tracking.
- Right-click a square to toggle its highlight; right-click and drag between squares to sketch an arrow. Arrows are numbered in drawing order. Draw the same arrow again to remove it and renumber the others. Left-click the board to clear the drawn annotations.
- Select **Import PGN** to load a local game with its variations. Choose a game if the file contains more than one. Use **Export JSON** to save the resulting tree with its annotations and game headers.

## Current files

- [index.html](./index.html) — current browser application (v1.35.0 candidate).
- [pgn-import.js](./pgn-import.js) — replays PGN games into the branching tree.
- [offline.js](./offline.js) — browser cache for the hosted app.
- [vendor](./vendor) — chess.js 0.10.3, PGN Parser 1.4.19, and Lozza 11.0 with their license notices.
- [ChessTheInfinity-Maintenance.md](./ChessTheInfinity-Maintenance.md) — current implementation notes, verified behavior, feature queue, and acceptance checks (document version 1.6.7).
- [ChessTheInfinity-Milestone.md](./ChessTheInfinity-Milestone.md) — reconstruction-oriented project specification.
- [Development-State-Machine-Workflow-v1.2.0.md](./Development-State-Machine-Workflow-v1.2.0.md) — reusable development workflow adopted by this repository.
- [testgameV03.json](./testgameV03.json) — example game file for checking JSON import.

The bundled copies come from the [chess.js 0.10.3 npm package](https://www.npmjs.com/package/chess.js/v/0.10.3), [PGN Parser 1.4.19 npm package](https://www.npmjs.com/package/@mliebelt/pgn-parser/v/1.4.19), and [Lozza 11.0 release](https://github.com/op12no2/lozza/releases/tag/v11.0). The Lozza release script is wrapped so a local page can launch it as a Web Worker.

## File and version convention

Keep one current file per living project document. Update documents in place and record their independent SemVer version inside the document; Git history preserves previous revisions. Do not create a new version-suffixed document file for routine edits.

Application code follows a separate versioning process: preserve the last accepted baseline and keep implementation candidates recoverable. The maintenance document explains this distinction.
