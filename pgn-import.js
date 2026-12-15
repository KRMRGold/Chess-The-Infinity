"use strict";

function readPgnGames(text) {
  // PGN escape lines are for external programs and have no game meaning.
  const source = normalizePgnCastling(text.replace(/^\uFEFF/, "").replace(/^%[^\r\n]*/gm, "").trim());
  if (!source) throw new Error("No PGN text found.");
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

const PGN_STANDARD_START_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const PGN_RESULT_TOKENS = new Set(["1-0", "0-1", "1/2-1/2", "*"]);

function pgnTagValue(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]+/g, " ");
}

function pgnCommentToken(text) {
  // Braces would end the comment early; keep the words, drop the braces.
  return "{ " + String(text).replace(/[{}]/g, "").replace(/\s+/g, " ").trim() + " }";
}

function pgnResultFromNode(node) {
  if (!node?.result) return null;
  if (node.result.type === "draw") return "1/2-1/2";
  if (node.result.type === "resignation") {
    return node.result.resigning === "w" ? "0-1" : "1-0";
  }
  return null;
}

function pgnLineEndResult(nodes, endNode) {
  for (const childId of endNode.children || []) {
    const result = pgnResultFromNode(nodes[childId]);
    if (result) return result;
  }
  return null;
}

function pgnSanForNode(nodes, node) {
  if (node.move?.san) return node.move.san;
  const parent = nodes[node.parentId];
  if (parent && typeof Chess === "function") {
    const board = new Chess(parent.fen);
    const move = board.move({
      from: node.move.from, to: node.move.to, promotion: node.move.promotion || undefined
    });
    if (move) return move.san;
  }
  throw new Error("A position is missing its move notation.");
}

// Renders one line starting with firstChild (a move child of parentNode),
// following first move-children as the continuation and parenthesizing the
// other move-children as variations, recursively.
function renderPgnLine(nodes, parentNode, firstChild, isVariation = false, options = {}) {
  const tokens = [];
  let parent = parentNode;
  let chosen = firstChild;
  let endNode = parentNode;
  let needBlackNumber = true;
  while (chosen) {
    const note = chosen.pgn || {};
    if (note.before) { tokens.push(pgnCommentToken(note.before)); needBlackNumber = true; }
    const fenParts = parent.fen.split(" ");
    const moveNumber = fenParts[5] || "1";
    const isWhite = chosen.move.color === "w";
    const prefix = isWhite ? moveNumber + ". " : needBlackNumber ? moveNumber + "... " : "";
    tokens.push(prefix + pgnSanForNode(nodes, chosen));
    needBlackNumber = false;
    if (Array.isArray(note.nags)) tokens.push(...note.nags);
    if (note.after) { tokens.push(pgnCommentToken(note.after)); needBlackNumber = true; }

    // The caller already emitted this move's siblings as variations, so a
    // variation line must not re-emit them at its first step.
    const moveChildren = options.variations === false || (isVariation && parent === parentNode) ? [] :
      (parent.children || []).map(id => nodes[id]).filter(child => child?.move);
    for (const variation of moveChildren) {
      if (variation.id === chosen.id) continue;
      const rendered = renderPgnLine(nodes, parent, variation, true, options);
      // Result tokens are only valid at the end of the whole game, so a
      // variation ending in resignation/draw records it as a comment.
      const endResult = (rendered.endNode.children || [])
        .map(id => nodes[id]).find(child => child?.result)?.result;
      const resultNote = endResult?.type === "draw" ? " { Draw agreed }" :
        endResult?.type === "resignation"
          ? " { " + (endResult.resigning === "w" ? "White" : "Black") + " resigned }"
          : "";
      tokens.push("(" + rendered.text + resultNote + ")");
      needBlackNumber = true;
    }

    endNode = chosen;
    parent = chosen;
    const kids = (parent.children || []).map(id => nodes[id]).filter(child => child?.move);
    chosen = (options.pathIds && kids.find(child => options.pathIds.has(child.id))) || kids[0] || null;
  }
  return { text: tokens.join(" "), endNode };
}

function wrapPgnMovetext(text, width = 80) {
  const lines = [];
  let line = "";
  for (const token of text.split(" ")) {
    if (!token) continue;
    if (line && line.length + 1 + token.length > width) {
      lines.push(line);
      line = token;
    } else {
      line = line ? line + " " + token : token;
    }
  }
  if (line) lines.push(line);
  return lines.join("\n");
}

// Builds a complete PGN game from a tree. Main line = first-child path;
// other continuations become parenthesized variations. Headers come from
// imported PGN metadata when present, with sensible defaults otherwise.
function buildPgnExport(nodes, rootId, metadata, options = {}) {
  const root = nodes[rootId];
  if (!root) throw new Error("Root position is missing.");
  const tags = (metadata && typeof metadata === "object" && metadata.tags) || {};

  const rootKids = (root.children || []).map(id => nodes[id]).filter(child => child?.move);
  const firstChild = (options.pathIds && rootKids.find(child => options.pathIds.has(child.id))) || rootKids[0];
  const line = firstChild
    ? renderPgnLine(nodes, root, firstChild, false, options)
    : { text: "", endNode: root };

  let result = pgnLineEndResult(nodes, line.endNode);
  if (!result && typeof Chess === "function") {
    const board = new Chess(line.endNode.fen);
    if (board.in_checkmate()) result = board.turn() === "w" ? "0-1" : "1-0";
  }
  if (!result && PGN_RESULT_TOKENS.has(tags.Result)) result = tags.Result;
  if (!result && typeof Chess === "function") {
    const board = new Chess(line.endNode.fen);
    if (board.in_stalemate() || board.in_draw()) result = "1/2-1/2";
  }
  if (!result) result = "*";

  const now = new Date();
  const today = now.getFullYear() + "." +
    String(now.getMonth() + 1).padStart(2, "0") + "." +
    String(now.getDate()).padStart(2, "0");
  const roster = [
    ["Event", tags.Event || "Chess the Infinity"],
    ["Site", tags.Site || "Chess the Infinity"],
    ["Date", tags.Date || today],
    ["Round", tags.Round || "-"],
    ["White", tags.White || "?"],
    ["Black", tags.Black || "?"],
    ["Result", result]
  ];
  const rosterKeys = new Set([...roster.map(([key]) => key), "SetUp", "FEN"]);
  const extraTags = Object.entries(tags)
    .filter(([key, value]) => !rosterKeys.has(key) &&
      /^[A-Za-z0-9_]+$/.test(key) && value !== "" && value != null);
  const headerLines = [...roster, ...extraTags]
    .map(([key, value]) => "[" + key + " \"" + pgnTagValue(value) + "\"]");
  if (root.fen !== PGN_STANDARD_START_FEN) {
    headerLines.push("[SetUp \"1\"]", "[FEN \"" + pgnTagValue(root.fen) + "\"]");
  }

  const movetextTokens = [];
  if (metadata?.comment) movetextTokens.push(pgnCommentToken(metadata.comment));
  if (line.text) movetextTokens.push(line.text);
  movetextTokens.push(result);

  return headerLines.join("\n") + "\n\n" +
    wrapPgnMovetext(movetextTokens.join(" ")) + "\n";
}
