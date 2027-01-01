import { useEffect, useState, type ReactNode } from 'react';

type Result<T> = { data: T[] } | { failed: true } | null;

type Props<T> = {
  load: () => Promise<T[]>;
  label: string;
  empty: string;
  children: (rows: T[]) => ReactNode;
  onLoaded?: () => void;
};

export function CapabilityCard<T>({ load, label, empty, children, onLoaded }: Props<T>) {
  const [result, setResult] = useState<Result<T>>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setResult(null);
    load().then(data => {
      if (active) {
        setResult(Array.isArray(data) ? { data } : { failed: true });
        if (Array.isArray(data)) onLoaded?.();
      }
    }).catch(() => {
      if (active) setResult({ failed: true });
    });
    return () => { active = false; };
  }, [load, attempt, onLoaded]);

  if (!result) return <div className="notice" role="status">Loading {label}…</div>;
  if ('failed' in result) return <div className="notice" role="alert">
    Unable to load {label}. <button className="secondary" onClick={() => setAttempt(n => n + 1)}>Try again</button>
  </div>;
  if (!result.data.length) return <p className="notice">{empty}</p>;
  return <>{children(result.data)}</>;
}
