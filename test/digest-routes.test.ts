import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import type { NightDigest } from '../src/digest/types.js';

const night = '2026-10-28';
let runsDir: string;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  runsDir = mkdtempSync(join(tmpdir(), 'rig-digest-test-'));
  app = createApp({ runsDir, adapter: 'test', installed: '', beatEverySeconds: 60 });
});

afterEach(() => {
  rmSync(runsDir, { recursive: true, force: true });
});

function writeNight(lines: string[]) {
  writeFileSync(join(runsDir, night + '.jsonl'), lines.join('\n'));
}

async function readRoutes() {
  const [page, api] = await Promise.all([
    app.request('/digest/' + night),
    app.request('/api/digest/' + night),
  ]);
  expect(page.status).toBe(200);
  expect(api.status).toBe(200);
  expect(page.headers.get('content-type')).toContain('text/html');
  expect(api.headers.get('content-type')).toContain('application/json');
  const digest: NightDigest = await api.json();
  return { html: await page.text(), digest };
}

describe('nightly digest routes', () => {
  it('serves the same sorted jobs through both routes', async () => {
    writeNight(['zeta-worker', 'alpha-worker'].map(job => JSON.stringify({
      at: '2026-10-28T01:30:00+01:00', job, owner: null, status: 'ok',
    })));
    const { html, digest } = await readRoutes();
    const jobs = digest.rows.map(row => row.job);
    expect(jobs).toEqual(['alpha-worker', 'zeta-worker']);
    expect(html.match(/(?:alpha|zeta)-worker/g)).toEqual(jobs);
    expect(html).toContain('—');
  });

  it.each(['/digest/', '/api/digest/'])('returns 404 for a missing night at %s', async path => {
    expect((await app.request(path + night)).status).toBe(404);
  });

  it('renders an empty night and returns an empty digest', async () => {
    writeNight([]);
    const { html, digest } = await readRoutes();
    expect(html).toContain('nothing ran');
    expect(digest.rows).toEqual([]);
    expect(digest.badLines).toBe(0);
  });

  it('continues past a bad line and serves the remaining job', async () => {
    writeNight(['{', JSON.stringify({
      at: '2026-10-28T02:30:00+01:00', job: 'reconciliation', owner: 'ops', status: 'fail', error: 'timeout',
    })]);
    const { html, digest } = await readRoutes();
    expect(digest.badLines).toBe(1);
    expect(digest.rows).toHaveLength(1);
    expect(digest.rows[0]).toMatchObject({ job: 'reconciliation', lastStatus: 'fail', lastError: 'timeout' });
    expect(html).toContain('reconciliation');
    expect(html).toContain('timeout');
  });
});
