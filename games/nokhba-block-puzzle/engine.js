export const SIZE = 10;

export const SHAPES = [
  { id: "single", cells: [[0,0]], label: "مربع" },
  { id: "line2", cells: [[0,0],[0,1]], label: "خط قصير" },
  { id: "line3", cells: [[0,0],[0,1],[0,2]], label: "خط ثلاثي" },
  { id: "line4", cells: [[0,0],[0,1],[0,2],[0,3]], label: "خط رباعي" },
  { id: "square", cells: [[0,0],[0,1],[1,0],[1,1]], label: "مربع كبير" },
  { id: "corner", cells: [[0,0],[1,0],[1,1]], label: "زاوية" },
  { id: "tee", cells: [[0,0],[0,1],[0,2],[1,1]], label: "حرف T" },
  { id: "zig", cells: [[0,0],[0,1],[1,1],[1,2]], label: "متعرج" },
  { id: "ell", cells: [[0,0],[1,0],[2,0],[2,1]], label: "حرف L" },
  { id: "cross", cells: [[0,1],[1,0],[1,1],[1,2],[2,1]], label: "صليب" }
];

export function emptyBoard() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

export function canPlace(board, shape, row, col) {
  if (!Array.isArray(board) || board.length !== SIZE || !shape || !Array.isArray(shape.cells)) return false;
  return shape.cells.every(([dr, dc]) => {
    const r = row + dr, c = col + dc;
    return r >= 0 && r < SIZE && c >= 0 && c < SIZE && board[r]?.[c] === 0;
  });
}

export function placeShape(board, shape, row, col) {
  if (!canPlace(board, shape, row, col)) return null;
  const next = board.map(line => line.slice());
  for (const [dr, dc] of shape.cells) next[row + dr][col + dc] = 1;
  const fullRows = next.map((line, i) => line.every(Boolean) ? i : -1).filter(i => i >= 0);
  const fullCols = Array.from({ length: SIZE }, (_, c) => c).filter(c => next.every(line => line[c] === 1));
  for (const r of fullRows) next[r].fill(0);
  for (const c of fullCols) for (let r = 0; r < SIZE; r++) next[r][c] = 0;
  return { board: next, cleared: fullRows.length + fullCols.length, rows: fullRows.length, cols: fullCols.length, placed: shape.cells.length };
}

export function hasAnyMove(board, shapes) {
  return shapes.some(shape => {
    if (!shape) return false;
    for (let row = 0; row < SIZE; row++) {
      for (let col = 0; col < SIZE; col++) {
        if (canPlace(board, shape, row, col)) return true;
      }
    }
    return false;
  });
}

export function randomShapes(random = Math.random) {
  return Array.from({ length: 3 }, () => SHAPES[Math.floor(random() * SHAPES.length)]);
}
