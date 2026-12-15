# Chess the Infinity
## Portable Master Milestone and Reconstruction Specification

> **Purpose:** This document is the complete product and build specification for recreating Chess the Infinity. It is intended to be pasted into a fresh AI chat or handed to an independent builder who has never seen the original project, code, repository, or conversation. The reader must be able to build the game from this document alone.
>
> **Primary success criterion:** Recreate substantially the same game experience and behavior, not merely a chessboard with a few branching controls. Do not require access to any existing source code or ask for the original project as a prerequisite.

- **Milestone version:** Master 3.0, superseding Master 2.0 (which froze v1.43.1).
- **Frozen application version described:** v1.53.1.
- **Milestone date:** 2026-12-15.
- Where this document and a running copy of v1.53.1 disagree, the running app's behavior wins and this document should be corrected.

---

## 1. Instructions to the builder

Build a complete, usable implementation of the game described below.

1. Treat all requirements labeled **Required** as part of the finished game. Do not silently omit a feature because the implementation is lengthy.
2. Use the **Implementation guidance** as a practical default, not as permission to weaken required behavior.
3. Keep **Ideas outside the required scope** separate. They are not requirements and must not displace required features.
4. If a minor implementation detail is unspecified, make the smallest sensible choice, document the assumption briefly, and continue. Ask questions only when a genuinely consequential product decision cannot be resolved from this specification.
5. Deliver a complete runnable application, not a mock-up, pseudocode, a checklist of tasks, or disconnected snippets. Prefer a static browser app with no build system: the reference app is one main HTML file plus small sibling scripts and bundled libraries (see section 3), runnable from a project folder or any static host.
6. Use a real chess rules library. Do not implement chess legality from scratch.
7. The computer opponent must use a real playable chess engine, not random legal moves disguised as intelligence.
8. Preserve all branches unless the user explicitly invokes a destructive operation and confirms it. Destructive and mutating actions are additionally covered by general Undo/Redo (section 12).
9. Do not claim that a feature has been tested unless it actually has. Separate static/source inspection from browser/runtime testing.
10. After building, run the available checks, report limitations honestly, and provide a short, focused manual test checklist for anything that could not be exercised.

## 2. Product identity

Chess the Infinity is a normal playable chess game joined to a persistent, branching map of chess positions.

In an ordinary chess app, moving back and choosing a different move usually replaces the continuation being played. Here, each move creates a position node in a tree. The user can return to any earlier position, make another legal move, and preserve the other explored lines. The tree is the map of the user's analysis and experiments. Every tree node is itself a small playable chessboard, so moves can be played directly on the map, not only on the main board.

The game combines:
- A fully playable standard chessboard (click, drag, and keyboard).
- A visual Tree Map of the complete branching history, where each node is a playable 8×8 mini-board.
- A premove queue: right-drag on the main board or any node board to queue a whole line (Both sides, or one side against the computer), plus Replay and branch-point jump buttons. (Card View and Goal View existed in earlier versions and were removed 2026-12-15; the Tree is the only view.)
- An Openings picker loading known variations (Najdorf, Italian, London, Caro-Kann, Queen's Gambit) as playable branching trees.
- Direct navigation among saved positions, with focus buttons that center and zoom to a node.
- Flags/bookmarks for positions worth revisiting, and a single target position the user can step toward or away from along its path.
- A defined main line (the first move-child path) that Forward follows, PGN export writes, and a Promote command can redefine.
- General Undo/Redo for mutating actions.
- Move history, result recording, appearance settings, and reliable local persistence.
- JSON save interchange, PGN import (file upload or paste, variations become branches), and PGN export of the full tree with variations.
- A real computer opponent with adjustable strength and move suggestions, playable as White, as Black, or as both sides in a spectator mode, while preserving the user's freedom to manually control either side and explore alternatives.

The intended feeling is a practical chess exploration workspace. The board is where moves happen; the tree is the way to understand, navigate, and preserve the possibilities explored. The interface favors consistent controls, plain labels, and no layout-shifting text: the same arrow glyphs, chips, and label styles recur everywhere, status text never pushes buttons around, and unneeded readouts are omitted rather than displayed.

### Non-negotiable principles

1. **Branch preservation:** making a move from an earlier node creates a new continuation without deleting siblings or descendants.
2. **One source of truth:** Tree Map, board, move history, flags, target, results, and navigation all represent the same underlying tree.
3. **Selection means navigation:** selecting a node loads that exact position and synchronizes the entire interface.
4. **Results are recorded as branches:** an agreed draw or resignation creates a terminal result child, leaving the parent position available for further exploration.
5. **Predictable navigation:** Back follows the parent relationship. Forward follows the main line (the first move-child). Longest Path is a separate command. Target stepping follows the target's ancestor path.
6. **Computer assistance is optional:** suggestions and engine moves never remove the ability to select, undo, branch, or manually explore.
7. **Saved work matters:** the full tree, current position, flags, target, result metadata, and relevant board settings survive reload and export/import.
8. **No fake controls:** every visible control must perform its advertised action or be clearly disabled with an explanation (usually a tooltip saying why).

---

## 3. Technical and delivery requirements

### Required delivery

- Deliver a complete browser application.
- Preferred implementation: a static app with no build process, package installation, server, or account for ordinary local use. The reference layout is:
  - `index.html` — the application (markup, CSS, and main script; its `<title>` carries the app version, e.g. "Chess the Infinity v1.53.1").
  - `tree-utils.js` — pure, DOM-free tree helpers shared by the app and the tests: move identity/replay matching, safe ID-counter repair, ply normalization, FEN piece-placement parsing, target path/stepping, and which side the computer controls.
  - `pgn-import.js` — PGN reading (games, variations, comments, NAGs) and PGN export building.
  - `offline.js` — the offline service worker (below).
  - `favicon.svg` — pawn+infinity mark; the SVG is also inlined as a data URI in `index.html` for the tab icon and header mark so reloads/service-worker cache states cannot drop it, and the file is in the offline cache list.
  - `vendor/` — bundled third-party libraries with license notices: chess.js 0.10.3 (rules), PGN Parser 1.4.19, and Lozza 11.0 (engine). Equivalent libraries are acceptable; bundling locally is preferred so the app works offline and from a `file:` URL.
- Use a compatible chess rules library for legal move generation, FEN loading, move application, promotion, and terminal-state detection.
- Use a real browser-compatible chess engine for computer play. The reference engine (Lozza) runs in a Web Worker created from a Blob, so it also starts when the page is opened from a local file. Do not write a chess engine from scratch.
- If chess rules or engine assets are external, explain that they require a network connection and handle loading failures gracefully. Do not let a missing dependency leave a blank or unusable interface.
- Keep app data local by default. No account or remote database is required.
- Use browser local storage for autosave, with a visible status indicator and graceful handling of unavailable storage. Appearance preferences use a separate storage key from game data.
- Use DOM elements for interactive nodes and SVG or equivalent vector graphics for tree connectors. Do not render the whole interactive tree as one flat image.
- The app should be comfortable on a desktop browser and remain genuinely usable on small screens (section 4).
- Reference deployment: GitHub Pages serves the current build; the README embeds a demo MP4 of the actual app. A portfolio copy on kieramoon.com is intentionally older (v1.34.5) and unsynced — not the reference build.

### Offline service worker and version sync

- On a secure (HTTPS) host, register a service worker that caches the app shell and its scripts (`index.html`, the sibling scripts, and the bundled libraries) so repeat visits work offline. Registration is skipped for `file:` URLs and insecure contexts, and a registration failure must not break the app.
- The cache name embeds the app version. On install the worker precaches with cache-bypassing requests and calls `skipWaiting()`; on activate it deletes older caches for the same scope and claims clients. This matters: a cache-first worker without `skipWaiting` keeps serving the previous version until every tab closes, and can even serve a mixed bundle (new page, old scripts) that silently breaks features.
- The page listens for `controllerchange` and reloads exactly once when a *new* worker takes over (guarded so the first-ever install does not cause a reload loop), so page and scripts always come from the same version. After registering, the page also calls `registration.update()` to check for a newer worker promptly.
- The app version is kept in sync in four places: the `index.html` title, the `offline.js` cache name, `package.json`, and the README's current-file note. A repository test enforces this sync (below); bump all four together for every release candidate.

### Tests and CI

- Ship a Node test suite (reference: 21 tests, run with `npm test`, no dependencies to install; Node ≥ 20) covering at least: tree identity/replay matching, import normalization (ID-counter repair, ply normalization), FEN parsing, target path/stepping, computer-side control rules, PGN import/export round-trips (variations, comments, NAGs, headers, nested variations, checkmate result, SetUp/FEN roots, default headers, variation-result comments), repository/version consistency, and inline-script syntax.
- Run the suite in CI on push and pull request (reference: a GitHub Actions workflow that checks out the repo, sets up Node, and runs `npm test`).
- Pure logic that can be tested without a browser (tree identity, import repair, target math, PGN conversion) should live outside the DOM code so the tests exercise the real implementation, not a copy.

### Performance expectations

- Pan, zoom, and Fit are transform-only and must stay smooth at any tree size.
- Rendering is a full re-render of the visible view on each move/navigation; every tree node contains a 64-cell mini-board, so DOM size grows linearly with node count. Measured in a jsdom harness with synthetic branching trees: a full Tree re-render took roughly 0.23s / 0.51s / 1.0s at 100 / 300 / 600 nodes (about 10,470 / 30,846 / 61,390 DOM elements, ~1.7ms per node in the harness). Real browsers build DOM faster but must lay out and paint tens of thousands of cells, so expect visible jank somewhere in the few-hundred-node range.
- Mitigate cheaply: cache FEN-derived position data (piece placement, side to move, check/mate/draw status) in a bounded cache (reference cap: 2,000 entries, least-recently-used eviction) instead of constructing a rules object per node per render. Cache only FEN-derived data, never themed or oriented DOM, so theme/flip changes cannot make an entry stale.
- Viewport virtualization shipped in v1.53.0: in trees over 150 nodes, node boards build only near the viewport (IntersectionObserver, 500px margin) with same-size checker placeholders elsewhere; small trees render fully. Verified on a synthetic 511-node tree (2 boards + 509 placeholders initially, DOM ~3.6k vs ~52k).

### General implementation quality

- Use ordinary, readable HTML/CSS/JavaScript unless another approach is clearly justified.
- Use shared functions for duplicate controls so the board and tree controls cannot drift into inconsistent behavior. All move entry points (main board, node boards, engine) go through one shared move pipeline.
- Keep transient interaction state (selected square, legal destination hints, drag state, board annotations) separate from saved chess-history data.
- Keep appearance preferences separate from the actual game tree.
- Provide useful labels, focus indicators, disabled states, and accessible names for important controls. Icons alone are not enough for critical actions.
- Prevent a single missing DOM element or failed dependency from crashing all initialization.
- Avoid adding unrelated features before the required game is complete.

---

## 4. Main interface and visual design

Create a dark, compact interface with two primary work areas: the chessboard and the history explorer.

### Visual direction

- Dark application background and slightly lighter panels.
- Readable high-contrast text, restrained borders, rounded controls, and a consistent purple/lavender selection accent.
- Board squares use clearly distinguishable light and dark colors.
- Legal move hints use a contrasting accent such as green.
- Flagged nodes use a gold/yellow flag marker and a distinct highlight. The target node uses an orange marker/highlight (dashed outline and TARGET label in the Tree Map; no emoji).
- Avoid excessive decoration. Keep the board and tree history visually dominant.
- Use a coherent, consistent visual language across dialogs, tree nodes, buttons, and settings. Consistency is a product requirement, not polish: the same big triangle arrows (◀ ▶) are used for board Back/Forward, tree Back/Forward, target stepping, and flag stepping; the same chip style is used for orientation/turn indicators; status text is placed after the buttons it describes so it never shifts them; buttons and labels that change text (turn pill, Auto Flip, Set/Clear Target) have fixed/minimum widths so neighboring controls do not move.
- There is no header tagline or subtitle slogan. The top bar is the app name, save status, and actions only.

### Main regions

1. **Top bar:** pawn+infinity mark + application name, a save-status pill, and the top actions in exactly this order: **Import JSON, Export JSON, Import PGN, Export PGN, Openings, New Game, Theme**.
2. **Board panel:** orientation banner, playable chessboard, board controls header (position label, turn pill, ◀ ▶ arrows beside Flip Board, Auto Flip), engine controls, game status, imported-PGN details, the Undo/Redo/Delete Future/Resign/Draw toolbar, and the move-history strip.
3. **History panel:** a grouped toolbar (below), the premove queue bar under it, and the Tree Map (the only view), with a footer showing current position number, continuation count, total positions/moves, and a "Saved in this browser" note.
4. **Dialogs:** themed in-app dialogs for confirmations, prompts, errors, import results, paste-PGN entry, game choice, and promotion selection.
5. **Appearance settings:** the Theme dialog (section 16).

### History toolbar groups

The history toolbar is organized into bordered groups, in this order (there is no view switch):

1. **Navigate:** **◀ Back**, **Forward ▶**, **Start**, **Current**, **Longest**, **Promote** (disabled at the root or when the current path already is the main line), **◀ Branch**, **Branch ▶**, **▶ Replay**.
2. **Target:** **Set Target** / **Clear Target**, **Go** (jump to target; disabled when no target), **◀** (step toward start), **▶** (step toward target). The step buttons disable at the ends of the target path.
3. **Flags:** **⚑ Flag** / **⚑ Unflag**, **◀** previous flag, **▶** next flag, and the flag direct-jump list showing its count.
4. **Layout:** **Fit**, **−**, **+**, **Layout: Top-Down ↓** (cycles the four directions).

Under the toolbar sits the **premove bar** (section 8): mode select (**Both sides** | **Vs computer**), **▶ Play queue** / **⏸ Pause queue**, **Clear**, and numbered queue chips (click a chip to remove it; empty state reads "No premoves queued").

### Labels

- Position labels use plain language, never "ply": the root is **Start**; the node after White's first move is **Move 1 (White)**, after Black's reply **Move 1 (Black)**, and so on; a result node is **End of game**. (The internal depth field may still be called `ply`; it is not shown.)
- Node and history labels use ordinary move notation ("1. e4", "1… e5", "Starting position", "Resignation (result)", "Draw agreed (result)").
- Position numbering ("Position 1" for the root, depth + 1 elsewhere) is used consistently in the board header, history footer, and accessible labels.
- No verbose status readouts: in particular there is no target-progress text line; the target controls' enabled/disabled states and tooltips carry that information.

### Orientation banner, turn pill, and status badge

- Above the board, an orientation banner shows chips in one shared style (same size family, pill radius, weight): which side is at the bottom (e.g. "WHITE AT BOTTOM") and the turn pill ("WHITE TO MOVE" / "BLACK TO MOVE", slightly emphasized, white chip for White to move and black chip for Black to move). There is no top/bottom map chip. Chips never overlap.
- One consistent status badge component everywhere: red **CHECK** / **CHECKMATE**, amber STALEMATE, gray DRAW — identical in the banner, below the board, and on tree nodes (smaller in nodes). Turn pills stay plain WHITE/BLACK TO MOVE and never absorb the status.
- Below the board, in the board-controls header, a turn pill repeats "WHITE TO MOVE" / "BLACK TO MOVE" in the same chip style and colors as the banner's turn pill, with a fixed minimum width so the ◀ ▶ / Flip Board / Auto Flip controls beside it never shift when the turn changes.
- The board Back/Forward arrows are fixed-size (40×40px) big-triangle buttons sitting beside Flip Board, easy to press on desktop and mobile, and do not disturb the turn pill's placement.

### Dialogs pop instantly

- Dialogs open immediately: a short (~80ms) panel animation at most, a plain dimmed backdrop, and **no backdrop blur** (blur made dialogs feel sluggish). Cancelling any confirmation changes nothing.

### Small screens

Layout may adapt at narrower widths, but no import, flag, target, premove, or navigation control may become unreachable.

- At ≤880px wide (or ≤660px tall): the board stacks above the history panel; the board is capped (reference: 58dvh) and the tree viewport gets a generous fixed height (reference: 55dvh); the history toolbar becomes a single horizontally scrollable row of groups instead of wrapping into several rows; touch targets are at least ~40px; the orientation banner compacts (below-board turn pill hidden since the banner carries it).
- At ≤480px: top actions lay out three per row (so Import/Export JSON and Import/Export PGN pair up); the "Scroll to zoom" help text and "Saved in this browser" note are hidden.
- Short landscape screens (≤660px tall and ≥700px wide) return to a two-column board | history layout instead of a long single column.

---

## 5. Chessboard and move interaction

### Board rendering

- Render an 8×8 board with correct starting placement for all 32 pieces, with rank/file coordinates.
- Pieces may use chess glyphs or another clear representation that works without installing fonts or assets.
- Show the selected square, legal destinations for the selected piece (a dot on empty destinations, a ring on capture squares), the last move, a king in check, the computer's last-move squares, and any suggested-move arrow/highlight.
- Keep the board correctly synchronized with the selected history node.
- The board must remain usable after navigating to any node, importing a game, flipping orientation, or loading a saved game.

### Making moves

- The user can select a piece and then select a legal destination (click/tap), or drag a piece to its destination. During a drag, a piece ghost follows the pointer at square size, legal targets are highlighted, the legal drop square is outlined, and the source is dimmed; dropping on an illegal square or cancelling cleans up with no move made. The same drag behavior applies on node boards (section 7).
- Selecting another friendly piece changes the active selection. Clicking the selected piece again, an invalid square, or outside the board cancels selection.
- Clicking an invalid destination must not change the chess position or add a node.
- Use the chess rules library to validate every move.
- Handle castling, en passant, check, checkmate, stalemate, draw conditions, and promotion correctly.
- Promotion must show a clear piece chooser when a choice is required and apply the selected piece; cancelling the chooser makes no move.
- After a legal move, create or select the corresponding child node (replay reuse, section 6), update the current node, clear transient selection, update the board/history/status displays, render the tree, and autosave.
- Moves are refused from a terminal result node, from a finished position (mate/stalemate/draw), and while it is the computer's turn in an automatic mode.

### Board annotations and premove drags

- **Right-drag queues a premove** (section 8) on the main board and node boards, with a purple draft arrow while dragging and numbered purple arrows for queued moves. Repeating the same right-drag deletes that arrow/queue entry.
- **Shift+right-drag draws an annotation arrow**; Shift+right-click toggles a square highlight. Annotation arrows are numbered in drawing order; drawing the same arrow again removes it and renumbers the others. Left-clicking the board clears annotations.
- Annotations are transient drawings for the current position only: they clear when the position changes, and they are never saved, exported, or part of Undo history. The premove queue is likewise transient (never saved).

### Keyboard board access

- The main board is one Tab stop with a roving tabindex: exactly one square is tabbable, arrow keys move focus between squares, Home/End jump to the visually first/last file of the rank, Enter/Space selects a piece or destination, and Escape clears selection and annotations.
- Arrow/Home/End movement follows the *visual* board, so directions reverse appropriately when the board is flipped.
- The focused square has a visible focus outline; each square has an accessible label (square name, piece or "empty", selected/legal-destination/last-move state); keyboard focus is restored to the right square after board re-renders (selection, navigation, theme preview, a move, the promotion dialog).
- Node boards add no extra tab stops; a tree node itself is focusable and Enter/Space selects it. Main-board keyboard play is the accessible move path.

### Orientation and turn indicator

- Provide **Flip Board** and **Auto Flip** controls.
- The orientation banner shows which side is at the top and bottom and prominently displays whose turn it is (section 4).
- The side-to-move indicator must reflect the chess position, not the board orientation.
- Flipping changes board orientation and top/bottom labels only. It must not change the selected node, FEN, legal moves, or tree relationships. Flipping twice restores the prior orientation.
- Auto Flip follows the side to move. A manual flip turns Auto Flip off.
- The orientation banner and turn pill must remain accurate after moves, navigation, imports, engine moves, undo/redo, and reload.
- Mini-boards in the Tree Map ignore the main board's flip setting: each faces the side to move in its own position (black at the bottom when Black is to move).

---

## 6. The branching history model

### Concept

Each node represents a position in the game history. A node can have zero, one, or many children. Each child represents either a legal chess move from the parent or a recorded terminal result attached to that position.

The tree is not merely a visualization. It is the canonical record of the game and all explored alternatives. The Tree Map is a visualization of this same data.

### Required node information

Each node must store equivalent information to:

```js
{
  id: "n1",             // unique node ID ("n" + counter in the reference)
  parentId: null,       // null only for the root
  move: null,           // move leading here; null for root/result child
  fen: "complete FEN",
  ply: 0,               // half-move depth from root (internal; never displayed as "ply")
  children: [],         // ordered child node IDs
  createdAt: 0,         // timestamp
  result: null,         // terminal result metadata, otherwise null
  flagged: false,       // optional for backwards-compatible reads
  pgn: {                // optional; only on PGN-imported nodes
    before: "comment before the move",
    after: "comment after the move",
    nags: ["$1"]        // numeric annotation glyphs
  }
}
```

The exact property names may differ, but all equivalent information must be retained. Move metadata records at least color, from, to, piece, captured piece, promotion piece, flags, and SAN.

- The root is the standard starting position for a new game, or the imported game's starting position when representing an imported game (which may be a non-standard FEN; see section 14).
- Each non-root node has exactly one parent.
- A parent's children list contains the IDs of its direct children in a stable order. Child order is meaningful: it defines the main line (below).
- The child's parent reference must point back to that parent.
- FEN records the complete chess position, including side to move, castling rights, en passant square, and move counters.
- Ply is the number of half-moves from the root in that tree. It is derived data: on import it is repaired from tree shape (root 0, move child = parent + 1, result child shares the parent's ply) rather than trusted.
- Result nodes share their parent's FEN and ply and contain explicit result metadata.
- Flagging is metadata only. It must not alter the chess position or branch relationships.
- Imported-game metadata (PGN headers and game comment) is stored at the game level.

Maintain a top-level state containing at least the node dictionary, root ID, current ID, target ID (nullable), PGN metadata (nullable), and a safe unique-ID counter. The ID counter must never collide with an existing node: on import, a malformed, fractional, negative, unsafe, or colliding counter is repaired to one past the highest existing numeric ID (a larger valid counter is preserved so exports stay stable), and allocation re-checks safety before issuing an ID.

### The main line

- The **main line** is the path from the root that always follows the **first move-child** at each node. Result children share the children array but are not moves, so they never count as the main-line continuation.
- Forward (section 10), PGN export (section 14), Replay, and the MAIN LINE badge all agree on this definition.
- **Promote** redefines the main line to be the current node's path (section 10). Nothing else reorders children: in particular, replaying or navigating never reorders branches.

### Branch creation and replay reuse

When a move is made from the selected node (main board, node board, or engine — all through the same pipeline):

1. Load the selected node's FEN into the chess rules library.
2. Validate and apply the move.
3. If illegal, do not modify the tree (and record no Undo history).
4. If legal, first look for an existing **move child** of the parent with the same from/to/promotion. If one exists, select it instead of creating a duplicate; its descendants, flags, annotations, and result children are preserved. Result children never match, even if an imported result node carries stale move metadata.
5. Otherwise create a child node containing the resulting FEN, move metadata, parent ID, and parent ply + 1, appended to the parent's children without deleting any existing children.
6. Select the new/existing node and update the entire UI.
7. Save the resulting state.

If the user navigates to an earlier position and makes a different move, create another child. Existing branches remain accessible until the user explicitly chooses Delete Future.

### Invariants

The application must keep these rules true after every operation:
- Root exists and has no parent.
- Current node exists.
- Target ID is either null or names an existing node (a stale target is dropped, never left dangling).
- Every non-root node has an existing parent.
- Every listed child exists and points to the listing parent.
- No cycles exist.
- Every stored node is reachable from the root, unless the import validator deliberately rejects the file.
- Move nodes contain valid resulting positions.
- Result nodes are terminal and cannot receive moves.
- A node's flag does not affect navigation or chess legality.
- Deleting descendants never deletes the selected node or its ancestors.
- Changing a view never changes game data.

---

## 7. Tree Map (Tree View)

The Tree Map displays the complete branching history as connected position nodes, and every node is a playable board.

### Node content and styling

Each node is a card (reference size 204×268px) displaying:
- The move that led to the position (SAN), or "♟ Start" for the root.
- A playable 8×8 mini-board (reference size 184px) showing the position, facing the side to move (black at the bottom when Black is to move), with a gold arrow for the last move. The move label stays centered in the node header; main-line nodes carry a MAIN LINE badge in the top-right corner.
- Side to move ("White to move" / "Black to move").
- The plain-language label ("Start", "Move 1 (White)", "End of game", …) and child count ("2 children").
- The shared status badge (red CHECK/CHECKMATE, amber STALEMATE, gray DRAW), plus RESIGNED / DRAW AGREED for result nodes.
- A "⚑ FLAGGED" marker/highlight if flagged, and a "TARGET" marker with dashed orange outline if it is the target.

The current node must be visually distinct, with distinct styling for white-to-move and black-to-move current nodes. The active path from the root to the current node should also be identifiable (brighter connectors) without making other branches hard to read. Nodes on alternate branches remain selectable and playable.

### Playing on node boards

- Every non-terminal node board is playable by click/tap (select piece, then destination; legal targets highlighted on that board) and by drag (ghost follows the pointer sized to the square at the current zoom, legal targets highlight during the drag, the legal drop square is outlined, the source is dimmed, and drop/cancel cleans up).
- **Non-current nodes are playable.** Selecting or playing on a node first makes that node current — without recentering, so the board stays under the pointer — which also pauses the computer exactly like other navigation. The move then goes through the shared move pipeline: legality, replay reuse (no duplicate children), branching, promotion dialog, Undo recording, autosave, and engine follow-up all behave exactly as on the main board.
- Terminal nodes (result nodes, checkmate/stalemate/draw positions) are not playable; clicking their squares merely selects the node. Illegal moves and cancelled promotions create nothing.
- Clicking a node outside its board squares selects/navigates to that node. **Double-clicking a node selects it and zooms/centers on it** (focus behavior, section 10). Plain single clicks keep the current zoom.
- Node boards add no tab stops; the node itself is focusable (Enter/Space selects it) with an accessible label (position number, plain label, side to move, status, flagged/target).

Selecting a node navigates to that exact position and synchronizes the board, move history, turn indicator, flags/target status.

### Layout directions

Support four tree directions:
- Top-down.
- Bottom-up.
- Left-to-right.
- Right-to-left.

The **Layout** control in the Layout group cycles among them, labeled with the current direction (e.g. "Layout: Top-Down ↓"). Switching layout must preserve all nodes, branches, current selection, and game state. Recalculate coordinates and edges, update the visible layout label, and fit or sensibly reframe the tree. Layout spacing must keep the large node cards separated in every direction (reference gaps: ~306px per level and ~240px per branch top-down/bottom-up; ~246px per level and ~304px per branch left/right).

### Pan, zoom, and framing

- Dragging empty viewport space pans the tree. Dragging a piece on a node board plays chess; dragging elsewhere on a node does not pan.
- Panning must not select text or drag page content, and it cancels any in-flight zoom animation so nothing fights the user.
- **Smooth scroll zoom:** mouse-wheel zoom is animated and cursor-anchored — the world point under the cursor stays under the cursor throughout. Wheel deltas are proportional to scroll magnitude (deltaMode-normalized, clamped per event), rapid ticks accumulate from the animation target rather than the mid-flight transform, and the transform eases toward its target with requestAnimationFrame interpolation instead of snapping. The feel is gentle: a normal wheel notch changes scale by only a few percent. Maximum zoom is 2.5×; there is no need to zoom further.
- Zoom Out (−) and Zoom In (+) scale the tree around the viewport center in modest steps (reference: ×1.25), easing through the same animation path. Fit and focus jumps ease the same way.
- `prefers-reduced-motion` makes all of these transforms instant.
- **Fit** scales and centers the entire tree (reference: 14px margin, scale cap 2.2).
- **Current** centers the current node card dead-center and zooms so the card fills most of the viewport height (reference: ~68% of viewport height, width-constrained, scale cap 1.6 — just enough to see a full card; neighbors may overflow off-screen, which is intended). Starting Position, Longest, Go to Target, target stepping, flag navigation, Back/Forward, double-click, initial load, and import all land with this same center-and-zoom focus behavior. Plain node clicks keep the current zoom and merely center.
- **Initial positioning is instant:** on load/import the fit + focus transform is applied synchronously before first paint, so reloading never shows a zoom-out-and-back-in flash. Only user-initiated zoom/Fit/focus animate.
- Layout changes must not make the tree blank or lose the selected node.
- Compute one consistent set of actual rendered bounds for canvas sizing and Fit. Do not apply coordinate offsets twice.
- Nodes should remain separated enough to be selectable and legible for ordinary analysis trees.

Implementation guidance: use a recursive or otherwise robust layout algorithm based on parent-child relationships, with SVG connectors and a transformable canvas. Handle negative coordinates consistently and use the same computed bounds for fitting and canvas dimensions.

---

## 8. Premove queue, Replay, branch navigation, and Openings

(Card View and Goal View were removed 2026-12-15. The Tree is the only view; a saved legacy view preference falls back to the Tree. The mechanics below were salvaged from that experimentation and are required.)

### Premove queue

- Right-drag on the main board or any node board queues a move `{from, to, promotion}` — any squares, so a whole future game can be queued before it is legal. A purple draft arrow follows the drag; queued moves show as numbered purple arrows on the main board and current node, and as numbered chips (`1. e2→e4`) in the premove bar. Clicking a chip removes that entry; **Clear** empties the queue.
- Repeating the same right-drag deletes that arrow/queue entry instead of duplicating it (same toggle behavior as annotation arrows in other chess apps).
- Queueing to the last rank from a pawn (or the 7th/2nd rank) opens the normal promotion picker; the chip shows `=Q/R/B/N`; cancelling queues nothing.
- **Both sides** mode: Play queue applies entries ~700ms apart through the shared move pipeline (Undo snapshot per move). **Vs computer**: the queue is the user's color (captured at first queueing) and the engine replies between premoves, including after the last one.
- An illegal premove stops playback, highlights the failed chip red, keeps the remainder queued, and creates no node. Pause discards any in-flight engine reply. Existing engine modes are paused while the queue drives; premove commits do not trigger Both-Sides manual takeover.
- The queue is transient: never saved/exported, cleared on New Game and import.

### Replay and branch navigation

- **▶ Replay** advances ~900ms per step along the first-move-child path (result child at the end), main board following; at the end it restarts from Start; it stops at the end and on navigation or a manual move. Button toggles to ⏸ Pause.
- **◀ Branch / Branch ▶** jump to the previous/next branch point (fork) relative to the current node, with correct disabled states at the ends.

### Openings picker

- The **Openings** top action opens a dialog listing known variations; choosing one loads it as a playable branching tree through the PGN import pipeline (confirmation before replacing; Undo restores the prior tree).
- Required presets: **Sicilian Najdorf** (branches after 5.Nc3 a6: Be3 English Attack, Bg5 Classical, Be2, f3, h3, g3, Bc4), **Italian Game** (Evans Gambit + Two Knights branches), **London System**, **Caro-Kann**, **Queen's Gambit** (Slav + Accepted branches).
- Preset PGN variations must immediately follow the move they replace (variations replace the preceding move); the result token appears only at the very end. Each preset must import with its expected position/variation counts.

## 9. Node flags, target position, and flag navigation

### Flags

Flags are user-controlled bookmarks for important positions. They can mark any node, including the root, a branch point, a result node, or a node on an imported line.

Required controls (Flags group):
- **⚑ Flag** / **⚑ Unflag** for the current node.
- **◀** Previous Flag and **▶** Next Flag (big triangles, disabled when there are no flags).
- A direct-jump list of flagged nodes, labeled with the flag count.

Behavior:
- Flagging toggles the selected node's flag state and is recorded in Undo history.
- Flag state appears in the Tree Map using a recognizable flag icon and distinct gold/yellow highlight.
- The direct-jump list includes flags across all branches in deterministic tree traversal order, labeled with plain labels (e.g. "⚑ Move 1 (White) · e4"), and lets the user navigate directly to a chosen flag with center-and-zoom focus.
- Previous Flag and Next Flag follow the same tree traversal order and wrap around at either end.
- If the current node is not flagged, Next Flag selects the first flagged node and Previous Flag selects the last flagged node.
- If the current node is flagged, Previous/Next move to the preceding/following flag rather than selecting the current flag again.
- Unflagging a node updates all views and the flag list immediately.
- Flagging does not change FEN, ply, parent/children, or move legality.
- Flags persist through autosave, reload, JSON export/import, and PGN-related workflows when a user adds flags after import.
- Older saved data without a flag property defaults to unflagged.

### Target position

The target is a single chosen position the user progresses toward — the "goal" end of a line they are working through. (An earlier pinned/home-position feature was removed because the target supersedes it; there is no pin. Legacy saves containing a `pinnedId` still load, with the field ignored and no longer written.)

Required controls (Target group):
- **Set Target**: sets the target to the current position, or moves an existing target to the current position. When the current position already is the target, the button reads **Clear Target** and clears it. (No target emoji anywhere.)
- **Go**: jumps to the target with center-and-zoom focus; disabled when no target is set; its tooltip names the target position.
- **◀** step toward the start and **▶** step toward the target, along the target's ancestor path.

Behavior:
- Stepping is defined by the root→target ancestor path. On the path, ▶ moves to the next path node and ◀ to the previous one. Off the path (on a side branch), ▶ first returns to the divergence point where the current branch leaves the target path, then follows the path on later steps; ◀ walks to the parent, back toward the divergence point and then along the path.
- Step buttons disable exactly when no step exists (at the root end, at the target, or with no target set). There is no verbose progress readout text.
- The target is marked on its tree node (dashed outline + "TARGET" label).
- Setting, moving, or clearing the target is recorded in Undo history and autosaved; the target persists through reload and JSON export/import as an optional `targetId`.
- The target is cleared automatically when it stops existing: deleting the branch containing it (Delete Future), starting a New Game, or importing a tree (JSON import keeps a target only if it names a node in the imported tree; PGN import starts with no target). A stale or invalid target ID from an old/hand-edited save is dropped on load.
- The target does not affect move legality, branch structure, or the main line.

---

## 10. Back, Forward, Longest, Promote, and position framing

These controls have distinct purposes and must not be conflated. All jump-style controls (Back, Forward, Start, Longest, Go to Target, target stepping, flag jumps, double-click) land centered and zoomed on the destination card (section 7); plain node clicks keep the current zoom.

### Back

- Navigate to the current node's parent (**◀ Back** in the Navigate group; **◀** beside Flip Board on the board panel — same shared function).
- At the root, do nothing (button disabled).
- Never delete a node or branch.
- Synchronize all views after navigation.

### Forward: follow the main line

- Forward (**Forward ▶** / board **▶**, tooltip "Follow the main line") moves to the current node's **first move-child** — the main-line continuation (section 6). If there is no move child but a result child exists, Forward moves to the result node.
- Forward is deterministic and stable: it depends only on child order, which changes only through Promote or new branches appended at the end. It never jumps to another branch merely because that branch is longer, and it needs no remembered "active continuation" state.
- At a leaf, do nothing (button disabled).
- Forward must never delete or reorder branches.
- The board-side and tree-side Forward controls call the same function.

### Longest

- **Longest** starts from the root, regardless of the currently selected node, finds a leaf at the greatest depth, and navigates to it with focus framing.
- If several leaves tie, use a deterministic tie-break (reference: first deepest leaf in traversal order; result leaves share their parent's depth).
- Do not implement this by repeatedly calling Forward from the current node.

### Promote to Main Line

- **Promote** (Navigate group, tooltip "Make the current position's path the main line") makes the current node's root path the main line: at every fork on that path, the on-path child is moved to the front of its parent's children (stable for the other children).
- Promote is disabled at the root and when the current path already is the main line. Promoting from a result node promotes its parent path (result children never count as main-line continuations).
- After promoting, Forward, PGN export, Replay, and MAIN LINE badges all follow the promoted line, so the three always agree.
- Promote is recorded in Undo history, then re-renders, re-centers the current node, and autosaves. It changes child order only — no node, flag, target, or position is altered.

### Start, Current, Fit

- **Start** selects the root and frames it with focus zoom.
- **Current** keeps the current node selected and centers/zooms to its card.
- **Fit** frames the complete tree.
- These actions are navigation/framing operations, not tree mutations, and are not recorded in Undo history.

### Move history

- Show the sequence of moves along the path from root to the selected node ("Starting position", then numbered SAN chips), rather than a session-only log of moves the user has clicked. Selecting a node or navigating updates the displayed line accordingly. A terminal result node displays the recorded result without pretending a chess move occurred. Each chip is a button that jumps to that position.
- The history strip scrolls horizontally. A vertical mouse wheel over it scrolls it sideways; at either end the wheel event is left alone so page scrolling resumes. On re-render, the current chip is revealed only if it is out of view, instead of snapping the strip to the end every time.

---

## 11. Draws, resignation, and terminal results

Draw and resignation are recorded as separate terminal child nodes. They do not mutate the parent into a terminal node. Both are recorded in Undo history.

### Agreed draw

1. If the current node is already a result node or the chess rules library says the position is already over, do not create another result (button disabled).
2. Ask for confirmation.
3. On confirmation, create a result child with the same FEN and ply as the parent, no chess move, and draw metadata.
4. Append the result child to the parent's children.
5. Select the result node, display the result ("Draw agreed"), update views, and save.
6. The result node cannot receive further moves.
7. The parent remains available for continued exploration and alternative branches.

### Resignation

1. Do not record resignation from an already terminal position.
2. Determine the resigning side from the actual side to move at the selected position.
3. Determine the winner as the opposite side.
4. Ask for confirmation and clearly state who resigns and who wins.
5. On confirmation, create a terminal result child with the parent's FEN and ply, no chess move, and resignation metadata including resigning side and timestamp.
6. Select the result child, display the result ("Black wins by resignation" / "White wins by resignation"), update all views, and save.
7. Preserve the parent and all existing branches.
8. A result child cannot receive further moves.

Result nodes have clear labels and styling in the Tree Map, move history, and the game-status line. Check/checkmate/stalemate/draw show the one shared status badge (red CHECK/CHECKMATE, amber STALEMATE, gray DRAW) in the banner, below the board, and on nodes.

---

## 12. Delete Future, New Game, and Undo/Redo

### Delete Future

- If the current node has no children, do nothing (button disabled).
- Ask for confirmation and explain that all continuations after the selected node will be deleted.
- On confirmation, recursively remove every descendant of the current node and clear its children list.
- Keep the selected node and all its ancestors.
- If the target was among the deleted nodes, clear the target. Remove deleted nodes from every derived UI list (flags, goal entries, history).
- Rerender, re-center, and save.
- Never delete the selected node or an ancestor.
- Do not perform the operation if confirmation is cancelled.

### New Game

- Ask for confirmation before replacing the current game tree.
- On confirmation, initialize a fresh standard chess position and root; clear the target and PGN metadata; reset node IDs safely, current selection, and transient piece selection.
- Reset board orientation, Auto Flip, and tree layout direction to defaults; pause/reset engine state appropriately (a Both Sides game restarts from the new root if that mode is still selected).
- Preserve appearance preferences (stored separately) and the engine mode/difficulty selections.
- Rerender all UI and save the new game.
- Cancellation leaves the existing tree untouched.

### General Undo/Redo

Undo/Redo cover mutating actions generally, not just deletion:

- Controls: **↩ Undo** and **↪ Redo** buttons in the board-footer toolbar (before Delete Future), with disabled states and tooltips; keyboard shortcuts **Ctrl/Cmd+Z** (undo), **Ctrl/Cmd+Shift+Z** and **Ctrl/Cmd+Y** (redo). Shortcuts are ignored while typing in an input/textarea/select/content-editable, or while a dialog is open.
- Implementation: a snapshot stack (reference cap: 50 snapshots). Before each mutating action, push a full-state snapshot (nodes, root ID, current ID, target ID, ID counter, PGN metadata). Undo swaps the current state onto the redo stack and restores the top undo snapshot; Redo is symmetric. Any new mutating action clears the redo stack.
- Recorded actions: every legal move (manual and computer; illegal attempts record nothing), Delete Future, resign, draw, flag toggle, set/move/clear target, Promote, New Game, and JSON/PGN import (so undoing an import or New Game restores the previous tree).
- Not recorded: navigation (Back/Forward/node clicks/jumps), view switching, pan/zoom/Fit, board flip/Auto Flip, theme changes, engine mode/difficulty changes, and board annotations (transient, never saved).
- Restoring a snapshot re-renders everything, re-centers the current node, autosaves, and pauses the computer (like navigation) so it cannot immediately replay over the restored position; Resume restarts it.
- Undo/Redo history itself is session state: it is not persisted across reload and not exported.

---

## 13. Saving, JSON export/import, and compatibility

### Autosave

- Autosave (debounced, reference: 100ms) after meaningful state changes: legal moves, node selection (current position is persisted), flag/target changes, Promote, results, deletion, undo/redo, imports, orientation/layout changes, and other persisted settings.
- Show a small status such as "Autosaved," "Saved game restored," or "Local save unavailable."
- On startup, restore the most recent valid save when possible, positioning instantly on the current card (no zoom flash). If no valid save exists, initialize a fresh game.
- If storage is unavailable or a saved record is corrupt, show a clear status and recover gracefully rather than leaving the interface blank.
- A storage failure must not crash manual play.

### JSON export

**Export JSON** downloads the complete tree and persisted state (reference filename `chess-the-infinity.json`). The exported object includes:
- A format identifier (`ChessTheInfinity`) and save-format version (1).
- Export timestamp.
- Root ID, current node ID, target ID (nullable), and safe ID counter.
- Board orientation (flipped), Auto Flip state, and tree layout direction.
- All nodes as a list, with child ordering, move metadata, result metadata, flags, PGN annotations, and game-level PGN metadata when present.

The export must preserve every branch, not just the currently selected line.

### JSON import

- **Import JSON** opens a file picker.
- Parse and validate the entire file before replacing the current game: format identifier, node IDs (present, unique), FENs (loadable), root/current references, parent/child consistency both ways, cycles, and reachability of every node from the root.
- Repair rather than reject where safe: ply is recomputed from tree shape; the ID counter is repaired so it cannot collide with an existing node; optional fields get safe defaults (unflagged, no result, sanitized PGN annotations/metadata); a stale target ID is dropped; a legacy `pinnedId` is ignored.
- Ask for confirmation only after validation succeeds and before replacement.
- If parsing, validation, or confirmation fails/cancels, leave the current game untouched and show a useful error.
- On success, replace the tree (recorded in Undo history, so the previous tree is recoverable), restore supported state, rerender, frame the selected node, pause the computer, and save.

### Backwards compatibility

- Treat optional metadata such as flags, target, result annotations, imported headers, and UI settings defensively.
- Older saves lacking optional fields should receive safe defaults.
- Do not make a display-only or navigation-only change require a destructive data migration. The save format stayed at version 1 across all features in this milestone (target, PGN metadata/annotations are optional additions).
- If an incompatible save schema ever becomes necessary, add explicit schema versioning and a migration path.

---

## 14. PGN import and export

PGN (Portable Game Notation) interchange is a required part of the finished game. It is separate from JSON: PGN describes chess games and variations for other chess tools, while the app's JSON format stores the full Chess the Infinity tree and its UI/game metadata. The top-bar order is **Import JSON, Export JSON, Import PGN, Export PGN, Openings**, then New Game and Theme.

### Import: user experience

- **Import PGN** opens a dialog offering both **Upload file** and **paste** (a textarea with an "Import pasted PGN" action; submitting an empty paste keeps the dialog open and refocuses the textarea). File and paste share one import pipeline.
- Parse the PGN before replacing the current game. If a file contains multiple games, show a game chooser (numbered, labeled by players/event, invalid games marked) and import the chosen game as the active tree; never silently discard or truncate extra games. If one game in a multi-game file is malformed, report which game failed and let the user pick another; standard export-format files are split so valid games can be recovered from a partly malformed file.
- Before replacing, show a confirmation summary with correct singular/plural forms (e.g. "14 positions, 10 main-line moves, 1 variation"), noting that comments and numeric annotations are kept where supported and clock/drawing annotations may be omitted. After import, show the same summary as a success message.
- Preserve PGN headers (players, event, site, date, round, result, and other tags) and the game comment as game metadata; display the matchup/event/result and the current node's comments/NAGs under the board.
- Importing is recorded in Undo history; cancelling or failing leaves the current tree untouched. The imported tree starts at its root, with no target, and the computer paused.

### Import: build the tree

- Replay moves through the chess rules library, validating each move (including correct side to move) and storing the resulting FEN and move metadata. Illegal moves and unsupported variants are rejected with a useful message naming the move; a `Variant` tag other than standard chess is unsupported.
- Convert the main line into a navigable chain of nodes. Parenthesized variations — including nested variations — become branches from the appropriate position. Do not flatten variations into the main line or silently discard them.
- Support `SetUp "1"` + `FEN` roots (including Black-to-move roots), validating that the starting position has exactly one king per side.
- Preserve move comments (before/after) and NAGs on their nodes. Handle headers, move numbers, result markers, `0-0` castling notation (normalized to `O-O` outside quoted tags/comments), BOMs, and `%` escape lines deliberately.
- Preserve the recorded game result as metadata. A PGN game result is not confused with an agreed-draw or resignation action taken interactively.
- Imported nodes follow the same invariants as manually created nodes and work in Tree Map (including playable node boards), move history, flagging, target, navigation, saving, Promote, and computer play.
- The user can branch from any imported position without modifying the imported line, export the imported tree to JSON and reimport it without losing branches or supported metadata, and export it back to PGN (below).

### Export PGN

- **Export PGN** opens a dialog (like Import) with a read-only, pre-selected textarea and **Close / Copy / Download**; Copy uses the clipboard API with a select/execCommand fallback and flashes "Copied!"; Download saves `chess-the-infinity.pgn`. A mode row chooses **Full tree** (variations in parentheses), **Main line** (single line), or **Current branch** (root→current path, then first continuation to the branch end; sub-branches dropped) so branching games paste cleanly into ordinary chess apps. Copy/Download use the selected mode. Export failures show an error dialog rather than downloading a broken file.
- The **main line** is the first move-child path (section 6) — the same line Forward follows and Promote redefines. Every other continuation is written as a parenthesized variation, recursively, so nested branches nest.
- Move numbering is correct in all cases: White moves numbered, Black moves numbered with `...` at line starts, after variations, and after comments; black-to-move and non-standard roots number from the root FEN's move counter. SAN comes from stored move metadata, recomputed from the parent position if missing.
- Headers: the Seven Tag Roster (Event, Site, Date, Round, White, Black, Result) comes from imported PGN metadata when present, with defaults otherwise (Event/Site "Chess the Infinity", today's date, Round "-", White/Black "?"); extra imported tags are preserved. A non-standard root adds `SetUp "1"` and `FEN` tags. Tag values are escaped; the game comment and per-move comments/NAGs are emitted (braces inside comments are stripped so they cannot break the format); movetext wraps at 80 columns.
- Result determination, in precedence order: a result node (resignation/draw) at the end of the main line; else checkmate at the main line's end; else the imported `Result` tag if it is a valid result token; else stalemate/draw at the main line's end; else `*`.
- Result tokens are only valid at the end of the whole game, so a variation ending in resignation or agreed draw records it as a comment instead (`{ White resigned }`, `{ Black resigned }`, `{ Draw agreed }`).
- Export must round-trip: exporting a tree and pasting the result back through Import PGN rebuilds the same branching structure, headers, comments, and NAGs (within the documented annotation limits).

---

## 15. Real computer opponent

The finished game must include a genuine playable chess engine with adjustable strength, on-demand move suggestions, and a computer-vs-computer spectator mode. The reference engine is Lozza 11.0 in a Blob Web Worker, speaking UCI (`isready`/`readyok`, `position fen …`, `go depth … movetime …`, `bestmove …`); a Stockfish-based integration is an equally suitable path.

### Modes

A mode selector offers exactly:
- **Manual play** — the user controls both sides.
- **Computer plays White** / **Computer plays Black** — the engine plays that color; the user plays the other (and may still manually move for the computer's side while it is paused, below).
- **Computer plays Both Sides** — spectator play: the engine plays both colors from the current position, growing the tree as it goes.

Plus a difficulty selector (**Easy / Medium / Hard**, Medium default) that changes the engine's actual search depth (reference depths 2/5/9, with a movetime cap), not merely a label. The existing difficulty applies to both sides in Both Sides mode. Engine mode and difficulty are session settings, not persisted in the save format.

### Playing against the engine

- The engine must return legal moves from the selected position and make its move through the same shared move pipeline as manual moves (branching, replay reuse, Undo recording, autosave). Computer moves highlight their from/to squares and report "Computer played <SAN>" in the engine status, which sits after the Pause/Resume buttons so it never shifts them.
- Automatic moves are paced so each position can be read: at least ~700ms per move against a human, and **at least 1.5s per move in Both Sides mode** (search time counts toward the delay).
- The engine must not make moves from a stale position if the user navigates, branches, changes mode/difficulty, pauses, or undoes while it is thinking: pending searches and paced-but-unplayed moves are discarded, and a result is applied only if it still belongs to the current node. Prevent duplicate engine moves from overlapping requests.
- Show a thinking/busy state ("Computer thinking…") and keep the UI responsive while the engine searches. A search timeout (reference: 12s) or engine failure pauses the computer and shows a useful error.
- **Pause Computer** stops the computer immediately, discarding any in-flight search or queued move so no late move lands; **Resume Computer** restarts it from the current position. Navigating to a different position (including playing on a non-current node board, undo/redo, and import) pauses the computer until resumed, so the user can explore that line. While paused, the status reads "Computer paused".
- Play stops at terminal positions: checkmate, stalemate, draw, or a recorded result node. Pause/Resume controls hide when there is nothing to play.

### Manual takeover and exploring alternatives

- The user can manually choose moves for White or Black, including the side the engine would normally control: pause the computer (or navigate, which pauses it) and play the move.
- In Both Sides mode, playing a move yourself while paused is a **manual takeover**: the mode switches cleanly to Manual play instead of leaving spectator play paused over your game.
- Engine moves are ordinary child nodes in the same persistent tree. The user can navigate back before an engine move and choose a different continuation; the original engine move and its descendants remain preserved as a branch unless explicitly deleted. "Undo" (section 12) is the general history mechanism; there is no separate takeback that silently deletes an engine branch.
- When the user switches to another branch, the engine must use that branch's actual FEN, not the previously displayed or analyzed position.
- Board perspective can be switched independently of whose move is legal; perspective switching must not silently change the chosen mode or alter the chess position.

### Move suggestions

- **Suggest Move** asks the engine for a suggested move for the current position. It is disabled at terminal positions, while a search is running, and while it is the computer's automatic turn.
- A suggestion must not automatically play the move. Display it clearly: a mint arrow to the recommended square, destination highlighting, and "Suggested move: <SAN>" status text.
- The user can accept the suggestion by making that move or ignore it and continue exploring. Suggestions are discarded if the position changes before the response arrives.

### Engine dependency and failure behavior

- Use an established engine integration rather than writing an engine from scratch.
- Explain if the engine requires network access or separately loaded engine assets. (The reference engine is bundled and works offline/from `file:`.)
- If the engine fails to load, times out, or returns no/illegal move, show a useful error, pause automatic play, and keep manual chess play, navigation, branching, and saves functional.
- Never accept an illegal engine move. Validate the response with the chess rules library before applying it.
- Keep engine analysis separate from persistent move history until the user explicitly plays the move.
- Do not let engine failure corrupt the selected position or saved tree.

---

## 16. Appearance settings and dialogs

### Appearance

The **Theme** button (top bar) opens an appearance dialog for supported visual adjustments: board-square colors, accent/highlight colors, piece colors and styles, and built-in board/piece themes and presets, with live preview.

- Settings have immediate, visible effects (preview before applying where the dialog offers apply/cancel semantics).
- Keep appearance preferences separate from the game-tree data, persisted locally under their own key.
- Provide a reset-to-defaults option.
- Do not include controls that are decorative or nonfunctional.
- Appearance changes must not alter game data, move legality, tree structure, or current selection, and are not recorded in Undo history.

### Dialogs

Use consistent in-app dialogs for:
- Destructive confirmations (Delete Future, New Game, import replacement).
- Draw/resignation confirmation.
- Import success/failure, invalid input, PGN game choice, paste-PGN entry, PGN export (Copy/Download + mode), and the Openings picker.
- Promotion choice (including premove promotion).
- Settings, where appropriate.

Dialogs pop instantly (no backdrop blur, section 4), have clear actions, keyboard/focus behavior, and cancellation semantics. Cancelling a confirmation must not partially mutate state. Clicking the backdrop cancels confirm-style dialogs. Avoid browser-native alerts/prompts, which would conflict with the app's visual consistency.

---

## 17. State synchronization requirements

Whenever the current node changes, synchronize all relevant surfaces from the same source of truth:

- Chess rules engine position.
- Board pieces, orientation banner, and both turn pills.
- Selected tree node and active path; premove arrows/chips for the current queue.
- Move history along the root-to-current path.
- Check, checkmate, stalemate, draw, and recorded-result indicators.
- Last-move highlighting (including computer-move squares).
- Flag controls and direct-jump flag list; target controls and their enabled states; Promote/Undo/Redo/Delete/resign/draw disabled states.
- Engine mode, paused state, pending search, and suggestion display as appropriate (navigation pauses the computer and discards stale searches/suggestions).
- Imported-PGN details line (matchup/event/result, current node's comments/NAGs).
- Save status.

Selecting a terminal result child displays the same chessboard as its parent while also displaying the recorded result. Status text must not shift controls: engine status follows its buttons, turn pills and toggling labels have fixed/minimum widths, and no readout appears/disappears in a way that moves neighboring controls.

---

## 18. Acceptance tests

These tests define required behavior. They are not claims that a particular implementation has already passed them. Mark a test as passed only after actually exercising it. Automated tests (section 3) should cover the pure-logic items; the rest need a real browser, and drag/touch feel and small-screen layout need a hand and eyes on a device.

### A. Startup and basic chess
- [ ] App initializes without an uncaught error when required dependencies load; first paint already shows the final tree transform (no reload zoom flash).
- [ ] Starting position and piece placement are correct; top actions read Import JSON, Export JSON, Import PGN, Export PGN, Openings, New Game, Theme; pawn+infinity mark beside the title and as tab favicon; no header tagline.
- [ ] Legal moves work by click and by drag (ghost, targets, drop outline, cancel cleanup); illegal moves do not alter the board or tree.
- [ ] Piece selection and legal destination indicators work; clicking selected piece/invalid square/outside cancels.
- [ ] Promotion works with all valid promotion choices; cancelling the chooser makes no move.
- [ ] Castling and en passant work when legal.
- [ ] Check, checkmate, stalemate, and draw states show the identical status badge in banner, below board, and on nodes.
- [ ] Shift+right-click highlights / Shift+right-drag annotation arrows work, renumber on removal, clear on left-click, and are not saved; plain right-drag queues premoves instead.
- [ ] Keyboard: one Tab stop, arrows/Home/End follow the visual board (including flipped), Enter/Space select/move, Escape clears, focus outline visible and restored after re-renders.
- [ ] Missing chess library produces a clear error rather than a blank app.

### B. Branching and node integrity
- [ ] A legal move creates/selects a child with the correct resulting FEN.
- [ ] Replaying an existing move (same parent, from/to/promotion) selects the existing child — no duplicate branch; descendants/flags/results preserved. Result children never match as move continuations.
- [ ] Returning to an earlier position and making a different move creates a sibling branch; existing siblings and descendants are preserved.
- [ ] Selecting any node loads its exact position; labels read Start / Move N (White|Black) / End of game, never "ply".
- [ ] Parent/child links remain consistent; every node is reachable from the root; no cycles or orphans.
- [ ] A terminal result node cannot receive another move.
- [ ] Flagging/targeting does not alter FEN or tree relationships.

### C. Tree Map and playable node boards
- [ ] All branches are visible and selectable; selected node and active path are visually distinct; node labels/status/flag/target markers are legible.
- [ ] Every non-terminal node board is playable by click and drag, including non-current nodes, through the shared pipeline (branching, replay reuse, promotion, illegal moves create nothing); terminal nodes are not playable.
- [ ] Node mini-boards face the side to move, show the gold last-move arrow, centered move label, and MAIN LINE badge top-right on main-line nodes; they face the side to move (black at bottom when Black to move), independent of main-board flip.
- [ ] All four tree directions work; layout switching preserves selection and all branches.
- [ ] Panning, smooth cursor-anchored wheel zoom (gentle, max 2.5×), −/+ zoom, Fit, Current, and Start work; reduced-motion makes transforms instant.
- [ ] Selecting a node does not pan the tree accidentally; dragging a node piece does not pan; double-click zooms/centers the node; plain clicks keep zoom.
- [ ] Fit uses consistent rendered bounds and does not push the tree off-screen.
- [ ] No view switch exists; toolbar groups appear in order Navigate (◀ Back, Forward ▶, Start, Current, Longest, Promote, ◀ Branch, Branch ▶, ▶ Replay), Target, Flags, Layout, with the premove bar underneath.

### D. Premove queue, Replay, branch navigation, and Openings
- [ ] Right-drag on main board and on a node board queues into the same bar (numbered arrows + chips, draft arrow while dragging); repeating the same drag deletes that entry; chip click removes; Clear empties.
- [ ] Both sides plays the queue; Vs computer alternates premoves with engine replies (including after the last premove); illegal premove stops with red failed chip, remainder kept, no bogus node; promotion picker for last-rank premoves, cancel queues nothing; queue cleared on New Game/import and never saved.
- [ ] ▶ Replay advances along the first-move-child path, restarts from Start at the end, stops on navigation/move; ◀ Branch / Branch ▶ jump between branch points with correct disabled states.
- [ ] Openings lists Najdorf, Italian, London, Caro-Kann, Queen's Gambit; each loads as a branching tree with expected counts after confirmation; Undo restores the prior tree.
- [ ] Legacy saved view preference (Card/Goal) falls back to the Tree with no view switch shown.

### E. Navigation, main line, and Promote
- [ ] Back follows the parent; Back at root does nothing; board ◀ and tree ◀ Back behave identically and land centered/zoomed.
- [ ] Forward follows the first move-child (main line), falls back to a result child, does nothing at a leaf, and never jumps to a longer branch; board ▶ and tree Forward ▶ agree.
- [ ] Longest starts at the root and reaches a deepest leaf regardless of current selection.
- [ ] Start, Current, and Fit work without corrupting or hiding the tree; Current/Start/Longest center and zoom to the card.
- [ ] Promote makes the current path the main line (child order at every fork), is disabled at root/already-main, and Forward + PGN export + Replay + MAIN LINE badges then follow the promoted line; promoting from a result node promotes its parent path.
- [ ] Move history reflects the root-to-current path; chips jump; wheel over history scrolls it sideways and page scroll resumes at the ends; current chip revealed only when out of view.

### F. Flags and target
- [ ] Flag/Unflag works; icon/highlight appears in the Tree Map.
- [ ] Direct-jump list includes flags across branches in tree order with plain labels; ◀/▶ navigate in order and wrap; from an unflagged node, next starts at first flag and previous at last; no-flags state disables stepping.
- [ ] Set/Clear Target, Go, and ◀/▶ stepping work along the ancestor path; off-path stepping rejoins via the divergence point; step buttons disable at path ends; no verbose progress readout.
- [ ] Target is marked in all views, persists through reload and JSON export/import, and clears on branch deletion, New Game, and PGN import; stale target IDs in old saves are dropped; legacy `pinnedId` saves load with the pin ignored.
- [ ] Flags persist through reload and JSON export/import.

### G. Draw, resignation, deletion, reset, and Undo/Redo
- [ ] Confirmed draw creates a terminal child without mutating its parent; confirmed resignation records the correct resigning side/winner; cancelling either changes nothing.
- [ ] Result nodes are visible, labeled End of game, and cannot receive moves; returning to a result's parent permits further exploration.
- [ ] Delete Future removes all descendants only after confirmation, preserves selected node/ancestors, and clears a deleted target; cancelling leaves the tree intact.
- [ ] New Game resets tree/target/metadata/orientation/layout only after confirmation; cancelling leaves the tree intact; appearance preferences survive.
- [ ] ↩ Undo / ↪ Redo and Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl/Cmd+Y step through moves (manual + computer), Delete Future, resign/draw, flag, target, Promote, New Game, and imports; a new action clears redo; history caps at 50.
- [ ] Navigation, zoom, flip, and theme changes are not recorded; shortcuts are ignored while typing or with a dialog open; undo/redo pause the computer and autosave the restored state.

### H. Persistence, JSON, offline, and versioning
- [ ] Autosave occurs after all meaningful persisted changes; reload restores tree, selected node, flags, target, results, PGN metadata, and supported UI state, positioned instantly with no zoom flash.
- [ ] Export JSON includes all branches and relevant metadata; import validates before replacement and asks for confirmation.
- [ ] Invalid JSON, invalid FEN, duplicate IDs, broken references, cycles, and unreachable nodes are rejected safely; failed/cancelled import leaves the current game untouched (and is undoable when it succeeds).
- [ ] Import repairs ply from tree shape and repairs a colliding/malformed ID counter; older saves without optional metadata load with safe defaults.
- [ ] Local storage failure does not break manual play.
- [ ] Service worker: fresh version on first load after an update and after reload (no stale or mixed bundle), offline repeat visits work, exactly one reload on worker takeover, none on first install.
- [ ] Version strings agree across index title, offline cache name, package.json, and README; `npm test` passes and CI runs it.

### I. PGN import and export
- [ ] A standard single-game PGN imports by file upload and by paste into a valid move tree; empty paste keeps the dialog open.
- [ ] Headers, game comment, move comments, and NAGs are preserved and displayed; summary counts pluralize correctly.
- [ ] Variations, including nested variations, become branches; SetUp/FEN roots (including Black to move) import; `0-0` castling is accepted; unsupported variants are rejected clearly.
- [ ] Multiple-game PGNs offer a chooser; a malformed game is reported by number and other games remain importable; malformed single-game PGN reports a useful error and does not destroy the current game.
- [ ] Imported positions work with navigation, playable node boards, flags, target, Promote, and engine play; branching from an imported node does not alter the imported line.
- [ ] Export PGN dialog shows the PGN with Copy/Download and Full tree / Main line / Current branch modes; Full tree writes the main line with recursive parenthesized variations, correct numbering (including black-to-move roots and after variations/comments), preserved headers/comments/NAGs, SetUp/FEN for non-standard roots, and 80-column wrapping.
- [ ] Export result precedence holds (main-line result node → checkmate → imported Result tag → stalemate/draw → `*`); variation-ending resign/draw is a comment, not a result token.
- [ ] Export → paste-import round-trips the branching structure; exporting the imported tree to JSON and reimporting preserves structure and supported metadata.

### J. Computer opponent and Both Sides mode
- [ ] Engine loads (including from `file:`) and produces legal moves; difficulty changes actual search depth; user can play as White or Black; board perspective switches independently.
- [ ] Suggestions display (arrow + notation) without automatically playing; a stale suggestion is discarded when the selected node changes.
- [ ] Engine moves enter the same branching tree (replay reuse included); navigating back and exploring an alternative preserves the original engine line; the user can manually choose the computer-side move while paused.
- [ ] Both Sides mode plays both colors at the chosen difficulty, paced ≥1.5s per move, growing the tree, and stops at mate/stalemate/draw/result.
- [ ] Pause discards in-flight/queued moves (no late move lands); navigation pauses until Resume; playing a move while Both Sides is paused takes over manually; undo/redo/import pause the computer.
- [ ] Pending searches never apply moves to the wrong branch or duplicate a move; engine loading/timeout/illegal-move failure pauses automatic play and leaves manual play and saved data usable.

### K. Dialogs, settings, small screens, and honest verification
- [ ] Dialogs pop instantly with no backdrop blur; confirmations cancel without partial changes; every visible button performs its advertised action or is disabled with an explanatory tooltip.
- [ ] Theme settings visibly affect appearance, preview/apply/reset correctly, persist separately, and never alter game history.
- [ ] Orientation banner chips and below-board turn pill match in style/color (WHITE/BLACK TO MOVE) with no overlap and no layout shift; ◀ ▶ sit beside Flip Board; engine status never shifts Pause/Resume.
- [ ] Small screens: single scrollable toolbar row, board/tree sizing, three-per-row top actions, landscape two-column layout, ≥40px touch targets, nothing unreachable.
- [ ] Large-tree behavior: pan/zoom/Fit stay smooth; trees over 150 nodes virtualize node boards near the viewport with placeholders elsewhere; Fit builds visible boards.
- [ ] The final report clearly separates static checks, automated tests, actual browser/runtime tests, and untested items (especially drag/touch feel and real-device layout).

---

## 19. Implementation order

The builder may choose the internal coding order, but the finished app must meet every required acceptance test. A practical order is:

1. Core chessboard, rules-library integration, and the node/tree data model (including replay reuse and main-line definition).
2. Branching moves, navigation (Back/Forward/Longest), move history, and terminal result children.
3. Tree Map with playable node boards, layout directions, pan/smooth zoom, and focus framing.
4. Premove queue, Replay, branch-point navigation, and Openings picker.
5. Flags, flag navigation, and target position with path stepping.
6. Autosave, JSON import/export with validation/repair, and backward compatibility.
7. General Undo/Redo snapshots across all mutating actions.
8. Appearance settings, dialogs, keyboard board access, and robust error handling.
9. PGN import (file + paste, variations, metadata) and PGN export (variations, headers, result rules) with round-trip tests.
10. Computer engine, strength controls, suggestions, Pause/Resume, manual takeover, and Both Sides spectator play.
11. Offline service worker with update handling, version sync, Node test suite, and CI.
12. Small-screen layout pass and full regression/acceptance testing.

This order is guidance, not permission to leave later features out of the finished delivery.

---

## 20. Ideas explicitly outside the required scope

These concepts may be interesting future additions, but they are **not required to satisfy this specification**:

- Online multiplayer.
- White/Black filtering of tree nodes.
- A pinned/home position separate from the target (deliberately removed; the target supersedes it).
- Further large-tree optimization only if virtualized rendering still feels sluggish in real use.
- Goal-driven exploration toward a desired board position or chess objective beyond target stepping and navigation defined here.
- Card View / Goal View re-creation (removed 2026-12-15; only if the user asks again).

Do not build these features preemptively at the expense of the required game. The user may choose to promote any idea into the required scope later.

---

## 21. Definition of done

The reconstruction is complete when:

1. The app runs as a usable browser game, not a mock-up, at the behavior level of v1.53.1.
2. Standard chess play (click, drag, keyboard, node boards) and every required history/navigation feature work.
3. The Tree Map (only view), premove queue, Replay/branch navigation, Openings, flags, target, main line/Promote, and Undo/Redo behave as specified.
4. Branches, flags, target, results, and imported lines are preserved correctly; replaying a move never duplicates a branch.
5. Save/reload, JSON export/import, and offline caching with safe updates work reliably.
6. PGN import (file and paste) creates a navigable tree from variations and multiple games deliberately, and the PGN export dialog (Copy/Download; Full tree/Main line/Current branch) writes the tree back out and round-trips.
7. A real computer engine provides adjustable-strength play as White, Black, or Both Sides, plus suggestions, without compromising manual control or branch preservation.
8. The automated test suite passes (and runs in CI), the acceptance tests have been exercised as far as the environment permits, and untested items are clearly identified.
9. The builder provides the complete runnable artifact and a concise, honest test report.

The target is a substantially equivalent game experience and behavior. Byte-for-byte identical source code is not required, but a builder must not claim equivalence if important controls, branches, navigation behavior, import/export, target/goal behavior, undo/redo, or engine features are missing.

---

## 22. Self-contained build request

If this document is pasted into a new chat, the instruction to the assistant is:

**Build Chess the Infinity according to this specification. Do not ask for the original code, repository, or prior conversation. Deliver the complete runnable application, preserve every required feature, and use reasonable documented assumptions for minor unspecified details. After implementation, test what you can, state honestly what you could not test, and provide a focused manual acceptance checklist.**
