import { useCallback, useState } from 'react';
import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';
import { EntryDialog, type Team } from './EntryDialog.js';
import { Icon } from './Icon.js';

async function loadTeams() {
  return (await getJson<{ teams: Team[] }>('/api/teams')).teams;
}

export default function Teams() {
  const [open, setOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  // A route remount must not unlock entry before the current list is confirmed.
  const [rechecking, setRechecking] = useState(true);
  const onLoaded = useCallback(() => setRechecking(false), []);
  return <>
    <div className="page-title line">
      <h1>Teams</h1>
      <button className="primary" disabled={rechecking} onClick={() => setOpen(true)}><Icon name="plus" />Create team</button>
    </div>
    <CapabilityCard key={revision} label="teams" empty="No teams yet. Create a team to get started." load={loadTeams} onLoaded={onLoaded}>
      {teams => <div className="grid-cards">
        {teams.map(team => <article key={team._id} className="panel roster">
          <div className="badge-mark">{team.name.slice(0, 2).toUpperCase()}</div>
          <h2>{team.name}</h2>
          {team.mascot && <p>Mascot · {team.mascot}</p>}
          <div className="line">
            <strong>{team.members.length} {team.members.length === 1 ? 'member' : 'members'}</strong>
            <span>{team.roster?.map(member => member.name).join(', ')}</span>
          </div>
        </article>)}
      </div>}
    </CapabilityCard>
    {open && <EntryDialog kind="team" onClose={refresh => {
      setOpen(false);
      if (refresh) {
        setRechecking(true);
        setRevision(n => n + 1);
      }
    }}
      onSaved={() => { setOpen(false); setRechecking(true); setRevision(n => n + 1); }} />}
  </>;
}
