export type JobStatus = 'ok' | 'retry' | 'fail';
export interface DigestRow {
  job: string;
  owner: string | null;
  runs: number;
  retries: number;
  failures: number;
  lastStatus: JobStatus;
  lastError: string | null;
  firstAt: string;
  lastAt: string;
}
export interface NightDigest {
  rows: DigestRow[];
  badLines: number;
  counts: Record<JobStatus, number>;
}
export type ReadNight = (runsDir: string, night: string) => NightDigest | null;
