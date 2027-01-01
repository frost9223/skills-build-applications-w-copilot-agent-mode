import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { getJson, postJson, SaveUnconfirmedError } from '../api/client.js';
import { Icon } from './Icon.js';

export type Team = {
  _id: string;
  name: string;
  mascot?: string;
  members: string[];
  roster?: { _id: string; name: string }[];
};

export type ActivityPreset = { userId: string; teamId: string; minutes: number };

type Props = {
  kind: 'activity' | 'team';
  preset?: ActivityPreset;
  onClose: (refresh?: boolean) => void;
  onSaved: () => void;
};

export function EntryDialog({ kind, preset, onClose, onSaved }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [teams, setTeams] = useState<Team[]>();
  const [rosterFailed, setRosterFailed] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const activity = kind === 'activity';
  const title = activity ? 'Log activity' : 'Create team';

  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    let active = true;
    getJson<{ teams: Team[] }>('/api/teams')
      .then(result => { if (active) setTeams(result.teams); })
      .catch(() => { if (active) setRosterFailed(true); });
    return () => { active = false; };
  }, []);

  const members = new Map(teams?.flatMap(team => team.roster?.map(m => [m._id, m.name] as const) ?? []));
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || unconfirmed) return;
    const fields = new FormData(event.currentTarget);
    const [userId, teamId] = String(fields.get('athlete')).split('/');
    const payload = activity
      ? { userId, teamId, type: fields.get('type'), minutes: Number(fields.get('minutes')) }
      : { name: fields.get('name'), mascot: fields.get('mascot'), members: fields.getAll('members') };
    setSaving(true);
    setError('');
    try {
      await postJson(activity ? '/api/activities' : '/api/teams', payload);
      onSaved();
    } catch (reason) {
      setUnconfirmed(reason instanceof SaveUnconfirmedError);
      setError(reason instanceof Error ? reason.message : 'Unable to save. Please try again.');
      setSaving(false);
    }
  }

  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={event => {
    event.preventDefault();
    if (!saving) onClose(unconfirmed);
  }}>
    <form onSubmit={save}>
      <div className="line">
        <h2 id="dialog-title">{title}</h2>
        <button type="button" className="close-form" aria-label="Close" disabled={saving} onClick={() => onClose(unconfirmed)}><Icon name="close" /></button>
      </div>
      {!teams && !rosterFailed && <p role="status">Loading rosters…</p>}
      {rosterFailed && <p role="alert">Unable to load rosters. {activity
        ? 'Close this window and try again.'
        : 'You can still create a team without members.'}</p>}
      <fieldset className="fields" disabled={saving || unconfirmed}>
        {activity ? <>
          <label>Athlete and team
            {/* Apply the default when the roster options arrive, then let the user change it. */}
            <select name="athlete" className="form-select" required key={teams ? 'ready' : 'loading'}
              defaultValue={preset && preset.userId + '/' + preset.teamId}>
              {teams?.flatMap(t => t.roster?.map(m => <option key={t._id + m._id} value={m._id + '/' + t._id}>
                {m.name} · {t.name}
              </option>) ?? [])}
            </select>
          </label>
          {teams && !members.size && <p>Add members to a team before logging an activity.</p>}
          <label>Activity
            <select className="form-select" name="type">
              {['Run', 'Cycle', 'Walk', 'Swim', 'Strength', 'Yoga', 'Hike'].map(t => <option key={t} value={t.toLowerCase()}>{t}</option>)}
            </select>
          </label>
          <label>Minutes<input className="form-control" name="minutes" type="number" inputMode="numeric" min="1" required defaultValue={preset?.minutes} /></label>
          <small>Each active minute earns one point for your team.</small>
        </> : <>
          <label>Team name<input className="form-control" name="name" required /></label>
          <label>Mascot<input className="form-control" name="mascot" required /></label>
          {members.size > 0 && <fieldset><legend>Members (optional)</legend>
            {[...members].map(([id, name]) => <label key={id}><input name="members" type="checkbox" value={id} /> {name}</label>)}
          </fieldset>}
        </>}
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={saving || unconfirmed || (!teams && !rosterFailed) || (activity && members.size === 0)}>
        {saving ? 'Saving…' : title}
      </button>
    </form>
  </dialog>;
}
