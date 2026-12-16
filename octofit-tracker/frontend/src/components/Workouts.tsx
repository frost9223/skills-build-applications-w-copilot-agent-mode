import { useCallback, useState } from 'react';
import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';
import { Icon } from './Icon.js';

type Workout = {
  _id: string;
  title: string;
  focus: string;
  reason: string;
  difficulty: string;
  minutes: number;
};

export default function Workouts() {
  const [email, setEmail] = useState('mona@example.com');
  const load = useCallback(async () => {
    const path = '/api/workouts/suggestions/' + encodeURIComponent(email);
    return (await getJson<{ suggestions: Workout[] }>(path)).suggestions;
  }, [email]);
  return <>
    <div className="page-title line">
      <h1>Workouts</h1>
      <label className="picker"><Icon name="team" />
        <select aria-label="Athlete" value={email} onChange={e => setEmail(e.target.value)}>
          <option value="mona@example.com">Mona</option>
          <option value="hubot@example.com">Hubot</option>
        </select>
        <Icon name="arrow" />
      </label>
    </div>
    <CapabilityCard key={email} load={load} label="workouts" empty="No workout suggestions match this athlete yet.">
      {workouts => <div className="suggestions">
        {workouts.map((workout, i) => <article key={workout._id} className={i === 0 ? 'summary workout' : 'panel workout'}>
          <p className="scope">{i === 0 ? 'Top suggestion' : 'Also recommended'}</p>
          <h2>{workout.title}</h2>
          <p>{workout.reason}</p>
          <div className="facts">
            {workout.minutes && <span><Icon name="time" />{workout.minutes} min</span>}
            {workout.focus && <span><Icon name="pulse" />{workout.focus}</span>}
            {workout.difficulty && <span><Icon name="weight" />{workout.difficulty}</span>}
          </div>
        </article>)}
      </div>}
    </CapabilityCard>
  </>;
}
