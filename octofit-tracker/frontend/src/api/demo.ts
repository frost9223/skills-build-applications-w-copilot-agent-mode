// The public build keeps a fresh league in page memory. No storage or remote API.
const athletes = [
  { _id: 'mona', name: 'Mona', goal: 'endurance' },
  { _id: 'hubot', name: 'Hubot', goal: 'strength' },
];

const workouts = [
  { _id: 'intervals', title: 'Intervals', focus: 'endurance', minutes: 30, difficulty: 'moderate' },
  { _id: 'circuit', title: 'Strength Circuit', focus: 'strength', minutes: 30, difficulty: 'moderate' },
  { _id: 'flow', title: 'Mobility Flow', focus: 'mobility', minutes: 15, difficulty: 'easy' },
];

function focus(type: string) {
  if (type === 'strength') return 'strength';
  return type === 'yoga' ? 'mobility' : 'endurance';
}

function sampleTeam(_id: string, name: string, mascot: string, members: string[]) {
  const roster = athletes.filter(a => members.includes(a._id)).map(({ _id, name }) => ({ _id, name }));
  return { _id, name, mascot, members, roster };
}

export function createDemo() {
  const teams = [
    sampleTeam('octocats', 'Octocats', 'Mona', ['mona']),
    sampleTeam('robocats', 'Robocats', 'Hubot', ['hubot']),
  ];

  function activity(_id: string, user: string, team: string, type: string, minutes: number, date: Date) {
    const group = teams.find(t => t._id === team);
    const athlete = group?.roster.find(m => m._id === user);
    if (!group || !athlete) throw new Error('Choose an athlete and team.');
    if (!type || !Number.isSafeInteger(minutes) || minutes < 1) throw new Error('Enter a valid activity and duration.');
    return { _id, user, userName: athlete.name, team, teamName: group.name, type,
      minutes, points: minutes, occurredAt: date.toISOString() };
  }

  const activities = [
    activity('s1', 'hubot', 'robocats', 'cycle', 25, new Date('2026-01-11T12:00Z')),
    activity('s2', 'mona', 'octocats', 'run', 40, new Date('2026-01-10T12:00Z')),
    activity('s3', 'hubot', 'robocats', 'strength', 30, new Date('2026-01-09T12:00Z')),
    activity('s4', 'mona', 'octocats', 'yoga', 20, new Date('2026-01-08T12:00Z')),
  ];

  function get(path: string) {
    if (path === '/api/teams') return { teams: [...teams] };
    if (path === '/api/activities') return { activities: [...activities] };
    if (path === '/api/leaderboard') {
      const leaderboard = teams.map(team => ({
        teamName: team.name,
        totalPoints: activities.reduce((sum, a) => sum + (team._id === a.team ? a.points : 0), 0),
      })).sort((a, b) => b.totalPoints - a.totalPoints || a.teamName.localeCompare(b.teamName))
        .map((score, index) => ({ ...score, rank: index + 1 }));
      return { leaderboard };
    }
    const prefix = '/api/workouts/suggestions/';
    if (path.startsWith(prefix)) {
      const email = decodeURIComponent(path.slice(prefix.length));
      const athlete = athletes.find(a => email === a._id + '@example.com');
      if (!athlete) throw new Error('Unknown demo athlete.');
      const recent = activities.filter(a => a.user === athlete._id).slice(0, 5);
      const priorities = [athlete.goal, ...recent.map(a => focus(a.type))];
      const suggestions = workouts.filter(w => priorities.includes(w.focus))
        .sort((a, b) => priorities.indexOf(a.focus) - priorities.indexOf(b.focus))
        .map(w => ({ ...w, reason: w.focus === athlete.goal
          ? `This session supports your ${w.focus} goal.`
          : `Your recent activities make ${w.focus} a good next focus.` }));
      return { suggestions };
    }
    throw new Error('Unknown demo route.');
  }

  function post(path: string, body: unknown) {
    if (!body || typeof body !== 'object') throw new Error('Missing form data.');
    const input = body as Record<string, unknown>;
    if (path === '/api/activities') {
      const { userId, teamId, type, minutes } = input;
      if (typeof userId !== 'string' || typeof teamId !== 'string' || typeof type !== 'string' || typeof minutes !== 'number') {
        throw new Error('Provide an athlete, team, activity and duration.');
      }
      activities.unshift(activity(crypto.randomUUID(), userId, teamId, type.trim(), minutes, new Date()));
      return;
    }
    if (path === '/api/teams') {
      const { name, mascot, members = [] } = input;
      if (typeof name !== 'string' || !name.trim() || typeof mascot !== 'string' || !mascot.trim()) {
        throw new Error('Provide a team name and mascot.');
      }
      if (!Array.isArray(members) || !members.every(id => athletes.some(a => a._id === id))) {
        throw new Error('Choose members from the sample athletes.');
      }
      teams.push(sampleTeam(crypto.randomUUID(), name.trim(), mascot.trim(), [...new Set<string>(members)]));
      return;
    }
    throw new Error('Unknown demo action.');
  }

  return { get, post };
}

export const demo = createDemo();
