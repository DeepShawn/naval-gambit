import { SHIPS, SIZE, inside, cells, occupant, valid } from './rules.mjs';

export const OPEN = 0,
  MISS = 1,
  HIT = 2,
  SUNK = 3;
export const key = ({ x, y }) => x + SIZE * y;
export const point = (i) => ({ x: i % SIZE, y: Math.floor(i / SIZE) });

function board(fleet) {
  if (!valid(fleet)) throw new Error('舰队布阵无效');
  return {
    fleet: fleet.map(({ x, y, vertical }) => ({ x, y, vertical })),
    marks: new Uint8Array(SIZE * SIZE),
    wrecks: SHIPS.map(() => null),
    remaining: SHIPS.length,
    hits: 0,
  };
}

export class Battle {
  #seas;
  turn = 0;
  moves = 0;
  winner = null;
  last = null;
  constructor(first, second) {
    this.#seas = [board(first), board(second)];
  }

  // No identity, heading or length is disclosed on a partial hit.
  report(side) {
    const { marks, wrecks, remaining, hits } = this.#seas[side];
    return { marks: marks.slice(), wrecks: wrecks.map((p) => p && { ...p }), remaining, hits };
  }
  view(side) {
    return {
      fleet: this.#seas[side].fleet.map((p) => ({ ...p })),
      home: this.report(side),
      away: this.report(1 - side),
    };
  }
  canShoot(side, cell) {
    return (
      this.winner === null &&
      this.turn === side &&
      !!cell &&
      inside(cell) &&
      this.#seas[1 - side].marks[key(cell)] === OPEN
    );
  }
  shoot(side, cell) {
    if (!this.canShoot(side, cell)) return null;
    const target = this.#seas[1 - side];
    const i = occupant(target.fleet, cell);
    const index = key(cell);
    target.marks[index] = i < 0 ? MISS : HIT;
    let sunk = null;
    if (i !== -1) {
      target.hits++;
      const squares = cells(i, target.fleet[i]).map(key);
      if (squares.every((k) => target.marks[k] === HIT)) {
        for (const k of squares) target.marks[k] = SUNK;
        target.wrecks[i] = { ...target.fleet[i] };
        sunk = i;
        if (--target.remaining === 0) this.winner = side;
      }
    }
    this.moves++;
    this.last = { side, cell: point(index), hit: i !== -1, sunk, winner: this.winner };
    if (this.winner === null) this.turn = 1 - side;
    return this.last;
  }
}
