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

it.each([
  { path: '/activities', kind: 'Log activity', uncertainStatus: null, revisit: false },
  { path: '/teams', kind: 'Create team', uncertainStatus: 503, revisit: false },
  { path: '/activities', kind: 'Log activity', uncertainStatus: null, revisit: true },
  { path: '/teams', kind: 'Create team', uncertainStatus: 503, revisit: true },
])('refreshes a $path list after an unconfirmed save (route revisit: $revisit)', async ({ path, kind, uncertainStatus, revisit }) => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  const teams = [{ _id: 'a', name: 'Octocats', members: ['mona'], roster: [{ _id: 'mona', name: 'Mona' }] }];
  const activities = [{ _id: '1', team: 'a', teamName: 'Octocats', type: 'run', minutes: 15, points: 15 }];
  let posts = 0;
  let listFailures = revisit ? 2 : 1;
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, options?: RequestInit) => {
    if (options?.method === 'POST') {
      posts++;
      if (path === '/activities') {
        activities.unshift({ _id: '2', team: 'a', teamName: 'Octocats', type: 'walk', minutes: 17, points: 17 });
      } else {
        teams.push({ _id: 'b', name: 'Skippers', members: [], roster: [] });
      }
      if (uncertainStatus) return new Response(null, { status: uncertainStatus });
      throw new TypeError('Response lost after the write');
    }
    if (posts) expect(options?.cache).toBe('no-store');
    if (String(input).endsWith('/api/leaderboard')) return Response.json({ leaderboard: [] });
    if (posts && listFailures > 0) {
      listFailures--;
      return new Response(null, { status: 503 });
    }
    return String(input).endsWith('/api/teams')
      ? Response.json({ teams }) : Response.json({ activities });
  });
  const user = visit(path);
  await screen.findByText(path === '/activities' ? 'run' : 'Octocats', { exact: true });
  await user.click(screen.getByRole('button', { name: kind }));
  const dialog = within(screen.getByRole('dialog'));
  if (path === '/activities') {
    await dialog.findByRole('option', { name: 'Mona · Octocats' });
    await user.selectOptions(dialog.getByLabelText('Activity'), 'Walk');
    await user.type(dialog.getByLabelText('Minutes'), '17');
  } else {
    await dialog.findByLabelText('Mona');
    await user.type(dialog.getByLabelText('Team name'), 'Skippers');
    await user.type(dialog.getByLabelText('Mascot'), 'Skipper');
  }
  await user.click(dialog.getByRole('button', { name: kind }));
  const alert = await dialog.findByRole('alert');
  expect(alert).toHaveTextContent(/unable to confirm/i);
  expect(dialog.getByRole('button', { name: kind })).toBeDisabled();
  await user.click(dialog.getByRole('button', { name: kind }));
  expect(posts).toBe(1);
  await user.click(dialog.getByRole('button', { name: 'Close' }));
  let loadError = await screen.findByRole('alert');
  expect(screen.getByRole('button', { name: kind })).toBeDisabled();
  if (revisit) {
    await user.click(screen.getByRole('link', { name: 'Leaderboard' }));
    await screen.findByRole('heading', { name: 'Leaderboard' });
    await user.click(screen.getByRole('link', { name: path === '/activities' ? 'Activities' : 'Teams' }));
    loadError = await screen.findByRole('alert');
    // Navigation must not bypass the fresh-list requirement after an unknown write.
    expect(screen.getByRole('button', { name: kind })).toBeDisabled();
  }
  await user.click(within(loadError).getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText(path === '/activities' ? 'walk' : 'Skippers', { exact: true })).toBeInTheDocument();
  expect(posts).toBe(1);
  expect(screen.getByRole('button', { name: kind })).toBeEnabled();
});

it('allows correction and an ordinary retry after a confirmed validation rejection', async () => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  const teams = [{ _id: 'a', name: 'Octocats', members: ['mona'], roster: [{ _id: 'mona', name: 'Mona' }] }];
  let posts = 0;
  vi.stubGlobal('fetch', async (_input: RequestInfo | URL, options?: RequestInit) => {
    if (options?.method === 'POST') {
      if (++posts === 1) return Response.json({ error: 'Enter a different name.' }, { status: 400 });
      teams.push({ _id: 'b', name: 'Skippers', members: [], roster: [] });
      return new Response(null, { status: 201 });
    }
    return Response.json({ teams });
  });
  const user = visit('/teams');
  await screen.findByText('Octocats');
  await user.click(screen.getByRole('button', { name: 'Create team' }));
  const dialog = within(screen.getByRole('dialog'));
  await dialog.findByLabelText('Mona');
  const name = dialog.getByLabelText('Team name');
  await user.type(name, 'Octocats');
  await user.type(dialog.getByLabelText('Mascot'), 'Skipper');
  const save = dialog.getByRole('button', { name: 'Create team' });
  await user.click(save);
  expect(await dialog.findByRole('alert')).toHaveTextContent('Enter a different name.');
  expect(save).toBeEnabled();
  await user.clear(name);
  await user.type(name, 'Skippers');
  await user.click(save);
  expect(await screen.findByText('Skippers')).toBeInTheDocument();
  expect(posts).toBe(2);
});
