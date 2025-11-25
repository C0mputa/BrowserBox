export const TILE = {
  EMPTY: 0,
  SAND: 1,
  GRASS_LIGHT: 2,
  GRASS_DARK: 3,
  WATER_SHALLOW: 4,
  WATER_MID: 5,
  WATER_DEEP: 6,
  HILL: 7,
  MOUNTAIN: 8,
  ROAD: 9,
  FIRE: 10,
  DIRT: 11,
  TREE1: 12,
  TREE2: 13,
  TREE3: 14
};

export const TILE_COLORS = {
  [TILE.EMPTY]: '#2c2c2c',
  [TILE.SAND]: '#d6b26a',
  [TILE.GRASS_LIGHT]: '#78c257',
  [TILE.GRASS_DARK]: '#4f8c3a',
  [TILE.WATER_SHALLOW]: '#6ecff6',
  [TILE.WATER_MID]: '#3a89c9',
  [TILE.WATER_DEEP]: '#19486b',
  [TILE.HILL]: '#bbbbbb',
  [TILE.MOUNTAIN]: '#777777',
  [TILE.ROAD]: '#111111',
  [TILE.FIRE]: '#ff9b00',
  [TILE.DIRT]: '#9c6a3f'
};

export const HUMAN_VARIANT_IMAGES = [
  '/human1.png',
  '/human2.png',
  '/human3.png',
  '/human4-warrior.png', // soldier
  '/human5.png',
  '/human6.png',
  '/human7.png'
];

export const TREE_IMAGES = {
  [TILE.TREE1]: '/tree1.webp',
  [TILE.TREE2]: '/tree2.png',
  [TILE.TREE3]: '/tree3.webp'
};

export const HOUSE_IMAGE_SRC = '/house.png';