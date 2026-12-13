import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { readNight } from '../src/digest/read.js';

const dirs: string[] = [];
function fixture(contents: string) {
  const dir = mkdtempSync(join(tmpdir(), 'rig-reader-'));
  dirs.push(dir);
  writeFileSync(join(dir, '2026-10-28.jsonl'), contents);
  return dir;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('readNight', () => {
  it('aggregates the supplied night without losing retries, errors or missing owners', () => {
    const digest = readNight('runs', '2026-10-28')!;
    expect(digest.badLines).toBe(1);
    expect(digest.counts).toEqual({ ok: 10, retry: 4, fail: 1 });
    expect(digest.rows.map(row => row.job)).toEqual([
      'digest/render', 'fixtures/refresh', 'lane/sync', 'notes/backup', 'rig/rotate-logs',
    ]);
    expect(digest.rows[0].owner).toBeNull();
    expect(digest.rows[1]).toMatchObject({
      runs: 4, retries: 3, lastStatus: 'ok', lastError: 'upstream 503',
      firstAt: '2026-10-29T01:30:00+01:00', lastAt: '2026-10-29T01:37:00+01:00',
    });
  });

  it('keeps event chronology across offsets and counts invalid records', () => {
    const newest = { at: '2026-10-28T08:00:00-04:00', job: 'a', owner: null, status: 'ok' };
    const older = { ...newest, at: '2026-10-28T11:00:00Z', owner: 'lane', status: 'fail', error: 'offline' };
    const dir = fixture([newest, null, {}, older].map(v => JSON.stringify(v)).join('\r\n') + '\r\n');
    const digest = readNight(dir, '2026-10-28')!;
    expect(digest.badLines).toBe(2);
    expect(digest.rows[0]).toMatchObject({ firstAt: older.at, lastAt: newest.at, failures: 1, lastStatus: 'ok', lastError: 'offline', owner: null });
    expect(readNight(dir, '../2026-10-28')).toBeNull();
  });

  it('distinguishes an empty file from an absent file', () => {
    const dir = fixture('');
    expect(readNight(dir, '2026-10-28')).toEqual({ rows: [], badLines: 0, counts: {ok: 0, retry: 0, fail: 0} });
    expect(readNight(dir, '2026-10-27')).toBeNull();
  });
});
