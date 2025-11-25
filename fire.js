import { TILE } from './constants.js';

// Fire update logic moved here
export function updateFire(game, dt) {
  const newTiles = game.tiles.slice();
  const newIntensity = new Float32Array(game.fireIntensity.length);

  const isWater = (t) =>
    t === TILE.WATER_SHALLOW ||
    t === TILE.WATER_MID ||
    t === TILE.WATER_DEEP;
  const isFlammable = (t) =>
    t === TILE.GRASS_LIGHT ||
    t === TILE.GRASS_DARK ||
    t === TILE.SAND ||
    t === TILE.DIRT ||
    t === TILE.ROAD ||
    t === TILE.TREE1 ||
    t === TILE.TREE2 ||
    t === TILE.TREE3;

  for (let y = 0; y < game.gridHeight; y++) {
    for (let x = 0; x < game.gridWidth; x++) {
      const i = game.index(x, y);
      const tile = game.tiles[i];
      let intensity = game.fireIntensity[i];

      if (tile === TILE.FIRE || intensity > 0) {
        intensity += (Math.random() - 0.5) * 0.8 * dt;

        const dirs = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1]
        ];
        let nearWater = false;
        for (const [dx, dy] of dirs) {
          const nx = x + dx;
          const ny = y + dy;
          if (!game._inBounds(nx, ny)) continue;
          const ni = game.index(nx, ny);
          const nt = game.tiles[ni];

          if (isWater(nt)) {
            nearWater = true;
          } else if (isFlammable(nt) && nt !== TILE.FIRE) {
            if (Math.random() < 0.7 * dt) {
              newTiles[ni] = TILE.FIRE;
              newIntensity[ni] = Math.max(newIntensity[ni], 0.6);
            }
          }
        }

        const decay = nearWater ? 1.0 : 0.25;
        intensity -= decay * dt;

        if (intensity <= 0.1 || nearWater) {
          newTiles[i] = TILE.DIRT;
          intensity = 0;
        } else {
          newTiles[i] = TILE.FIRE;
        }
      }

      newIntensity[i] = Math.max(0, Math.min(1, intensity));
    }
  }

  game.tiles = newTiles;
  game.fireIntensity = newIntensity;
}