import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

import { EMAIL_CHECK_FIELD } from 'src/constants/ids';

export default defineField({
  universalIdentifier: EMAIL_CHECK_FIELD.id,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier,
  name: EMAIL_CHECK_FIELD.name,
  type: FieldType.SELECT,
  label: 'Email check',
  description: 'How sure PeopleSearch.im is of the work email it added, or that it found none.',
  icon: 'IconMailCheck',
  isNullable: true,
  options: [
    { id: EMAIL_CHECK_FIELD.options.VERIFIED, value: 'VERIFIED', label: 'Verified', position: 0, color: 'green' },
    { id: EMAIL_CHECK_FIELD.options.LIKELY, value: 'LIKELY', label: 'Likely', position: 1, color: 'orange' },
    { id: EMAIL_CHECK_FIELD.options.NOT_FOUND, value: 'NOT_FOUND', label: 'Not found', position: 2, color: 'gray' },
  ],
});
