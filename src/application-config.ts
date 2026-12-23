import { defineApplication } from 'twenty-sdk/define';

import { API_KEY_VARIABLE_ID, APP_ID } from 'src/constants/ids';

export default defineApplication({
  universalIdentifier: APP_ID,
  displayName: 'PeopleSearch.im',
  description: 'Find work emails for your people, and the right people at your companies.',
  logo: 'public/logo.png',
  galleryImages: ['public/gallery/1-emails-found.png', 'public/gallery/2-find-people.png', 'public/gallery/3-people-added.png'],
  category: 'Enrichment',
  author: 'PeopleSearch.im',
  websiteUrl: 'https://peoplesearch.im',
  termsUrl: 'https://peoplesearch.im/legal/terms',
  emailSupport: 'hello@peoplesearch.im',
  issueReportUrl: 'https://github.com/founden-bot/twenty-app-peoplesearch/issues',
  applicationVariables: {
    PEOPLESEARCH_API_KEY: {
      universalIdentifier: API_KEY_VARIABLE_ID,
      label: 'PeopleSearch.im API key',
      description: 'Create one at https://peoplesearch.im/developers. Lookups in this workspace use the credits of that account.',
      isSecret: true,
      isRequired: true,
    },
  },
});
