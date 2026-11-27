"use strict";

function readPgnGames(text) {
  // PGN escape lines are for external programs and have no game meaning.
  const source = normalizePgnCastling(text.replace(/^\uFEFF/, "").replace(/^%[^\r\n]*/gm, "").trim());
  if (!source) throw new Error("The file is empty.");
  try {
    return PgnParser.parseGames(source).map(game => ({game}));
  } catch (error) {
    // Recover other games in standard export-format files when one is malformed.
    const parts = PgnParser.split(source.replace(/\r\n?/g, "\n"));
    if (parts.length < 2) {
      const line = error.location?.start.line;
      throw new Error((line ? "Line " + line + ": " : "") + error.message);
    }
    return parts.flatMap(part => {
      try {
        return PgnParser.parseGames(part.all).map(game => ({game}));
      } catch (invalidGame) {
        return [{error:invalidGame.message}];
      }
    });
  }
}

function normalizePgnCastling(source) {
  // Many PGN exporters use zeros. Keep quoted tags and comments verbatim.
  return source.replace(/(\{[^}]*\}|;[^\r\n]*|"(?:\\.|[^"\\])*")|(?<![\w-])0-0(?:-0)?(?![\w-])/g,
    (token, literal) => literal ?? token.replaceAll("0", "O"));
}

function buildPgnTree(game, makeNode, storeMove) {
  const {tags = {}, moves, gameComment} = game;
  if (tags.Variant && !/^(standard|chess)$/i.test(tags.Variant)) {
    throw new Error("Unsupported chess variant: " + tags.Variant);
  }
  const board = new Chess();
  if ((tags.SetUp === "1" || tags.FEN) && !board.load(tags.FEN || "")) {
    throw new Error("The starting FEN is missing or invalid.");
  }

  const pieces = board.fen().split(" ")[0];
  if ((pieces.match(/K/g) || []).length !== 1 || (pieces.match(/k/g) || []).length !== 1) {
    throw new Error("The starting position must contain one king per side.");
  }

  const root = makeNode("n1", null, null, board.fen(), 0);
  const nodes = {[root.id]:root};
  let nextId = 2;
  let variations = 0;

  function replay(line, parent) {
    for (const entry of line) {
      const san = entry.notation.notation.replace(/\+\+$/, "+");
      if (entry.turn !== board.turn()) throw new Error("Wrong side to move at " + san + ".");
      const moveNumber = board.fen().split(" ")[5];
      const move = board.move(san);
      if (!move) throw new Error("Illegal move " + moveNumber + (board.turn() === "w" ? ". " : "... ") + san + ".");
      const node = makeNode("n" + nextId++, parent.id, storeMove(move), board.fen(), parent.ply + 1);
      const annotation = cleanPgnAnnotation({
        before:entry.commentBefore,
        after:entry.commentAfter ?? entry.commentDiag?.comment,
        nags:entry.nag
      });
      if (annotation) node.pgn = annotation;
      nodes[node.id] = node;
      parent.children.push(node.id);
      if (entry.variations.length) {
        for (const variation of entry.variations) {
          if (!variation.length) continue;
          board.load(parent.fen);
          variations++;
          replay(variation, parent);
        }
        board.load(node.fen);
      }
      parent = node;
    }
    return parent;
  }

  const end = replay(moves, root);
  const pgn = cleanPgnMetadata({
    tags,
    comment:typeof gameComment === "string" ? gameComment : gameComment?.comment
  });
  return {nodes, rootId:root.id, currentId:root.id, nextId, pgn, variations, mainLineLength:end.ply};
}

function cleanPgnMetadata(value) {
  if (!value || typeof value !== "object") return null;
  const tags = Object.fromEntries(Object.entries(value.tags || {}).flatMap(([key, entry]) => {
    const text = typeof entry === "object" ? entry?.value : entry;
    if (!/^[A-Za-z0-9_]+$/.test(key)) return [];
    if (typeof text === "string" || Number.isFinite(text)) return [[key,String(text)]];
    return [];
  }));
  return {tags, ...(typeof value.comment === "string" && value.comment ? {comment:value.comment} : {})};
}

function cleanPgnAnnotation(value) {
  if (!value || typeof value !== "object") return null;
  const note = {};
  if (typeof value.before === "string" && value.before) note.before = value.before;
  if (typeof value.after === "string" && value.after) note.after = value.after;
  if (Array.isArray(value.nags)) {
    const nags = value.nags.filter(nag => typeof nag === "string" && /^\$\d+$/.test(nag));
    if (nags.length) note.nags = nags;
  }
  return Object.keys(note).length ? note : null;
}
