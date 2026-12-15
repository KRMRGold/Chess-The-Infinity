# Chess the Infinity
## Maintenance Document v1.8.0

- **Document version:** 1.7.0
- **Current accepted local application:** 1.34.3
- **Current candidate application:** 1.40.0 in `index.html` (smooth animated scroll zoom, regrouped tree toolbar; drag ghost/stress results merged in v1.39.2)
- **Prior baseline:** 1.32.0, recoverable from commit `a4929e6`.
- **Current implementation filename:** `index.html`
- **Current source:** [index.html](./index.html)
- **Purpose:** This document records the current standalone repository implementation, confirmed behavior, intended future features, acceptance tests, and development workflow. It is the operational maintenance reference for this repository.



## 1. Product Goal

Chess the Infinity is a browser-based chess application that treats each position after a move as a node in a persistent, branching game tree. Users can play standard chess, navigate history, branch from earlier positions without overwriting other lines, and inspect alternate continuations.

The defining feature is the freedom to explore alternate move histories while preserving the original line.

### Original inspiration and prior art

**5D Chess With Multiverse Time Travel** was a major creative inspiration for Chess the Infinity, particularly its exploration of multiple chess timelines and positions. Chess the Infinity adapts this inspiration into a branching history of standard chess positions and legal moves; the inspiration does not imply adoption of the other game's multidimensional movement rules. Chesstrie and Chesstree.net were identified later as interaction references for board-based move entry, not as original sources of the application's design (see section 9).

## 2. Working Baseline and Implementation Facts

### 2.1 Current code

- The browser interface lives in `index.html`. Pure tree identity/import/FEN helpers live in `tree-utils.js`; PGN conversion, the offline worker, and the pinned third-party scripts are sibling files and assets.
- Card View puts the selected line first and centers the current position where space permits. The left edge starts at the first card. Alternate lines appear below, closest forks first, with the move at each fork shown in the heading. Each position appears once. The mini-boards mark the move and follow the main board orientation.
- Node flagging is implemented: each node can be flagged/unflagged, with tree-order flag navigation and a direct-jump flag list.
- Uses the bundled `vendor/chess.js` 0.10.3 for chess rules and position validation.
- On narrow or short viewports, the board and tree stack vertically and the page scrolls. The board stays square and the tree has dedicated zoom buttons in the stacked layout.
- The app opens directly from the project folder. On a secure host, `offline.js` caches the app and its scripts after the first successful online load.
- Lozza 11.0 runs in a dedicated Blob worker. Easy, Medium, and Hard set different search depths. The engine may also stop at its time limit. The color selector names the side controlled by the computer. Automatic moves wait at least 700 ms and mark the source and destination until the user moves or leaves that position. The computer can also suggest a move. Navigating to a different position pauses automatic play and invalidates pending results.
- PGN Parser 1.4.19 reads local game files. A multi-game file offers a picker, and the selected game replaces the tree only after a legal replay and confirmation. Nested variations become branches. The import stores supported headers, results, comments, and numeric annotations. Advanced clock and drawing annotations may be omitted.
- Tree, board, dialogs, appearance controls, and persistence logic live in the HTML file. Replaying the same legal move from the same parent selects the existing child (promotion piece included in move identity) instead of duplicating that branch; result children are never treated as move continuations.
- The main board is keyboard-operable: one roving Tab stop, arrow-key movement that follows visual orientation, Enter/Space activation, Escape to clear selection, accessible square labels, and focus restoration across board rerenders.
- Mini-board/status rendering caches FEN-derived position data (not themed DOM) in a bounded cache, avoiding a new Chess object for every node/card on every render.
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

- A tree panel renders nodes and connecting lines.
- Node styling distinguishes the side to move; selected nodes receive strong visual emphasis.
- Selecting a node navigates to that stored position.
- Tree panning, mouse-wheel zoom, Fit Tree, Current Position, and multiple tree directions exist.
- Back moves to the parent. Forward chooses a child using the deepest-continuation behavior. Longest Path is a separate root-to-leaf navigation action.
- Tree-side Back and Forward buttons are present.
- Existing controls include New Game, Delete Future, JSON Import/Export, board flip and Auto Flip, move history, and appearance settings.
- The board uses chess.js to validate and apply legal moves.
- The separate JSON and PGN actions both validate before replacing the current tree.
- The code includes shared themed dialogs for alerts, confirmations, and text prompts, plus a custom four-piece promotion chooser.
- No browser-native `alert()`, `confirm()`, or `prompt()` calls remain in the inspected source.
- Appearance settings are separate from the game-tree save. Color presets must not be reintroduced into the user-facing appearance workflow.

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
| Playable chessboard nodes in Tree View | 3–4/5 | Render full graphical chess pieces inside each position node; allow direct legal moves from any nonterminal node, preserving existing branches, navigation, and shared game state. See the proposed design and acceptance checks in section 9. |
| Goal view: branch starts and flagged nodes | 2–3/5 | Add a focused view/filter that shows only branch-start nodes and flagged nodes, to help the user review important alternatives for a goal. A node that is both a branch start and flagged should not appear as a confusing duplicate. Selecting a result must select the actual node and update the playable board. Define whether the view combines both categories by default and how it handles the root/current node. |
| Last-known target position and progression toward it | 3–4/5 | Implemented in candidate v1.38.0: 🎯 Set/Clear Target, Go to Target, ◀ Toward Start / Toward Target ▶ stepping along the target ancestor path (off-path steps first return to the divergence point), progress readout, target marked in Tree/Card/Goal, optional `targetId` persisted in format v1 and dropped when stale/deleted. |
| Computer vs. computer (spectator play) | 2–3/5 | Implemented in candidate v1.39.0: **Computer plays Both Sides** in the existing mode select; the bundled engine alternates sides at the selected difficulty (one shared difficulty, not independent per side), moves are paced, pause/resume and manual takeover are supported, the branching tree/camera tracking are retained, and play stops at terminal positions. No online multiplayer service is needed. |

### Relative comparison with the other app concepts

- **Chess the Infinity:** moderate overall complexity. Standard chess rules are delegated to chess.js; the custom difficulty lies in branching history, navigation, and persistence.
- **DVA writing workspace:** high complexity. Many interacting workspace behaviors, panel layout, persistent writing state, file workflows, and future AI-provider integrations create cross-cutting dependencies.
- **Soundthing DAW:** very high complexity. Real-time audio, timing, looping, slicing, and effects must work together with low latency, alongside a flexible editing canvas.

These are qualitative comparisons based on the described designs, not a full source audit of DVA or Soundthing.

## 8. Proposed Work Order

Do not implement this list without a design pass for the selected feature. Recommended order:

1. **Goal view** showing only branch starts and flagged nodes. (Shipped v1.36.0, with pinned position.)
2. **Target position and progression navigation.** (Candidate v1.38.0.)
3. **Computer vs. computer** as an optional fun spectator feature. (Candidate v1.39.0.)

White/Black node-tree filtering and online multiplayer were dropped from the queue by the user on 2026-12-15 (filtering was “just a strange idea”; multiplayer not wanted).

The user may reorder, defer, or cancel any feature. “Finished” means finished to the scope the user chooses, not that every possible feature must be built.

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

**Goal:** Make the tree itself a playable chess canvas. Use the Muse demonstration as the visual reference, with recognizable graphical chess pieces rather than letter tokens. Direct board interaction should allow playing from an earlier position without a separate branching action; Chesstrie and Chesstree.net are later references for this interaction.

- Render a full 8×8 board from each node's stored FEN, using the application's existing piece renderer/theme where practical. Keep move notation or Start below the board, subtle rounded node frames, visible connecting lines, and a distinguishable selected-node glow. Preserve flags and terminal-result indicators.
- Allow click/tap and drag-and-drop moves directly within any nonterminal board node, including earlier positions and alternate branches. In manual play, either side can be played according to the position's side to move.
- Validate from the source node's position using the existing chess.js rules and shared move/branch pipeline; preserve the original node. A new legal continuation creates a child; replaying the same move from the same parent selects the existing child (including promotion identity). Illegal/canceled moves do not create nodes. Preserve all other branches.
- Synchronize active node, main board, history, Card View, persistence and engine state. Follow the newly active node at the current zoom. Keep the main board available; any later layout changes are separate decisions.
- Keep canvas panning/zoom distinct from piece dragging and selection. Preserve accessible touch/click interaction; at small zoom levels, refine how board play remains usable without accidental gestures. Preserve terminal-position behavior, promotion, orientation, and existing engine navigation/cancellation rules.
- Explore node board size, spacing, rounded borders, selected-node emphasis, connector curvature and optional dotted canvas through shared theme properties or a reversible preview. Reuse existing visual conventions and avoid forcing the Muse look on every theme.

**Interaction references (later research, not original project inspiration):** [Chesstrie](https://www.chesstrie.com/) and [Chesstree.net](https://www.chesstree.net/about.php) are references for board-based move entry and exploring continuations. They are not sources the creator used to conceive the original application. Neither is asserted to implement the exact direct-play-on-every-node interaction. See section 1 for the project's original inspiration.

**Acceptance checks (future implementation):**
- Every visible board node renders the correct position with graphical pieces and clear move labels.
- Play a legal move directly from the root, then return and play a different move; both child branches survive. Replay an existing continuation and verify no duplicate is created.
- Verify moves from non-current nodes, both sides in manual mode, promotion, castling, en passant, invalid/canceled drops, and terminal nodes.
- Verify synchronized main board, history, flags, Card View, autosave and JSON round-trip; no changes to the saved tree schema are required by this proposal.
- Verify pan/zoom, auto-follow, orientation, touch/keyboard usability and performance on representative larger trees. Refine density and interaction thresholds before implementation.
- Status: implemented in candidate v1.37.0. Tree nodes render full 8×8 boards (184px in 204×268 nodes as of the v1.37.1 candidate, up from 128px; graphical glyphs, orientation faces the side to move as of v1.37.2 (black-to-move nodes show black at the bottom), last-move highlight, flag/result indicators preserved (pin indicator removed in v1.38.1)) with enlarged node spacing for all four layouts. Click/tap select-and-move and pointer drag both play directly on any nonterminal node board; selecting/playing first makes that node current without recentering (pausing the computer like other navigation), then routes through the shared attemptMove/commitMove pipeline, so replay reuses the existing child, promotion uses the existing dialog, and illegal/canceled moves create nothing. Terminal/result nodes are not playable. Node boards add no tab stops; the node itself stays focusable (Enter/Space selects it) and main-board keyboard play remains the accessible move path. Verification: Node tests plus a jsdom DOM harness (boards render, click-move, replay reuse, branching, non-current play, illegal move creates nothing, main board sync). Real-browser, touch, drag feel, and large-tree performance (64 DOM cells per node, no virtualization) remain unverified.

### Earlier Card View proposal: alternate rows above and below

The current Card View works as an alternate representation of the game tree, but its existing layout is difficult to navigate when many branches are present. The proposed redesign keeps the existing card and node model while changing how the visible branch neighborhood is arranged.

**Core layout**

- The currently selected node is the visual center of the layout.
- The current branch is shown as one horizontal card sequence through the center. Its previous and next nodes appear to the left and right of the selected card, respectively.
- Other branches that diverge from the current position are shown in separate horizontal carousel rows above and below the current-branch row.
- Each alternate-branch row scrolls horizontally and independently, like a Netflix carousel. The rows are vertically arranged around the current branch.
- Left/right navigation belongs to the current branch. The rows above and below are for browsing alternate branches, not additional directions of travel along the current branch.
- The exact distribution and ordering of alternate branches above versus below can be refined during design. The essential distinction is that the current branch occupies the center row, while other branch continuations occupy separate rows.
- The selected card remains identifiable as the current position. Selecting a card navigates to that actual node in the existing tree.

**Behavior and boundaries**

- This is a presentation and navigation redesign, not a change to the underlying chess tree, move rules, or save format.
- Cards continue to represent existing nodes. Do not create duplicate nodes or flatten separate branches into a single sequence.
- Browsing an alternate branch must preserve its actual parent/child relationships. Selecting a different node updates the current position and re-centers/reorganizes the visible branch neighborhood around that selection.
- Each alternate row has its own horizontal scroll state so browsing one branch does not move the other rows.
- Vertical movement is for reaching the rows above and below; horizontal movement within a row browses that row's branch.
- Preserve the main board, tree model, flags, move history, persistence, and existing selection synchronization.
- The existing Tree View remains available and unchanged in purpose. Switching views must not change the selected chess position or mutate the tree.
- Reuse existing card rendering, selection, and node-navigation logic where practical. Do not rebuild the chess engine or tree data model to implement this layout.

**Design details to resolve before implementation**

- Define precisely which alternate branches appear above and below when the selected node has multiple sibling continuations or when a branch diverges at an ancestor rather than directly at the selected node.
- Define the ordering of branch rows and the initial scroll/centering behavior when selecting a node or switching views.
- Decide how to represent long branches, nested variations, terminal result nodes, and rows with no additional cards.
- Ensure the current branch remains visually distinct from alternate branches without relying on color alone.
- Determine responsive behavior and keyboard/accessibility navigation for independently scrollable rows.

**Acceptance checks for the proposed redesign**

- The selected node appears in the center current-branch row, with its previous and next nodes positioned to the left and right when they exist.
- Alternate continuations are displayed in separate rows above and below the current branch.
- Each alternate row scrolls horizontally and independently; scrolling one row does not move the other rows.
- The current branch's left/right sequence remains distinct from alternate-branch browsing.
- Selecting any card selects the corresponding existing node and updates the main playable board, move history, flags, and navigation state.
- Selecting a node in an alternate branch reorganizes the layout around the newly selected node without changing the underlying tree.
- All branches remain reachable, including nested variations and long continuations.
- No node is duplicated, lost, or reparented by changing the view or scrolling.
- Switching between Card View and Tree View preserves the selected node and game state.
- The layout remains usable with many branches and at narrower supported viewport widths.

### Card View and Card-to-Tree Focus
- Card View displays the same nodes and branch relationships as the existing tree; it does not create duplicate nodes or alter chess logic.
- Each card renders the actual position and clearly shows whose turn it is.
- Horizontal carousels use left/right arrows; alternate branches are represented in separate rows.
- The view uses whole-view vertical scrolling and remains uncluttered when several branches exist.
- Selecting a card selects that node in the existing tree model and updates the main playable board.
- Switching from Card View to Tree View resets native viewport scroll offsets, restores the transformed tree canvas, and centers the selected node after the viewport has updated.
- Switching views does not change the selected chess position, and returning to Card View retains existing card-centering behavior.
- Historical verification: the user confirmed that selected-node centering worked in v1.31.12; this behavior is carried forward in the current v1.32.0 source.

### Node flags (implemented in v1.32.0)
- The user can flag and unflag the currently selected node.
- Flagged nodes show a flag icon and distinct highlight in both Tree View and Card View.
- The flag list includes flagged nodes across all branches in tree traversal order and allows direct navigation.
- Previous Flag and Next Flag follow the same tree order and wrap at either end. If the current node is not flagged, Next starts at the first flag and Previous starts at the last flag.
- Flag state is optional node metadata, does not change chess position or branch relationships, and defaults to unflagged for older JSON saves.
- Flags are carried through save/reload and JSON export/import. The user reports v1.32.0 works pretty well; exhaustive edge-case testing remains outstanding.

### Goal view: branch starts and flagged nodes
- The view includes branch-start nodes and flagged nodes according to the finalized filter behavior.
- A node matching both criteria appears only once, with both properties still discernible.
- Selecting a result selects the actual node and updates the playable board.
- The view does not modify or prune the underlying tree.
- Empty results, root behavior, and the active node are handled clearly.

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
- Status: implemented in candidate v1.38.0. 🎯 Set Target marks the current node (re-targets from elsewhere, toggles off on the target); Go to Target jumps; Toward Target steps to the next node on the target's ancestor path, or first returns to the divergence point (lowest common ancestor) when current is off-path; Toward Start steps to the previous path node, or the parent when off-path. Step buttons disable at the start/target ends. A progress readout shows "Target: P<n> · <move> — step k of N", "target reached", or "off target path (joins at …)". The target carries a dashed orange outline + 🎯 TARGET in Tree View, a 🎯 Target badge in Card View, and is always included (deduped) in Goal View. Optional `targetId` persists in autosave/JSON format v1, is dropped when stale on import, and clears when its branch is deleted or on New Game/PGN import. Pure helpers `pathToNode`/`targetProgress`/`targetStep`/`validTargetId` in `tree-utils.js` with Node tests; jsdom harness verified stepping, off-path join, Goal inclusion, autosave, and clearing.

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

When the user declares the app complete to the desired scope:
1. Freeze the latest accepted code version.
2. Update the maintenance document with accurate final behavior and test status.
3. Create a master document from the verified code and latest maintenance document.
4. Give the master document its own major milestone version (for example, Master 1.0), independent of code SemVer and maintenance-document version.
5. Test the master document in a fresh LLM session and compare the recreated app's behavior and architecture against the source. Document meaningful differences.
6. Future work starts from the latest accepted code plus maintenance document. A new master milestone is created only when the user chooses a new feature-complete checkpoint.

---

### Board interaction candidate — v1.35.0

- Tree View centers the new current node after a successful player or computer move while preserving zoom. Card View retains its existing active-card reveal.
- Left-click selection toggles on the same square; invalid destinations or clicks outside the board clear selection. Selecting another friendly piece remains supported.
- Drag-and-drop uses pointer events and the existing legal destinations and promotion/move path. Invalid drops and canceled gestures restore the piece without changing the position.
- Right-click toggles a transient square highlight; right-drag retains numbered arrows. Left-click on the board and position changes clear annotations. No changes to chess rules, tree schema or saved JSON.
- Offline cache version advances to v1.35.0.
- Prior isolated Chromium checks of the candidate passed selection, outside click, square highlights, arrows, invalid drop and legal drop. Full app runtime, camera tracking, engine moves, promotion, flipped boards, mobile, import/export and offline reload still require verification. The accepted baseline is unchanged.

### Responsive main-board piece sizing — v1.34.5 candidate

- Main-board glyphs now use `10.5cqmin` relative to the existing size-contained square board (84% of a square's side), replacing the viewport-based 22–58px clamp. Mini-board and promotion sizing remain unchanged.
- Standalone offline cache version advances to v1.34.5 to avoid retaining the previous HTML.
- Source check: exact scoped CSS and version substitutions inspected. Browser resize, promotion, and offline reload checks not run in this GitHub-only editing session. Verify narrow, wide, and short windows and the embedded view before acceptance. The prior accepted baseline above is unchanged.

### Tree integrity, keyboard access, and tests — v1.35.2 (merged)

- `tree-utils.js` contains pure helpers shared by the browser app and Node tests: move identity/existing-child lookup, safe `nextId`, ply normalization, and FEN piece-placement parsing.
- Replaying an existing legal continuation selects that child and preserves descendants, flags, annotations, and result children. A different promotion piece remains a different child.
- JSON/localStorage import repairs malformed or colliding `nextId` values and derives ply from tree shape without changing save format v1.
- Main-board squares expose button semantics and labels, use a roving tabindex, support visual arrow-key navigation plus Enter/Space/Escape, show visible focus, and restore focus after rerenders.
- Tree/Card rendering reuses bounded FEN-derived position/status cache entries; orientation and theme are still applied at DOM render time.
- `tests/` plus `.github/workflows/test.yml` provide reproducible Node regression tests and CI. Offline cache includes `tree-utils.js` and advances to v1.35.2.
- Verification: Node tests, syntax checks, and jsdom DOM checks recorded in section 3; merged to `main`, deployed to GitHub Pages, CI green, and real-browser acceptance passed (duplicate-move reuse, branching, keyboard play, Tree/Card agreement). That check spotted the board label numbering positions from ply instead of ply+1, fixed in v1.35.3.

## Current Status

- **Maintenance document:** v1.8.0 (stored at the stable path `ChessTheInfinity-Maintenance.md`; older revisions remain in Git history, not as separate files).
- **Current accepted application:** v1.43.1, deployed on GitHub Pages. Frozen 2026-12-15 as the milestone checkpoint; `ChessTheInfinity-Milestone.md` updated to match (Master milestone for v1.43.1).
- **Latest change:** v1.52.5 candidate: header brand uses favicon mark. Previously v1.52.4 candidate: pawn+infinity favicon (favicon.svg). Previously v1.52.3 candidate: repeating a premove right-drag deletes that arrow/queue entry. Previously v1.52.2 candidate: spacing between node move label and MAIN LINE badge. Previously v1.52.1 candidate: tree nodes show gold last-move arrow + MAIN LINE badge (from Cards). Previously v1.52.0 candidate: Goal View removed; premove arrows (draft + queued) show on tree node boards. Previously v1.51.2 candidate: version/cache labels corrected (parallel branches had left them at v1.49.1, incl. service-worker cache name). v1.51.1: main-board right-drag premoves. v1.51.0: Card View removed, queue/Replay/branch in Tree. v1.50.1: card scroll restore. v1.50.0: Openings library. Previously v1.49.1 candidate: one shared status-badge component for CHECK/CHECKMATE/STALEMATE/DRAW everywhere (banner, below board, cards, Goal, tree nodes, branch minis); turn pills stay plain. Previously v1.49.0 candidate: CHECK/CHECKMATE (and stalemate/draw) shown on main-board pills, hero pill, and card badges/footers; cards bigger (hero 330px, neighbors 240px), track fills panel so scrollbar sits at bottom. Previously v1.48.0 candidate: view mode persists across refresh; Cards branch-point nav (◀ Branch / Branch ▶), branch alternatives as small preview cards, MAIN LINE badge + header Main line/Branch, green timeline panel removed, premove promotion picker (no forced queen). Previously v1.47.1 candidate: Card View scroll/nav fixes — wheel anywhere over Cards scrolls strip sideways (scroll-snap removed, it fought wheel), drag empty strip to pan, no vertical scrollbar, small end padding (first/last flush, no void), header ◀ ▶ step selected card prev/next. Previously v1.47.0 candidate: hero Cards — current timeline card 300px, neighbors 220px (vw-capped on small screens), active card always centered (first/last may center; manual scroll clamps there), strip vertically centered, rank/file coordinates on card boards (orientation-aware, hidden under 140px), hero footer pill "WHITE/BLACK TO MOVE · WHITE/BLACK AT BOTTOM". Previously v1.46.0 candidate: Card View watch-and-branch + premoves — bigger timeline cards (190px, current pops, neighbors dim), playable card mini-boards (click/drag, shared pipeline), last-move arrows, Replay/Pause auto-advance, and a right-drag premove queue (Both sides plays a whole queued game; Vs computer interleaves engine replies; illegal premove stops and highlights; promotion defaults to queen; queue transient, cleared on New Game/import). Previously: v1.45.0 rebuilds Card View as a single Timeline (root → current → end of branch, 150px cards, bounded scroll, wheel-horizontal) with "also 1... c5" branch chips under fork cards that switch the timeline onto that branch; Alternate-lines rows removed. v1.44.2 removed the target emoji and bounded card scrolling; v1.44.0 added PGN export modes (Full tree/Main line/Current branch); v1.43.2 Export PGN copy/download dialog. Previously v1.43.1 reorders top actions to Import JSON, Export JSON, Import PGN, Export PGN. Previously v1.43.0 in [index.html](./index.html): Export PGN (headers from imported metadata or defaults, first-child main line, recursive parenthesized variations, comments/NAGs, SetUp/FEN for non-standard roots, result from result node/checkmate/metadata; variation resignations recorded as comments since result tokens are only valid at game end; round-trip tested), paste-PGN import (Import PGN dialog offers Upload file or paste textarea, shared importPgnText pipeline), Promote to Main Line (Promote button in the tree Navigate group, disabled at root or when the current path already is the first move-child path; reorders children at every fork on the current path so PGN export and Forward — now following the first move-child instead of the deepest continuation — use the promoted line; result children never count as main-line continuations; recorded in undo history), and general Undo/Redo (↩ Undo / ↪ Redo buttons in the board-footer toolbar plus Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y; full-state snapshots capped at 50 taken before each mutating action — moves incl. computer moves, Delete Future, resign/draw, flag toggle, set/clear target, Promote to Main Line, New Game, JSON/PGN import; navigation/view/flip/theme not recorded; new action clears redo; undo/redo pause the computer like navigation; transient board annotations excluded). Previously v1.42.1: below-board turn pill matches banner. Previously v1.42.0: move-history strip scrolls sideways on vertical wheel (page scroll resumes at either end) and the current-move chip is revealed only when out of view instead of always snapping to the end; orientation banner unified to one shared chip style (side/turn/map same size family, turn slightly emphasized) in a 1fr/auto/1fr grid with no absolute centering/overlap. Previously v1.41.2: consistent ◀ ▶ triangle arrows everywhere, "Go" toolbar label removed. Previously v1.41.1: reload zoom flash fixed (initial fit+focus apply instantly/synchronously before first paint via suppressZoomAnimation; user zoom/focus still animate); board-panel Back/Forward are now fixed 40px arrow buttons beside Flip Board in the header (turn label min-width, Auto Flip fixed width, so nothing shifts), footer toolbar is Delete Future/Resign/Draw. Previously v1.41.0: small-screen CSS pass (<=880px: tree toolbar is one horizontally scrollable row of groups instead of wrapped rows, board capped at 58dvh, tree viewport 55dvh, compact topbar/actions, 42px touch targets, footer/help compaction; <=480px: top actions 3-per-row, 96px cards, tree-help and saved-note hidden; short landscape >=700px wide: two-column layout). CSS only, no behavior change; layout not yet visually verified on a real device. Previously v1.40.2: PGN summary pluralization; v1.40.1: dialog backdrop blur removed (sluggish dialogs); v1.40.0: scroll zoom is animated (rAF interpolation toward an accumulated target transform, cursor-anchored, deltaY magnitude + deltaMode normalized; zoom buttons/Fit/focus jumps ease the same way; pan and instant centering cancel; prefers-reduced-motion = instant). Tree toolbar regrouped into labeled clusters (segmented Tree Map/Cards/Goal view switch, Go navigation, Target, Flags, Fit/zoom/Layout) with shorter labels and identical ids/behavior; layout group hides in Card/Goal mode. v1.39.2 merged drag ghost/stress results. Previously, v1.39.2: node-board drag now shows a piece ghost following the pointer (legal targets highlighted during drag, legal drop square outlined, cleanup on drop/cancel; main board already had a ghost), scroll-zoom step 1.09→1.04 and max tree zoom 4×→2.5×. Large-tree stress test (jsdom, synthetic branching trees via autosave injection): 100 nodes = 10,470 DOM elements, Tree re-render ~230ms; 300 nodes = 30,846 elements, ~507ms; 600 nodes = 61,390 elements, ~1,015ms (Card View similar). Pan/zoom/fit are transform-only (~0.3–0.5ms) and stay smooth; the cost is full re-render on every move/navigation (~1.7ms/node in jsdom; real browsers build DOM faster but must lay out/paint tens of thousands of cells). No perf fix applied: recommendation if large trees matter is viewport virtualization or rendering mini-boards only for visible/nearby nodes, not a quick tweak. v1.39.1 merged engine-status ordering; v1.39.0 merged computer-vs-computer. Previously, v1.39.0: computer-vs-computer spectator play — **Computer plays Both Sides** mode reusing the bundled engine and the existing move/tree pipeline, shared difficulty, ≥1.5s move pacing, **Pause Computer**/**Resume Computer**, navigation pauses until resumed, manual takeover by switching to Manual or playing a move while paused, stops at terminal positions, mode not persisted (save format v1 unchanged). Also wires the previously-unpopulated game-status line (Checkmate/Stalemate/Draw/result text) in `renderStatus`. See section 9. v1.38.2 merged gentler zoom/tagline removal. Previously, v1.38.2: focus zoom gentled per user feedback (card fills ~68% of viewport height, scale cap 1.6 — just enough to see a full card centered), scroll-zoom step 1.18→1.09 and zoom-button step 1.45→1.25. v1.38.1 merged pin removal/focus zoom/plain labels. Previously, v1.38.1: pinned-position feature removed entirely (buttons, markings, Goal inclusion, `pinnedId` state/`validPinnedId`) because the target supersedes it; legacy saves/exports containing `pinnedId` still load, the field is ignored and no longer written. Focus/jump buttons (Current Position, Starting Position, Longest Path, Go to Target, target stepping, flag navigation, Back/Forward, initial load/import) now zoom in so the node card fills ~82% of viewport height (width-constrained, scale cap 2.8) centered dead-center, instead of fitting parent/sibling/child context; neighbors may overflow. Plain node clicks keep current zoom. User-facing "Ply N"/"P<n>" labels replaced with plain move notation ("Start", "Move 1 (White)", "Move 1 (Black)") in node meta, flag/target labels, and aria labels; Position numbers kept where already shown; internal `ply` field unchanged. v1.38.0 merged target-position progression (see section 9). v1.37.2 merged node/card boards facing the side to move. Previously, v1.37.2: tree node and card/goal mini-boards face the side to move (black-to-move nodes show black at the bottom), independent of the main board flip setting. v1.37.1 merged the service-worker fix and larger nodes. Previously, v1.37.1: the offline service worker now calls skipWaiting and the page reloads once on controllerchange, after acceptance testing found the cache-first worker serving a stale version (and one mixed new-index/old-script bundle that silently broke Goal View/pin). Node boards enlarged to 184px (nodes 204×268, layout gaps widened in all directions) and zoom/fit retuned per user feedback: max zoom 4×, Fit Tree margin 14px with scale cap 2.2, Current Position focus cap 1.9, larger wheel/button zoom steps. v1.37.0 (playable chessboard nodes) and v1.36.0 (Goal View + pinned position) were merged and deployed; Goal/pin interactive acceptance passed on the deployed build. v1.35.2 was merged, deployed to GitHub Pages, and passed real-browser acceptance; the kieramoon.com copy is intentionally older and unsynced.
- **Historical user confirmation:** the user tested node flagging in v1.32.0 and reported that it worked pretty well.
- **Implemented flag controls:** Flag/Unflag Position, Previous Flag, Next Flag, and a direct-jump flag list. Navigation follows tree traversal order across all branches and wraps at either end.
- **Implemented visual treatment:** flag icon and distinct gold highlight for flagged nodes in Tree View and Card View.
- **Persistence:** flag state is optional node metadata, defaults to false for older data, and is included with node data for JSON export/import. The user has not reported exhaustive testing of every persistence and deletion edge case.
- **Historical view verification:** switching from Card View to Tree View was user-confirmed to center the selected node reliably in v1.31.12; the current v1.32.0 source builds on that implementation.
- **Testing status:** v1.34.3 passed local Chrome checks described in section 3. For v1.35.2, `npm test` passed 8 Node tests and syntax checks passed for the local JavaScript files in this session; a jsdom DOM harness passed duplicate-move reuse, branching, keyboard play, and autosave checks; real-browser acceptance for v1.35.2 subsequently passed on the GitHub Pages deployment.
- **Save model:** `ChessTheInfinity` JSON format v1. The optional `flagged` node property preserves backward compatibility with older saves.
- **Import and export:** v1.33.0 adds PGN import, including nested variations and optional metadata that round-trips through JSON.
- **Next feature:** none queued. Milestone checkpoint reached 2026-12-15 at v1.43.1; future work starts from this code + maintenance document. Known future option if large trees get sluggish: viewport virtualization.
- **Dropped ideas (2026-12-15):** White/Black node-tree filtering and online multiplayer were removed from the queue by the user.
- **Offline availability:** local folder use and cached hosted use passed Chrome checks. Physical mobile browser behavior remains unverified.
- **Deployment:** GitHub Pages deployment run #11 succeeded on November 3, 2026, for commit `1196beea82b4200086de3c8038e0ab5606a43c57`. The Actions history shows automatic deployment runs following updates to `main`. v1.35.2 was merged and deployed to GitHub Pages (krmrgold.github.io/Chess-The-Infinity).
- **Current feature queue:** empty. Goal View, playable board nodes, target progression, computer-vs-computer, PGN export/paste, undo/redo, and Promote to Main Line all shipped by v1.43.1. White/Black filtering and multiplayer dropped by the user on 2026-12-15.

- **Earlier design proposal:** branch-centered Card View with the current branch in a central left/right row and independently horizontally scrollable alternate-branch rows above and below. See “Earlier Card View proposal: alternate rows above and below” and its acceptance checks. Candidate v1.34.0 implements the current line at the top with alternates below.
- **Application source:** `index.html`, `tree-utils.js`, `pgn-import.js`, `offline.js`, and the bundled scripts in `vendor/`. Regression tests are in `tests/`; CI is `.github/workflows/test.yml`.
