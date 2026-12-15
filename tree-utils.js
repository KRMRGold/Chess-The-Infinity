"use strict";

/*
 * Small pure helpers shared by the browser application and the Node tests.
 * This file intentionally has no DOM or chess-engine dependency so the tree
 * identity/import rules can be regression-tested without a browser.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.ChessTreeUtils = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const PROMOTIONS = new Set(["q", "r", "b", "n"]);

  function normalizePromotion(promotion) {
    return PROMOTIONS.has(promotion) ? promotion : null;
  }

  function sameMove(left, right) {
    return Boolean(
      left &&
      right &&
      left.from === right.from &&
      left.to === right.to &&
      normalizePromotion(left.promotion) === normalizePromotion(right.promotion)
    );
  }

  /*
   * A move continuation is identified by its parent plus from/to/promotion.
   * Result children (draw/resignation) deliberately never match, even if an
   * imported result node happens to carry stale move metadata.
   */
  function findExistingMoveChild(nodes, parent, move) {
    if (!nodes || !parent || !Array.isArray(parent.children) || !move) return null;
    for (const childId of parent.children) {
      const child = nodes[childId];
      if (!child || child.result || child.parentId !== parent.id) continue;
      if (sameMove(child.move, move)) return child;
    }
    return null;
  }

  function nodeIdsFrom(nodesOrIds) {
    if (!nodesOrIds) return [];
    if (Array.isArray(nodesOrIds)) {
      return nodesOrIds.map((node) =>
        typeof node === "string" ? node : node && node.id
      );
    }
    if (nodesOrIds instanceof Map) return Array.from(nodesOrIds.keys());
    if (typeof nodesOrIds === "object") return Object.keys(nodesOrIds);
    return [];
  }

  /*
   * Return a nextId that cannot collide with an existing n<number> node.
   * A larger valid requested value is preserved (so exports remain stable),
   * while malformed, fractional, negative, unsafe, or colliding values are
   * repaired. The minimum is 2 because the conventional root is n1.
   */
  function safeNextId(nodesOrIds, requestedNextId) {
    let highest = 1;
    for (const id of nodeIdsFrom(nodesOrIds)) {
      if (typeof id !== "string") continue;
      const match = /^n([0-9]+)$/.exec(id);
      if (!match) continue;
      const value = Number(match[1]);
      if (Number.isSafeInteger(value) && value > highest) highest = value;
    }

    const minimum = highest + 1;
    if (
      Number.isSafeInteger(requestedNextId) &&
      requestedNextId >= minimum &&
      requestedNextId >= 2 &&
      // A counter near Number.MAX_SAFE_INTEGER is treated as malformed so
      // allocating from it cannot drift into unsafe-integer territory.
      requestedNextId <= 1000000000
    ) {
      return requestedNextId;
    }
    return Math.max(2, minimum);
  }

  /*
   * Ply is derived from tree shape: root is 0, a move child is parent + 1,
   * and a result child shares its parent's ply. Repairing it during import
   * keeps older/hand-edited saves usable without changing the save schema.
   * The traversal is iterative so a long game cannot overflow the call stack
   * in this helper. Callers validate parent/child consistency and cycles
   * before invoking it.
   */
  function normalizePlyRelationships(nodes, rootId) {
    if (!nodes || !nodes[rootId]) return nodes;
    const visited = new Set();
    const stack = [{ id: rootId, ply: 0 }];

    while (stack.length) {
      const { id, ply } = stack.pop();
      const node = nodes[id];
      if (!node || visited.has(id)) continue;
      visited.add(id);
      node.ply = ply;

      const children = Array.isArray(node.children) ? node.children : [];
      // Push in reverse order only for deterministic traversal; ply values do
      // not depend on sibling order.
      for (let index = children.length - 1; index >= 0; index -= 1) {
        const child = nodes[children[index]];
        if (!child || visited.has(child.id)) continue;
        stack.push({
          id: child.id,
          ply: ply + (child.result ? 0 : 1),
        });
      }
    }
    return nodes;
  }

  /*
   * Parse only the piece-placement and side-to-move fields of a FEN. This is
   * enough for mini-board rendering and avoids constructing a Chess object
   * for every card. Returned board rows are rank 8 through rank 1, matching
   * chess.js board(); pieces are {type, color} or null.
   */
  function parseFenPosition(fen) {
    if (typeof fen !== "string") return null;
    const fields = fen.trim().split(/\s+/);
    const ranks = fields[0] ? fields[0].split("/") : [];
    if (ranks.length !== 8) return null;

    const board = [];
    for (const rank of ranks) {
      const row = [];
      for (const symbol of rank) {
        if (/^[1-8]$/.test(symbol)) {
          const emptyCount = Number(symbol);
          for (let index = 0; index < emptyCount; index += 1) row.push(null);
        } else if (/^[prnbqkPRNBQK]$/.test(symbol)) {
          row.push({
            type: symbol.toLowerCase(),
            color: symbol === symbol.toUpperCase() ? "w" : "b",
          });
        } else {
          return null;
        }
        if (row.length > 8) return null;
      }
      if (row.length !== 8) return null;
      board.push(row);
    }

    return {
      board,
      turn: fields[1] === "b" ? "b" : "w",
    };
  }

  /*
   * A fork (branch-start) node has at least two move continuations. Result
   * children (draw/resignation records) do not count: they are terminal
   * records, not alternative lines to explore.
   */
  function isForkNode(nodes, node) {
    if (!nodes || !node || !Array.isArray(node.children)) return false;
    let moveChildren = 0;
    for (const childId of node.children) {
      const child = nodes[childId];
      if (child && !child.result && child.move) moveChildren += 1;
    }
    return moveChildren >= 2;
  }

  /*
   * Goal View entries in tree order: fork nodes, flagged nodes, and the
   * pinned node, deduplicated (one entry per node, with every property it
   * has marked). Traversal is iterative and cycle-safe; unreachable or
   * missing nodes are skipped. The tree is not modified.
   */
  function selectGoalNodes(nodes, rootId, pinnedId) {
    const entries = [];
    if (!nodes || !nodes[rootId]) return entries;
    const visited = new Set();
    const stack = [rootId];
    while (stack.length) {
      const id = stack.pop();
      const node = nodes[id];
      if (!node || visited.has(id)) continue;
      visited.add(id);
      const fork = isForkNode(nodes, node);
      const flagged = node.flagged === true;
      const pinned = pinnedId != null && id === pinnedId;
      if (fork || flagged || pinned) entries.push({ node, fork, flagged, pinned });
      const children = Array.isArray(node.children) ? node.children : [];
      for (let i = children.length - 1; i >= 0; i -= 1) stack.push(children[i]);
    }
    return entries;
  }

  // A pinned id is only kept when it names an existing node; anything else
  // (missing in old saves, stale after import/deletion) becomes null.
  function validPinnedId(nodes, pinnedId) {
    return typeof pinnedId === "string" && nodes && nodes[pinnedId] ? pinnedId : null;
  }

  return {
    normalizePromotion,
    sameMove,
    findExistingMoveChild,
    safeNextId,
    normalizePlyRelationships,
    parseFenPosition,
    isForkNode,
    selectGoalNodes,
    validPinnedId,
  };
});
