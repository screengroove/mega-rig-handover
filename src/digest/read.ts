import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DigestRow, JobStatus, NightDigest, ReadNight } from './types.js';

type Run = { at: string; job: string; status: JobStatus; owner: string | null; error?: string };

function isRun(value: unknown): value is Run {
  if (!value || typeof value !== 'object') return false;
  const run = value as Record<string, unknown>;
  return typeof run.at === 'string' && Number.isFinite(Date.parse(run.at)) &&
    typeof run.job === 'string' && run.job.trim() !== '' &&
    (run.status === 'ok' || run.status === 'retry' || run.status === 'fail') &&
    (typeof run.owner === 'string' || run.owner === null) &&
    (typeof run.error === 'string' || run.error === undefined);
}

export const readNight: ReadNight = (runsDir, night) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(night)) return null;
  let contents: string;
  try {
    contents = readFileSync(join(runsDir, night + '.jsonl'), 'utf8');
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return null;
    throw error;
  }

  const digest: NightDigest = { rows: [], badLines: 0, counts: { ok: 0, retry: 0, fail: 0 } };
  const runs: Run[] = [];
  const lines = contents.split(/\r?\n/);
  if (lines.at(-1) === '') lines.pop();
  for (const line of lines) {
    try {
      const parsed: unknown = JSON.parse(line);
      if (isRun(parsed)) runs.push(parsed);
      else digest.badLines++;
    } catch {
      digest.badLines++;
    }
  }
  // A late-written event still belongs at its original instant. Display its original offset.
  runs.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const byJob = new Map<string, DigestRow>();
  for (const run of runs) {
    const row = byJob.get(run.job) ?? {
      job: run.job, owner: null, runs: 0, retries: 0, failures: 0,
      lastStatus: run.status, lastError: null, firstAt: run.at, lastAt: run.at,
    };
    row.runs++;
    if (run.status === 'retry') row.retries++;
    if (run.status === 'fail') row.failures++;
    row.lastAt = run.at;
    row.lastStatus = run.status;
    row.owner = run.owner;
    row.lastError = run.error ?? row.lastError;
    digest.counts[run.status]++;
    byJob.set(run.job, row);
  }
  digest.rows = Array.from(byJob.values()).sort((a, b) => a.job.localeCompare(b.job));
  return digest;
};
