export class MazeGenerator {
  constructor(cols = 25, rows = 25, cellSize = 4) {
    this.cols = cols;
    this.rows = rows;
    this.cellSize = cellSize;
  }

  generate() {
    const grid = Array.from({ length: this.rows }, () => Array(this.cols).fill(1));
    const stack = [];
    const start = { r: 1, c: 1 };
    grid[start.r][start.c] = 0;
    stack.push(start);

    const dirs = [
      { dr: -2, dc: 0 },
      { dr: 2, dc: 0 },
      { dr: 0, dc: -2 },
      { dr: 0, dc: 2 }
    ];

    while (stack.length > 0) {
      const current = stack[stack.length - 1];
      const neighbors = [];

      for (const d of dirs) {
        const nr = current.r + d.dr;
        const nc = current.c + d.dc;
        if (nr > 0 && nr < this.rows - 1 && nc > 0 && nc < this.cols - 1 && grid[nr][nc] === 1) {
          neighbors.push({ r: nr, c: nc, wallR: current.r + d.dr / 2, wallC: current.c + d.dc / 2 });
        }
      }

      if (neighbors.length > 0) {
        const next = neighbors[Math.floor(Math.random() * neighbors.length)];
        grid[next.wallR][next.wallC] = 0;
        grid[next.r][next.c] = 0;
        stack.push({ r: next.r, c: next.c });
      } else {
        stack.pop();
      }
    }

    for (let r = 2; r < this.rows - 2; r += 2) {
      for (let c = 2; c < this.cols - 2; c += 2) {
        if (grid[r][c] === 1 && Math.random() < 0.14) {
          grid[r][c] = 0;
        }
      }
    }

    const goalCell = { r: this.rows - 2, c: this.cols - 2 };
    grid[goalCell.r][goalCell.c] = 0;

    return {
      grid,
      cols: this.cols,
      rows: this.rows,
      cellSize: this.cellSize,
      spawnPos: this.cellToWorld(1, 1),
      goalPos: this.cellToWorld(goalCell.r, goalCell.c)
    };
  }

  cellToWorld(r, c) {
    const offsetX = (this.cols * this.cellSize) / 2;
    const offsetZ = (this.rows * this.cellSize) / 2;
    return {
      x: c * this.cellSize - offsetX + this.cellSize / 2,
      z: r * this.cellSize - offsetZ + this.cellSize / 2
    };
  }
}
