// Uses the app the way a person does, on the test server, and keeps a picture of each step.
// The three listing pictures in public/gallery are taken here. People and companies are invented.
import { mkdirSync } from 'node:fs';

import { chromium } from 'playwright';

const URL_ = process.env.TWENTY_API_URL;
const OUT = process.env.SCREENS ?? 'screens';
const headers = { Authorization: `Bearer ${process.env.TWENTY_API_KEY}`, 'Content-Type': 'application/json' };
mkdirSync(OUT, { recursive: true });

const ask = async (path, query, variables) => {
  const body = await (await fetch(URL_ + path, { method: 'POST', headers, body: JSON.stringify({ query, variables }) })).json();
  if (body.errors) throw new Error(JSON.stringify(body.errors).slice(0, 500));
  return body.data;
};
const company = async (name, domain) => (await ask('/graphql', 'mutation($data: CompanyCreateInput!) { createCompany(data: $data) { id } }', { data: { name, domainName: { primaryLinkUrl: `https://${domain}`, primaryLinkLabel: '' } } })).createCompany.id;

// A workspace of invented people only, so no picture shows anyone real.
const quietly = (path, query, variables) => ask(path, query, variables).catch((error) => console.log('skipped:', String(error).slice(0, 200)));
const everything = { filter: { id: { is: 'NOT_NULL' } } };
await quietly('/graphql', 'mutation($filter: PersonFilterInput!) { destroyPeople(filter: $filter) { id } }', everything);
await quietly('/graphql', 'mutation($filter: CompanyFilterInput!) { destroyCompanies(filter: $filter) { id } }', everything);
await quietly('/metadata', 'mutation($data: UpdateWorkspaceInput!) { updateWorkspace(data: $data) { id } }', { data: { displayName: 'Harbour & Finch' } });
const members = await quietly('/graphql', '{ workspaceMembers { edges { node { id userEmail } } } }');
for (const [i, { node }] of (members?.workspaceMembers.edges ?? []).entries()) {
  const [firstName, lastName] = [['Robin', 'Finch'], ['Noor', 'Harbour'], ['Sam', 'Whitlock'], ['Ada', 'Moss'], ['Lou', 'Penrose']][i % 5];
  await quietly('/graphql', 'mutation($id: UUID!, $data: WorkspaceMemberUpdateInput!) { updateWorkspaceMember(id: $id, data: $data) { id } }', { id: node.id, data: { name: { firstName, lastName }, avatarUrl: '' } });
}

const aldermoor = await company('Aldermoor Foods', 'aldermoor.example');
const meridian = await company('Meridian Logistics', 'meridian.example');
const tessellate = await company('Tessellate Studio', 'tessellate.example');
await ask('/graphql', 'mutation($data: [PersonCreateInput!]!) { createPeople(data: $data) { id } }', {
  data: [
    ['Hanneke', 'Dijkgraaf', 'Studio Manager', tessellate], ['Rafael', 'Quintana', 'Finance Director', tessellate], ['Signe', 'Aaberg', 'Art Director', tessellate],
    ['Ines', 'Verhoeven', 'Head of Procurement', meridian], ['Marco', 'Castellanos', 'Operations Director', meridian], ['Freja', 'Nyqvist', 'Fleet Manager', meridian],
    ['Oisin', 'Fairweather', 'Finance Lead', meridian], ['Leontine', 'Marchand', 'HR Business Partner', meridian], ['Matteo', 'Bellandi', 'Warehouse Manager', meridian],
  ].map(([firstName, lastName, jobTitle, companyId]) => ({ name: { firstName, lastName }, jobTitle, companyId })),
});

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.25, colorScheme: 'light' });
const page = await context.newPage();
page.setDefaultTimeout(20_000);
let n = 0;
const shot = async (name) => { await page.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-${name}.png` }); console.log('picture', n, name, page.url()); };
page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text().slice(0, 300)); });

/** What a person sees: Twenty keeps hidden copies of its bars to measure them. */
const seen = (text) => page.getByText(text, { exact: true }).filter({ visible: true });

const buttons = async () => console.log('buttons:', JSON.stringify(await page.locator('button, [role=button], [role=menuitem], [role=option]').evaluateAll((all) => all.map((b) => (b.getAttribute('aria-label') || b.innerText || b.dataset.testid || '').trim().slice(0, 40)).filter(Boolean))));

/** Presses one of the app's commands: in the bar when it is there, otherwise in the command menu. */
const command = async (short, full) => {
  if (await seen(short).count()) return seen(short).last().click({ timeout: 8000 });
  await page.getByRole('button', { name: 'Command Menu', exact: true }).last().click();
  await page.waitForTimeout(1500);
  await shot(`menu-${short.toLowerCase().replace(/ /g, '-')}`);
  await seen(full).last().click();
};

/** Each part starts from its own page, so a part that fails does not hide how the others go. */
const part = async (name, run) => {
  try { await run(); } catch (error) {
    await shot(`stopped-${name}`);
    await buttons();
    console.log(name, 'stopped:', String(error).slice(0, 900));
    process.exitCode = 1;
  }
};

await part('sign-in', async () => {
  await page.goto(URL_);
  await page.waitForTimeout(5000);
  const byEmail = page.getByRole('button', { name: /continue with email/i });
  if (await byEmail.count()) { await byEmail.click(); await page.waitForTimeout(800); }
  const email = page.getByPlaceholder(/email/i).first();
  if (await email.count()) {
    await email.fill('tim@apple.dev');
    await page.getByRole('button', { name: /^continue/i }).last().click();
    await page.waitForTimeout(1500);
    await page.getByPlaceholder(/password/i).fill('tim@apple.dev');
    await page.getByRole('button', { name: /sign in/i }).last().click();
  }
  await page.waitForTimeout(5000);
});

// The people of one company, ticked, and their emails found.
await part('emails', async () => {
  await page.goto(`${URL_}/objects/people`);
  await page.waitForTimeout(5000);
  await page.mouse.click(1260, 68); // closes the notice about the demo mailbox
  await page.waitForTimeout(800);
  await shot('people');
  for (let row = 0; row < 6; row++) { await page.mouse.click(244, 137 + row * 33); await page.waitForTimeout(250); }
  if (!(await page.getByText('6 selected').count())) await page.mouse.click(244, 137);
  await page.waitForTimeout(500);
  await shot('people-ticked');
  await command('Find email', 'Find work email');
  await page.waitForTimeout(2500);
  await shot('people-confirm');
  await page.getByRole('button', { name: 'Find emails' }).click();
  await page.waitForTimeout(1200);
  await shot('people-working');
  await page.waitForTimeout(6000);
  await shot('people-found');
  await page.getByText('Ines Verhoeven').first().click();
  await page.waitForTimeout(3500);
  await shot('person');
});

// The people in a role at a company that has none yet.
await part('people', async () => {
  await page.goto(`${URL_}/object/company/${aldermoor}`);
  await page.waitForTimeout(5000);
  await shot('company');
  await command('Find people', 'Find people at this company');
  await page.waitForTimeout(4000);
  await shot('panel');
  await page.getByPlaceholder('Head of sales').fill('sales leaders');
  await page.waitForTimeout(500);
  await shot('panel-filled');
  await page.getByRole('button', { name: 'Find people', exact: true }).last().click();
  await page.waitForTimeout(3000);
  await shot('panel-added');
  await page.waitForTimeout(9000);
  await shot('panel-emails');
  const [record] = await Promise.all([context.waitForEvent('page'), page.getByRole('link', { name: 'Amara Okafor' }).click()]);
  await record.waitForTimeout(5000);
  console.log('name opens', record.url());
  await record.screenshot({ path: `${OUT}/record-in-new-tab.png` });
  await record.close();
  // The same view after a fresh look: the people are on the company.
  await page.goto(`${URL_}/object/company/${aldermoor}`);
  await page.waitForTimeout(6000);
  await shot('company-filled');
  await command('Find people', 'Find people at this company');
  await page.waitForTimeout(3000);
});

await part('phone', async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1500);
  await shot('phone');
  await page.setViewportSize({ width: 1280, height: 800 });
});

await part('dark', async () => {
  await page.goto(`${URL_}/object/company/${meridian}`);
  await page.waitForTimeout(5000);
  await page.getByRole('button', { name: 'Command Menu', exact: true }).last().click();
  await page.waitForTimeout(1500);
  await seen('Change theme to dark').last().click();
  await page.waitForTimeout(2500);
  await page.keyboard.press('Escape');
  await command('Find people', 'Find people at this company');
  await page.waitForTimeout(3500);
  // By keyboard alone: the first field, then on to the button.
  await page.getByPlaceholder('Head of sales').focus();
  await page.keyboard.type('astronaut');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(3000);
  await shot('dark-nobody-found');
});

// The app's own page in the settings, with its key and its commands.
await part('settings', async () => {
  await page.goto(`${URL_}/settings/applications`);
  await page.waitForTimeout(4000);
  await shot('settings-apps');
  await seen('Installed').last().click();
  await page.waitForTimeout(2000);
  await seen('PeopleSearch.im').last().click();
  await page.waitForTimeout(3000);
  await shot('settings-app');
});

// The no-credits message in the narrow panel, in dark.
await part('no credits', async () => {
  await page.goto(`${URL_}/object/company/${await company('Brokenshire and Daughters International Holdings', 'brokenshire.example')}`);
  await page.waitForTimeout(5000);
  await command('Find people', 'Find people at this company');
  await page.waitForTimeout(3500);
  await page.getByPlaceholder('Head of sales').fill('out of credits');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(3000);
  await shot('dark-no-credits');
  await page.getByPlaceholder('Head of sales').fill('astronaut');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(3000);
  await shot('dark-nobody-long-name');
});

await browser.close();
