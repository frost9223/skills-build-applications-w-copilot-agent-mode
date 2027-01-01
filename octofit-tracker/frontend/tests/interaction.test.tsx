import '@testing-library/jest-dom/vitest';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import App from '../src/App.js';

function visit(path: string) {
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
  return user;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('updates totals for the selected team and sorts only its activities by points', async () => {
  const activities = [
    { _id: '1', team: 'a', teamName: 'Octocats', type: 'walk', minutes: 15, points: 10 },
    { _id: '2', team: 'b', teamName: 'Robocats', type: 'run', minutes: 30, points: 50 },
    { _id: '3', team: 'a', teamName: 'Octocats', type: 'swim', minutes: 10, points: 20 },
  ];
  vi.stubGlobal('fetch', async () => Response.json({ activities }));
  const user = visit('/activities');
  const summary = await screen.findByRole('region', { name: 'Activity totals' });
  const totals = () => within(summary).getAllByRole('definition').map(cell => cell.textContent);
  const sports = () => screen.getAllByRole('rowheader').map(cell => cell.textContent);
  const filter = screen.getByRole('combobox', { name: 'Filter by team' });

  expect(totals()).toEqual(['55', '80', '3']);
  await user.selectOptions(filter, 'Octocats');
  expect(totals()).toEqual(['25', '30', '2']);
  expect(sports()).toEqual(['walk', 'swim']);
  await user.selectOptions(screen.getByRole('combobox', { name: 'Sort activities' }), 'Most points');
  expect(sports()).toEqual(['swim', 'walk']);
  await user.selectOptions(filter, 'All teams');
  expect(sports()).toEqual(['run', 'swim', 'walk']);
  expect(totals()).toEqual(['55', '80', '3']);
});

it('lets a user retry a failed leaderboard request and clears the alert on success', async () => {
  const leaderboard = [{ teamName: 'Octocats', totalPoints: 45, rank: 1 }];
  const request = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ leaderboard }));
  vi.stubGlobal('fetch', request);
  const user = visit('/leaderboard');
  const alert = await screen.findByRole('alert');
  await user.click(within(alert).getByRole('button', { name: 'Try again' }));

  expect(await screen.findByText('Octocats')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(request).toHaveBeenCalledTimes(2);
});

it('keeps Hubot’s suggestions when Mona’s earlier response arrives last', async () => {
  let finishMona!: (response: Response) => void;
  const mona = new Promise<Response>(resolve => { finishMona = resolve; });
  const request = vi.fn<typeof fetch>()
    .mockReturnValueOnce(mona)
    .mockResolvedValueOnce(Response.json({ suggestions: [{ _id: '1', title: 'Strength Circuit' }] }));
  vi.stubGlobal('fetch', request);
  const user = visit('/workouts');
  expect(screen.getByRole('status')).toHaveTextContent(/loading/i);
  await user.selectOptions(screen.getByRole('combobox', { name: 'Athlete' }), 'Hubot');
  expect(request).toHaveBeenLastCalledWith(expect.stringMatching(/\/suggestions\/hubot(%40|@)example\.com$/), expect.objectContaining({ signal: expect.anything() }));
  expect(await screen.findByText('Strength Circuit')).toBeInTheDocument();

  await act(async () => {
    finishMona(Response.json({ suggestions: [{ _id: '2', title: 'Intervals' }] }));
    await mona;
  });
  expect(screen.getByText('Strength Circuit')).toBeInTheDocument();
  expect(screen.queryByText('Intervals')).not.toBeInTheDocument();
});

it('turns a stalled standings request into a retryable error instead of loading forever', async () => {
  const controller = new AbortController();
  const deadline = vi.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(controller.signal);
  const request = vi.fn<typeof fetch>()
    .mockImplementationOnce((_url, options) => new Promise<Response>((_resolve, reject) => {
      const signal = options?.signal;
      signal?.addEventListener('abort', () => reject(signal.reason), { once: true });
    }))
    .mockResolvedValueOnce(Response.json({ leaderboard: [{ teamName: 'Octocats', totalPoints: 45, rank: 1 }] }));
  vi.stubGlobal('fetch', request);
  try {
    const user = visit('/leaderboard');
    expect(screen.getByRole('status')).toHaveTextContent('Loading rankings');
    await act(async () => { controller.abort(); });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Unable to load rankings');
    expect(deadline).toHaveBeenCalledWith(15_000);
    await user.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Octocats')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(request).toHaveBeenCalledTimes(2);
  } finally {
    deadline.mockRestore();
  }
});
