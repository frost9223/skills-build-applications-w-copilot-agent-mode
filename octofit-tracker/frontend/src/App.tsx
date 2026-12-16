import logo from './octofit.svg?inline';
import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import Activities from './components/Activities.js';
import Teams from './components/Teams.js';
import Leaderboard from './components/Leaderboard.js';
import Workouts from './components/Workouts.js';
import { Icon } from './components/Icon.js';
import './style.css';

const sections = [
  ['activities', 'Activities', 'pulse', Activities],
  ['teams', 'Teams', 'team', Teams],
  ['leaderboard', 'Leaderboard', 'cup', Leaderboard],
  ['workouts', 'Workouts', 'weight', Workouts],
] as const;

export default function App() {
  return <>
    <header className="masthead">
      <div className="wrap">
        <Link className="brand" to="/activities" aria-label="OctoFit home">
          <img src={logo} width="41" height="41" alt="" /> OctoFit
        </Link>
        <nav aria-label="OctoFit sections">
          {sections.map(([path, label, icon]) => (
            <NavLink key={path} to={'/' + path}><Icon name={icon} />{label}</NavLink>
          ))}
        </nav>
      </div>
    </header>
    {import.meta.env.MODE === 'demo' && <aside className="sample-banner" aria-label="Demo mode">
      <div className="wrap line">
        <p><strong>Sample data</strong> · Edits stay in this tab.</p>
        <button type="button" onClick={() => window.location.reload()}>Reset demo</button>
      </div>
    </aside>}
    <main className="wrap">
      <Routes>
        {sections.map(([path, , , Section]) => <Route key={path} path={'/' + path} element={<Section />} />)}
        <Route path="*" element={<Navigate to="/activities" replace />} />
      </Routes>
    </main>
  </>;
}
