import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { Activity, Team, User, Workout } from '../src/models/index.js';

let mongo: MongoMemoryServer | undefined;
const api = request(createApp());

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
}, 60_000);

beforeEach(async () => {
  await Promise.all([Activity.deleteMany({}), Team.deleteMany({}), User.deleteMany({}), Workout.deleteMany({})]);
});

afterAll(async () => {
  try {
    await mongoose.disconnect();
  } finally {
    await mongo?.stop();
  }
});

async function activityFixture() {
  const team = await Team.create({ name: 'Trail cats', mascot: 'Pine' });
  const user = await User.create({ name: 'Avery', email: 'avery@example.com', team: team._id, fitnessGoal: 'endurance' });
  await Team.updateOne({ _id: team._id }, { $addToSet: { members: user._id } });
  const input = { userId: user._id.toString(), teamId: team._id.toString(), type: 'run', minutes: 17 };
  return { team, user, input };
}

describe('OctoFit API regressions', () => {
  it('rejects activity for an existing athlete outside the selected roster without awarding points', async () => {
    const { user, input } = await activityFixture();
    const otherTeam = await Team.create({ name: 'Other cats', mascot: 'Oak' });
    const wrongTeam = { ...input, teamId: otherTeam._id.toString() };
    const before = await api.get('/api/leaderboard');

    const refused = await api.post('/api/activities').send(wrongTeam);
    expect(refused.status, refused.text).toBe(400);
    expect(await Activity.countDocuments()).toBe(0);
    expect((await api.get('/api/leaderboard')).body).toEqual(before.body);

    // The team roster is authoritative, including a legitimate second membership.
    await Team.updateOne({ _id: otherTeam._id }, { $addToSet: { members: user._id } });
    const accepted = await api.post('/api/activities').send(wrongTeam);
    expect(accepted.status, accepted.text).toBe(201);
    expect(await Activity.countDocuments()).toBe(1);
    expect((await api.get('/api/leaderboard')).body.leaderboard[0]).toMatchObject({
      teamName: otherTeam.name, totalPoints: input.minutes,
    });
  });

  it('persists server-owned activity values when the payload supplies conflicting values', async () => {
    const { team, user, input } = await activityFixture();
    const started = Date.now();
    const response = await api.post('/api/activities').send({
      ...input,
      user: new mongoose.Types.ObjectId().toString(),
      team: new mongoose.Types.ObjectId().toString(),
      points: 9876543,
      occurredAt: '2001-01-01T00:00:00.000Z',
    });

    expect(response.status, response.text).toBe(201);
    const saved = await Activity.findOne().lean().orFail();
    expect(saved).toMatchObject({ user: user._id, team: team._id, minutes: input.minutes, points: input.minutes });
    expect(saved.occurredAt.getTime()).toBeGreaterThanOrEqual(started);
    expect(saved.occurredAt.getTime()).toBeLessThanOrEqual(Date.now());
    expect(response.body.activity).toMatchObject({ points: saved.points, occurredAt: saved.occurredAt.toISOString() });
    expect(await Activity.countDocuments()).toBe(1);
  });

  it('rejects malformed payloads and invalid durations without writing activities', async () => {
    const { input } = await activityFixture();
    const { type, minutes } = input;
    const invalid = [
      ['array payload', [input]],
      ['blank type', { ...input, type: '  ' }],
      ['user ID must be a string', { ...input, userId: [input.userId] }],
      ['team ID must be a string', { ...input, teamId: { id: input.teamId } }],
      ['spoofed references', { user: input.userId, team: input.teamId, type, minutes }],
      ...[0, -5, 1.5, '17', Number.MAX_SAFE_INTEGER + 1].map(minutes => [
        `invalid duration ${JSON.stringify(minutes)}`,
        { ...input, minutes, points: 17, occurredAt: new Date().toISOString() },
      ] as const),
    ] as const;

    for (const [label, payload] of invalid) {
      const response = await api.post('/api/activities').send(payload);
      expect(response.status, `${label}: ${response.text}`).toBe(400);
    }
    expect(await Activity.countDocuments()).toBe(0);
  });

  it('requires plain member IDs and deduplicates the same ID in mixed case', async () => {
    const { input, user } = await activityFixture();
    const info = { name: 'Pace setters', mascot: 'Panda' };
    const invalid = await api.post('/api/teams').send({ ...info, members: [{ id: input.userId }] });
    expect(invalid.status).toBe(400);
    expect(await Team.countDocuments({ name: info.name })).toBe(0);
    const result = await api.post('/api/teams').send({
      ...info, members: [input.userId, input.userId.toUpperCase()],
    });
    expect(result.status, result.text).toBe(201);
    expect((await Team.findOne({ name: info.name }).lean().orFail()).members).toEqual([user._id]);
  });

  it('ranks a team with no logged activity at zero points', async () => {
    const { team, user, input } = await activityFixture();
    const idleTeam = await Team.create({ name: 'Starting cats', mascot: 'Maple' });
    await Activity.create({
      user: user._id, team: team._id, type: input.type, minutes: input.minutes, points: input.minutes, occurredAt: new Date(),
    });

    const response = await api.get('/api/leaderboard');
    expect(response.status, response.text).toBe(200);
    expect(response.body.leaderboard).toEqual([
      { teamName: team.name, totalPoints: input.minutes, rank: 1 },
      { teamName: idleTeam.name, totalPoints: 0, rank: 2 },
    ]);
  });

  it('suggests from available activity when legacy goal and type fields are absent', async () => {
    const { team } = await activityFixture();
    const email = 'legacy@example.com';
    // Native collection inserts reproduce records saved before schema validation.
    const { insertedId: user } = await User.collection.insertOne({ name: 'Legacy athlete', email, team: team._id });
    const activity = { user, team: team._id, minutes: 20, points: 20 };
    await Activity.collection.insertOne({ ...activity, occurredAt: new Date() });
    const run = await Activity.create({ ...activity, type: 'run', occurredAt: new Date(Date.now() - 60_000) });
    await Workout.create([
      { title: 'Intervals', focus: 'endurance', minutes: 30, difficulty: 'moderate' },
      { title: 'Strength Circuit', focus: 'strength', minutes: 30, difficulty: 'moderate' },
    ]);

    const path = `/api/workouts/suggestions/${encodeURIComponent(email)}`;
    const response = await api.get(path);
    expect(response.status, response.text).toBe(200);
    expect(response.body.suggestions).toMatchObject([{ title: 'Intervals', focus: 'endurance', reason: expect.stringMatching(/run/i) }]);

    await Activity.deleteOne({ _id: run._id });
    const empty = await api.get(path);
    expect(empty.status, empty.text).toBe(200);
    expect(empty.body.suggestions).toEqual([]);
  });
});
