import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import type { ActivityPreset } from './EntryDialog.js';
import { Icon } from './Icon.js';

type Props = {
  activities: { team?: string; teamName?: string; points: number }[];
  onLog: (preset: ActivityPreset) => void;
  focus: boolean;
};

export function ComebackChallenge({ activities, onLog, focus }: Props) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus) title.current?.focus();
  }, [focus]);

  // Use the entire league, even when the activity table is filtered to one team.
  const totals = new Map<string, number>();
  for (const { team, points } of activities) {
    if (team) totals.set(team, (totals.get(team) ?? 0) + points);
  }
  const score = totals.get('robocats') ?? 0;
  totals.delete('robocats');
  const [rival, best] = [...totals].sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
  const rivalName = activities.find(a => a.team === rival)?.teamName ?? 'the leader';
  const won = score > best;
  const tied = score === best;
  const minutes = tied ? 1 : best - score;
  const goal = best + 1;

  return <section className="comeback" aria-label="Robocats comeback">
    <span className="medal"><Icon name="cup" /></span>
    <div className="challenge-copy">
      <h2 tabIndex={-1} ref={title} aria-describedby="challenge-hint">
        {won ? 'Challenge complete' : tied ? 'Scores tied' : 'Robocats comeback'}
      </h2>
      <p id="challenge-hint">{won
        ? `The Robocats lead by ${score - best} ${score - best === 1 ? 'point' : 'points'}. Nice work!`
        : tied ? 'One more minute for Hubot puts the Robocats in first.'
        : `Help Hubot tie ${rivalName} at ${best} points, then take the lead.`}</p>
    </div>
    <div className="challenge-score">
      <div className="line"><strong>Robocats</strong> <span>{score} / {goal} pts</span></div>
      <progress aria-label="Robocats points toward first place" max={goal} value={Math.min(score, goal)} />
    </div>
    {won ? <Link className="primary" to="/leaderboard">View leaderboard</Link>
      : <button className="primary" onClick={() => onLog({ userId: 'hubot', teamId: 'robocats', minutes })}>
        Log {minutes} {minutes === 1 ? 'minute' : 'minutes'}
      </button>}
  </section>;
}
