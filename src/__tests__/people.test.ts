import { buyLink, domainOf, lookupOf, peopleQuery, profileUrl, splitName, summarize } from 'src/lib/people';
import { describe, expect, it } from 'vitest';

const person = { id: '1', firstName: 'Ada', lastName: 'Lovelace', linkedin: '', emails: [], company: 'acme.com' };

describe('people', () => {
  it('looks someone up by name and company first, then by LinkedIn link, and never by a name alone', () => {
    expect(lookupOf({ ...person, linkedin: 'linkedin.com/in/ada' })).toEqual({ first_name: 'Ada', last_name: 'Lovelace', company_or_domain: 'acme.com' });
    expect(lookupOf({ ...person, company: '', linkedin: 'linkedin.com/in/ada/?x=1' })).toEqual({ linkedin_url: 'https://www.linkedin.com/in/ada' });
    expect(lookupOf({ ...person, firstName: 'Ada Lovelace', lastName: '' })).toEqual({ first_name: 'Ada Lovelace', company_or_domain: 'acme.com' });
    expect(lookupOf({ ...person, lastName: '' })).toBeNull();
    expect(lookupOf({ ...person, company: '' })).toBeNull();
  });

  it('reads a website, a profile link and a name as people write them', () => {
    expect(domainOf('https://www.Acme.com/about?x=1')).toBe('acme.com');
    expect(domainOf('acme.co.uk')).toBe('acme.co.uk');
    expect(domainOf('Acme')).toBe('');
    expect(profileUrl('https://nl.linkedin.com/in/ada-l/')).toBe('https://www.linkedin.com/in/ada-l');
    expect(profileUrl('https://www.linkedin.com/company/acme')).toBe('');
    expect(splitName('Ada King Lovelace, PhD (She/Her)')).toEqual({ firstName: 'Ada', lastName: 'King Lovelace' });
    expect(peopleQuery(' head of sales ', { id: 'c', name: 'Acme', domain: 'acme.com' })).toBe('head of sales at Acme (acme.com)');
  });

  it('marks the payment page with where it was opened from', () => {
    expect(buyLink('Add credits: https://peoplesearch.im/buy?a=1&via=chat.')).toBe('https://peoplesearch.im/buy?a=1&via=twenty');
    expect(buyLink('(https://peoplesearch.im/buy?a=1)')).toBe('https://peoplesearch.im/buy?a=1&via=twenty');
    expect(buyLink('nothing here')).toBeUndefined();
  });

  it('says in words what a run did', () => {
    expect(summarize([{ state: 'found' }, { state: 'found' }, { state: 'not_found' }])).toBe('2 work emails added. 1 person has no email we could find.');
    expect(summarize([{ state: 'had_email' }])).toBe('No work email added. 1 person already had one.');
  });
});
