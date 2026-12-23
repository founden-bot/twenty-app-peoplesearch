import { type Crm } from 'src/lib/crm';
import { checkOf } from 'src/lib/find-work-emails';
import { type EmailOutcome, fullName, peopleQuery, profileUrl, splitName, summarize } from 'src/lib/people';
import { callTool, NotConnected, Unavailable } from 'src/lib/service';

export const MAX_PEOPLE = 25;

/** A person added to the workspace, with the id their email is collected by. */
export type AddedPerson = { recordId: string; profileId: string; name: string; title: string };
export type PeopleRun = { success: boolean; message: string; added: AddedPerson[]; alreadyHere: number; buyUrl?: string };

type PeopleAnswer = { profiles?: { id: string; profile?: { name?: string; title?: string; linkedinUrl?: string } }[] };

/** People in a role at one company, added to it. Someone the workspace already has is not added again. */
export const findPeople = async (crm: Crm, companyId: string, who: string, count: number): Promise<PeopleRun> => {
  const nobody = (message: string, extra: Partial<PeopleRun> = {}): PeopleRun => ({ success: false, message, added: [], alreadyHere: 0, ...extra });
  if (!who.trim()) return nobody('Say who you are looking for, such as "head of sales".');
  const company = companyId ? await crm.readCompany(companyId) : null;
  if (!company) return nobody('Choose a company first.');
  const label = company.name || company.domain;
  if (!label) return nobody('Add the name or website of this company first.');
  let answer;
  try {
    answer = await callTool<PeopleAnswer>('find_people', { query: peopleQuery(who, company), count: Math.max(1, Math.min(MAX_PEOPLE, Math.round(count) || 5)), include_email: false });
  } catch (error) {
    if (error instanceof NotConnected || error instanceof Unavailable) return nobody(error.message);
    throw error;
  }
  if (answer.refused) return answer.buyUrl ? nobody('No credits left.', { buyUrl: answer.buyUrl }) : nobody('This search could not run now. Nothing was charged. Try again later.');
  const people = (answer.data?.profiles ?? []).filter((p) => p.profile?.name?.trim()).map((p) => ({
    profileId: p.id,
    ...splitName(p.profile!.name!),
    title: p.profile!.title?.trim() ?? '',
    linkedin: profileUrl(p.profile!.linkedinUrl),
  }));
  if (!people.length) return nobody(`Nobody at ${label} fits that description. Nothing was charged.`);

  const known = await crm.peopleLike(company.id, people.map((p) => p.linkedin).filter(Boolean));
  const fresh = people.filter((p) => !known.names.has(fullName(p).toLowerCase()) && !known.profiles.has(p.linkedin.toLowerCase()));
  const ids = fresh.length ? await crm.createPeople(company.id, fresh) : [];
  const added = fresh.map((p, i) => ({ recordId: ids[i], profileId: p.profileId, name: fullName(p), title: p.title }));
  const alreadyHere = people.length - fresh.length;
  return {
    success: true, added, alreadyHere,
    message: `${added.length} ${added.length === 1 ? 'person' : 'people'} added to ${label}.${alreadyHere ? ` ${alreadyHere} already in your workspace.` : ''}`,
  };
};

type EmailAnswer = { email?: string | null; emailStatus?: string; certainty?: string | null };
export type EmailsForAdded = { success: boolean; message: string; outcomes: EmailOutcome[]; buyUrl?: string };

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const AT_ONCE = 5;

/** The work emails of people just added. A lookup is live: asking again for the same person is free until it has an answer. */
export const collectEmails = async (crm: Crm, people: Pick<AddedPerson, 'recordId' | 'profileId'>[], patienceMs: number, pauseMs = 3000): Promise<EmailsForAdded> => {
  const until = Date.now() + patienceMs;
  const outcomes: EmailOutcome[] = [];
  let buyUrl: string | undefined;
  let stopped: string | undefined;
  const one = async ({ recordId, profileId }: Pick<AddedPerson, 'recordId' | 'profileId'>): Promise<EmailOutcome> => {
    while (!stopped) {
      if (buyUrl) return { recordId, state: 'no_credits' };
      const answer = await callTool<EmailAnswer>('fetch_email', { profile_id: profileId });
      const { email, emailStatus, certainty } = answer.data ?? {};
      if (email && emailStatus !== 'unconfirmed') return { recordId, state: (await crm.saveEmail(recordId, email, checkOf(certainty ?? ''))) ? 'found' : 'taken', email };
      if (answer.refused) { buyUrl ??= answer.buyUrl; return { recordId, state: answer.buyUrl ? 'no_credits' : 'later' }; }
      if (emailStatus !== 'searching') { await crm.saveCheck(recordId, 'NOT_FOUND'); return { recordId, state: 'not_found' }; }
      if (Date.now() + pauseMs > until) break;
      await wait(pauseMs);
    }
    return { recordId, state: 'later' };
  };
  const queue = [...people];
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, queue.length) }, async () => {
    for (let person = queue.shift(); person; person = queue.shift()) {
      try { outcomes.push(await one(person)); } catch (error) {
        if (!(error instanceof NotConnected || error instanceof Unavailable)) throw error;
        if (error instanceof NotConnected) stopped = error.message;
        outcomes.push({ recordId: person.recordId, state: 'later' });
      }
    }
  }));
  return { success: !stopped && !buyUrl, message: stopped ?? summarize(outcomes), outcomes, buyUrl };
};
