import { defineApplicationRole, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { ROLE_ID } from 'src/constants/ids';

const readAndUpdate = { canReadAllRecords: true, canUpdateAllRecords: true, canSoftDeleteAllRecords: false, canDestroyAllRecords: false };
const readOnly = { ...readAndUpdate, canUpdateAllRecords: false };

/** People and companies, and nothing else in the workspace: it reads both, adds and updates people, and deletes nothing. */
export default defineApplicationRole({
  universalIdentifier: ROLE_ID,
  label: 'PeopleSearch.im',
  description: 'Reads people and companies. Adds people and saves the emails it finds. Deletes nothing.',
  recordsPermissions: {
    canReadAllRecords: false,
    canUpdateAllRecords: false,
    canSoftDeleteAllRecords: false,
    canDestroyAllRecords: false,
    objects: [
      { objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier, ...readAndUpdate },
      { objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.company.universalIdentifier, ...readOnly },
    ],
  },
  canBeAssignedToUsers: false,
  canBeAssignedToApiKeys: false,
});
