export function createUnit({ id, team, tileX, tileY, speed = 2.6 }) {
  return {
    id,
    team,
    x: tileX + 0.5,
    y: tileY + 0.5,
    speed,
    path: [],
    moving: false,
    order: null
  };
}
