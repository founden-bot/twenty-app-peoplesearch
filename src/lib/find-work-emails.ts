import { type Crm } from 'src/lib/crm';
import { type EmailCheck, type EmailOutcome, lookupOf, summarize } from 'src/lib/people';
import { callTool, NotConnected, Unavailable } from 'src/lib/service';

/** People in one request. The command sends a longer selection in parts, so each request answers in time. */
export const PEOPLE_PER_REQUEST = 10;
export const MAX_PEOPLE_PER_RUN = 100;

export type EmailRun = { success: boolean; message: string; found: number; outcomes: EmailOutcome[]; buyUrl?: string };

type ListAnswer = { results?: { state: string; email?: string; confidence?: string }[] };

export const checkOf = (confidence?: string): EmailCheck => (/likely|probable/i.test(confidence ?? '') ? 'LIKELY' : 'VERIFIED');

const parts = <T>(list: T[], size: number): T[][] => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

/** Finds and saves the work email of each person who has none. Only an address that was found costs credits. */
export const findWorkEmails = async (crm: Crm, recordIds: string[]): Promise<EmailRun> => {
  const ids = [...new Set(recordIds.filter(Boolean))];
  const outcomes: EmailOutcome[] = [];
  const done = (extra: Partial<EmailRun> = {}): EmailRun => ({
    success: true, message: summarize(outcomes), found: outcomes.filter((o) => o.state === 'found').length, outcomes, ...extra,
  });
  if (!ids.length) return { success: false, message: 'Select the people to look up first.', found: 0, outcomes };
  if (ids.length > MAX_PEOPLE_PER_RUN) return { success: false, message: `Select up to ${MAX_PEOPLE_PER_RUN} people at a time.`, found: 0, outcomes };

  const asked: { recordId: string; lookup: NonNullable<ReturnType<typeof lookupOf>> }[] = [];
  // In the order they were picked, so the first ones are done first when the credits run out on the way.
  const people = (await Promise.all(parts(ids, 100).map(crm.readPeople))).flat().sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  for (const person of people) {
    if (person.emails.length) { outcomes.push({ recordId: person.id, state: 'had_email', email: person.emails[0] }); continue; }
    const lookup = lookupOf(person);
    if (lookup) asked.push({ recordId: person.id, lookup });
    else outcomes.push({ recordId: person.id, state: 'missing' });
  }

  const queue = parts(asked, PEOPLE_PER_REQUEST);
  while (queue.length) {
    const part = queue.shift()!;
    let answer;
    try {
      answer = await callTool<ListAnswer>('find_work_emails', { people: part.map((p) => p.lookup) });
    } catch (error) {
      if (!(error instanceof NotConnected || error instanceof Unavailable)) throw error;
      // The rest would meet the same answer, so they are left as they were and can be run again.
      for (const p of [part, ...queue].flat()) outcomes.push({ recordId: p.recordId, state: 'later' });
      return done(error instanceof NotConnected || !outcomes.some((o) => o.state === 'found') ? { success: false, message: error.message } : {});
    }
    for (const [i, p] of part.entries()) {
      const row = answer.data?.results?.[i];
      if (row?.state === 'found' && row.email) {
        outcomes.push({ recordId: p.recordId, state: (await crm.saveEmail(p.recordId, row.email, checkOf(row.confidence))) ? 'found' : 'taken', email: row.email });
      } else if (row?.state === 'skipped') {
        outcomes.push({ recordId: p.recordId, state: 'missing' });
      } else if (row && !['stopped', 'error'].includes(row.state)) {
        await crm.saveCheck(p.recordId, 'NOT_FOUND');
        outcomes.push({ recordId: p.recordId, state: 'not_found' });
      } else {
        outcomes.push({ recordId: p.recordId, state: answer.buyUrl && row?.state !== 'error' ? 'no_credits' : 'later' });
      }
    }
    if (answer.buyUrl && outcomes.some((o) => o.state === 'no_credits')) {
      for (const p of queue.flat()) outcomes.push({ recordId: p.recordId, state: 'no_credits' });
      return done({ success: false, buyUrl: answer.buyUrl });
    }
  }
  return done();
};
