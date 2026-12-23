import { defineLogicFunction, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { FIND_EMAILS } from 'src/constants/ids';
import { workspace } from 'src/lib/crm';
import { findWorkEmails, MAX_PEOPLE_PER_RUN } from 'src/lib/find-work-emails';
import { argsOf, idsOf, type Input } from 'src/lib/input';

const handler = async (input: Input) => {
  const { people, recordIds } = argsOf(input);
  return findWorkEmails(workspace(), idsOf(recordIds ?? people));
};

export default defineLogicFunction({
  universalIdentifier: FIND_EMAILS.id,
  name: 'find-work-emails',
  description:
    'Finds the work email of people who have none, from their name and company or their LinkedIn link, and saves it on their record. ' +
    'Costs 2 credits for an email found by name and company, 3 by LinkedIn link, nothing when none is found. People who already have an email are skipped.',
  timeoutSeconds: 900,
  handler,
  httpRouteTriggerSettings: { path: FIND_EMAILS.path, httpMethod: 'POST', isAuthRequired: true },
  workflowActionTriggerSettings: {
    label: 'Find work emails',
    icon: 'IconMailSearch',
    inputSchema: [{
      type: 'object',
      properties: { people: { type: 'records', objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier, label: 'People' } },
    }],
    outputSchema: [{
      type: 'object',
      properties: {
        success: { type: 'boolean', label: 'Success' },
        found: { type: 'number', label: 'Emails found' },
        message: { type: 'string', label: 'Message' },
      },
    }],
  },
  toolTriggerSettings: {
    inputSchema: {
      type: 'object',
      properties: { recordIds: { type: 'array', items: { type: 'string' }, description: `Ids of the person records, at most ${MAX_PEOPLE_PER_RUN}.` } },
      required: ['recordIds'],
    },
  },
});
