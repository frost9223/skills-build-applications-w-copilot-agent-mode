const paths = {
  pulse: 'M2 12h5l3-9 4 18 3-9h5',
  team: 'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M8.5 3a4 4 0 1 0 .01 0 M16 4a3.5 3.5 0 0 1 0 7 M18 15a5 5 0 0 1 4 5v1',
  cup: 'M6 3h12v5a6 6 0 0 1-12 0V3 M6 5H2q0 7 6 7 M18 5h4q0 7-6 7 M12 14v4m-4 3h8m-6 0 2-3 2 3',
  weight: 'M7.5 3.5 3.5 7.5m17 9-4 4 M3 3l2.5 2.5M21 21l-2.5-2.5 M10 4 4 10m16 4-6 6M7 7l10 10',
  plus: 'M12 5v14M5 12h14',
  close: 'm6 6 12 12M6 18 18 6',
  time: 'M12 2a10 10 0 1 0 .01 0M12 6v6l4 2',
  bolt: 'M13 2 4 14h7l-1 8 10-13h-8z',
  run: 'M14.5 2.5a1.6 1.6 0 1 0 .01 0 M5 11l3-4 5 1 3 4h4M13 8l-3 6 5 2-1 6M9 17l-2 3H2',
  cycle: 'M5 13a4 4 0 1 0 .01 0 M19 13a4 4 0 1 0 .01 0 M5 17l5-8h6l-5 8H5m6 0L8 6H6m13 11L15 5h-2',
  arrow: 'm6 9 6 6 6-6',
  sort: 'M8 20V4m-4 4 4-4 4 4m4-4v16m-4-4 4 4 4-4',
  filter: 'M3 6h18M6 12h12M9 18h6',
  check: 'm4 12 5 5L20 6',
} as const;

export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} />
  </svg>;
}
