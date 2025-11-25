import { TILE, HUMAN_VARIANT_IMAGES } from './constants.js';

// Humans subsystem moved here

export function updateHumans(game, dt) {
  const damageFromDeepWaterPerSec = 15;
  const damageFromMountainPerSec = 25;
  const damageFromFirePerSec = 40;
  const baseSpeed = 1.5;
  const attackDamage = 20;

  for (const h of game.humans) {
    const cellX = Math.floor(h.x);
    const cellY = Math.floor(h.y);
    const tile = game._getTile(cellX, cellY);

    // Movement AI: random wandering
    if (Math.random() < 0.02) {
      const angle = Math.random() * Math.PI * 2;
      h.vx = Math.cos(angle) * baseSpeed;
      h.vy = Math.sin(angle) * baseSpeed;
    }

    // Water slows movement
    let speedFactor = 1;
    if (tile === TILE.WATER_SHALLOW) speedFactor = 0.6;
    else if (tile === TILE.WATER_MID) speedFactor = 0.5;
    else if (tile === TILE.WATER_DEEP) speedFactor = 0.4;

    let nx = h.x + h.vx * dt * speedFactor;
    let ny = h.y + h.vy * dt * speedFactor;

    if (!game._isWalkable(Math.floor(nx), Math.floor(ny))) {
      h.vx *= -0.7;
      h.vy *= -0.7;
      nx = h.x + h.vx * dt * speedFactor;
      ny = h.y + h.vy * dt * speedFactor;
    }

    nx = Math.min(game.gridWidth - 0.1, Math.max(0.1, nx));
    ny = Math.min(game.gridHeight - 0.1, Math.max(0.1, ny));

    h.x = nx;
    h.y = ny;

    const t2 = game._getTile(Math.floor(h.x), Math.floor(h.y));

    if (t2 === TILE.WATER_DEEP) {
      h.timeInDeepWater += dt;
      if (h.timeInDeepWater >= 10) {
        h.health -= damageFromDeepWaterPerSec * dt;
      }
    } else {
      h.timeInDeepWater = 0;
    }

    if (t2 === TILE.MOUNTAIN) {
      h.health -= damageFromMountainPerSec * dt;
    }
    if (t2 === TILE.FIRE) {
      h.health -= damageFromFirePerSec * dt;
    }

    if (h.attackCooldown > 0) {
      h.attackCooldown -= dt;
    }

    // Rare attacks
    if (Math.random() < 0.0005 && h.attackCooldown <= 0) {
      const target = _findNearbyHuman(game, h, 1.5);
      if (target && target.health > 0) {
        target.health -= attackDamage;
        target.lastHitByHuman = true;
        h.attackCooldown = 5;
      }
    }

    // House-building / reproduction cooldown in days
    const daysElapsed =
      (game.year - 1) * 360 + (game.month - 1) * 30 + (game.day - 1);
    if (h.houseCooldownDays < daysElapsed) {
      if (Math.random() < 0.001 && Math.random() < 0.25) {
        _tryBuildHouseNear(game, h, daysElapsed);
      }
    }
  }
}

export function updateHouses(game, dt) {
  const daysElapsed =
    (game.year - 1) * 360 + (game.month - 1) * 30 + (game.day - 1);
  for (const house of game.houses) {
    const daysSince = daysElapsed - house.lastBirthDay;
    if (daysSince >= 90) {
      if (Math.random() < 0.25) {
        const newX = house.x + 0.5 + (Math.random() - 0.5);
        const newY = house.y + 0.5 + (Math.random() - 0.5);
        game.humans.push({
          x: newX,
          y: newY,
          vx: 0,
          vy: 0,
          health: 100,
          variant: Math.floor(Math.random() * HUMAN_VARIANT_IMAGES.length),
          timeInDeepWater: 0,
          attackCooldown: 0,
          houseCooldownDays: daysElapsed + 60,
          lastHitByHuman: false,
        });
        house.lastBirthDay = daysElapsed;
        game.totalBirths += 1;
      } else {
        house.lastBirthDay = daysElapsed - 80;
      }
    }
  }
  game._reportStats();
}

export function cleanupDeadHumans(game) {
  const before = game.humans.length;
  let murdersThisTick = 0;

  game.humans = game.humans.filter((h) => {
    if (h.health > 0) return true;
    if (h.lastHitByHuman) {
      murdersThisTick += 1;
    }
    return false;
  });

  const after = game.humans.length;
  const diff = before - after;
  if (diff > 0) {
    game.totalDeaths += diff;
    game.totalMurders += murdersThisTick;
    game._reportStats();
  }
}

// helper internal functions (kept private to humans.js)

function _findNearbyHuman(game, source, radius) {
  const r2 = radius * radius;
  let best = null;
  let bestDist = Infinity;
  for (const h of game.humans) {
    if (h === source) continue;
    const dx = h.x - source.x;
    const dy = h.y - source.y;
    const d2 = dx * dx + dy * dy;
    if (d2 <= r2 && d2 < bestDist) {
      bestDist = d2;
      best = h;
    }
  }
  return best;
}

function _tryBuildHouseNear(game, h, daysElapsed) {
  const x = Math.floor(h.x);
  const y = Math.floor(h.y);
  if (!game._inBounds(x, y)) return;
  const tile = game._getTile(x, y);
  if (tile !== TILE.GRASS_LIGHT && tile !== TILE.GRASS_DARK && tile !== TILE.SAND)
    return;

  for (const house of game.houses) {
    const dx = house.x - x;
    const dy = house.y - y;
    if (dx * dx + dy * dy < 9) return;
  }

  let treeFound = null;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const tx = x + dx;
      const ty = y + dy;
      if (!game._inBounds(tx, ty)) continue;
      const ti = game.index(tx, ty);
      const t = game.tiles[ti];
      if (t === TILE.TREE1 || t === TILE.TREE2 || t === TILE.TREE3) {
        treeFound = { x: tx, y: ty, i: ti };
        break;
      }
    }
    if (treeFound) break;
  }
  if (!treeFound) return;

  const ti = treeFound.i;
  const ground = game.groundUnderTree[ti];
  if (ground === TILE.GRASS_LIGHT || ground === TILE.GRASS_DARK || ground === TILE.SAND) {
    game.tiles[ti] = ground;
  } else {
    game.tiles[ti] = TILE.DIRT;
  }
  game.groundUnderTree[ti] = 0;

  game.houses.push({
    x,
    y,
    lastBirthDay: daysElapsed,
  });
  h.houseCooldownDays = daysElapsed + 60;
}