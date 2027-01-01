import { describe, expect, it } from 'vitest';
import { sidewaysFraction } from '../src/render/Sideways';

describe('sideways view touch mapping', () => {
  // A 16:9 canvas turned 90 degrees clockwise: its left edge is at the top of the screen.
  const rect = { top: 50, right: 400, width: 360, height: 640 };

  it('maps the turned corners back to game corners', () => {
    expect(sidewaysFraction(400, 50, rect)).toEqual({ x: 0, y: 0 });
    expect(sidewaysFraction(400, 690, rect)).toEqual({ x: 1, y: 0 });
    expect(sidewaysFraction(40, 50, rect)).toEqual({ x: 0, y: 1 });
  });
});
