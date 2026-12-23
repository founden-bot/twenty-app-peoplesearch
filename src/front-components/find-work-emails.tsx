import { RestApiClient } from 'twenty-client-sdk/rest';
import { defineFrontComponent } from 'twenty-sdk/define';
import { Command, enqueueSnackbar, openCommandConfirmationModal, updateProgress, useSelectedRecordIds } from 'twenty-sdk/front-component';

import { FIND_EMAILS } from 'src/constants/ids';
import { type EmailRun, MAX_PEOPLE_PER_RUN, PEOPLE_PER_REQUEST } from 'src/lib/find-work-emails';
import { type EmailOutcome, summarize } from 'src/lib/people';

const run = async (ids: string[]) => {
  if (!ids.length || ids.length > MAX_PEOPLE_PER_RUN) {
    await enqueueSnackbar({ message: ids.length ? `Select up to ${MAX_PEOPLE_PER_RUN} people at a time.` : 'Select the people to look up first.', variant: 'info' });
    return;
  }
  if (ids.length > 1) {
    const answer = await openCommandConfirmationModal({
      title: `Find work emails for ${ids.length} people?`,
      subtitle: 'You pay 2 credits for each email found by name and company, or 3 by LinkedIn link. People without a result cost nothing.',
      confirmButtonText: 'Find emails',
      confirmButtonAccent: 'blue',
    });
    if (answer !== 'confirm') return;
  }
  const outcomes: EmailOutcome[] = [];
  let problem: EmailRun | undefined;
  try {
    for (let i = 0; i < ids.length && !problem; i += PEOPLE_PER_REQUEST) {
      const part = await new RestApiClient().post<EmailRun>(`/s${FIND_EMAILS.path}`, { recordIds: ids.slice(i, i + PEOPLE_PER_REQUEST) });
      outcomes.push(...part.outcomes);
      if (!part.success) problem = part;
      await updateProgress(Math.min(1, (i + PEOPLE_PER_REQUEST) / ids.length));
    }
  } catch {
    problem = { success: false, message: 'The lookup was interrupted. Run it again: people who have an email now are skipped.', found: 0, outcomes };
  }
  const found = outcomes.some((o) => o.state === 'found');
  await enqueueSnackbar({
    message: problem && !found ? problem.message : summarize(outcomes),
    detailedMessage: problem?.buyUrl ? `Add credits: ${problem.buyUrl}` : undefined,
    variant: problem ? (found ? 'warning' : 'error') : found ? 'success' : 'info',
    duration: 10_000,
  });
};

const FindWorkEmails = () => {
  const ids = useSelectedRecordIds();
  return <Command execute={() => run(ids)} />;
};

export default defineFrontComponent({
  universalIdentifier: FIND_EMAILS.component,
  name: 'find-work-emails',
  description: 'Finds and saves the work email of the selected people',
  component: FindWorkEmails,
  isHeadless: true,
});
