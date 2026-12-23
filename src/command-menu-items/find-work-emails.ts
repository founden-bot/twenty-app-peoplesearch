import { defineCommandMenuItem, isSelectAll, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { FIND_EMAILS } from 'src/constants/ids';

export default defineCommandMenuItem({
  universalIdentifier: FIND_EMAILS.command,
  label: 'Find work email',
  shortLabel: 'Find email',
  isPinned: true,
  availabilityType: 'RECORD_SELECTION',
  availabilityObjectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier,
  frontComponentUniversalIdentifier: FIND_EMAILS.component,
  // A lookup costs credits, so it runs on people who were ticked, never on everyone a view happens to match.
  conditionalAvailabilityExpression: !isSelectAll,
});
