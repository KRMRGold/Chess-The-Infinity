"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");

// pgn-import.js is a browser script with globals (Chess, PgnParser);
// load it the same way the page does.
const context = {
  console,
  Chess: require("../vendor/chess.js").Chess,
  PgnParser: require("../vendor/pgn-parser.js")
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root, "pgn-import.js"), "utf8"), context);
const { readPgnGames, buildPgnTree, buildPgnExport } = context;

function makeNode(id, parentId, move, fen, ply) {
  return {
    id, parentId, move: move || null, fen, ply,
    children: [], createdAt: Date.now(), result: null, flagged: false
  };
}
function storeMove(move) {
  return {
    color: move.color, from: move.from, to: move.to, flags: move.flags,
    piece: move.piece, captured: move.captured || null,
    promotion: move.promotion || null, san: move.san
  };
}
const importPgn = (text) =>
  buildPgnTree(readPgnGames(text)[0].game, makeNode, storeMove);

test("PGN export round-trips variations, comments, NAGs, and headers", () => {
  const imported = importPgn(
    '[Event "Test"]\n[White "A"]\n[Black "B"]\n[Result "1-0"]\n\n' +
    "1. e4 e5 (1... c5 2. Nf3 d6 {sicilian}) 2. Nf3 Nc6 $1 3. Bb5 a6 1-0\n"
  );
  const exported = buildPgnExport(imported.nodes, imported.rootId, imported.pgn);
  assert.match(exported, /\[Event "Test"\]/);
  assert.match(exported, /\[White "A"\]/);
  assert.match(exported, /\[Result "1-0"\]/);
  assert.match(exported, /1\. e4 e5 \(1\.\.\. c5 2\. Nf3 d6 \{ sicilian \}\) 2\. Nf3 Nc6 \$1 3\. Bb5 a6 1-0/);

  const reimported = importPgn(exported);
  assert.equal(Object.keys(reimported.nodes).length, Object.keys(imported.nodes).length);
  assert.equal(reimported.variations, 1);
  assert.equal(reimported.mainLineLength, imported.mainLineLength);
});

test("PGN export handles nested variations and checkmate result", () => {
  const imported = importPgn(
    "1. f3 e5 (1... e6 2. g4 (2. e4 d5) Qh4#) 2. g4 Qh4# 0-1"
  );
  const exported = buildPgnExport(imported.nodes, imported.rootId, null);
  assert.match(exported, /\[Result "0-1"\]/);
  assert.match(exported, /\(1\.\.\. e6 2\. g4 \(2\. e4 d5\) 2\.\.\. Qh4#\)/);
  const reimported = importPgn(exported);
  assert.equal(Object.keys(reimported.nodes).length, Object.keys(imported.nodes).length);
});

test("PGN export writes SetUp/FEN for non-standard roots, incl. Black to move", () => {
  const imported = importPgn(
    '[SetUp "1"]\n' +
    '[FEN "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"]\n\n' +
    "1... e5 2. Nf3 *\n"
  );
  const exported = buildPgnExport(imported.nodes, imported.rootId, imported.pgn);
  assert.match(exported, /\[SetUp "1"\]/);
  assert.match(exported, /\[FEN "rnbqkbnr\/pppppppp\/8\/8\/4P3\/8\/PPPP1PPP\/RNBQKBNR b KQkq - 0 1"\]/);
  assert.match(exported, /1\.\.\. e5 2\. Nf3 \*/);
  const reimported = importPgn(exported);
  assert.equal(Object.keys(reimported.nodes).length, Object.keys(imported.nodes).length);
  assert.equal(reimported.nodes[reimported.rootId].fen, imported.nodes[imported.rootId].fen);
});

test("PGN export defaults headers and records variation results as comments", () => {
  const imported = importPgn("1. e4 e5 (1... c5) 2. Nf3 *");
  const c5 = Object.values(imported.nodes).find((n) => n.move?.san === "c5");
  imported.nodes.n99 = makeNode("n99", c5.id, null, c5.fen, c5.ply);
  imported.nodes.n99.result = { type: "resignation", resigning: "w" };
  c5.children.push("n99");

  const exported = buildPgnExport(imported.nodes, imported.rootId, null);
  assert.match(exported, /\[Event "Chess the Infinity"\]/);
  assert.match(exported, /\[White "\?"\]/);
  assert.match(exported, /\(1\.\.\. c5 \{ White resigned \}\)/);
  assert.doesNotThrow(() => importPgn(exported));
});

test("PGN export can emit main line only or the current branch only", () => {
  const imported = importPgn("1. e4 e5 (1... c5 2. Nf3 d6) 2. Nf3 Nc6 *");
  const main = buildPgnExport(imported.nodes, imported.rootId, null, { variations: false });
  assert.match(main, /1\. e4 e5 2\. Nf3 Nc6 \*/);
  assert.doesNotMatch(main, /c5|\(/);

  const d6 = Object.values(imported.nodes).find((n) => n.move?.san === "d6");
  const pathIds = new Set();
  for (let id = d6.id; id != null; id = imported.nodes[id].parentId) pathIds.add(id);
  const branch = buildPgnExport(imported.nodes, imported.rootId, null,
    { variations: false, pathIds });
  assert.match(branch, /1\. e4 c5 2\. Nf3 d6 \*/);
  assert.doesNotMatch(branch, /e5|Nc6|\(/);
});
