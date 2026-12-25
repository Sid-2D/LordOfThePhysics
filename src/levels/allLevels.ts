import { CHAPTER_1_LEVELS } from './chapter1';
import { CHAPTER_2_LEVELS } from './chapter2';
import { CHAPTER_3_LEVELS } from './chapter3';
import { CHAPTER_4_LEVELS } from './chapter4';
import { CHAPTER_5_LEVELS } from './chapter5';
import { LevelDefinition } from './types';

export interface ChapterMeta {
  chapter: number;
  name: string;
  tagline: string;
  color: string;
}

export const CHAPTERS: ChapterMeta[] = [
  {
    chapter: 1,
    name: 'Foundations of Motion',
    tagline: 'Friction, momentum conservation & 2D gravity vectors',
    color: '#e8c46a',
  },
  {
    chapter: 2,
    name: 'Bounce, Spin & Trickery',
    tagline: 'Restitution, angular torque, Bad units & Zero-G anomalies',
    color: '#e0a08a',
  },
  {
    chapter: 3,
    name: 'Joints, Springs & Machines',
    tagline: 'Revolute, Distance, Prismatic & Wheel joints with Box2D v3',
    color: '#c9b27a',
  },
  {
    chapter: 4,
    name: 'Fields, Lasers & Chains',
    tagline: 'Capsules, Chain bowls, Raycast lasers, Wind & Conveyors',
    color: '#8fb07e',
  },
  {
    chapter: 5,
    name: 'Destruction & Grand Mastery',
    tagline: 'Breakable welds, Blast occlusion, Bullet CCD & Dual Paradox',
    color: '#e0707f',
  },
];

export const ALL_LEVELS: LevelDefinition[] = [
  ...CHAPTER_1_LEVELS,
  ...CHAPTER_2_LEVELS,
  ...CHAPTER_3_LEVELS,
  ...CHAPTER_4_LEVELS,
  ...CHAPTER_5_LEVELS,
];

export function getLevelById(id: string): LevelDefinition | undefined {
  return ALL_LEVELS.find((l) => l.id === id);
}

export function getNextLevel(currentId: string): LevelDefinition | undefined {
  const idx = ALL_LEVELS.findIndex((l) => l.id === currentId);
  return idx >= 0 && idx + 1 < ALL_LEVELS.length ? ALL_LEVELS[idx + 1] : undefined;
}
