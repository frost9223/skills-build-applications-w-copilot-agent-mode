import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import App from '../src/App.js';
import { ComebackChallenge } from '../src/components/ComebackChallenge.js';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('guides a comeback using editable sessions and the full league despite a team filter', async () => {
  vi.stubEnv('MODE', 'demo');
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  // jsdom has no native modal implementation. Browser CI also exercises the real dialog.
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={['/activities']}><App /></MemoryRouter>);
  await user.selectOptions(await screen.findByLabelText('Filter by team'), 'Octocats');
  expect(screen.getByRole('progressbar')).toHaveAttribute('value', '55');

  async function start(minutes: number) {
    await user.click(await screen.findByRole('button', { name: minutes === 1 ? 'Log 1 minute' : `Log ${minutes} minutes` }));
    const dialog = within(screen.getByRole('dialog'));
    await dialog.findByRole('option', { name: 'Hubot · Robocats' });
    expect(dialog.getByLabelText('Athlete and team')).toHaveValue('hubot/robocats');
    expect(dialog.getByLabelText('Minutes')).toHaveValue(minutes);
    return dialog;
  }

  const first = await start(5);
  await user.click(first.getByRole('button', { name: 'Close' }));
  const edit = await start(5);
  await user.clear(edit.getByLabelText('Minutes'));
  await user.type(edit.getByLabelText('Minutes'), '3');
  await user.click(edit.getByRole('button', { name: 'Log activity' }));

  const catchUp = await start(2);
  await user.click(catchUp.getByRole('button', { name: 'Log activity' }));
  expect(await screen.findByRole('heading', { name: 'Scores tied' })).toHaveFocus();
  const finish = await start(1);
  await user.click(finish.getByRole('button', { name: 'Log activity' }));
  expect(await screen.findByRole('heading', { name: 'Challenge complete' })).toHaveFocus();
  await user.click(screen.getByRole('link', { name: 'View leaderboard' }));
  const standings = await screen.findAllByRole('listitem');
  expect(standings[0]).toHaveTextContent(/Robocats.*61 pts/);
  expect(standings[1]).toHaveTextContent(/Octocats.*60 pts/);
  expect(fetch).not.toHaveBeenCalled();
});

it('adjusts the goal when a different team takes the lead', () => {
  const activities = [
    { team: 'robocats', teamName: 'Robocats', points: 61 },
    { team: 'octocats', teamName: 'Octocats', points: 60 },
    { team: 'new', teamName: 'Skippers', points: 40 },
    { team: 'new', teamName: 'Skippers', points: 30 },
  ];
  render(<MemoryRouter><ComebackChallenge activities={activities} focus={false} onLog={vi.fn()} /></MemoryRouter>);
  expect(screen.getByRole('region')).toHaveTextContent('Skippers');
  expect(screen.getByRole('progressbar')).toHaveAttribute('max', '71');
  expect(screen.getByRole('button', { name: 'Log 9 minutes' })).toBeInTheDocument();
});

it('keeps the challenge out of the regular API app', async () => {
  vi.stubGlobal('fetch', async () => Response.json({
    activities: [{ _id: '1', type: 'walk', team: 'robocats', teamName: 'Robocats', minutes: 6, points: 6 }],
  }));
  render(<MemoryRouter initialEntries={['/activities']}><App /></MemoryRouter>);
  expect(await screen.findByRole('table')).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Robocats comeback' })).not.toBeInTheDocument();
});
