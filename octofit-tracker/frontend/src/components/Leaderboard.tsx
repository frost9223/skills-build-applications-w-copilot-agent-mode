import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';
import { Icon } from './Icon.js';

type Standing = { rank: number; teamName: string; totalPoints: number };

async function loadLeaderboard() {
  return (await getJson<{ leaderboard: Standing[] }>('/api/leaderboard')).leaderboard;
}

export default function Leaderboard() {
  return <>
    <div className="page-title line"><h1>Leaderboard</h1></div>
    <CapabilityCard label="rankings" empty="No rankings yet. Create a team to join the leaderboard." load={loadLeaderboard}>
      {teams => <section className="panel board">
        <div className="board-title"><Icon name="cup" /><h2>Team standings</h2><span>All time</span></div>
        <ol>
          {teams.map(({ rank, teamName, totalPoints }) => <li key={rank}>
            <span className="rank">{rank}</span>
            <div>
              <div className="line"><strong>{teamName}</strong><b>{totalPoints.toLocaleString()} pts</b></div>
              <div className="track" aria-hidden="true">
                <div style={{ width: (totalPoints / (teams[0].totalPoints || 1) * 100) + '%' }} />
              </div>
            </div>
          </li>)}
        </ol>
        <p>Each active minute earns one point for the team.</p>
      </section>}
    </CapabilityCard>
  </>;
}
