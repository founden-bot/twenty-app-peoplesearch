import { APP_ID } from 'src/constants/ids';

const url = () => process.env.TWENTY_API_URL!;
const headers = () => ({ Authorization: `Bearer ${process.env.TWENTY_API_KEY}`, 'Content-Type': 'application/json' });

/** One request to the test server's own API, so a check reads the records exactly as Twenty holds them. */
export const ask = async <T>(path: '/graphql' | '/metadata', query: string, variables: Record<string, unknown> = {}): Promise<T> => {
  const response = await fetch(url() + path, { method: 'POST', headers: headers(), body: JSON.stringify({ query, variables }) });
  const body = (await response.json()) as { data?: T; errors?: { message: string }[] };
  if (body.errors?.length || !body.data) throw new Error(`${path}: ${JSON.stringify(body.errors ?? body).slice(0, 600)}`);
  return body.data;
};

/** What the app's own window sends when somebody presses the button. */
export const press = async <T>(path: string, body: unknown): Promise<T> => {
  const response = await fetch(`${url()}/s${path}`, { method: 'POST', headers: headers(), body: JSON.stringify(body) });
  const text = await response.text();
  if (!response.ok) throw new Error(`${path} ${response.status}: ${text.slice(0, 600)}`);
  return JSON.parse(text) as T;
};

export const appId = async () =>
  (await ask<{ findOneApplication: { id: string } }>('/metadata', 'query($id: UUID!) { findOneApplication(universalIdentifier: $id) { id } }', { id: APP_ID })).findOneApplication.id;

export const setKey = async (value: string) =>
  ask('/metadata', 'mutation($key: String!, $value: String!, $applicationId: UUID!) { updateOneApplicationVariable(key: $key, value: $value, applicationId: $applicationId) }', {
    key: 'PEOPLESEARCH_API_KEY', value, applicationId: await appId(),
  });

export const newCompany = async (name: string, domain: string) =>
  (await ask<{ createCompany: { id: string } }>('/graphql', 'mutation($data: CompanyCreateInput!) { createCompany(data: $data) { id } }', {
    data: { name, domainName: { primaryLinkUrl: domain && `https://${domain}`, primaryLinkLabel: '' } },
  })).createCompany.id;

export const newPeople = async (people: Record<string, unknown>[]) =>
  (await ask<{ createPeople: { id: string }[] }>('/graphql', 'mutation($data: [PersonCreateInput!]!) { createPeople(data: $data) { id } }', { data: people })).createPeople.map((p) => p.id);

export type Row = { id: string; name: { firstName: string; lastName: string }; jobTitle: string; peopleSearchEmailCheck: string | null; emails: { primaryEmail: string }; linkedinLink: { primaryLinkUrl: string } };

export const peopleAt = async (companyId: string) =>
  (await ask<{ people: { edges: { node: Row }[] } }>(
    '/graphql',
    'query($id: UUID!) { people(filter: { companyId: { eq: $id } }, first: 60) { edges { node { id name { firstName lastName } jobTitle peopleSearchEmailCheck emails { primaryEmail } linkedinLink { primaryLinkUrl } } } } }',
    { id: companyId },
  )).people.edges.map((e) => e.node);

/** Runs one of the app's functions the way a workflow does: with the app's own access, not a person's. */
export const runFunction = async (name: string, payload: Record<string, unknown>) => {
  const { findManyLogicFunctions: all } = await ask<{ findManyLogicFunctions: { id: string; name: string; applicationId: string }[] }>('/metadata', '{ findManyLogicFunctions { id name applicationId } }');
  const app = await appId();
  const { id } = all.find((f) => f.name === name && f.applicationId === app)!;
  return (await ask<{ executeOneLogicFunction: { status: string; data: unknown; error: unknown } }>(
    '/metadata', 'mutation($input: ExecuteOneLogicFunctionInput!) { executeOneLogicFunction(input: $input) { status data error } }', { input: { id, payload } },
  )).executeOneLogicFunction;
};
