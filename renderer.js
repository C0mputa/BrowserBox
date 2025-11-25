import { TILE, TILE_COLORS } from './constants.js';

export function renderGame(game) {
  const ctx = game.ctx;
  const w = game.canvas.width;
  const h = game.canvas.height;

  ctx.clearRect(0, 0, w, h);

  const cs = game.cellSize;
  const offsetX = (w - game.gridWidth * cs) / 2;
  const offsetY = (h - game.gridHeight * cs) / 2;

  // tiles
  for (let y = 0; y < game.gridHeight; y++) {
    for (let x = 0; x < game.gridWidth; x++) {
      const i = game.index(x, y);
      const t = game._getTile(x, y);
      let color;

      if (t === TILE.TREE1 || t === TILE.TREE2 || t === TILE.TREE3) {
        const ground = game.groundUnderTree[i];
        if (
          ground === TILE.GRASS_LIGHT ||
          ground === TILE.GRASS_DARK ||
          ground === TILE.SAND
        ) {
          color = TILE_COLORS[ground];
        } else {
          color = TILE_COLORS[TILE.GRASS_DARK];
        }
      } else {
        color = TILE_COLORS[t] || TILE_COLORS[TILE.EMPTY];
      }

      const screenX = offsetX + x * cs;
      const screenY = offsetY + y * cs;
      ctx.fillStyle = color;
      ctx.fillRect(screenX, screenY, cs, cs);
    }
  }

  // fire overlay and trees
  for (let y = 0; y < game.gridHeight; y++) {
    for (let x = 0; x < game.gridWidth; x++) {
      const t = game._getTile(x, y);
      const screenX = offsetX + x * cs;
      const screenY = offsetY + y * cs;

      if (t === TILE.FIRE) {
        const intensity = game.fireIntensity[game.index(x, y)] || 0.7;
        const phaseBase = (game.time * 1.5 + (x + y) * 0.3) % 1;
        let color;
        if (phaseBase < 0.33) color = `rgba(255,230,120,${0.5 + 0.4 * intensity})`;
        else if (phaseBase < 0.66) color = `rgba(255,140,70,${0.5 + 0.4 * intensity})`;
        else color = `rgba(255,70,40,${0.5 + 0.4 * intensity})`;
        ctx.fillStyle = color;
        ctx.fillRect(screenX, screenY, cs, cs);
      }

      if (t === TILE.TREE1 || t === TILE.TREE2 || t === TILE.TREE3) {
        const img = game.images.trees[t];
        if (img && img.complete) {
          ctx.drawImage(img, screenX, screenY - cs * 0.5, cs, cs * 1.5);
        }
      }
    }
  }

  // houses
  for (const house of game.houses) {
    const screenX = offsetX + house.x * cs;
    const screenY = offsetY + house.y * cs;
    const img = game.images.house;
    if (img && img.complete) {
      ctx.drawImage(img, screenX, screenY - cs * 0.6, cs * 1.2, cs * 1.2);
    } else {
      ctx.fillStyle = '#c98a4a';
      ctx.fillRect(screenX + cs * 0.1, screenY + cs * 0.1, cs * 0.8, cs * 0.8);
    }
  }

  // humans
  for (const hmn of game.humans) {
    const screenX = offsetX + hmn.x * cs;
    let screenY = offsetY + hmn.y * cs;
    const img = game.images.humans[hmn.variant];
    const size = cs * 0.9;
    const speed = Math.sqrt(hmn.vx * hmn.vx + hmn.vy * hmn.vy);

    // Small vertical bounce when moving
    let bounceOffset = 0;
    if (speed > 0.05) {
      bounceOffset =
        Math.sin(game.time * 6 + hmn.x * 0.3 + hmn.y * 0.3) * (cs * 0.08);
    }
    screenY += bounceOffset;

    const drawX = screenX - size / 2;
    const drawY = screenY - size * 0.9;
    if (img && img.complete) {
      ctx.drawImage(img, drawX, drawY, size, size * 1.2);
    } else {
      ctx.fillStyle = '#ffe6a3';
      ctx.fillRect(screenX - cs * 0.25, screenY - cs * 0.5, cs * 0.5, cs * 0.5);
    }

    // health bar
    const hpPct = Math.max(0, hmn.health) / 100;
    const barW = cs * 0.6;
    const barH = 2;
    ctx.fillStyle = '#00000088';
    ctx.fillRect(screenX - barW / 2, screenY - cs * 0.6 - barH, barW, barH);
    ctx.fillStyle = hpPct > 0.5 ? '#5fd35f' : '#e25555';
    ctx.fillRect(
      screenX - barW / 2,
      screenY - cs * 0.6 - barH,
      barW * hpPct,
      barH
    );
  }
}