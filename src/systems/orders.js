export function issueAttackOrder(units, target) {
  if (!target || units.length === 0) return 0;
  for (const unit of units) {
    unit.path = [];
    unit.moving = false;
    unit.order = { type: 'attack', targetId: target.id, targetKind: target.entityType === 'hq' ? 'hq' : 'unit' };
  }
  return units.length;
}
