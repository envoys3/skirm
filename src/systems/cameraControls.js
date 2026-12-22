export function calculateZoomLevels(viewWidth, viewHeight, mapWidth, mapHeight) {
  const strategic = Math.min(viewWidth / mapWidth, viewHeight / mapHeight);
  return [strategic, strategic * 2, strategic * 3];
}
export function clampZoom(zoom, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, zoom));
}
export function applyAnchoredZoom(camera, zoom, anchorX, anchorY, minimum, maximum) {
  const before = camera.getWorldPoint(anchorX, anchorY);
  camera.setZoom(clampZoom(zoom, minimum, maximum));
  const after = camera.getWorldPoint(anchorX, anchorY);
  camera.setScroll(camera.scrollX + before.x - after.x, camera.scrollY + before.y - after.y);
}
export function applyPinchPan(camera, zoom, previous, current, minimum, maximum) {
  const before = camera.getWorldPoint(previous.x, previous.y);
  camera.setZoom(clampZoom(zoom, minimum, maximum));
  const after = camera.getWorldPoint(current.x, current.y);
  camera.setScroll(camera.scrollX + before.x - after.x, camera.scrollY + before.y - after.y);
}
