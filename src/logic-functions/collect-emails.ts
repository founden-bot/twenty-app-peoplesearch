import { defineLogicFunction } from 'twenty-sdk/define';

import { COLLECT_EMAILS } from 'src/constants/ids';
import { workspace } from 'src/lib/crm';
import { type AddedPerson, collectEmails, MAX_PEOPLE } from 'src/lib/find-people';
import { argsOf, type Input } from 'src/lib/input';

const PATIENCE_MS = 45_000;

const handler = async (input: Input) => {
  const people = argsOf(input).people as AddedPerson[] | undefined;
  return collectEmails(workspace(), (Array.isArray(people) ? people : []).filter((p) => p?.recordId && p.profileId).slice(0, MAX_PEOPLE), PATIENCE_MS);
};

export default defineLogicFunction({
  universalIdentifier: COLLECT_EMAILS.id,
  name: 'collect-emails',
  description: 'Saves the work emails of the people the side panel just added. Asking again for the same person is free until there is an answer.',
  timeoutSeconds: 120,
  handler,
  httpRouteTriggerSettings: { path: COLLECT_EMAILS.path, httpMethod: 'POST', isAuthRequired: true },
});
