// Twenty tells our app, its functions and its field apart by these. They never change once released.
export const APP_ID = '8ac82ef1-c774-440a-a10b-4a4347f39fbe';
export const ROLE_ID = '7d509d24-30ea-4109-a682-a641bda47ea0';
export const HEALTH_CHECK_ID = 'e2922b2f-005b-4337-bd63-81718e0f0bf9';
export const API_KEY_VARIABLE_ID = 'f5d8fa7d-67b9-4685-a8ff-940115536579';

export const FIND_EMAILS = {
  id: 'fb4bbc8f-4b6d-4b75-8a10-b8084456e175',
  path: '/peoplesearch/find-work-emails',
  component: 'e889b9a5-765f-4d4b-a409-b838f1112fb0',
  command: '07a2ee17-30c3-45cc-b362-911d735dadf3',
} as const;

export const FIND_PEOPLE = {
  id: 'bb4f482a-df62-4cb6-9c06-bbd4d72547df',
  path: '/peoplesearch/find-people',
  component: '9af90122-6ca8-4dbf-8802-9585794f7910',
  command: 'b5ae5d44-b7f0-471c-a341-03abe6df2579',
} as const;

export const COLLECT_EMAILS = { id: '51ab3cea-c31c-4a2d-beba-a30c67c8806c', path: '/peoplesearch/collect-emails' } as const;

export const EMAIL_CHECK_FIELD = {
  id: '2ee4385b-3078-49c4-8987-0e5c25ccd908',
  name: 'peopleSearchEmailCheck',
  options: {
    VERIFIED: '9372060e-b151-40ee-95c0-1604b7bc64d3',
    LIKELY: '95e7710b-4f4e-4e3c-aafa-88c555e9014c',
    NOT_FOUND: '1886c5bf-f2a0-48f5-b7ad-88b0f114768b',
  },
} as const;
