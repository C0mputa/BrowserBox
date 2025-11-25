import {
  TILE,
  TILE_COLORS,
  HUMAN_VARIANT_IMAGES,
  TREE_IMAGES,
  HOUSE_IMAGE_SRC
} from './constants.js';
import { renderGame } from './renderer.js';
import { loadImages } from './assets.js';
import { generateNewMap } from './mapgen.js';
import { updateFire } from './fire.js';
import { updateHumans, updateHouses, cleanupDeadHumans } from './humans.js';

export class BrowserBoxGame {
  constructor(canvas, { onStatsUpdate } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onStatsUpdate = onStatsUpdate || (() => {});

    // Finer grid for higher "pixel" resolution
    this.gridWidth = 128;
    this.gridHeight = 72;
    this.cellSize = 8;

    this.tiles = new Uint8Array(this.gridWidth * this.gridHeight);
    this.fireIntensity = new Float32Array(this.gridWidth * this.gridHeight);
    // Ground type under trees so grass shows through
    this.groundUnderTree = new Uint8Array(this.gridWidth * this.gridHeight);

    this.humans = [];
    this.houses = [];
    this.meteors = [];

    this.totalDeaths = 0;
    this.totalMurders = 0;
    this.totalBirths = 0;

    this.day = 1;
    this.month = 1;
    this.year = 1;
    this.dayAccumulator = 0;
    this.time = 0; // global time for animations

    this.lastTime = performance.now();
    this.running = false;

    this.images = {
      humans: [],
      trees: {},
      house: null
    };

    // delegate image loading to assets module
    loadImages(this.images);

    // generate map via mapgen module
    generateNewMap(this);
  }

  resize() {
    const cellW = Math.floor(this.canvas.width / this.gridWidth);
    const cellH = Math.floor(this.canvas.height / this.gridHeight);
    this.cellSize = Math.max(2, Math.min(cellW, cellH));
  }

  index(x, y) {
    return y * this.gridWidth + x;
  }

  // generateNewMap now lives in mapgen.js; provide a small wrapper
  generateNewMap() {
    generateNewMap(this);
  }

  _hasNeighborOfType(x, y, predicate) {
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ];
    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (!this._inBounds(nx, ny)) continue;
      const t = this.tiles[this.index(nx, ny)];
      if (predicate(t)) return true;
    }
    return false;
  }

  paintAt(px, py, brushName, size) {
    const cx = Math.floor(px / this.cellSize);
    const cy = Math.floor(py / this.cellSize);
    const radius = size - 1;

    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= this.gridWidth || y >= this.gridHeight)
          continue;
        const distSq = dx * dx + dy * dy;
        if (distSq > radius * radius + 0.5) continue;

        const i = this.index(x, y);
        if (brushName === 'empty') {
          this.tiles[i] = TILE.EMPTY;
          this.fireIntensity[i] = 0;
          this.groundUnderTree[i] = 0;
          continue;
        }

        let tile = TILE.EMPTY;
        switch (brushName) {
          case 'sand':
            tile = TILE.SAND;
            break;
          case 'grass_light':
            tile = TILE.GRASS_LIGHT;
            break;
          case 'grass_dark':
            tile = TILE.GRASS_DARK;
            break;
          case 'water_shallow':
            tile = TILE.WATER_SHALLOW;
            break;
          case 'water_mid':
            tile = TILE.WATER_MID;
            break;
          case 'water_deep':
            tile = TILE.WATER_DEEP;
            break;
          case 'hill':
            tile = TILE.HILL;
            break;
          case 'mountain':
            tile = TILE.MOUNTAIN;
            break;
          case 'road':
            tile = TILE.ROAD;
            break;
          case 'fire':
            tile = TILE.FIRE;
            this.fireIntensity[i] = 1;
            break;
          case 'dirt':
            tile = TILE.DIRT;
            break;
          case 'tree1':
            tile = TILE.TREE1;
            break;
          case 'tree2':
            tile = TILE.TREE2;
            break;
          case 'tree3':
            tile = TILE.TREE3;
            break;
          case 'tree_random':
            tile = [TILE.TREE1, TILE.TREE2, TILE.TREE3][
              Math.floor(Math.random() * 3)
            ];
            break;
        }

        // If placing a tree, only allow on grass and remember ground underneath
        if (tile === TILE.TREE1 || tile === TILE.TREE2 || tile === TILE.TREE3) {
          const currentBase = this.tiles[i];
          if (
            currentBase === TILE.GRASS_LIGHT ||
            currentBase === TILE.GRASS_DARK
          ) {
            this.groundUnderTree[i] = currentBase;
            this.tiles[i] = tile;
          }
          // If not grass, skip placing the tree and leave tile unchanged
        } else {
          this.tiles[i] = tile;
          // Non-tree placement clears stored groundUnderTree
          this.groundUnderTree[i] = 0;
          if (tile !== TILE.FIRE) {
            this.fireIntensity[i] = 0;
          }
        }
      }
    }
  }

  placeHumanAt(px, py) {
    const x = Math.floor(px / this.cellSize) + 0.5;
    const y = Math.floor(py / this.cellSize) + 0.5;
    if (x < 0 || y < 0 || x >= this.gridWidth || y >= this.gridHeight) return;

    const variant = Math.floor(Math.random() * HUMAN_VARIANT_IMAGES.length);
    this.humans.push({
      x,
      y,
      vx: 0,
      vy: 0,
      health: 100,
      variant,
      timeInDeepWater: 0,
      attackCooldown: 0,
      houseCooldownDays: 0,
      lastHitByHuman: false
    });
    this._reportStats();
  }

  dropMeteorAt(px, py) {
    const cx = Math.floor(px / this.cellSize);
    const cy = Math.floor(py / this.cellSize);
    const radius = 3;

    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= this.gridWidth || y >= this.gridHeight)
          continue;
        const distSq = dx * dx + dy * dy;
        if (distSq > radius * radius + 0.5) continue;
        const i = this.index(x, y);

        // Inner crater dirt with fire
        if (distSq < (radius - 1) * (radius - 1)) {
          this.tiles[i] = TILE.DIRT;
          this.fireIntensity[i] = 1;
        } else {
          // Rocky ring with some fire
          if (Math.random() < 0.6) {
            this.tiles[i] = TILE.HILL;
          } else {
            this.tiles[i] = TILE.DIRT;
          }
          if (Math.random() < 0.4) {
            this.tiles[i] = TILE.FIRE;
            this.fireIntensity[i] = 1;
          }
        }
        this.groundUnderTree[i] = 0;
      }
    }

    // Damage / kill humans in area
    const killRadius = radius + 0.5;
    const killRadiusSq = killRadius * killRadius;
    this.humans.forEach((h) => {
      const dx = h.x - cx - 0.5;
      const dy = h.y - cy - 0.5;
      if (dx * dx + dy * dy <= killRadiusSq) {
        h.health = 0;
      }
    });

    cleanupDeadHumans(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    const loop = (t) => {
      if (!this.running) return;
      const dt = (t - this.lastTime) / 1000;
      this.lastTime = t;
      this.update(dt);
      this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
  }

  _advanceDay() {
    this.day += 1;
    if (this.day > 30) {
      this.day = 1;
      this.month += 1;
      if (this.month > 12) {
        this.month = 1;
        this.year += 1;
      }
    }
    this._reportStats();
  }

  _reportStats() {
    // Month Day Year
    const dateString = `${this.month}/${this.day}/${this.year}`;
    const humanCount = this.humans.length;
    this.onStatsUpdate({
      dateString,
      humanCount,
      deathCount: this.totalDeaths,
      murderCount: this.totalMurders,
      birthCount: this.totalBirths
    });
  }

  update(dt) {
    this.time += dt;

    this.dayAccumulator += dt;
    while (this.dayAccumulator >= 3) {
      this.dayAccumulator -= 3;
      this._advanceDay();
    }

    // delegate subsystems
    updateFire(this, dt);
    updateHumans(this, dt);
    updateHouses(this, dt);
  }

  _cleanupDeadHumans() {
    // removed function _cleanupDeadHumans() {}
    // replaced by humans.cleanupDeadHumans exported function
    cleanupDeadHumans(this);
  }

  _inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.gridWidth && y < this.gridHeight;
  }

  _getTile(x, y) {
    if (!this._inBounds(x, y)) return TILE.EMPTY;
    return this.tiles[this.index(x, y)];
  }

  _isWalkable(x, y) {
    if (!this._inBounds(x, y)) return false;
    const t = this._getTile(x, y);
    if (t === TILE.MOUNTAIN) return false;
    return true;
  }

  render() {
    renderGame(this);
  }
}