import { defineLogicFunction, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { FIND_PEOPLE } from 'src/constants/ids';
import { workspace } from 'src/lib/crm';
import { collectEmails, findPeople, MAX_PEOPLE } from 'src/lib/find-people';
import { argsOf, idsOf, type Input } from 'src/lib/input';

/** A workflow and the AI wait for the emails too. The side panel collects them in a second request, so it can show the people at once. */
const EMAIL_PATIENCE_MS = 5 * 60_000;

const handler = async (input: Input) => {
  const { company, companyId, who, count, withEmails } = argsOf(input);
  const crm = workspace();
  const run = await findPeople(crm, idsOf(companyId ?? company)[0] ?? '', String(who ?? ''), Number(count ?? 5));
  const people = run.added.map((p) => ({ id: p.recordId, name: p.name, title: p.title }));
  if (input.body || withEmails === false || !run.added.length) return { ...run, people, found: 0 };
  const emails = await collectEmails(crm, run.added, EMAIL_PATIENCE_MS);
  return { ...run, people, found: emails.outcomes.filter((o) => o.state === 'found').length, buyUrl: emails.buyUrl, message: `${run.message} ${emails.message}` };
};

export default defineLogicFunction({
  universalIdentifier: FIND_PEOPLE.id,
  name: 'find-people-at-company',
  description:
    'Finds people in a role at one company in this workspace and adds them to it, with job title, LinkedIn link and work email. ' +
    'Costs 1 credit a person and 1 more for each work email found. People the workspace already has are not added again.',
  timeoutSeconds: 900,
  handler,
  httpRouteTriggerSettings: { path: FIND_PEOPLE.path, httpMethod: 'POST', isAuthRequired: true },
  workflowActionTriggerSettings: {
    label: 'Find people at a company',
    icon: 'IconUsersPlus',
    inputSchema: [{
      type: 'object',
      properties: {
        company: { type: 'record', objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.company.universalIdentifier, label: 'Company' },
        who: { type: 'string', label: 'Who, such as "head of sales"' },
        count: { type: 'number', label: `How many people, up to ${MAX_PEOPLE}` },
        withEmails: { type: 'boolean', label: 'Find their work emails' },
      },
    }],
    outputSchema: [{
      type: 'object',
      properties: {
        success: { type: 'boolean', label: 'Success' },
        people: { type: 'array', label: 'People added' },
        found: { type: 'number', label: 'Emails found' },
        message: { type: 'string', label: 'Message' },
      },
    }],
  },
  toolTriggerSettings: {
    inputSchema: {
      type: 'object',
      properties: {
        companyId: { type: 'string', description: 'Id of the company record.' },
        who: { type: 'string', description: 'The role or description to look for, such as "head of sales" or "anyone in finance". Leave the company name out.' },
        count: { type: 'number', description: `How many people, 1 to ${MAX_PEOPLE}. Default 5.` },
        withEmails: { type: 'boolean', description: 'Whether to find their work emails too. Default true.' },
      },
      required: ['companyId', 'who'],
    },
  },
});
