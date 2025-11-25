import { TILE } from './constants.js';

// All map generation logic moved here from game.js
export function generateNewMap(game) {
  // Per-map random parameters so each world feels different
  const elevationScale = 1.0 + Math.random() * 1.0; // island vs. flatter
  const elevationFalloff = 1.0 + Math.random() * 1.2;
  const centerOffsetX = -0.25 + Math.random() * 0.5;
  const centerOffsetY = -0.25 + Math.random() * 0.5;
  const waveFreqX = 5 + Math.random() * 6;
  const waveFreqY = 3 + Math.random() * 6;
  const moisturePhaseX = Math.random() * Math.PI * 2;
  const moisturePhaseY = Math.random() * Math.PI * 2;

  // Mode selection: oceanic island maps or continental maps
  const islandMode = Math.random() < 0.45; // ~45% of maps are island-style
  const oceanBias = islandMode ? 0.7 : 0.05; // higher chance of ocean when islandMode

  // Rivers: make long continuous rivers rarer and add many small streams/lakes
  const largeRiverChance = islandMode ? 0.1 : 0.35; // fewer giant rivers on islands
  const largeRiverCount = Math.random() < largeRiverChance ? 1 : 0; // 0 or 1 large river
  const streamCount = 1 + Math.floor(Math.random() * 4); // small streams
  const lakeScattering = 0.002 + Math.random() * 0.006; // chance to place small lakes

  // Improved world generation: elevation + moisture to create land, water, hills, mountains
  for (let y = 0; y < game.gridHeight; y++) {
    for (let x = 0; x < game.gridWidth; x++) {
      const i = game.index(x, y);

      const nx = x / game.gridWidth;
      const ny = y / game.gridHeight;

      // Simple elevation: center higher for islands, or gentle central bias for continenetal
      const cx = nx - 0.5 + centerOffsetX;
      const cy = ny - 0.5 + centerOffsetY;
      const dist = Math.sqrt(cx * cx + cy * cy);
      let elevation = elevationScale - dist * elevationFalloff;
      elevation += Math.sin(nx * waveFreqX) * 0.075 + Math.cos(ny * waveFreqY) * 0.075;
      // Add some small random bumps for lakes/pond hollows
      elevation += (Math.random() - 0.5) * 0.08;

      // Moisture to help decide water / grass variants
      let moisture =
        0.5 +
        Math.sin(nx * 5 + ny * 3 + moisturePhaseX) * 0.22 +
        Math.cos(nx * 2 - ny * 4 + moisturePhaseY) * 0.22;

      // Slight ocean bias for island mode (pushes many edge tiles to water)
      if (islandMode) {
        elevation -= Math.pow(dist, 1.6) * 0.9;
      } else {
        elevation -= Math.pow(dist, 1.1) * oceanBias;
      }

      // Clamp
      elevation = Math.max(-1.0, Math.min(1.5, elevation));
      moisture = Math.max(0, Math.min(1, moisture));

      let tile;

      // Deep ocean / lakes
      if (elevation < -0.12) {
        tile = TILE.WATER_DEEP;
      } else if (elevation < 0.01) {
        // Shoreline / shallow water
        tile = Math.random() < 0.55 ? TILE.WATER_SHALLOW : TILE.WATER_MID;
      } else {
        // Land
        // Lower thresholds so hills/mountains are rarer overall
        if (elevation > 1.28) {
          tile = TILE.MOUNTAIN;
        } else if (elevation > 1.08) {
          tile = TILE.HILL;
        } else {
          // Grassland / plains
          if (moisture > 0.6) {
            tile = TILE.GRASS_DARK;
          } else {
            tile = TILE.GRASS_LIGHT;
          }
        }
      }

      game.tiles[i] = tile;
      game.fireIntensity[i] = 0;
      game.groundUnderTree[i] = 0;
    }
  }

  // Second pass: add sand along coasts next to water (reduced amount)
  for (let y = 0; y < game.gridHeight; y++) {
    for (let x = 0; x < game.gridWidth; x++) {
      const i = game.index(x, y);
      const t = game.tiles[i];

      if (t === TILE.GRASS_LIGHT || t === TILE.GRASS_DARK) {
        const nearWater = game._hasNeighborOfType(x, y, (nt) =>
          nt === TILE.WATER_SHALLOW ||
          nt === TILE.WATER_MID ||
          nt === TILE.WATER_DEEP
        );
        if (nearWater && Math.random() < 0.30) {
          game.tiles[i] = TILE.SAND;
        }
      }
    }
  }

  // Scatter small random sand patches inland for variety (rare)
  for (let s = 0; s < Math.floor((game.gridWidth * game.gridHeight) * 0.0025); s++) {
    const sx = Math.floor(Math.random() * game.gridWidth);
    const sy = Math.floor(Math.random() * game.gridHeight);
    const si = game.index(sx, sy);
    const st = game.tiles[si];
    if (st === TILE.GRASS_LIGHT || st === TILE.GRASS_DARK) {
      if (Math.random() < 0.12) {
        game.tiles[si] = TILE.SAND;
      }
    }
  }

  // Create a few scattered inland lakes (small ponds)
  const lakeAttempts = Math.floor((game.gridWidth * game.gridHeight) * lakeScattering);
  for (let a = 0; a < lakeAttempts; a++) {
    const lx = Math.floor(Math.random() * game.gridWidth);
    const ly = Math.floor(Math.random() * game.gridHeight);
    const li = game.index(lx, ly);
    const lt = game.tiles[li];
    if (lt === TILE.GRASS_LIGHT || lt === TILE.GRASS_DARK) {
      const lakeRadius = 1 + Math.floor(Math.random() * 3);
      if (Math.random() < 0.45) {
        for (let dy = -lakeRadius; dy <= lakeRadius; dy++) {
          for (let dx = -lakeRadius; dx <= lakeRadius; dx++) {
            const x = lx + dx;
            const y = ly + dy;
            if (!game._inBounds(x, y)) continue;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist <= lakeRadius + 0.2) {
              const ii = game.index(x, y);
              // Only convert grass to water (avoid carving into ocean)
              if (game.tiles[ii] === TILE.GRASS_LIGHT || game.tiles[ii] === TILE.GRASS_DARK || game.tiles[ii] === TILE.SAND) {
                game.tiles[ii] = TILE.WATER_SHALLOW;
                game.fireIntensity[ii] = 0;
                game.groundUnderTree[ii] = 0;
              }
            }
          }
        }
      }
    }
  }

  // Add a small number of large rivers (rare) and several small sinuous streams
  // Large rivers are longer and straighter; streams are short meandering paths
  if (largeRiverCount > 0) {
    for (let r = 0; r < largeRiverCount; r++) {
      const vertical = Math.random() < 0.5;
      const amplitude = game.gridHeight * (0.06 + Math.random() * 0.06);
      const thickness = 1 + Math.floor(Math.random() * 2);
      const phase = Math.random() * Math.PI * 2;
      if (!vertical) {
        for (let x = 0; x < game.gridWidth; x++) {
          const baseY = Math.floor(
            game.gridHeight / 2 +
              Math.sin((x / game.gridWidth) * Math.PI * 2 + phase) * amplitude
          );
          for (let off = -thickness; off <= thickness; off++) {
            const y = baseY + off;
            if (!game._inBounds(x, y)) continue;
            const i = game.index(x, y);
            const dist = Math.abs(off);
            let waterTile = TILE.WATER_SHALLOW;
            if (dist === 0) waterTile = TILE.WATER_MID;
            game.tiles[i] = waterTile;
            game.fireIntensity[i] = 0;
            game.groundUnderTree[i] = 0;
          }
        }
      } else {
        for (let y = 0; y < game.gridHeight; y++) {
          const baseX = Math.floor(
            game.gridWidth / 2 +
              Math.sin((y / game.gridHeight) * Math.PI * 2 + phase) * amplitude
          );
          for (let off = -thickness; off <= thickness; off++) {
            const x = baseX + off;
            if (!game._inBounds(x, y)) continue;
            const i = game.index(x, y);
            const dist = Math.abs(off);
            let waterTile = TILE.WATER_SHALLOW;
            if (dist === 0) waterTile = TILE.WATER_MID;
            game.tiles[i] = waterTile;
            game.fireIntensity[i] = 0;
            game.groundUnderTree[i] = 0;
          }
        }
      }
    }
  }

  // Streams: many short meandering water features starting near higher moisture spots
  for (let s = 0; s < streamCount; s++) {
    let sx = Math.floor(Math.random() * game.gridWidth);
    let sy = Math.floor(Math.random() * game.gridHeight);
    // bias streams to start on higher moisture/near edges of shallow water
    for (let step = 0; step < 40; step++) {
      if (!game._inBounds(sx, sy)) break;
      const i = game.index(sx, sy);
      if (game.tiles[i] === TILE.GRASS_LIGHT || game.tiles[i] === TILE.GRASS_DARK) break;
      sx = Math.floor(Math.random() * game.gridWidth);
      sy = Math.floor(Math.random() * game.gridHeight);
    }
    const length = 8 + Math.floor(Math.random() * 20);
    let dirX = (Math.random() < 0.5 ? -1 : 1);
    let dirY = (Math.random() < 0.5 ? -1 : 1);
    for (let l = 0; l < length; l++) {
      if (!game._inBounds(sx, sy)) break;
      const i = game.index(sx, sy);
      if (game.tiles[i] === TILE.GRASS_LIGHT || game.tiles[i] === TILE.GRASS_DARK || game.tiles[i] === TILE.SAND) {
        game.tiles[i] = TILE.WATER_SHALLOW;
        game.fireIntensity[i] = 0;
        game.groundUnderTree[i] = 0;
      }
      // meander
      if (Math.random() < 0.6) sx += dirX;
      if (Math.random() < 0.6) sy += dirY;
      if (Math.random() < 0.2) { dirX *= -1; }
      if (Math.random() < 0.2) { dirY *= -1; }
      // small chance to branch
      if (Math.random() < 0.05) {
        let bx = sx + (Math.random() < 0.5 ? -1 : 1);
        let by = sy + (Math.random() < 0.5 ? -1 : 1);
        if (game._inBounds(bx, by)) {
          const bi = game.index(bx, by);
          if (game.tiles[bi] === TILE.GRASS_LIGHT || game.tiles[bi] === TILE.GRASS_DARK) {
            game.tiles[bi] = TILE.WATER_SHALLOW;
            game.fireIntensity[bi] = 0;
            game.groundUnderTree[bi] = 0;
          }
        }
      }
    }
  }

  // Scatter tree clusters (trees only on grass)
  const treeClusterCount = 110 + Math.floor(Math.random() * 60);
  for (let c = 0; c < treeClusterCount; c++) {
    const cx = Math.floor(Math.random() * game.gridWidth);
    const cy = Math.floor(Math.random() * game.gridHeight);
    const radius = 2 + Math.floor(Math.random() * 6);
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if (!game._inBounds(x, y)) continue;
        const distSq = dx * dx + dy * dy;
        if (distSq > radius * radius) continue;

        const i = game.index(x, y);
        const baseTile = game.tiles[i];
        if (
          baseTile === TILE.GRASS_LIGHT ||
          baseTile === TILE.GRASS_DARK
        ) {
          if (Math.random() < 0.55 + Math.random() * 0.15) {
            let nearbyTrees = 0;
            for (let ny = -1; ny <= 1; ny++) {
              for (let nx = -1; nx <= 1; nx++) {
                if (nx === 0 && ny === 0) continue;
                const tx = x + nx;
                const ty = y + ny;
                if (!game._inBounds(tx, ty)) continue;
                const tt = game.tiles[game.index(tx, ty)];
                if (tt === TILE.TREE1 || tt === TILE.TREE2 || tt === TILE.TREE3) {
                  nearbyTrees++;
                }
              }
            }
            if (nearbyTrees <= 3) {
              const treeType = [TILE.TREE1, TILE.TREE2, TILE.TREE3][
                Math.floor(Math.random() * 3)
              ];
              game.groundUnderTree[i] = baseTile;
              game.tiles[i] = treeType;
            }
          }
        }
      }
    }
  }

  // Additional scatter pass
  const scatterCount = Math.floor(game.gridWidth * game.gridHeight * 0.04);
  for (let s = 0; s < scatterCount; s++) {
    const sx = Math.floor(Math.random() * game.gridWidth);
    const sy = Math.floor(Math.random() * game.gridHeight);
    const si = game.index(sx, sy);
    const st = game.tiles[si];
    if (st === TILE.GRASS_LIGHT || st === TILE.GRASS_DARK) {
      if (Math.random() < 0.25) {
        const placeType = [TILE.TREE1, TILE.TREE2, TILE.TREE3][
          Math.floor(Math.random() * 3)
        ];
        let nearby = 0;
        for (let ny = -1; ny <= 1; ny++) {
          for (let nx = -1; nx <= 1; nx++) {
            if (nx === 0 && ny === 0) continue;
            const tx = sx + nx;
            const ty = sy + ny;
            if (!game._inBounds(tx, ty)) continue;
            const tt = game.tiles[game.index(tx, ty)];
            if (tt === TILE.TREE1 || tt === TILE.TREE2 || tt === TILE.TREE3) nearby++;
          }
        }
        if (nearby <= 3) {
          game.groundUnderTree[si] = st;
          game.tiles[si] = placeType;
          if (Math.random() < 0.18) {
            const nx = sx + (Math.random() < 0.5 ? -1 : 1);
            const ny = sy + (Math.random() < 0.5 ? -1 : 1);
            if (game._inBounds(nx, ny)) {
              const ni = game.index(nx, ny);
              if (game.tiles[ni] === st) {
                game.groundUnderTree[ni] = st;
                game.tiles[ni] = [TILE.TREE1, TILE.TREE2, TILE.TREE3][
                  Math.floor(Math.random() * 3)
                ];
              }
            }
          }
        }
      }
    }
  }

  // Enforce a hard cap on gray pixels (hills + mountains) but allow small varied clusters
  const maxGrayTiles = 25;
  for (let i = 0; i < game.tiles.length; i++) {
    if (game.tiles[i] === TILE.HILL || game.tiles[i] === TILE.MOUNTAIN) {
      game.tiles[i] = TILE.GRASS_DARK;
    }
  }

  let placedGray = 0;
  const clusterCount = 2 + Math.floor(Math.random() * 6); // 2..7 clusters
  for (let c = 0; c < clusterCount; c++) {
    if (placedGray >= maxGrayTiles) break;
    const cx = Math.floor(Math.random() * game.gridWidth);
    const cy = Math.floor(Math.random() * game.gridHeight);
    const size = 2 + Math.floor(Math.random() * 9); // 2..10
    const radius = Math.max(1, Math.floor(size / 2));
    const shape = ['circle', 'square', 'irregular'][Math.floor(Math.random() * 3)];

    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (placedGray >= maxGrayTiles) break;
        const x = cx + dx;
        const y = cy + dy;
        if (!game._inBounds(x, y)) continue;
        const i = game.index(x, y);
        const base = game.tiles[i];
        if (base !== TILE.GRASS_LIGHT && base !== TILE.GRASS_DARK) continue;

        let place = false;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (shape === 'circle') {
          if (dist <= radius + 0.3) place = true;
        } else if (shape === 'square') {
          if (Math.abs(dx) <= Math.floor((size - 1) / 2) && Math.abs(dy) <= Math.floor((size - 1) / 2)) place = true;
        } else {
          const centerFactor = 1 - dist / (radius + 0.001);
          const prob = 0.25 + 0.7 * centerFactor;
          if (Math.random() < prob) place = true;
        }

        if (!place) continue;

        const mountainChance = shape === 'circle' ? 0.22 : 0.12;
        const nearCenterBoost = dist < radius * 0.5 ? 0.2 : 0;
        const isMountain = Math.random() < (mountainChance + nearCenterBoost);

        game.tiles[i] = isMountain ? TILE.MOUNTAIN : TILE.HILL;
        placedGray++;
      }
    }
  }

  if (placedGray > maxGrayTiles) {
    let trimmed = 0;
    for (let y = 0; y < game.gridHeight && trimmed < (placedGray - maxGrayTiles); y++) {
      for (let x = 0; x < game.gridWidth && trimmed < (placedGray - maxGrayTiles); x++) {
        const i = game.index(x, y);
        if (game.tiles[i] === TILE.HILL || game.tiles[i] === TILE.MOUNTAIN) {
          game.tiles[i] = TILE.GRASS_DARK;
          trimmed++;
        }
      }
    }
  }

  game.humans = [];
  game.houses = [];
  game.meteors = [];
  game.totalDeaths = 0;
  game.totalMurders = 0;
  game.totalBirths = 0;
  game.day = 1;
  game.month = 1;
  game.year = 1;
  game.dayAccumulator = 0;
  game.time = 0;
  game._reportStats();
}