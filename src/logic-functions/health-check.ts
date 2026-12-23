import { defineHealthCheck } from 'twenty-sdk/define';

import { HEALTH_CHECK_ID } from 'src/constants/ids';
import { callTool, NotConnected } from 'src/lib/service';

export default defineHealthCheck({
  universalIdentifier: HEALTH_CHECK_ID,
  name: 'health-check',
  handler: async () => {
    try {
      const { data } = await callTool<{ balance?: number }>('check_credits', {}, 15_000);
      if (typeof data?.balance === 'number' && data.balance < 2) {
        return { status: 'WARNING' as const, title: 'Your PeopleSearch.im credits have run out', description: 'Add credits at peoplesearch.im/pricing. Records already filled in stay as they are.' };
      }
      return { status: 'OK' as const };
    } catch (error) {
      if (error instanceof NotConnected) return { status: 'ERROR' as const, title: 'PeopleSearch.im is not connected', description: error.message };
      throw error;
    }
  },
});
