// Stands in for PeopleSearch.im in the checks, so they spend no credits and use invented people only.
// ci.yml points the app at this server in the checked-out copy; the published app only knows peoplesearch.im.
import { createServer } from 'node:http';

const KEY = 'sk_sift_ci';
const BUY = 'No credits left. Add credits: https://peoplesearch.im/buy?t=ci';
const TEAM = [
  ['Amara Okafor', 'Head of Sales', 'Rotterdam, Netherlands'],
  ['Jonas Lindqvist', 'Sales Director, Nordics', 'Gothenburg, Sweden'],
  ['Priscilla Marchetti', 'VP Sales, Southern Europe', 'Milan, Italy'],
  ['Tobias Brandvold', 'Head of Key Accounts', 'Bergen, Norway'],
  ['Maeve Donnellan', 'Commercial Director', 'Dublin, Ireland'],
];
const slug = (s) => s.toLowerCase().replace(/[^a-z]+/g, '-');
const asked = new Map();
let company = 'meridian.example';

const answers = {
  check_credits: () => ({ data: { balance: 480 } }),
  find_work_emails: ({ people }) => {
    let broke = false;
    const results = people.map((p) => {
      broke ||= p.last_name === 'Broke';
      if (broke) return { state: 'stopped' };
      if (!p.company_or_domain && !p.linkedin_url) return { state: 'skipped' };
      if (p.last_name === 'Nyqvist') return { state: 'not_found' };
      const email = p.last_name === 'Twin' ? 'first.twin@meridian.example' : `${slug(p.first_name ?? 'someone')}.${slug(p.last_name ?? 'else')}@${p.company_or_domain ?? 'meridian.example'}`;
      return { state: 'found', email, confidence: p.last_name === 'Castellanos' ? 'Likely' : 'Verified' };
    });
    return { data: { results }, text: broke ? BUY : '' };
  },
  find_people: ({ query, count }) => {
    company = /\(([^)]+)\)/.exec(query)?.[1] ?? company;
    if (/astronaut/.test(query)) return { data: { profiles: [] } };
    if (/out of credits/.test(query)) return { refused: true, text: BUY };
    return { data: { profiles: TEAM.slice(0, count).map(([name, title, location]) => ({ id: slug(name), profile: { name, title, location, linkedinUrl: `https://www.linkedin.com/in/${slug(name)}-example` } })) } };
  },
  fetch_email: ({ profile_id: id }) => {
    asked.set(id, (asked.get(id) ?? 0) + 1);
    if (asked.get(id) < 2) return { data: { email: null, emailStatus: 'searching' } };
    if (id === 'tobias-brandvold') return { data: { email: null, emailStatus: 'not_found' } };
    return { data: { email: `${id.replace('-', '.')}@${company}`, emailStatus: 'found', certainty: 'verified' } };
  },
};

createServer(async (request, response) => {
  let text = '';
  for await (const chunk of request) text += chunk;
  const send = (status, body) => response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
  if (request.method !== 'POST') return send(200, { ready: true });
  if (request.headers.authorization !== `Bearer ${KEY}`) return send(401, {});
  const { id, params } = JSON.parse(text);
  const answer = answers[params.name]?.(params.arguments) ?? { refused: true };
  console.log(params.name, JSON.stringify(params.arguments), '->', JSON.stringify(answer).slice(0, 300));
  send(200, { jsonrpc: '2.0', id, result: { structuredContent: answer.data, isError: Boolean(answer.refused), content: [{ type: 'text', text: answer.text ?? '' }] } });
}).listen(8099, '0.0.0.0', () => console.log('ready'));
