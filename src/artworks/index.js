import { flowerGrowthArtwork } from './flowerGrowth.js';
import { christmasTreeArtwork } from './christmasTree.js';
import { flowerGrowth3DArtwork } from './flowerGrowth3D.js';
import { christmasTree3DArtwork } from './christmasTree3D.js';

/**
 * Central ASCII Art Gallery Registry (2D Classic + 3D Volumetric)
 *
 * To add a new animated ASCII artwork in the future:
 * 1. Create a module in `src/artworks/<yourArtwork>.js` using `createAsciiCanvas` (2D)
 *    or `createScene3D` (3D Z-buffer renderer).
 * 2. Import and append it to the `ARTWORKS` array below.
 */
export const ARTWORKS = [
  flowerGrowthArtwork,
  christmasTreeArtwork,
  flowerGrowth3DArtwork,
  christmasTree3DArtwork,
];

export function getArtworkById(id) {
  return ARTWORKS.find((art) => art.id === id) || ARTWORKS[0];
}
