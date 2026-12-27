# Chess the Infinity
## Maintenance Document v1.9.0

- **Document version:** 1.9.0
- **Current accepted local application:** 1.52.5
- **Current candidate application:** 1.52.5 in `index.html` (Tree-only app; premove queue, Openings picker, Replay/branch navigation, pawn+infinity favicon/header mark). GitHub Pages serves the current build; the kieramoon.com copy is intentionally older (v1.34.5) and unsynced.
- **Prior baseline:** 1.32.0, recoverable from commit `a4929e6`.
- **Current implementation filename:** `index.html`
- **Current source:** [index.html](./index.html)
- **Purpose:** This document records the current standalone repository implementation, confirmed behavior, intended future features, acceptance tests, and development workflow. It is the operational maintenance reference for this repository.



## 1. Product Goal

Chess the Infinity is a browser-based chess application that treats each position after a move as a node in a persistent, branching game tree. Users can play standard chess, navigate history, branch from earlier positions without overwriting other lines, and inspect alternate continuations.

The defining feature is the freedom to explore alternate move histories while preserving the original line.

### Original inspiration

**5D Chess With Multiverse Time Travel** was a major creative inspiration for Chess the Infinity, particularly its exploration of multiple chess timelines and positions. Chess the Infinity adapts this inspiration into a branching history of standard chess positions and legal moves; the inspiration does not imply adoption of the other game's multidimensional movement rules. Chesstrie and Chesstree.net were discovered later as examples of independently similar ideas, not as sources of inspiration or design for Chess the Infinity (see section 9).

## 2. Working Baseline and Implementation Facts

### 2.1 Current code

- The browser interface lives in `index.html`. Pure tree identity/import/FEN helpers live in `tree-utils.js`; PGN conversion, the offline worker, and the pinned third-party scripts are sibling files and assets.
- The Tree is the only view (Card View and Goal View were removed 2026-12-15; their keepers — premove queue, Replay, branch-point buttons — live in the Tree). Every node is a playable board facing the side to move, with a gold last-move arrow; main-line nodes carry a MAIN LINE badge in the top-right corner and the move label stays centered.
- Node flagging is implemented: each node can be flagged/unflagged, with tree-order flag navigation and a direct-jump flag list.
- Uses the bundled `vendor/chess.js` 0.10.3 for chess rules and position validation.
- On narrow or short viewports, the board and tree stack vertically and the page scrolls. The board stays square and the tree has dedicated zoom buttons in the stacked layout.
- The app opens directly from the project folder. On a secure host, `offline.js` caches the app and its scripts after the first successful online load.
- Lozza 11.0 runs in a dedicated Blob worker. Easy, Medium, and Hard set different search depths. The engine may also stop at its time limit. The color selector names the side controlled by the computer. Automatic moves wait at least 700 ms and mark the source and destination until the user moves or leaves that position. The computer can also suggest a move. Navigating to a different position pauses automatic play and invalidates pending results.
- PGN Parser 1.4.19 reads local game files. A multi-game file offers a picker, and the selected game replaces the tree only after a legal replay and confirmation. Nested variations become branches. The import stores supported headers, results, comments, and numeric annotations. Advanced clock and drawing annotations may be omitted.
- Tree, board, dialogs, appearance controls, and persistence logic live in the HTML file. Replaying the same legal move from the same parent selects the existing child (promotion piece included in move identity) instead of duplicating that branch; result children are never treated as move continuations.
- The main board is keyboard-operable: one roving Tab stop, arrow-key movement that follows visual orientation, Enter/Space activation, Escape to clear selection, accessible square labels, and focus restoration across board rerenders.
- Mini-board/status rendering caches FEN-derived position data (not themed DOM) in a bounded cache, avoiding a new Chess object for every node on every render.
- Node regression tests live in `tests/` and run in GitHub Actions via `.github/workflows/test.yml`; run them locally with `npm test`.
- Game state is autosaved in browser `localStorage`; appearance settings use a separate local-storage key.
- JSON export downloads a complete Chess the Infinity tree. JSON import validates the tree and asks before replacing the current game.
- Published through GitHub Pages. GitHub Pages serves the static frontend; it does not provide multiplayer server state by itself.

### 2.2 Actual node model

The inspected `makeNode()` function creates nodes with this shape (optional `flagged` state was added in v1.32.0):

```js
{
  id,
  parentId,
  move: move || null,
  fen,
  ply,
  children: [],
  createdAt: Date.now(),
  result: null,
  flagged: false // v1.32.0; optional when reading older saves
}
```

- `id`: unique string ID.
- `parentId`: parent node ID, or `null` for the root.
- `move`: move metadata, or `null` for the starting position.
- `fen`: chess position stored as Forsyth–Edwards Notation.
- `ply`: half-move depth.
- `children`: IDs of direct continuation nodes.
- `createdAt`: creation timestamp.
- `result`: normalized end/result metadata, where applicable.
- `flagged`: optional boolean bookmark state added in v1.32.0; older saves without it are interpreted as unflagged.

The tree is stored as a node lookup object. The parent and children references represent the same relationships in both directions. New features must keep those relationships consistent.

### 2.3 Actual game-save envelope

The inspected `exportData()` function exports:

```js
{
  format: "ChessTheInfinity",
  version: 1,
  exportedAt,
  rootId,
  currentId,
  nextId,
  flipped,
  autoFlip,
  treeDirection,
  nodes: Object.values(nodes),
  pgn   // optional PGN game headers and game comment
}
```

Imported move nodes can also contain optional `pgn` comments and numeric annotations.

The validator checks the format identifier, node IDs and FENs, root and current positions, parent/child consistency, cycles, and reachability from the root. It repairs a malformed/colliding `nextId` so future `n<number>` IDs cannot overwrite imported nodes, and derives ply from tree shape (move child = parent + 1; result child = parent ply). Import currently replaces the active game tree after explicit confirmation.

**Compatibility rule:** add optional fields with safe defaults where possible. Do not silently change the meaning of existing fields or break old JSON files. If the save schema must change incompatibly, introduce an explicit migration/version strategy and test older exports.

### 2.4 Current tree and navigation behavior found in source

- A tree panel renders playable node boards and connecting lines; node styling distinguishes the side to move and the current node. One consistent red CHECK/CHECKMATE status badge (amber stalemate, gray draw) is used in the banner, below the board, and on nodes.
- Selecting a node navigates to that stored position. Tree panning, smooth cursor-anchored wheel zoom, Fit, Current, and four layout directions exist; initial positioning is instant (no reload zoom flash).
- Back moves to the parent. Forward follows the main line (first move-child). Longest, Start, Current, Promote to Main Line, ◀ Branch / Branch ▶ (jump between branch points), and ▶ Replay (watch a line play out) are in the Navigate group.
- Target progression: Set/Clear Target, Go, and ◀/▶ stepping along the target ancestor path (off-path steps rejoin via the divergence point). No target emoji; no progress readout.
- Premove queue: right-drag on the main board or any node board queues a move (numbered purple arrows + chips in the bar under the toolbar); repeating the same right-drag deletes that arrow/entry; promotion uses the normal piece picker; modes are Both sides and Vs computer; an illegal premove stops playback and highlights the failed chip. Shift+right-drag draws annotation arrows instead (repeat deletes; left-click clears).
- Openings picker loads known variations as branching trees (Sicilian Najdorf, Italian Game, London System, Caro-Kann, Queen's Gambit) through the PGN import pipeline; Undo restores the prior tree.
- General Undo/Redo covers mutating actions (moves, Delete Future, resign/draw, flag, target, Promote, New Game, imports, Openings load); navigation/zoom/flip/theme are not recorded.
- Computer modes: Manual, plays White, plays Black, plays Both Sides (spectator, paced ≥1.5s/move, Pause discards in-flight moves, navigation pauses, manual takeover while paused).
- PGN import by file or paste (variations become branches); Export PGN dialog with Copy/Download and Full tree / Main line / Current branch modes. JSON import/export kept (preserves flags, target, current node, flip/layout).
- Pawn+infinity favicon (`favicon.svg`, also cached offline) and the same mark beside the header title. README embeds a demo MP4 of the actual app.
- Shared themed dialogs (no native alert/confirm/prompt), dialogs pop instantly with no backdrop blur; appearance settings separate from the game save.

## 3. Verified Status and Confidence

The user explicitly tested the original v1.30.0 baseline in the browser and reported that it works. The GitHub Pages deployment also became available after deployment delay, and the user confirmed it opened successfully.

User-confirmed behavior from the project's history includes:
- Tree-side Back and Forward navigation works.
- Draw can create a separate branch and the user can return to an earlier position to explore another line.
- Game reload/save, JSON import, and JSON export work.
- The orientation banner updates when flipping the board.
- The v1.30.0 dialog and promotion changes were browser-tested by the user and reported working.
- The user tested node flagging in v1.32.0 and reported that it “works pretty well.” This confirms initial functional acceptance, but not exhaustive testing of persistence, wraparound, branch deletion, or responsive-layout edge cases.

This is user-reported verification, not an automated exhaustive test suite. Do not claim every historical feature or edge case has been retested in the latest build. Keep regression testing for existing behavior.

Candidate v1.33.0 was exercised in headless Chrome with a disposable profile, using local files and a loopback host. The checks passed at 320 × 568, 390 × 844, 844 × 390, and 1366 × 820. They covered touch input at 320 px, automatic computer replies, hints, cancellation when navigating, nested PGN variations, malformed-file recovery, custom starting FEN, promotion, castling, metadata persistence, and the existing JSON fixture. Hosted offline reload and hints passed with networking disabled in the test browser. A physical phone and the public deployment were not tested for this candidate.

Candidate v1.33.1 passed the same headless Chrome checks. Added checks covered both computer colors, the minimum move delay, the two highlighted squares, the move announcement, and board flipping.

Candidate v1.33.2 passed the same headless Chrome checks. Added checks covered the selected-square treatment, legal-move dots, capture rings, suggestion arrow geometry after flipping, and clearing the arrow when the position changes. The board cues were also visually inspected at a 390 px viewport.

Candidate v1.33.3 additionally passed desktop Chrome checks for right-drag previews, placing and toggling multiple arrows, canceling a drag outside the board, board flipping, engine hints, and left-click clearing. The arrows are temporary annotations for the displayed position.

Candidate v1.33.4 passed the Chrome checks and added coverage for drawing order, renumbering after removal, and keeping the numbers upright when the board flips. The numbered arrows were also reviewed in a desktop browser screenshot.

Candidate v1.34.0 passed the Chrome regression checks. Card View checks covered row order, branch labels, one card per position, nested alternate selection, board orientation, move highlights, independent scrolling at 320 px, recentering, and switching back to Tree Map View.

Candidate v1.34.1 passed the same Chrome checks, including a check that the Current line stops at its first card when scrolled left at 320 px.

Candidate v1.34.2 passed the Chrome checks, including verifying that suggestion text appears beside the button at desktop width and below it at 390 px and 320 px.

Candidate v1.34.3 passed the Chrome checks, including middle-button panning from a Tree Map node or background, primary-button panning, and Card View isolation.

Candidate v1.35.2 adds duplicate-continuation reuse, collision-proof imported `nextId`, ply normalization, keyboard board access, bounded FEN-position caching, committed Node regression tests, and GitHub Actions CI. In this maintenance session, `npm test` passed 8 Node tests and `node --check` passed for `tree-utils.js`, `pgn-import.js`, and `offline.js`. A jsdom DOM harness also passed duplicate-move reuse, sibling branching, keyboard selection/navigation/move, and autosave checks against the locally served candidate. That is not a real-browser run, so browser acceptance remains outstanding; do not treat the Node/jsdom tests as full runtime verification.

## 4. Development Rules

1. Preserve the last verified application implementation. Never overwrite the only known-working code baseline during a risky change.
2. Inspect the current code and this maintenance document before designing a feature.
3. Clarify ambiguous behavior before implementation; do not silently decide product behavior for the user.
4. Refine the design until it is precise enough to implement, including edge cases, state changes, persistence, and acceptance tests.
5. Make targeted changes. Avoid unrelated redesigns or broad rewrites.
6. Use SemVer for application releases: MAJOR.MINOR.PATCH.
7. Keep document SemVer independent from application-code SemVer.
8. Keep one canonical file per living project document. Update the existing file in place instead of creating a new filename for every document version. Put the document's current SemVer in its heading/metadata; Git history preserves earlier revisions.
9. Apply this convention to the maintenance document, milestone/specification, README, and other living project documents. Use stable descriptive filenames without version suffixes (for example, `ChessTheInfinity-Maintenance.md`).
10. Do not confuse document replacement with risky code replacement: application candidates must still have distinct recoverable versions, and the last accepted code baseline must remain recoverable.
11. Do not create extra archived document copies unless the user explicitly asks for them or a separate published snapshot is genuinely required. Git commits are the normal document history.
12. Never label source-only checks as browser testing. After implementation, inspect the new source, run feasible static checks, then test the actual deployed/local app when possible. Ask the user to verify browser-only behavior when the assistant cannot directly test it.
13. If a regression occurs, use the last working code plus the current maintenance document and the failed candidate to diagnose and correct the implementation. Retest until it passes.
14. Update this document only after the new implementation is checked; record what is implemented, what is actually tested, and what remains unresolved.
15. Keep the **Current Status** section at the very bottom of this document in future revisions.

## 5. Documentation File and Version Convention

Project documents are living files, not a collection of separately named releases. Keep one current file for each document and update it in place. Increment the document's own SemVer in its heading or metadata whenever its content changes meaningfully. Git commit history is the revision archive and provides recovery/diff/blame; do not create `...-v1.4.3.md`, `...-v1.4.4.md`, and similar siblings for routine edits.

This convention does not remove version identity: the current document still states its version, and commits show exactly when its contents changed. It also does not apply to application-code candidates, which must retain distinct recoverable versions until accepted. A milestone document is updated in place for routine corrections; create a separately named milestone snapshot only when the user explicitly establishes a new milestone that needs to coexist with the previous one.

## 6. Development State Machine

This application uses the shared workflow defined in [Development State Machine Workflow v1.2.0](./Development-State-Machine-Workflow-v1.2.0.md).

### States

- **S0: Idea / request** - record the goal and ask necessary clarifying questions.
- **S1: Initial design** - create a feature design describing behavior and constraints.
- **S2: Design refinement** - resolve ambiguities, dependencies, edge cases, risks, and acceptance tests.
- **S3: Ready to implement** - user intent is clear and the design is specific enough to build.
- **S4: Implementation** - create a new candidate code version from the maintenance document and working baseline.
- **S5: Source inspection** - inspect changes and run static checks.
- **S6: Runtime/browser testing** - exercise the acceptance tests and regression checks.
- **S7: Decision gate** - if any required test fails, transition to S8; if tests pass and behavior is accepted, transition to S9.
- **S8: Repair** - combine the current maintenance document, last known-working code, and failed candidate to correct the candidate. Return to S5 and retest.
- **S9: Maintenance update** - record actual implementation and verification status; version the maintenance document independently.
- **S10: Feature accepted / next request** - repeat from S0/S1 for the next requested feature.
- **S11: Master milestone** - when the user says the app is complete to the desired scope, produce a master document from the latest maintenance document and verified code. Test whether a fresh LLM session can reproduce a sufficiently similar app from the master document. The result informs the next iteration; it is not a requirement for byte-identical output.

### State transition rule

`request → design → refine → ready → implement → inspect → test → (fail: repair → inspect → test) or (pass: update maintenance) → next feature`

At every repair loop, keep the last known-working code recoverable. A candidate does not become the working baseline merely because it was generated or committed.

## 7. Requested Future Features and Difficulty

Difficulty is a planning estimate relative to the app. Scale: 1 easy, 2 manageable, 3 moderate, 4 hard, 5 very hard.

| Feature | Estimated difficulty | Main work and risks |
|---|---:|---|
| Viewport virtualization | 3–4/5 | Shipped v1.53.0 (>150 nodes, IntersectionObserver + placeholders). Before it, large trees rendered every node board: full re-render measured ~0.23s / 0.51s / 1.0s at 100 / 300 / 600 nodes (~1.7ms/node, jsdom). Render mini-boards only for visible/nearby nodes while keeping pan/zoom/Fit transform-only and node play/drag/premove behavior identical. |

Shipped since the earlier queue was written: playable node boards, target progression, computer-vs-computer, PGN export dialog + modes, general Undo/Redo, Promote to Main Line, premove queue, Replay, branch-point navigation, Openings picker, consistent status badges, favicon/header mark. Card View and Goal View shipped, were experimented with, and were removed 2026-12-15 (historical only; do not re-add without the user asking). White/Black node filtering and online multiplayer were dropped by the user 2026-12-15.

### Relative comparison with the other app concepts

- **Chess the Infinity:** moderate overall complexity. Standard chess rules are delegated to chess.js; the custom difficulty lies in branching history, navigation, and persistence.
- **DVA writing workspace:** high complexity. Many interacting workspace behaviors, panel layout, persistent writing state, file workflows, and future AI-provider integrations create cross-cutting dependencies.
- **Soundthing DAW:** very high complexity. Real-time audio, timing, looping, slicing, and effects must work together with low latency, alongside a flexible editing canvas.

These are qualitative comparisons based on the described designs, not a full source audit of DVA or Soundthing.

## 8. Proposed Work Order

1. Further large-tree optimization only if virtualized rendering still feels sluggish in real use.
2. Otherwise the queue is empty; new work starts from user direction. "Finished" means finished to the scope the user chooses.

## 9. Acceptance Tests for Future Changes

For every feature:
- Confirm the requested behavior with the user before coding if any key behavior is ambiguous.
- Check that the existing game initializes and legal chess moves still work.
- Check branch creation and navigation do not overwrite sibling branches.
- Check save/reload and JSON export/import preserve all relevant new metadata.
- Check the current node, root, parent, children, and FEN remain consistent.
- Test error, cancellation, and invalid-input paths.
- Test responsive UI if the feature adds controls or changes layout.
- Record tests as **source checked**, **runtime tested**, or **user-confirmed**. These are different confidence levels.

Additional feature-specific acceptance tests:

### Playable chessboard nodes in Tree View (implemented candidate v1.37.0)

**Goal:** Make the tree itself a playable chess canvas. Use the Muse demonstration as the visual reference, with recognizable graphical chess pieces rather than letter tokens. Direct board interaction should allow playing from an earlier position without a separate branching action.

- Render a full 8×8 board from each node's stored FEN, using the application's existing piece renderer/theme where practical. Keep move notation or Start below the board, subtle rounded node frames, visible connecting lines, and a distinguishable selected-node glow. Preserve flags and terminal-result indicators.
- Allow click/tap and drag-and-drop moves directly within any nonterminal board node, including earlier positions and alternate branches. In manual play, either side can be played according to the position's side to move.
- Validate from the source node's position using the existing chess.js rules and shared move/branch pipeline; preserve the original node. A new legal continuation creates a child; replaying the same move from the same parent selects the existing child (including promotion identity). Illegal/canceled moves do not create nodes. Preserve all other branches.
- Synchronize active node, main board, history, persistence and engine state. Follow the newly active node at the current zoom. Keep the main board available; any later layout changes are separate decisions.
- Keep canvas panning/zoom distinct from piece dragging and selection. Preserve accessible touch/click interaction; at small zoom levels, refine how board play remains usable without accidental gestures. Preserve terminal-position behavior, promotion, orientation, and existing engine navigation/cancellation rules.
- Explore node board size, spacing, rounded borders, selected-node emphasis, connector curvature and optional dotted canvas through shared theme properties or a reversible preview. Reuse existing visual conventions and avoid forcing the Muse look on every theme.

**Related projects (independently similar ideas):** [Chesstrie](https://www.chesstrie.com/) and [Chesstree.net](https://www.chesstree.net/about.php) were discovered later and share some ideas around board-based move entry and exploring continuations. They are listed for comparison only, not as prior art used to develop Chess the Infinity or as design influences. Neither is asserted to implement the exact direct-play-on-every-node interaction. See section 1 for the original inspiration: 5D Chess With Multiverse Time Travel.

**Acceptance checks (future implementation):**
- Every visible board node renders the correct position with graphical pieces and clear move labels.
- Play a legal move directly from the root, then return and play a different move; both child branches survive. Replay an existing continuation and verify no duplicate is created.
- Verify moves from non-current nodes, both sides in manual mode, promotion, castling, en passant, invalid/canceled drops, and terminal nodes.
- Verify synchronized main board, history, flags, autosave and JSON round-trip; no changes to the saved tree schema are required by this proposal.
- Verify pan/zoom, auto-follow, orientation, touch/keyboard usability and performance on representative larger trees. Refine density and interaction thresholds before implementation.
- Status: implemented in candidate v1.37.0. Tree nodes render full 8×8 boards (184px in 204×268 nodes as of the v1.37.1 candidate, up from 128px; graphical glyphs, orientation faces the side to move as of v1.37.2 (black-to-move nodes show black at the bottom), last-move highlight, flag/result indicators preserved (pin indicator removed in v1.38.1)) with enlarged node spacing for all four layouts. Click/tap select-and-move and pointer drag both play directly on any nonterminal node board; selecting/playing first makes that node current without recentering (pausing the computer like other navigation), then routes through the shared attemptMove/commitMove pipeline, so replay reuses the existing child, promotion uses the existing dialog, and illegal/canceled moves create nothing. Terminal/result nodes are not playable. Node boards add no tab stops; the node itself stays focusable (Enter/Space selects it) and main-board keyboard play remains the accessible move path. Verification: Node tests plus a jsdom DOM harness (boards render, click-move, replay reuse, branching, non-current play, illegal move creates nothing, main board sync). Real-browser, touch, drag feel, and large-tree performance (64 DOM cells per node, no virtualization) remain unverified.

### Premove queue, Replay, and branch navigation (current)

- Right-drag on the main board and on a node board each queue into the same bar; numbered purple arrows show on the main board and current node, with a draft arrow while dragging.
- Repeating the same right-drag deletes that arrow/queue entry instead of duplicating it. Chips can be clicked to remove an entry; Clear empties the queue.
- Both sides plays the queue through the shared move pipeline; Vs computer alternates premoves with engine replies. An illegal premove stops, highlights the failed chip, keeps the remainder, and creates no node. Promotion premoves use the normal Q/R/B/N picker; cancelling queues nothing.
- Shift+right-drag still draws annotation arrows (repeat deletes, left-click clears); plain right-drag never creates annotations.
- ▶ Replay advances along the first-move-child path (result child at the end), restarts from Start at the end, and stops on navigation/move. ◀ Branch / Branch ▶ jump to the previous/next branch point with correct disabled states.

### Openings picker (current)

- Openings lists Sicilian Najdorf, Italian Game, London System, Caro-Kann, and Queen's Gambit; each loads as a playable branching tree via the PGN pipeline after confirmation, and Undo restores the prior tree.
- Preset PGN variations must immediately follow the move they replace; verify each preset imports with expected position/variation counts.

### Status badges and branding (current)

- CHECK/CHECKMATE use one identical red badge in the banner, below the board, and on tree nodes; stalemate amber, draw gray; turn pills stay plain WHITE/BLACK TO MOVE.
- Tab favicon and header mark are the pawn+infinity `favicon.svg`; node move labels stay centered with MAIN LINE badge top-right; gold last-move arrow on every node board.

### Node flags (implemented in v1.32.0)
- The user can flag and unflag the currently selected node.
- Flagged nodes show a flag icon and distinct highlight in the Tree.
- The flag list includes flagged nodes across all branches in tree traversal order and allows direct navigation.
- Previous Flag and Next Flag follow the same tree order and wrap at either end. If the current node is not flagged, Next starts at the first flag and Previous starts at the last flag.
- Flag state is optional node metadata, does not change chess position or branch relationships, and defaults to unflagged for older JSON saves.
- Flags are carried through save/reload and JSON export/import. The user reports v1.32.0 works pretty well; exhaustive edge-case testing remains outstanding.

### Removed views (historical)

- Card View and Goal View were removed 2026-12-15. There is no view switch; a saved legacy view preference falls back to the Tree. Do not add Card/Goal requirements back without the user asking.

### PGN import
- A basic legal game imports to a valid chain of nodes.
- Headers and game result are preserved when supported by the design.
- Variations are either represented as branches or explicitly reported as unsupported; never silently misrepresent them.
- Invalid PGN fails with a useful message and does not destroy the current game.
- Import confirmation and cancellation preserve the current tree when canceled.
- Exporting the resulting JSON and reimporting it preserves the generated tree.

### Target position / progression
- The target node is clearly visible or identifiable.
- Back/forward progression follows the target's ancestor path, with defined behavior for branches and jumps.
- Deleted or unreachable targets are handled safely.
- Existing navigation controls retain their documented behavior.
- Status: implemented v1.38.0, current form: Set/Clear Target (no emoji), Go, ◀/▶ stepping along the target ancestor path (off-path steps rejoin via the divergence point), no progress readout, target marked on its node; optional `targetId` persists in autosave/JSON format v1, dropped when stale, cleared on branch deletion/New Game/PGN import.

### Computer opponent
- Engine loading failures are reported without breaking manual play.
- The engine makes legal moves only and uses the intended side.
- Users can still explore branches and manually alter the computer's prior choice as supported by the existing app design.
- UI remains responsive while the engine thinks.

### Computer vs. computer
- Offer an optional Both Sides / Computer vs. Computer mode alongside the existing manual and single-computer modes; default behavior remains unchanged.
- Reuse the bundled engine for alternating turns, with one active search at a time. Consider independent White/Black difficulty settings and an adjustable delay between moves; do not require two simultaneous engine instances.
- Each legal engine move is recorded through the existing move/branch path and follows the current-position camera. Existing branches remain intact.
- Provide pause/resume and manual takeover; jumping to another node pauses automatic play until explicitly resumed. Stop on terminal positions and discard stale engine results after navigation, reset, or mode changes.
- Acceptance: start from the initial or a selected nonterminal position, observe alternating legal White/Black moves, pause without an extra late move, resume, change to manual or single-computer play, verify branching and saved game behavior, and verify automatic play stops at game end. Confirm the current modes still work.
- Status: implemented in candidate v1.39.0 (local, not yet merged/deployed). **Computer plays Both Sides** joins Manual/White/Black in the existing select (`computerColor === "both"`); the pure `computerControlsTurn` helper in `tree-utils.js` decides engine turns for all modes, so spectator moves flow through the same `requestEngineMove`/`commitMove` path — creating or reusing tree children, preserving branches, following the camera, and autosaving exactly like other moves. One shared difficulty (the existing Easy/Medium/Hard select) applies to both sides; independent per-side difficulty and adjustable delay were not added. Moves are paced to at least 1.5s apart (search time counts toward the delay; single-computer keeps 700ms). A **Pause Computer** button appears whenever the computer is active (both modes); pausing, navigating to another node, opening a dialog, importing, or switching mode discards any in-flight search and any move still waiting out its pacing delay, so no stray engine move lands afterwards. Jumping to another node pauses until **Resume Computer** is pressed (same as single-computer). Manual takeover: switch to Manual play, or pause and play a move yourself — a manual move in Both Sides mode switches the mode back to Manual. Play stops at checkmate/stalemate/draw/result nodes (status shows "Game over"). The mode is not persisted (same as the existing computer modes), so save format v1 is unchanged and old saves load as before. Verification so far: Node tests (mode-decision helper + repository checks) and a jsdom DOM harness with a stubbed engine worker (mode switching, alternating moves creating tree nodes, pause with no late move, resume, navigation pause, manual takeover, terminal stop); real-browser acceptance on the deployed build is still required after merge.

## 10. Master Document Milestones

- Master 2.0 froze v1.43.1 (2026-12-15). **Master 3.0** in `ChessTheInfinity-Milestone.md` supersedes it, freezing **v1.53.1**: Tree-only app with premove queue, Openings, Replay/branch navigation, status badges, export modes, and favicon/header mark. Card/Goal appear there only as removed/historical.
- Optional next step carried over: test the master document in a fresh LLM session and compare the recreation.

## Local and live-site commands

Run these from the repository root in Git Bash.

```bash
# Check local branch and working-tree changes
git status --short --branch

# Run the regression suite before publishing
npm test

# Check recent CI test runs and GitHub Pages deployments
gh run list --repo KRMRGold/Chess-The-Infinity --limit 6

# Follow a specific run from the list until it finishes
gh run watch <run-id> --repo KRMRGold/Chess-The-Infinity

# Check whether the published GitHub Pages site responds
curl -fsSI https://krmrgold.github.io/Chess-The-Infinity/

# Publish already-committed changes on main; this triggers GitHub Pages deployment
git push origin main
```

There is no separate build or deploy command for this project. GitHub Pages automatically builds and publishes from the repository when changes are pushed to `main`. Use `gh run list` to inspect both the test workflow and the Pages deployment; use `gh run watch` with the Pages run ID to wait for publication. The HTTP check confirms that the site responds, not that every app interaction works.

These commands update the GitHub Pages copy only. The `kieramoon.com` copy is intentionally older and must not be synchronized unless explicitly requested.

## Current Status

- **Latest change:** v1.53.1: service-worker malformed-URL fix (appUrl) + favicon in offline list, regression test. Previously v1.53.0: viewport virtualization + inlined favicon data URI. Previously v1.52.5: header brand uses favicon mark. Previously v1.52.4 candidate: pawn+infinity favicon (favicon.svg). Previously v1.52.3 candidate: repeating a premove right-drag deletes that arrow/queue entry. Previously v1.52.2 candidate: centered node move label, MAIN LINE badge top-right.
- **Application:** v1.56.4 in `index.html`; the latest GitHub Pages deployment for commit `18bb6bf787a99f81abc9678a773b10b643457735` completed successfully. Tree is the only view; Card View and Goal View removed 2026-12-15.
- **Tests:** `npm test` 21/21; the latest push-triggered CI run completed successfully for commit `18bb6bf787a99f81abc9678a773b10b643457735` (`.github/workflows/test.yml`).
- **Performance:** full re-render ~0.23s / 0.51s / 1.0s at 100 / 300 / 600 nodes; pan/zoom/Fit transform-only. Viewport virtualization shipped v1.53.0 for trees over 150 nodes.
- **Deployment:** GitHub Pages serves the current build from `main`. The `kieramoon.com` copy is intentionally older (v1.34.5) and unsynced; do not sync it unasked. README embeds a demo MP4 of the actual app.
- **Save model:** `ChessTheInfinity` JSON format v1; optional `flagged`/`targetId` fields; legacy `pinnedId` ignored. JSON import/export kept alongside PGN.
- **Current feature queue:** viewport virtualization (when wanted). White/Black filtering and multiplayer dropped by the user 2026-12-15.
- **Application source:** `index.html`, `tree-utils.js`, `pgn-import.js`, `offline.js`, `favicon.svg`, and bundled `vendor/` scripts. Regression tests in `tests/`.


## 11. Deferred UI ideas (2026-12-27)

These are requested follow-up ideas, not claims about current implementation and not yet approved implementation details.

### Evaluation bar
- Add a compact White/Black evaluation bar immediately to the left of the main chessboard, visually similar in purpose to the evaluation bar in Chess.com.
- Determine how it should represent the current position's evaluation and how it should behave when the board orientation changes before implementation.
- Keep it visually secondary to the board and avoid reducing the usable board area unnecessarily.

### Turn-based board orientation
- Alternate the main board's orientation according to whose turn it is: White's perspective for White's turn and Black's perspective for Black's turn.
- Keep the orientation synchronized with the actual current position/side to move, including navigation between nodes and branches.
- Use a simple directional arrow to indicate which side is currently at the top. The arrow must remain correct when the board flips.
- Do not add redundant explanatory text such as a persistent "White to move" label at the bottom; the directional indicator should communicate orientation.
- Treat board orientation as a presentation choice only: it must not alter chess position, move legality, node relationships, or saved game data.

Status: requested / deferred; implementation and runtime behavior unverified.
