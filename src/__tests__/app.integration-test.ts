import { beforeAll, describe, expect, it } from 'vitest';

import { COLLECT_EMAILS, FIND_EMAILS, FIND_PEOPLE } from 'src/constants/ids';
import { type EmailRun } from 'src/lib/find-work-emails';
import { type EmailsForAdded, type PeopleRun } from 'src/lib/find-people';
import { newCompany, newPeople, peopleAt, press, runFunction, setKey } from './twenty';

/** Runs on a real Twenty server, with ci/stub-service.mjs answering in place of PeopleSearch.im. */
describe('PeopleSearch.im in Twenty', () => {
  const tag = Date.now().toString(36);
  let company: string;
  const at = (firstName: string, lastName: string, over: Record<string, unknown> = {}) => ({ name: { firstName, lastName }, companyId: company, ...over });

  beforeAll(async () => { company = await newCompany(`Meridian ${tag}`, `meridian-${tag}.example`); });

  it('asks for a key before it looks anyone up', async () => {
    const [id] = await newPeople([at('Early', 'Bird')]);
    expect(await press<EmailRun>(FIND_EMAILS.path, { recordIds: [id] })).toMatchObject({ success: false, message: expect.stringMatching(/Add your PeopleSearch.im API key/) });
    await setKey('sk_sift_ci');
  });

  it('saves the emails it finds and leaves the others as they were', async () => {
    const own = `held-${tag}@meridian.example`;
    const ids = await newPeople([
      at('Ines', 'Verhoeven'), at('Marco', 'Castellanos'), at('Freja', 'Nyqvist'), at('Has', 'One', { emails: { primaryEmail: own } }),
      { name: { firstName: 'No', lastName: 'Company' } }, at('Second', 'Twin'), at('First', 'Twin', { emails: { primaryEmail: 'first.twin@meridian.example' } }),
    ]);
    const run = await press<EmailRun>(FIND_EMAILS.path, { recordIds: ids });
    expect(ids.map((id) => run.outcomes.find((o) => o.recordId === id)?.state)).toEqual(['found', 'found', 'not_found', 'had_email', 'missing', 'taken', 'had_email']);
    expect(run).toMatchObject({ success: true, found: 2 });
    const rows = new Map((await peopleAt(company)).map((p) => [p.id, p]));
    expect(rows.get(ids[0])).toMatchObject({ emails: { primaryEmail: `ines.verhoeven@meridian-${tag}.example` }, peopleSearchEmailCheck: 'VERIFIED' });
    expect(rows.get(ids[1])).toMatchObject({ peopleSearchEmailCheck: 'LIKELY' });
    expect(rows.get(ids[2])).toMatchObject({ emails: { primaryEmail: '' }, peopleSearchEmailCheck: 'NOT_FOUND' });
    expect(rows.get(ids[3])).toMatchObject({ emails: { primaryEmail: own }, peopleSearchEmailCheck: null });
    expect(rows.get(ids[5])?.emails.primaryEmail).toBe('');
  });

  it('stops when the credits are used up and links to the payment page', async () => {
    const ids = await newPeople([at('Paid', 'For'), at('Then', 'Broke')]);
    expect(await press<EmailRun>(FIND_EMAILS.path, { recordIds: ids })).toMatchObject({ success: false, found: 1, buyUrl: expect.stringContaining('https://peoplesearch.im/buy') });
  });

  it('adds the people in a role to a company, once, and then their emails', async () => {
    const own = await newCompany(`Aldermoor ${tag}`, `aldermoor-${tag}.example`);
    const run = await press<PeopleRun>(FIND_PEOPLE.path, { companyId: own, who: 'sales leaders', count: 5 });
    expect(run).toMatchObject({ success: true, alreadyHere: 0 });
    expect(run.added).toHaveLength(5);
    const amara = (await peopleAt(own)).find((p) => p.name.lastName === 'Okafor');
    expect(amara).toMatchObject({ jobTitle: 'Head of Sales', linkedinLink: { primaryLinkUrl: expect.stringContaining('/in/amara-okafor-example') } });

    const emails = await press<EmailsForAdded>(COLLECT_EMAILS.path, { people: run.added });
    expect(emails.outcomes.filter((o) => o.state === 'found')).toHaveLength(4);
    expect((await peopleAt(own)).filter((p) => p.emails.primaryEmail)).toHaveLength(4);

    const again = await press<PeopleRun>(FIND_PEOPLE.path, { companyId: own, who: 'sales leaders', count: 5 });
    expect(again).toMatchObject({ added: [], alreadyHere: 5 });
    expect(await peopleAt(own)).toHaveLength(5);
    expect((await press<PeopleRun>(FIND_PEOPLE.path, { companyId: own, who: 'astronaut', count: 5 })).message).toMatch(/^Nobody at/);
  });

  it('runs in a workflow with the access the app itself was given', async () => {
    const [id] = await newPeople([at('Work', 'Flow')]);
    expect(await runFunction('find-work-emails', { people: [{ id }] })).toMatchObject({ status: 'SUCCESS', data: { success: true, found: 1 } });
    expect((await peopleAt(company)).find((p) => p.id === id)?.peopleSearchEmailCheck).toBe('VERIFIED');
  });

  it('says so when the key no longer works, also in the health check', async () => {
    expect(await runFunction('health-check', {})).toMatchObject({ status: 'SUCCESS', data: { status: 'OK' } });
    await setKey('sk_sift_old');
    expect(await runFunction('health-check', {})).toMatchObject({ data: { status: 'ERROR', title: 'PeopleSearch.im is not connected' } });
    const [id] = await newPeople([at('Late', 'Bird')]);
    expect((await press<EmailRun>(FIND_EMAILS.path, { recordIds: [id] })).message).toMatch(/does not accept this API key/);
    await setKey('sk_sift_ci');
  });
});
