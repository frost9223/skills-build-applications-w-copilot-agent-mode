import { expect, it } from 'vitest';
import { createDemo } from '../src/api/demo.js';

it('connects team creation, activity logging, ranking and workout suggestions within one demo', () => {
  const league = createDemo();
  league.post('/api/teams', { name: 'Skippers', mascot: 'Frog', members: ['hubot'] });
  const team = league.get('/api/teams').teams?.find(t => t.name === 'Skippers');
  expect(team?.roster).toEqual([{ _id: 'hubot', name: 'Hubot' }]);
  expect(league.get('/api/leaderboard').leaderboard?.at(-1)).toMatchObject({ teamName: 'Skippers', totalPoints: 0 });
  league.post('/api/activities', { userId: 'hubot', teamId: team?._id, type: 'yoga', minutes: 65 });
  expect(league.get('/api/leaderboard').leaderboard?.[0]).toEqual({ rank: 1, teamName: 'Skippers', totalPoints: 65 });
  const result = league.get('/api/workouts/suggestions/hubot%40example.com');
  expect(result.suggestions?.map(w => w.focus)).toContain('mobility');
  expect(createDemo().get('/api/teams').teams?.some(t => t.name === 'Skippers')).toBe(false);
});

it('rejects invalid entries without changing the sample totals or forwarding unknown routes', () => {
  const league = createDemo();
  const before = league.get('/api/leaderboard');
  const session = { teamId: 'octocats', userId: 'mona', type: 'walk', minutes: 15 };
  expect(() => league.post('/api/activities', { ...session, minutes: -3 })).toThrow();
  expect(() => league.post('/api/activities', { ...session, userId: 'unknown' })).toThrow();
  expect(() => league.get('/api/private')).toThrow();
  expect(league.get('/api/leaderboard')).toEqual(before);
});
