import { HUMAN_VARIANT_IMAGES, TREE_IMAGES, HOUSE_IMAGE_SRC } from './constants.js';

export function loadImages(imagesObj) {
  // humans
  HUMAN_VARIANT_IMAGES.forEach((src) => {
    const img = new Image();
    img.src = src;
    imagesObj.humans.push(img);
  });

  // trees
  Object.entries(TREE_IMAGES).forEach(([tile, src]) => {
    const img = new Image();
    img.src = src;
    imagesObj.trees[tile] = img;
  });

  // house
  const houseImg = new Image();
  houseImg.src = HOUSE_IMAGE_SRC;
  imagesObj.house = houseImg;
}

