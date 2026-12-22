export function calculateZoomLevels(viewWidth, viewHeight, mapWidth, mapHeight) {
  const strategic = Math.min(viewWidth / mapWidth, viewHeight / mapHeight);
  return [strategic, strategic * 2, strategic * 3];
}
export function clampZoom(zoom, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, zoom));
}
function worldAtScreenPoint(camera, x, y) {
  return {
    x: camera.scrollX + (x - camera.x) / camera.zoom,
    y: camera.scrollY + (y - camera.y) / camera.zoom
  };
}
function keepWorldPointAtScreenPoint(camera, world, x, y) {
  camera.setScroll(
    world.x - (x - camera.x) / camera.zoom,
    world.y - (y - camera.y) / camera.zoom
  );
}
export function applyAnchoredZoom(camera, zoom, anchorX, anchorY, minimum, maximum) {
  const world = worldAtScreenPoint(camera, anchorX, anchorY);
  camera.setZoom(clampZoom(zoom, minimum, maximum));
  keepWorldPointAtScreenPoint(camera, world, anchorX, anchorY);
}
export function applyPinchPan(camera, zoom, previous, current, minimum, maximum) {
  const world = worldAtScreenPoint(camera, previous.x, previous.y);
  camera.setZoom(clampZoom(zoom, minimum, maximum));
  keepWorldPointAtScreenPoint(camera, world, current.x, current.y);
}
