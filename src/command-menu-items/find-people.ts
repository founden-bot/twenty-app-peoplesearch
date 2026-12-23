import { defineCommandMenuItem, numberOfSelectedRecords, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { FIND_PEOPLE } from 'src/constants/ids';

export default defineCommandMenuItem({
  universalIdentifier: FIND_PEOPLE.command,
  label: 'Find people at this company',
  shortLabel: 'Find people',
  isPinned: true,
  availabilityType: 'RECORD_SELECTION',
  availabilityObjectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.company.universalIdentifier,
  frontComponentUniversalIdentifier: FIND_PEOPLE.component,
  conditionalAvailabilityExpression: numberOfSelectedRecords === 1,
});
