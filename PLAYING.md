# Playing Chess the Infinity

[Return to the project README](README.md).

## Run

- Play online via [GitHub Pages](https://krmrgold.github.io/Chess-The-Infinity/) or [Kiera Moon's website](https://www.kieramoon.com/projects/chessinfinity/). The separately deployed website copy may differ from the repository version.
- To play from the repository, download or clone it and open `index.html`, keeping its sibling scripts and `vendor/` folder in place. The chess rules, computer opponent and PGN parser are bundled locally.
- When hosted on HTTPS with the app's service worker enabled, load the app once online to cache it for offline visits. If the browser clears site data, load the page online again.

## Board and tree

- Click or drag a piece to a legal destination. A dot indicates an empty destination and a ring marks an available capture. Click the selected piece again, an invalid square, or outside the board to cancel selection.
- Every tree node is a playable board. Return to any position and make another legal move to branch; the tree follows the completed move at its current zoom.
- Use **Branch** arrows to jump between branch points, **Replay** to follow a line, and **Openings** to load a known variation as a branching tree.
- On narrow screens the board sits above the tree.
- For keyboard play, Tab to the board, use the arrow keys to move between squares, press Enter or Space to select a piece or destination, and Escape to clear selection.

## Premoves and annotations

| Gesture | Action |
| --- | --- |
| Right-drag on a board or tree node | Queue a premove; repeat the drag to remove it |
| Shift + right-click a square | Toggle its highlight |
| Shift + right-drag between squares | Draw an annotation arrow; repeat the drag to remove it |
| Left-click the board | Clear drawn annotations |

## Computer opponent

Choose **Computer plays White**, **Computer plays Black**, or **Computer plays Both Sides**. The last option lets you watch the engine play itself from the current position, growing the tree. Choose **Manual play** to control both sides.

Use **Suggest Move** for a suggested continuation, **Pause Computer** to stop automatic play, and **Resume Computer** to continue. Navigating to another position pauses automatic play so you can explore a different line. While Both Sides play is paused, you can take over by making your own move.

## Import and export

Select **Import PGN** to load a local game and its variations. Choose a game if the file contains multiple games. Export PGN to share the game's moves or **Export JSON** to save the branching tree with its annotations and game headers. The repository includes an [example JSON game](testgameV03.json).

## Project reference

- [Maintenance](ChessTheInfinity-Maintenance.md) — implementation, development/version conventions, and acceptance checks.
- [Milestone specification](ChessTheInfinity-Milestone.md) — frozen reconstruction specification.
- [Adopted development workflow](Development-State-Machine-Workflow-v1.2.0.md).
- [Third-party notices](THIRD_PARTY_NOTICES.md) — exact bundled versions, license notices, and distribution verification limits.
