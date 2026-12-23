import { CoreApiClient } from 'twenty-client-sdk/core';

import { type CrmCompany, type CrmPerson, domainOf, type EmailCheck, fullName, type NewPerson, profileUrl } from 'src/lib/people';

/** Reading and writing the workspace's own records, as the person who started the run. */
export type Crm = {
  readPeople: (ids: string[]) => Promise<CrmPerson[]>;
  readCompany: (id: string) => Promise<CrmCompany | null>;
  /** The people a new person could already be: everyone at the company, and anyone holding one of these profiles. */
  peopleLike: (companyId: string, linkedin: string[]) => Promise<{ names: Set<string>; profiles: Set<string> }>;
  createPeople: (companyId: string, people: NewPerson[]) => Promise<string[]>;
  /** False when another person in the workspace already holds the address. */
  saveEmail: (personId: string, email: string, check: EmailCheck) => Promise<boolean>;
  saveCheck: (personId: string, check: EmailCheck) => Promise<void>;
};

type PersonNode = {
  id: string;
  name?: { firstName?: string | null; lastName?: string | null } | null;
  linkedinLink?: { primaryLinkUrl?: string | null } | null;
  emails?: { primaryEmail?: string | null; additionalEmails?: string[] | null } | null;
  company?: { name?: string | null; domainName?: { primaryLinkUrl?: string | null } | null } | null;
};

const PAGE = 100;
const MAX_PAGES = 20;
const nameKey = (p: { firstName: string; lastName: string }) => fullName(p).toLowerCase();

export const workspace = (client = new CoreApiClient()): Crm => {
  const people = async (filter: Record<string, unknown>): Promise<PersonNode[]> => {
    const nodes: PersonNode[] = [];
    let after: string | undefined;
    for (let page = 0; page < MAX_PAGES; page++) {
      const answer = (await client.query({
        people: {
          __args: { filter, first: PAGE, ...(after ? { after } : {}) },
          pageInfo: { hasNextPage: true, endCursor: true },
          edges: {
            node: {
              id: true,
              name: { firstName: true, lastName: true },
              linkedinLink: { primaryLinkUrl: true },
              emails: { primaryEmail: true, additionalEmails: true },
              company: { name: true, domainName: { primaryLinkUrl: true } },
            },
          },
        },
      } as never)) as { people?: { pageInfo?: { hasNextPage?: boolean; endCursor?: string }; edges?: { node: PersonNode }[] } };
      nodes.push(...(answer.people?.edges ?? []).map((edge) => edge.node));
      after = answer.people?.pageInfo?.endCursor;
      if (!answer.people?.pageInfo?.hasNextPage || !after) break;
    }
    return nodes;
  };

  const update = (id: string, data: Record<string, unknown>) => client.mutation({ updatePerson: { __args: { id, data }, id: true } } as never);

  return {
    readPeople: async (ids) =>
      (await people({ id: { in: ids } })).map((node) => ({
        id: node.id,
        firstName: node.name?.firstName?.trim() ?? '',
        lastName: node.name?.lastName?.trim() ?? '',
        linkedin: node.linkedinLink?.primaryLinkUrl ?? '',
        emails: [node.emails?.primaryEmail, ...(node.emails?.additionalEmails ?? [])].filter((e): e is string => !!e),
        company: domainOf(node.company?.domainName?.primaryLinkUrl) || node.company?.name?.trim() || '',
      })),

    readCompany: async (id) => {
      const answer = (await client.query({
        companies: { __args: { filter: { id: { eq: id } }, first: 1 }, edges: { node: { id: true, name: true, domainName: { primaryLinkUrl: true } } } },
      } as never)) as { companies?: { edges?: { node: { id: string; name?: string | null; domainName?: { primaryLinkUrl?: string | null } | null } }[] } };
      const node = answer.companies?.edges?.[0]?.node;
      return node ? { id: node.id, name: node.name?.trim() ?? '', domain: domainOf(node.domainName?.primaryLinkUrl) } : null;
    },

    peopleLike: async (companyId, linkedin) => {
      const holding = linkedin.map((url) => ({ linkedinLink: { primaryLinkUrl: { ilike: `%/in/${url.split('/in/')[1]}%` } } }));
      const [here, anywhere] = await Promise.all([people({ companyId: { eq: companyId } }), holding.length ? people({ or: holding }) : []]);
      return {
        names: new Set(here.map((n) => nameKey({ firstName: n.name?.firstName ?? '', lastName: n.name?.lastName ?? '' })).filter(Boolean)),
        profiles: new Set([...here, ...anywhere].map((n) => profileUrl(n.linkedinLink?.primaryLinkUrl).toLowerCase()).filter(Boolean)),
      };
    },

    createPeople: async (companyId, list) => {
      const data = list.map((p) => ({
        name: { firstName: p.firstName, lastName: p.lastName },
        companyId,
        ...(p.title ? { jobTitle: p.title } : {}),
        ...(p.linkedin ? { linkedinLink: { primaryLinkUrl: p.linkedin, primaryLinkLabel: '' } } : {}),
      }));
      const answer = (await client.mutation({ createPeople: { __args: { data }, id: true } } as never)) as { createPeople: { id: string }[] };
      return answer.createPeople.map((p) => p.id);
    },

    saveEmail: async (personId, email, check) => {
      try {
        await update(personId, { emails: { primaryEmail: email }, peopleSearchEmailCheck: check });
        return true;
      } catch (error) {
        // Twenty keeps a primary email on one person only, so it refuses an address someone else holds.
        if (/unique|duplicate/i.test((error as Error)?.message ?? '')) return false;
        throw error;
      }
    },

    saveCheck: async (personId, check) => {
      await update(personId, { peopleSearchEmailCheck: check });
    },
  };
};
