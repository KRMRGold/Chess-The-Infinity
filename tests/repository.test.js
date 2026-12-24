"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { normalizePlyRelationships, safeNextId } = require("../tree-utils.js");

const root = path.join(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");

test("runtime files, offline cache, and candidate version stay in sync", () => {
  const index = read("index.html");
  const offline = read("offline.js");
  const readme = read("README.md");

  const titleVersion = /<title>Chess the Infinity v([0-9]+\.[0-9]+\.[0-9]+)<\/title>/
    .exec(index)?.[1];
  assert.ok(titleVersion, "index title carries a SemVer version");
  assert.match(index, /<script src="tree-utils\.js"><\/script>/);
  assert.match(offline, new RegExp(`"v${titleVersion.replaceAll(".", "\\.")}"`));
  assert.match(offline, /"tree-utils\.js"/, "offline cache includes tree-utils.js");
  assert.match(offline, /const appUrl = new URL\("index\.html", self\.registration\.scope\)\.href;/, "appUrl is a well-formed two-argument URL");
  assert.match(offline, /"favicon\.svg"/, "offline cache includes favicon.svg");
  assert.match(offline, /skipWaiting/, "new worker activates without waiting for tabs to close");
  assert.match(index, /controllerchange/, "page reloads once when a new worker takes over");
  assert.match(index, /vp\.clientWidth\/2-nodeX\*targetScale/, "focus buttons center the node itself");
  assert.match(index, /function animateTreeTransform/, "tree zoom animates smoothly");
  assert.match(index, /prefers-reduced-motion/, "zoom animation respects reduced motion");
  assert.equal((index.match(/class="toolbar-group[ "]/g) || []).length, 4, "toolbar controls are grouped");
  assert.match(index, /#treePanel:has\(\.card-mode\) \.layout-group/, "layout group hides in card mode");
  assert.match(index, /vp\.clientHeight\*FOCUS_FILL\/NODE_H/, "focus zoom fills viewport height with the card");
  assert.doesNotMatch(index, /id="pinBtn"|id="gotoPinBtn"/, "pin buttons removed (target supersedes pin)");
  assert.doesNotMatch(index, /"Ply "/, "no user-facing Ply label");
  assert.match(index, /function moveLabel\(node\)/, "plain Move N (White/Black) labels");
  assert.equal((index.match(/const nodeFlipped = info\.turn === "b"/g) || []).length, 2,
    "tree node boards face the side to move");
  assert.match(readme, new RegExp(`v${titleVersion.replaceAll(".", "\\.")} candidate`));
  assert.match(readme, /\[tree-utils\.js\]\(\.\/tree-utils\.js\)/);
  // Board label and tree footer both number the root as Position 1.
  assert.match(index, /" · Position " \+ \(currentNode\(\)\.ply\+1\)/);
  // Tree View nodes carry playable boards routed through attemptMove.
  assert.match(index, /function renderNodeBoard\(n, coords = false\)/);
  // Hero Cards: 300px current / 220px neighbors, coords, orientation pill.
  assert.match(index, /--card-hero-width:min\(330px,84vw\)/);
  assert.match(index, /--card-width:min\(240px,62vw\)/);
  assert.match(index, /function addCoords\(square,row,col,flipped\)/);
  assert.match(index, /WHITE AT BOTTOM/);
  assert.match(index, /function handleNodeSquareClick\(node, square\)/);
  assert.match(index, /attemptMove\(from, square\)/);
  // Computer-vs-computer spectator mode reuses the engine pipeline.
  assert.match(index, /<option value="both">Computer plays Both Sides<\/option>/);
  assert.match(index, /id="enginePauseBtn"/);
  assert.match(index, /computerControlsTurn\(computerColor,enginePaused,chess\.turn\(\)\)/);
  assert.match(index, /MIN_BOTH_SIDES_MOVE_MS = 1500/);
  // PGN export + paste import + general undo/redo.
  assert.match(index, /id="exportPgnBtn"/);
  assert.match(index, /buildPgnExport\(nodes,rootId,pgnMetadata\)/);
  assert.match(index, /kind:"pgn-import"/);
  assert.match(index, /async function importPgnText\(text\)/);
  assert.match(index, /id="undoBtn"/);
  assert.match(index, /id="redoBtn"/);
  assert.match(index, /function pushUndoHistory\(/);
  assert.match(index, /function undoAction\(\)/);
  assert.match(index, /function redoAction\(\)/);
  assert.match(index, /id="promoteBtn"/);
  assert.match(index, /function promoteCurrentToMainLine\(\)/);
  assert.match(index, /function currentPathIsMainLine\(\)/);
  assert.doesNotMatch(index, /undoToast/);
  assert.doesNotMatch(index, /This cannot be undone/);
  // The black pawn is the only chess glyph with an emoji presentation;
  // pin every rendered copy to text presentation so iOS matches White.
  assert.match(index, /b:\{[^}]*p:"♟\\uFE0E"/);
  assert.match(index, /preview-black">♟&#xFE0E;<\/span>/);
  assert.match(index, /"♟\\uFE0E Start"/);
});

test("inline application script and local JavaScript files parse", () => {
  const index = read("index.html");
  const inlineScripts = [...index.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map((match) => match[1]);
  assert.ok(inlineScripts.length > 0, "expected an inline application script");
  for (const source of inlineScripts) {
    assert.doesNotThrow(() => new vm.Script(source));
  }

  for (const file of ["tree-utils.js", "pgn-import.js", "offline.js"]) {
    assert.doesNotThrow(() => new vm.Script(read(file), { filename: file }), file);
  }
});

test("committed JSON fixture remains import-shaped and collision-safe", () => {
  const fixture = JSON.parse(read("testgameV03.json"));
  assert.equal(fixture.format, "ChessTheInfinity");
  assert.ok(Array.isArray(fixture.nodes));
  assert.ok(fixture.nodes.length > 1);

  const nodes = Object.fromEntries(fixture.nodes.map((node) => [node.id, { ...node }]));
  assert.equal(Object.keys(nodes).length, fixture.nodes.length, "node IDs are unique");
  assert.ok(nodes[fixture.rootId]);
  assert.ok(nodes[fixture.currentId]);
  assert.equal(safeNextId(nodes, fixture.nextId), fixture.nextId);
  assert.equal(safeNextId(nodes, 2), fixture.nextId,
    "a damaged fixture counter would be repaired to the same safe value");

  const before = Object.fromEntries(
    Object.entries(nodes).map(([id, node]) => [id, node.ply])
  );
  normalizePlyRelationships(nodes, fixture.rootId);
  assert.deepEqual(
    Object.fromEntries(Object.entries(nodes).map(([id, node]) => [id, node.ply])),
    before,
    "fixture ply values already match tree shape"
  );
});
