import { isObjectIdOrHexString, Types } from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

function fail(status: number, message: string): never {
  throw Object.assign(new Error(message), { status });
}

function requestFields(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    fail(400, 'Expected a JSON object.');
  }
  return input as Record<string, unknown>;
}

function requiredText(value: unknown, field: string) {
  if (typeof value !== 'string' || !value.trim()) fail(400, `Provide a ${field}.`);
  return value.trim();
}

function validId(value: unknown): value is string {
  return typeof value === 'string' && isObjectIdOrHexString(value);
}

export async function listActivities() {
  // Keep the original reference IDs and return only the names needed for the activity log.
  return Activity.aggregate([
    { $sort: { occurredAt: -1, _id: -1 } },
    { $lookup: { from: User.collection.name, localField: 'user', foreignField: '_id', as: 'athlete' } },
    { $lookup: { from: Team.collection.name, localField: 'team', foreignField: '_id', as: 'group' } },
    { $project: {
      user: 1, team: 1, type: 1, minutes: 1, points: 1, occurredAt: 1,
      userName: { $first: '$athlete.name' }, teamName: { $first: '$group.name' },
    } },
  ]);
}

export async function createActivity(input: unknown) {
  const { userId, teamId, type, minutes } = requestFields(input);
  if (!validId(userId) || !validId(teamId)) fail(400, 'Provide valid user and team IDs.');
  const activityType = requiredText(type, 'type of activity');
  if (typeof minutes !== 'number' || !Number.isSafeInteger(minutes) || minutes < 1) {
    fail(400, 'Minutes must be a positive whole number.');
  }

  // Construct typed keys before looking up references. Never use raw request fields as filters.
  const athleteId = new Types.ObjectId(userId);
  const groupId = new Types.ObjectId(teamId);
  const [user, team] = await Promise.all([
    User.findById(athleteId).select('_id').lean(),
    Team.findById(groupId).select('_id members').lean(),
  ]);
  if (!user || !team) fail(404, 'User or team not found.');
  // The activity form and offline demo only offer athlete/team roster pairs.
  if (!team.members?.some(member => member.equals(athleteId))) {
    fail(400, 'The chosen athlete is not a member of this team.');
  }
  return Activity.create({
    user: user._id, team: team._id, type: activityType, minutes, points: minutes, occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.aggregate([
    { $sort: { name: 1, _id: 1 } },
    { $lookup: {
      from: User.collection.name, localField: 'members', foreignField: '_id',
      pipeline: [{ $project: { name: 1 } }, { $sort: { name: 1 } }], as: 'roster',
    } },
  ]);
}

export async function createTeam(input: unknown) {
  const fields = requestFields(input);
  const name = requiredText(fields.name, 'team name');
  const mascot = requiredText(fields.mascot, 'mascot');
  const { members = [] } = fields;
  if (!Array.isArray(members) || !members.every(validId)) {
    fail(400, 'Members must be a list of user IDs.');
  }

  const ids = [...new Set(members.map(id => id.toLowerCase()))].map(id => new Types.ObjectId(id));
  if (ids.length && await User.countDocuments({ _id: { $in: ids } }) !== ids.length) {
    fail(404, 'One or more team members were not found.');
  }
  return Team.create({ name, mascot, members: ids });
}

export async function getLeaderboard() {
  // Start with the teams so a team without recorded activities still ranks.
  const standings = await Team.aggregate<{ teamName: string; totalPoints: number }>([
    { $lookup: {
      from: Activity.collection.name, localField: '_id', foreignField: 'team',
      pipeline: [{ $group: { _id: null, points: { $sum: '$points' } } }], as: 'score',
    } },
    { $project: { teamName: '$name', totalPoints: { $sum: '$score.points' } } },
    { $sort: { totalPoints: -1, teamName: 1, _id: 1 } },
  ]);
  return standings.map(({ teamName, totalPoints }, index) => ({ teamName, totalPoints, rank: index + 1 }));
}

function focusFor(activityType?: string) {
  const type = activityType?.trim().toLowerCase() || '';
  if (['run', 'cycle', 'swim', 'walk', 'hike'].includes(type)) return 'endurance';
  if (['yoga', 'stretch'].includes(type)) return 'mobility';
  return type;
}

export async function suggestWorkouts(userEmail: string) {
  const email = requiredText(userEmail, 'user email');
  const user = await User.findOne({ email: { $eq: email } }).lean();
  if (!user) fail(404, 'No athlete found for this email.');

  const recent = await Activity.find({ user: user._id }).sort({ occurredAt: -1, _id: -1 })
    .limit(5).select('type').lean();
  // Records created before required-field validation can have missing values.
  const goal = user.fitnessGoal?.trim().toLowerCase();
  const priorities = [goal, ...recent.map(activity => focusFor(activity.type))].filter(Boolean);
  const workouts = await Workout.find({ focus: { $in: priorities } }).sort({ title: 1 }).lean();
  return workouts
    .sort((a, b) => priorities.indexOf(a.focus) - priorities.indexOf(b.focus))
    .map(workout => {
      const match = recent.find(activity => focusFor(activity.type) === workout.focus);
      const reason = match
        ? `Build on your recent ${match.type} activity with a focus on ${workout.focus}.`
        : `This session supports your ${goal} goal.`;
      return { ...workout, reason };
    });
}

export { User };
