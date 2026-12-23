import { type ReactNode, useId, useState } from 'react';
import { RestApiClient } from 'twenty-client-sdk/rest';
import { defineFrontComponent } from 'twenty-sdk/define';
import { useSelectedRecordIds } from 'twenty-sdk/front-component';
import { Callout } from 'twenty-ui/components/feedback';
import { MainButton } from 'twenty-ui/components/input';
import { Status } from 'twenty-ui/primitives/data-display';
import { Checkbox, Field, Input, Select } from 'twenty-ui/primitives/input';
import { Text } from 'twenty-ui/primitives/typography';
import { useTheme } from 'twenty-ui/theme';

import { COLLECT_EMAILS, FIND_PEOPLE } from 'src/constants/ids';
import { type EmailsForAdded, type PeopleRun } from 'src/lib/find-people';
import { type EmailOutcome } from 'src/lib/people';

const COUNTS = ['3', '5', '10', '25'].map((value) => ({ value, label: `${value} people` }));
const LABEL: Record<EmailOutcome['state'], string> = {
  found: '', had_email: '', missing: 'No email found', not_found: 'No email found', taken: 'Email is on another person', no_credits: 'Email not looked up: no credits left', later: 'Email still being looked up',
};
/** Links in the panel's own ink, underlined, so they read in light and dark alike. */
const LINK = { color: 'inherit', textDecoration: 'underline', textUnderlineOffset: 2 } as const;
const api = new RestApiClient();

const FindPeople = () => {
  const theme = useTheme();
  const emailsId = useId();
  const [companyId, ...others] = useSelectedRecordIds();
  const [who, setWho] = useState('');
  const [count, setCount] = useState('5');
  const [withEmails, setWithEmails] = useState(true);
  const [step, setStep] = useState<'form' | 'searching' | 'emails' | 'done'>('form');
  const [run, setRun] = useState<PeopleRun | null>(null);
  const [emails, setEmails] = useState<EmailsForAdded | null>(null);
  const busy = step === 'searching' || step === 'emails';
  const later = (emails?.outcomes ?? []).filter((o) => o.state === 'later').map((o) => o.recordId);

  const collect = async (people: PeopleRun['added'], before: EmailOutcome[]) => {
    setStep('emails');
    try {
      const answer = await api.post<EmailsForAdded>(`/s${COLLECT_EMAILS.path}`, { people });
      setEmails({ ...answer, outcomes: [...before, ...answer.outcomes] });
    } catch {
      setEmails({ success: false, message: 'The emails could not be read just now.', outcomes: [...before, ...people.map((p) => ({ recordId: p.recordId, state: 'later' as const }))] });
    }
    setStep('done');
  };

  const search = async () => {
    if (busy || !who.trim()) return;
    setStep('searching');
    setRun(null);
    setEmails(null);
    try {
      const found = await api.post<PeopleRun>(`/s${FIND_PEOPLE.path}`, { companyId, who, count: Number(count) });
      setRun(found);
      if (withEmails && found.added.length) await collect(found.added, []);
    } catch {
      setRun({ success: false, message: 'The search was interrupted. Check this company for new people before you run it again.', added: [], alreadyHere: 0 });
    }
    setStep('done');
  };

  const pad = (children: ReactNode) => <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: theme.spacing[4], padding: theme.spacing[4], alignContent: 'start' }}>{children}</div>;
  if (!companyId || others.length) return pad(<Text>Select one company to find people there.</Text>);

  const buyUrl = run?.buyUrl ?? emails?.buyUrl;
  return pad(
    <>
      <Field.Root>
        <Field.Label>Who are you looking for?</Field.Label>
        <Input value={who} onValueChange={setWho} placeholder="Head of sales" disabled={busy} onKeyDown={(event) => { if (event.key === 'Enter') void search(); }} />
      </Field.Root>
      <Field.Root>
        <Field.Label>How many</Field.Label>
        <Select.Root value={count} onValueChange={(value) => setCount(String(value ?? '5'))} items={COUNTS} disabled={busy}>
          <Select.Trigger aria-label="How many people">
            <Select.Value />
            <Select.Icon />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner align="start" sideOffset={8} alignItemWithTrigger={false}>
              <Select.Popup>
                {COUNTS.map((c) => (
                  <Select.Item key={c.value} value={c.value}>
                    <Select.ItemText>{c.label}</Select.ItemText>
                    <Select.ItemIndicator />
                  </Select.Item>
                ))}
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </Field.Root>
      <label htmlFor={emailsId} style={{ display: 'inline-flex', alignItems: 'center', gap: theme.spacing[2] }}>
        <Checkbox id={emailsId} checked={withEmails} onCheckedChange={(checked) => setWithEmails(checked === true)} disabled={busy} />
        <Text render={<span />}>Find their work emails too</Text>
      </label>
      <MainButton onClick={search} disabled={busy || !who.trim()} fullWidth>{step === 'searching' ? 'Searching' : 'Find people'}</MainButton>
      <Text color="secondary">1 credit a person{withEmails ? ', and 1 more for each work email found' : ''}. Nobody found costs nothing.</Text>

      <div role="status" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: theme.spacing[3] }}>
        {step === 'searching' && <Status color="blue" loading>Searching</Status>}
        {run && !run.success && (
          <Callout status={run.buyUrl ? 'warning' : 'neutral'} title={run.buyUrl ? 'No credits left' : 'Nobody was added'} description={run.buyUrl ? 'Add credits, then search again.' : run.message} fullWidth />
        )}
        {run?.success && <Text weight="medium">{run.message}</Text>}
        {run?.added.map((p) => {
          const outcome = emails?.outcomes.find((o) => o.recordId === p.recordId);
          return (
            <div key={p.recordId} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: theme.spacing[1], overflowWrap: 'anywhere' }}>
              {/* A tab of its own, so this list is still here when they come back. */}
              <a href={`/object/person/${p.recordId}`} target="_blank" rel="noopener noreferrer" style={LINK}><Text render={<span />}>{p.name}</Text></a>
              {p.title && <Text color="secondary">{p.title}</Text>}
              {outcome && <Text color="secondary">{outcome.state === 'found' ? outcome.email : LABEL[outcome.state]}</Text>}
            </div>
          );
        })}
        {step === 'emails' && <Status color="blue" loading>Finding their work emails</Status>}
        {step === 'done' && run && later.length > 0 && (
          <MainButton variant="outline" onClick={() => collect(run.added.filter((p) => later.includes(p.recordId)), (emails?.outcomes ?? []).filter((o) => o.state !== 'later'))} fullWidth>
            Get the remaining emails
          </MainButton>
        )}
        {buyUrl && <a href={buyUrl} target="_blank" rel="noopener noreferrer" style={LINK}><Text render={<span />}>Add credits</Text></a>}
      </div>
    </>,
  );
};

export default defineFrontComponent({
  universalIdentifier: FIND_PEOPLE.component,
  name: 'find-people',
  description: 'Finds people in a role at this company and adds them to it',
  component: FindPeople,
});
