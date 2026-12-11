import { db } from '../../../lib/db.js';
import { userCount } from '../../../lib/auth.js';
import { currentUser } from '../../../lib/session.js';

export const dynamic = 'force-dynamic';

export async function GET() {
  return Response.json({ user: await currentUser(), needsSetup: userCount(db()) === 0 });
}
