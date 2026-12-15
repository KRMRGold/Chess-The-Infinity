"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  findExistingMoveChild,
  isForkNode,
  selectGoalNodes,
  validPinnedId,
  normalizePlyRelationships,
  parseFenPosition,
  safeNextId,
  sameMove,
} = require("../tree-utils.js");

function node(id, parentId, move, extra = {}) {
  return {
    id,
    parentId,
    move,
    fen: "8/8/8/8/8/8/8/8 w - - 0 1",
    ply: 0,
    children: [],
    result: null,
    flagged: false,
    ...extra,
  };
}

test("sameMove distinguishes promotion identity and ignores invalid promotions", () => {
  assert.equal(sameMove({ from: "e7", to: "e8", promotion: "q" },
                        { from: "e7", to: "e8", promotion: "q" }), true);
  assert.equal(sameMove({ from: "e7", to: "e8", promotion: "q" },
                        { from: "e7", to: "e8", promotion: "n" }), false);
  assert.equal(sameMove({ from: "e2", to: "e4", promotion: null },
                        { from: "e2", to: "e4" }), true);
  assert.equal(sameMove({ from: "e2", to: "e4", promotion: "x" },
                        { from: "e2", to: "e4", promotion: null }), true);
});

test("findExistingMoveChild reuses only a matching move child of the parent", () => {
  const parent = node("n1", null, null, { children: ["n2", "n3", "n4", "n5"] });
  const e4 = node("n2", "n1", { from: "e2", to: "e4", promotion: null },
                  { flagged: true, children: ["n6"] });
  const queen = node("n3", "n1", { from: "e7", to: "e8", promotion: "q" });
  const result = node("n4", "n1", { from: "d2", to: "d4", promotion: null },
                      { result: { type: "draw", recordedAt: 1 } });
  const wrongParent = node("n5", "n99", { from: "c2", to: "c4", promotion: null });
  const nodes = { n1: parent, n2: e4, n3: queen, n4: result, n5: wrongParent };

  assert.equal(findExistingMoveChild(nodes, parent,
    { from: "e2", to: "e4", promotion: null }), e4);
  assert.equal(findExistingMoveChild(nodes, parent,
    { from: "e7", to: "e8", promotion: "n" }), null,
    "a different promotion piece is a different continuation");
  assert.equal(findExistingMoveChild(nodes, parent,
    { from: "d2", to: "d4", promotion: null }), null,
    "result nodes are never move continuations");
  assert.equal(findExistingMoveChild(nodes, parent,
    { from: "c2", to: "c4", promotion: null }), null,
    "a child record pointing at another parent is not reused");
});

test("safeNextId repairs colliding and malformed counters", () => {
  const nodes = { n1: {}, n2: {}, n98: {}, custom: {} };
  assert.equal(safeNextId(nodes, 99), 99, "valid larger counter is preserved");
  assert.equal(safeNextId(nodes, 98), 99, "colliding counter is repaired");
  assert.equal(safeNextId(nodes, 2), 99);
  assert.equal(safeNextId(nodes, "100"), 99, "string counter is malformed");
  assert.equal(safeNextId(nodes, 100.5), 99);
  assert.equal(safeNextId(nodes, -4), 99);
  assert.equal(safeNextId(nodes, Number.MAX_SAFE_INTEGER + 1), 99);
  assert.equal(safeNextId(nodes, Number.MAX_SAFE_INTEGER), 99);
  assert.equal(safeNextId([{ id: "n7" }, { id: "other" }], undefined), 8);
  assert.equal(safeNextId({}, undefined), 2);
  assert.equal(safeNextId({ root: {} }, 1), 2);
});

test("normalizePlyRelationships derives move and result ply from tree shape", () => {
  const nodes = {
    n1: node("n1", null, null, { ply: 44, children: ["n2", "n3"] }),
    n2: node("n2", "n1", { from: "e2", to: "e4" }, { ply: 0, children: ["n4"] }),
    n3: node("n3", "n1", { from: "d2", to: "d4" }, { ply: 99 }),
    n4: node("n4", "n2", null, {
      ply: 99,
      result: { type: "resignation", resigning: "b", recordedAt: 1 },
    }),
  };

  normalizePlyRelationships(nodes, "n1");
  assert.deepEqual(
    Object.fromEntries(Object.entries(nodes).map(([id, value]) => [id, value.ply])),
    { n1: 0, n2: 1, n3: 1, n4: 1 }
  );
});

test("parseFenPosition returns chess.js-shaped board data", () => {
  const parsed = parseFenPosition(
    "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1"
  );
  assert.equal(parsed.turn, "b");
  assert.deepEqual(parsed.board[0][0], { type: "r", color: "b" });
  assert.deepEqual(parsed.board[4][4], { type: "p", color: "w" });
  assert.equal(parsed.board[6][4], null, "e2 is empty after e4");
  assert.equal(parseFenPosition("8/8/8/8/8/8/8 w - - 0 1"), null);
  assert.equal(parseFenPosition("9/8/8/8/8/8/8/8 w - - 0 1"), null);
  assert.equal(parseFenPosition(null), null);
});

function goalTree() {
  const nodes = {
    n1: node("n1", null, null, { children: ["n2", "n3"] }),
    n2: node("n2", "n1", { from: "e2", to: "e4" }, { children: ["n4"], flagged: true }),
    n3: node("n3", "n1", { from: "d2", to: "d4" }),
    n4: node("n4", "n2", { from: "e7", to: "e5" }, { children: ["n5"] }),
    n5: node("n5", "n4", null, { result: { type: "draw" } }),
  };
  return nodes;
}

test("isForkNode counts move children only, not result records", () => {
  const nodes = goalTree();
  assert.equal(isForkNode(nodes, nodes.n1), true, "e4 and d4 fork at root");
  assert.equal(isForkNode(nodes, nodes.n2), false, "single continuation");
  assert.equal(isForkNode(nodes, nodes.n4), false, "only a result child");
  assert.equal(isForkNode(nodes, null), false);
  assert.equal(isForkNode(null, nodes.n1), false);
});

test("selectGoalNodes dedupes fork/flagged/pinned in tree order", () => {
  const nodes = goalTree();
  const entries = selectGoalNodes(nodes, "n1", "n2");
  assert.deepEqual(entries.map(e => e.node.id), ["n1", "n2"]);
  assert.deepEqual(
    entries.map(e => [e.fork, e.flagged, e.pinned]),
    [[true, false, false], [false, true, true]],
    "flagged+pinned node appears once with both properties");
  // Pinned leaf is included even when neither fork nor flagged.
  assert.deepEqual(selectGoalNodes(nodes, "n1", "n3").map(e => e.node.id),
    ["n1", "n2", "n3"]);
  // No pin, no flags, no forks: empty.
  const plain = { n1: node("n1", null, null, { children: ["n2"] }),
                  n2: node("n2", "n1", { from: "e2", to: "e4" }) };
  assert.deepEqual(selectGoalNodes(plain, "n1", null), []);
  assert.deepEqual(selectGoalNodes(nodes, "missing", null), []);
  assert.deepEqual(selectGoalNodes(null, "n1", null), []);
});

test("validPinnedId keeps only ids naming an existing node", () => {
  const nodes = goalTree();
  assert.equal(validPinnedId(nodes, "n3"), "n3");
  assert.equal(validPinnedId(nodes, "n99"), null, "stale id dropped");
  assert.equal(validPinnedId(nodes, undefined), null, "old saves have no pin");
  assert.equal(validPinnedId(nodes, null), null);
  assert.equal(validPinnedId(nodes, 3), null);
  assert.equal(validPinnedId(null, "n1"), null);
});
