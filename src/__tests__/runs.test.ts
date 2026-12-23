import { type Crm } from 'src/lib/crm';
import { findWorkEmails } from 'src/lib/find-work-emails';
import { collectEmails, findPeople } from 'src/lib/find-people';
import { type CrmPerson, type NewPerson } from 'src/lib/people';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const BUY = 'No credits left. Add credits: https://peoplesearch.im/buy?t=abc';
type Call = { tool: string; args: Record<string, any>; key: string | null };
let calls: Call[];

/** Stands in for PeopleSearch.im: answers each tool call from the test. */
const service = (answer: (call: Call) => { data?: unknown; text?: string; refused?: boolean } | number) =>
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    const { params } = JSON.parse(String(init.body));
    const call = { tool: params.name, args: params.arguments, key: new Headers(init.headers).get('authorization') };
    calls.push(call);
    const a = answer(call);
    if (typeof a === 'number') return new Response('{}', { status: a, headers: { 'retry-after': '0.001' } });
    return Response.json({ jsonrpc: '2.0', id: 1, result: { structuredContent: a.data, isError: a.refused, content: [{ type: 'text', text: a.text ?? '' }] } });
  });

const person = (id: string, over: Partial<CrmPerson> = {}): CrmPerson => ({ id, firstName: 'P', lastName: id, linkedin: '', emails: [], company: 'acme.com', ...over });

const crmOf = (people: CrmPerson[], known: { names?: string[]; profiles?: string[] } = {}) => {
  const saved: Record<string, string> = {};
  const checks: Record<string, string> = {};
  const created: NewPerson[] = [];
  const crm: Crm = {
    // Twenty answers in an order of its own, never the one that was asked for.
    readPeople: async (ids) => people.filter((p) => ids.includes(p.id)).reverse(),
    readCompany: async (id) => (id === 'c' ? { id, name: 'Acme', domain: 'acme.com' } : null),
    peopleLike: async () => ({ names: new Set(known.names), profiles: new Set(known.profiles) }),
    createPeople: async (_company, list) => list.map((p) => `r${created.push(p)}`),
    saveEmail: async (id, email, check) => {
      if (email === 'taken@acme.com') return false;
      saved[id] = email; checks[id] = check;
      return true;
    },
    saveCheck: async (id, check) => { checks[id] = check; },
  };
  return { crm, saved, checks, created };
};

beforeEach(() => { calls = []; vi.stubEnv('PEOPLESEARCH_API_KEY', 'sk_sift_test'); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('find work emails', () => {
  it('asks only for people without an email and saves what was found', async () => {
    const { crm, saved, checks } = crmOf([person('1'), person('2', { emails: ['x@acme.com'] }), person('3', { company: '' }), person('4'), person('5'), person('6')]);
    service(() => ({ data: { results: [
      { state: 'found', email: 'one@acme.com', confidence: 'Likely' },
      { state: 'not_found' },
      { state: 'unconfirmed', email: 'maybe@acme.com' },
      { state: 'found', email: 'taken@acme.com', confidence: 'Verified' },
    ] } }));
    const run = await findWorkEmails(crm, ['1', '2', '3', '4', '5', '6', '1']);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ tool: 'find_work_emails', key: 'Bearer sk_sift_test' });
    expect(calls[0].args.people).toHaveLength(4);
    expect(saved).toEqual({ 1: 'one@acme.com' });
    expect(checks).toEqual({ 1: 'LIKELY', 4: 'NOT_FOUND', 5: 'NOT_FOUND' });
    expect(Object.fromEntries(run.outcomes.map((o) => [o.recordId, o.state]))).toEqual({ 1: 'found', 2: 'had_email', 3: 'missing', 4: 'not_found', 5: 'not_found', 6: 'taken' });
    expect(run).toMatchObject({ success: true, found: 1 });
  });

  it('sends a long list in parts of ten and stops asking when the credits run out', async () => {
    const { crm, saved } = crmOf(Array.from({ length: 35 }, (_, i) => person(String(i))));
    service(({ args }) => (calls.length === 1
      ? { data: { results: args.people.map((p: any) => ({ state: 'found', email: `${p.last_name}@acme.com`, confidence: 'Verified' })) } }
      : { data: { results: args.people.map((_: unknown, i: number) => (i ? { state: 'stopped' } : { state: 'found', email: 'last@acme.com' })) }, text: BUY }));
    const run = await findWorkEmails(crm, Array.from({ length: 35 }, (_, i) => String(i)));
    expect(calls.map((c) => c.args.people.length)).toEqual([10, 10]);
    expect(Object.keys(saved)).toHaveLength(11);
    expect(run.outcomes.filter((o) => o.state === 'no_credits')).toHaveLength(24);
    expect(run).toMatchObject({ success: false, found: 11, buyUrl: 'https://peoplesearch.im/buy?t=abc&via=twenty' });
  });

  it('writes nothing when the service is busy, after one more try, and nothing without a key', async () => {
    const { crm, saved, checks } = crmOf([person('1')]);
    service(() => 429);
    expect(await findWorkEmails(crm, ['1'])).toMatchObject({ success: false, outcomes: [{ state: 'later' }] });
    expect(calls).toHaveLength(2);
    service(() => 401);
    expect((await findWorkEmails(crm, ['1'])).message).toMatch(/does not accept this API key/);
    vi.stubEnv('PEOPLESEARCH_API_KEY', '');
    calls = [];
    expect((await findWorkEmails(crm, ['1'])).message).toMatch(/Add your PeopleSearch.im API key/);
    expect(calls).toHaveLength(0);
    expect([saved, checks]).toEqual([{}, {}]);
  });

  it('refuses an empty selection and one that is too long', async () => {
    const { crm } = crmOf([]);
    service(() => 500);
    expect((await findWorkEmails(crm, [])).success).toBe(false);
    expect((await findWorkEmails(crm, Array.from({ length: 101 }, (_, i) => String(i)))).message).toMatch(/up to 100/);
    expect(calls).toHaveLength(0);
  });
});

describe('find people at a company', () => {
  const profile = (id: string, name: string, handle: string) => ({ id, profile: { name, title: 'Sales', location: 'Utrecht, Netherlands', linkedinUrl: `https://www.linkedin.com/in/${handle}` } });

  it('adds the people the workspace does not have yet', async () => {
    const { crm, created } = crmOf([], { names: ['bob stone'], profiles: ['https://www.linkedin.com/in/cy'] });
    service(() => ({ data: { profiles: [profile('a', 'Ada Lovelace, PhD', 'ada'), profile('b', 'Bob Stone', 'bob'), profile('c', 'Cy Young', 'Cy')] } }));
    const run = await findPeople(crm, 'c', 'head of sales', 5);
    expect(calls[0]).toMatchObject({ tool: 'find_people', args: { query: 'head of sales at Acme (acme.com)', count: 5, include_email: false } });
    expect(created).toMatchObject([{ firstName: 'Ada', lastName: 'Lovelace', title: 'Sales', linkedin: 'https://www.linkedin.com/in/ada' }]);
    expect(run).toMatchObject({ success: true, alreadyHere: 2, added: [{ recordId: 'r1', profileId: 'a', name: 'Ada Lovelace' }], message: '1 person added to Acme. 2 already in your workspace.' });
  });

  it('says why nobody was added', async () => {
    const { crm, created } = crmOf([]);
    service(() => ({ data: { profiles: [] } }));
    expect((await findPeople(crm, 'c', 'pilot', 5)).message).toBe('Nobody at Acme fits that description. Nothing was charged.');
    service(() => ({ refused: true, text: BUY }));
    expect(await findPeople(crm, 'c', 'pilot', 5)).toMatchObject({ success: false, message: 'No credits left.', buyUrl: expect.stringContaining('via=twenty') });
    calls = [];
    expect((await findPeople(crm, 'gone', 'pilot', 5)).message).toBe('Choose a company first.');
    expect((await findPeople(crm, 'c', ' ', 5)).success).toBe(false);
    expect(calls).toHaveLength(0);
    expect(created).toHaveLength(0);
  });

  it('waits for an email that is still being looked up, and leaves the rest for later', async () => {
    const { crm, saved, checks } = crmOf([]);
    const asked: Record<string, number> = {};
    service(({ args }) => {
      const id = args.profile_id;
      asked[id] = (asked[id] ?? 0) + 1;
      if (id === 'slow' && asked[id] < 3) return { data: { email: null, emailStatus: 'searching' } };
      if (id === 'never') return { data: { email: null, emailStatus: 'searching' } };
      if (id === 'none') return { data: { email: null, emailStatus: 'not_found' } };
      return { data: { email: `${id}@acme.com`, emailStatus: 'found', certainty: 'probable' } };
    });
    const run = await collectEmails(crm, ['slow', 'never', 'none', 'quick'].map((id) => ({ recordId: `r-${id}`, profileId: id })), 60, 10);
    expect(saved).toEqual({ 'r-slow': 'slow@acme.com', 'r-quick': 'quick@acme.com' });
    expect(checks).toEqual({ 'r-slow': 'LIKELY', 'r-quick': 'LIKELY', 'r-none': 'NOT_FOUND' });
    expect(run.outcomes.find((o) => o.recordId === 'r-never')?.state).toBe('later');
  });
});
