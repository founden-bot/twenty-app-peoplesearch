/**
 * What the app decides about people and records, with no network in it, so the unit tests run it as it ships.
 *
 * The prices are the live service's own: 2 credits for an email found by name and company, 3 by LinkedIn address,
 * 1 for a person and 1 more for their email. Nothing found costs nothing.
 */

export type EmailCheck = 'VERIFIED' | 'LIKELY' | 'NOT_FOUND';

/** One person as this app reads them from Twenty. */
export type CrmPerson = {
  id: string;
  firstName: string;
  lastName: string;
  linkedin: string;
  emails: string[];
  /** The employer's website when its record has one (it names the employer exactly), else its name. */
  company: string;
};

export type CrmCompany = { id: string; name: string; domain: string };

export type NewPerson = { firstName: string; lastName: string; title: string; linkedin: string };

export type Lookup = { linkedin_url: string } | { first_name: string; last_name?: string; company_or_domain: string };

export type EmailState = 'found' | 'had_email' | 'missing' | 'not_found' | 'taken' | 'no_credits' | 'later';

export type EmailOutcome = { recordId: string; state: EmailState; email?: string };

const PROFILE = /(?:^|\/\/|\.)linkedin\.com\/in\/([^/?#\s]+)/i;

/** A LinkedIn profile address in one form, or "" when the text is not one. */
export const profileUrl = (value?: string | null): string => {
  const handle = PROFILE.exec((value ?? '').trim())?.[1];
  return handle ? `https://www.linkedin.com/in/${handle}` : '';
};

export const sameProfile = (a: string, b: string) => !!a && profileUrl(a).toLowerCase() === profileUrl(b).toLowerCase();

/** The host of a website as it was typed: "https://www.acme.com/about" and "acme.com" are both acme.com. */
export const domainOf = (value?: string | null): string => {
  const host = (value ?? '').trim().toLowerCase().replace(/^[a-z]+:\/\//, '').split(/[/?#:\s]/)[0].replace(/^www\./, '');
  return /^[^.]+(\.[^.]+)+$/.test(host) ? host : '';
};

/** The person as the lookup takes them: by name and company first (it costs less), else by their LinkedIn address, else
 *  null: nobody can be looked up by a name alone. */
export const lookupOf = (p: CrmPerson): Lookup | null => {
  const first = p.firstName || p.lastName;
  const last = p.firstName ? p.lastName : '';
  if (first && p.company && (last || /\s/.test(first))) {
    return { first_name: first, ...(last ? { last_name: last } : {}), company_or_domain: p.company };
  }
  const url = profileUrl(p.linkedin);
  return url ? { linkedin_url: url } : null;
};

/** First and last name as a record holds them. What someone wrote after their name (", MBA", "(She/Her)") stays off it. */
export const splitName = (name: string): { firstName: string; lastName: string } => {
  const plain = name.replace(/\([^)]*\)/g, ' ').split(',')[0].replace(/\s+/g, ' ').trim() || name.trim();
  const [firstName = '', ...rest] = plain.split(' ');
  return { firstName, lastName: rest.join(' ') };
};

export const fullName = (p: { firstName: string; lastName: string }) => `${p.firstName} ${p.lastName}`.trim();

/** The search for people at one company. Its website in brackets names the employer exactly. */
export const peopleQuery = (who: string, company: CrmCompany): string => {
  const at = company.name && company.domain ? `${company.name} (${company.domain})` : company.domain || company.name;
  return `${who.trim()} at ${at}`;
};

/** The payment page an answer names for this account, marked with where it was opened from. */
export const buyLink = (text: string): string | undefined => {
  const url = /https:\/\/peoplesearch\.im\/buy\?[^\s"<>]+/.exec(text)?.[0].replace(/[.,)]+$/, '');
  if (!url) return undefined;
  return /[?&]via=/.test(url) ? url.replace(/([?&])via=[^&]*/, '$1via=twenty') : `${url}&via=twenty`;
};

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The result of a run over people, in one or two sentences. */
export const summarize = (outcomes: { state: EmailState }[]): string => {
  const n = (state: EmailState) => outcomes.filter((o) => o.state === state).length;
  return [
    n('found') ? `${count(n('found'), 'work email', 'work emails')} added` : 'No work email added',
    n('not_found') ? `${count(n('not_found'), 'person has', 'people have')} no email we could find` : '',
    n('had_email') ? `${count(n('had_email'), 'person', 'people')} already had one` : '',
    n('missing') ? `${count(n('missing'), 'person needs', 'people need')} a company or a LinkedIn link first` : '',
    n('taken') ? `${count(n('taken'), 'email is', 'emails are')} on another person already` : '',
    n('later') ? `${count(n('later'), 'lookup', 'lookups')} did not finish and cost nothing: run it again` : '',
    n('no_credits') ? `${count(n('no_credits'), 'person was', 'people were')} not looked up: no credits left` : '',
  ].filter(Boolean).join('. ') + '.';
};
