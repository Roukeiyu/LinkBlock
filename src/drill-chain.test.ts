import { describe, expect, it } from 'vitest';
import { Game } from './engine';
import { approachDirection, capturePlan, movementGoal, readyForDrillStand, shoreStand, travelAlong } from './drill';

describe('chained drill walks', () => {
  it('walks each shore lesson from where the previous one finished', () => {
    const game = new Game(72, 48, { opening: true, enemies: [], boss: null, random: () => 0.42 });
    game.start();
    game.confirmOpening();
    for (const direction of ['up', 'down', 'left', 'right'] as const) {
      const spot = shoreStand(game.boundarySegments, direction)!;
      const target = spot.point;
      for (let frame = 0; frame < 900 && !readyForDrillStand(game.player, target, direction, game.boundarySegments); frame++) {
        const step = approachDirection(game.player, target, game.boundarySegments);
        expect(step, direction).toBeTruthy();
        const before = { ...game.player };
        game.update(1 / 60, step!, false);
        expect(Math.hypot(game.player.x - before.x, game.player.y - before.y), direction).toBeGreaterThan(0);
      }
      expect(readyForDrillStand(game.player, target, direction, game.boundarySegments), direction).toBe(true);
      const origin = { ...game.player };
      const goal = movementGoal(spot.reach);
      for (let frame = 0; frame < 500 && travelAlong(origin, game.player, direction) < goal - 0.08; frame++) {
        game.update(1 / 60, direction, false);
      }
      expect(travelAlong(origin, game.player, direction), direction).toBeGreaterThan(goal - 0.1);
    }
    const plan = capturePlan(game.boundarySegments, game.territories, game.width, game.height)!;
    for (let frame = 0; frame < 900 && !readyForDrillStand(game.player, plan.stand, 'capture', game.boundarySegments); frame++) {
      const step = approachDirection(game.player, plan.stand, game.boundarySegments);
      expect(step, 'capture').toBeTruthy();
      game.update(1 / 60, step!, false);
    }
    expect(readyForDrillStand(game.player, plan.stand, 'capture', game.boundarySegments)).toBe(true);
    expect(Math.hypot(game.player.x - plan.stand.x, game.player.y - plan.stand.y)).toBeLessThanOrEqual(0.6);
  });
});
