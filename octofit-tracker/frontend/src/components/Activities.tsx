import { useCallback, useState, type ReactNode } from 'react';
import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';
import { ComebackChallenge } from './ComebackChallenge.js';
import { EntryDialog, type ActivityPreset } from './EntryDialog.js';
import { Icon } from './Icon.js';

type Activity = {
  _id: string;
  type: string;
  minutes: number;
  points: number;
  occurredAt?: string;
  userName?: string;
  teamName?: string;
  team?: string;
};

async function loadActivities() {
  return (await getJson<{ activities: Activity[] }>('/api/activities')).activities;
}

const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

function ActivityLog({ activities, children }: { activities: Activity[]; children?: ReactNode }) {
  const [team, setTeam] = useState('');
  const [order, setOrder] = useState('newest');
  const teams = new Map(activities.filter(a => a.teamName).map(a => [a.team, a.teamName]));
  const log = activities.filter(a => !team || a.team === team);
  if (order === 'oldest') log.reverse();
  if (order === 'points') log.sort((a, b) => b.points - a.points);
  const totals = [
    ['time', 'Active minutes', log.reduce((n, a) => n + a.minutes, 0)],
    ['bolt', 'Points earned', log.reduce((n, a) => n + a.points, 0)],
    ['pulse', 'Sessions', log.length],
  ] as const;

  return <>
    <section className="summary" aria-label="Activity totals">
      <p className="scope"><strong>{teams.get(team) || 'All teams'}</strong> <span>·</span> All time</p>
      <dl>
        {totals.map(([icon, text, number]) => <div key={icon}>
          <dt><Icon name={icon} />{text}</dt>
          <dd>{number.toLocaleString()}</dd>
        </div>)}
      </dl>
    </section>
    {children}
    <section className="panel" aria-labelledby="log-title">
      <div className="log-head line">
        <h2 id="log-title">Activity log</h2>
        <div className="controls">
          <label className="picker"><Icon name="filter" />
            <select aria-label="Filter by team" value={team} onChange={e => setTeam(e.target.value)}>
              <option value="">All teams</option>
              {[...teams].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
            <Icon name="arrow" />
          </label>
          <label className="picker"><Icon name="sort" />
            <select aria-label="Sort activities" value={order} onChange={e => setOrder(e.target.value)}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="points">Most points</option>
            </select>
            <Icon name="arrow" />
          </label>
        </div>
      </div>
      <table className="log" aria-labelledby="log-title">
        <thead><tr>{['Activity', 'Athlete', 'Team', 'Date', 'Duration', 'Points'].map(label => <th key={label}>{label}</th>)}</tr></thead>
        <tbody>{log.map(a => <tr key={a._id}>
          <th scope="row"><span className="sport" data-sport={a.type}>
            <Icon name={a.type === 'cycle' ? 'cycle' : a.type === 'run' ? 'run' : a.type === 'strength' ? 'weight' : 'pulse'} />
          </span>{a.type}</th>
          <td>{a.userName || '—'}</td>
          <td>{a.teamName || '—'}</td>
          <td>{a.occurredAt && <time dateTime={a.occurredAt}>{dateFormat.format(new Date(a.occurredAt))}</time>}</td>
          <td>{a.minutes} min</td>
          <td><strong className="points">+{a.points} pts</strong></td>
        </tr>)}</tbody>
      </table>
    </section>
  </>;
}

export default function Activities() {
  const [entry, setEntry] = useState<'blank' | ActivityPreset | null>(null);
  const [log, setLog] = useState({ revision: 0, focusChallenge: false });
  // A route remount must not unlock entry before the current list is confirmed.
  const [rechecking, setRechecking] = useState(true);
  const onLoaded = useCallback(() => setRechecking(false), []);
  return <>
    <div className="page-title line">
      <h1>Activities</h1>
      <button className="primary" disabled={rechecking} onClick={() => setEntry('blank')}><Icon name="plus" />Log activity</button>
    </div>
    <CapabilityCard key={log.revision} load={loadActivities} onLoaded={onLoaded} label="activities" empty="No activities yet. Log your first session to start earning points.">
      {rows => <ActivityLog activities={rows}>
        {import.meta.env.MODE === 'demo' &&
          <ComebackChallenge activities={rows} onLog={setEntry} focus={log.focusChallenge} />}
      </ActivityLog>}
    </CapabilityCard>
    {entry && <EntryDialog kind="activity" preset={entry === 'blank' ? undefined : entry}
      onClose={refresh => {
        setEntry(null);
        if (refresh) {
          setRechecking(true);
          setLog(previous => ({ revision: previous.revision + 1, focusChallenge: false }));
        }
      }} onSaved={() => {
        setEntry(null);
        setRechecking(true);
        setLog({ revision: log.revision + 1, focusChallenge: entry !== 'blank' });
      }} />}
  </>;
}
