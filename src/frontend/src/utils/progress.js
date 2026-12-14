/**
 * "Match improvement": how much the match score went up when the user analysed the SAME job again
 * (for example after updating the CV). Comparing different jobs would mean nothing, so analyses are
 * grouped by job title and the latest one is compared with the first one of the same job.
 *
 * @param {{ analysisId: string, jobTitle: string | null, createdAt: string | null, matchScore: number | null }[]} items
 * @returns {{ summary: { delta: number, jobTitle: string, from: number, to: number, runs: number } | null,
 *             byId: Record<string, number> }}
 *   summary = the job that was re-analysed most recently (null when no job was analysed twice);
 *   byId    = change of each analysis versus the previous analysis of the same job.
 */
export function computeMatchProgress(items = []) {
  const groups = new Map();
  for (const i of items) {
    if (i.matchScore == null || !Number.isFinite(i.matchScore)) continue;
    const k = String(i.jobTitle || '').trim().toLowerCase() || '—';
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(i);
  }
  const time = (i) => {
    const t = new Date(i.createdAt || 0).getTime();
    return Number.isFinite(t) ? t : 0;
  };

  const byId = {};
  let best = null;
  for (const list of groups.values()) {
    list.sort((a, b) => time(a) - time(b));
    for (let n = 1; n < list.length; n++) byId[list[n].analysisId] = list[n].matchScore - list[n - 1].matchScore;
    if (list.length < 2) continue;
    const first = list[0];
    const last = list[list.length - 1];
    const cand = { delta: last.matchScore - first.matchScore, jobTitle: last.jobTitle || '', from: first.matchScore, to: last.matchScore, runs: list.length, at: time(last) };
    if (!best || cand.at > best.at) best = cand;
  }
  return { summary: best, byId };
}
