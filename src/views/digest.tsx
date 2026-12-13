import type { NightDigest } from '../digest/types.js';

export function DigestPage({ night, digest }: { night: string; digest: NightDigest }) {
  return (
    <>
      <h1>Morning digest · {night}</h1>
      {digest.badLines > 0 && (
        <p class="warn">
          Skipped {digest.badLines} malformed log {digest.badLines === 1 ? 'line' : 'lines'}.
        </p>
      )}
      {digest.rows.length === 0 ? (
        <p class="mute">nothing ran</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th scope="col">Job</th>
              <th scope="col">Owner</th>
              <th scope="col">Runs</th>
              <th scope="col">Retries</th>
              <th scope="col">Failures</th>
              <th scope="col">Last status</th>
              <th scope="col">Last error</th>
              <th scope="col">First time</th>
              <th scope="col">Last time</th>
            </tr>
          </thead>
          <tbody>
            {digest.rows.map((row) => (
              <tr>
                <th scope="row">{row.job}</th>
                <td>{row.owner ?? '—'}</td>
                <td>{row.runs}</td>
                <td>{row.retries >= 3 ? <strong class="warn">{row.retries}</strong> : row.retries}</td>
                <td>{row.failures > 0 ? <strong class="warn">{row.failures}</strong> : row.failures}</td>
                <td class={row.lastStatus === 'fail' ? 'warn' : undefined}>{row.lastStatus}</td>
                <td>{row.lastError ?? '—'}</td>
                <td><time datetime={row.firstAt}>{row.firstAt}</time></td>
                <td><time datetime={row.lastAt}>{row.lastAt}</time></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
