// ============================================================================
// settlement-atlas — one import for world modules and frame scripts:
//   import * as A from '../../lib/index.mjs';      or pick names:
//   import { newMap, finishMap, makeRng, river, streetFrontage } from '../../lib/index.mjs';
// Module map (each file says what it owns in its header):
//   geom     vectors [x, y], polygons, splines, makeRng, meanderLine
//   terrain  noise, landscapePng (height + cover raster), contours, canopy, distance fields
//   water    river, lake, drawRiver, drawLake
//   roads    buildRoads (branching spline network), nearestOnLine
//   town     makeSpace, streetFrontage, shopHouse, alongLine, enclosure, blob, lineCrossings, townWall, scatterTrees, farmFields
//   urban    housePlot, burgagePlot, templeCompound, marketSquare, granaryYard, gardenMansion,
//            stiltWaterfront, dressCanal, hedgeWall, bambooThicket, stripedPlot, grassTufts, ...
//   rural    fieldBlocks, drownedPaddies, marshSymbols, fishTraps
//   render   SVG for roofs/trees/floors/props/boats/bridges; ROOF_TONES, PROP_KINDS
//   compose  newMap, finishMap (SVG, JPG, UVTT, pins, preview, contact sheet, audit), insetSvg, FEET
// ============================================================================
export * from './geom.mjs';
export * from './terrain.mjs';
export * from './water.mjs';
export * from './roads.mjs';
export * from './town.mjs';
export * from './urban.mjs';
export * from './rural.mjs';
export { roofsSvg, treesSvg, floorsSvg, propSvg, bridgeSvg, vesselSvg, ROOF_TONES, PROP_KINDS } from './render.mjs';
export { newMap, finishMap, insetSvg, FEET } from './compose.mjs';
export { MAP_CSS } from './style.mjs';
