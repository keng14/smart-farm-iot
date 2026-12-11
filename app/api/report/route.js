import { db } from '../../../lib/db.js';
import { can } from '../../../lib/auth.js';
import { weeklyReport, reportText, sendReport, channels } from '../../../lib/report.js';
import { STR } from '../../../lib/i18n.js';
import { currentUser, deny } from '../../../lib/session.js';

export const dynamic = 'force-dynamic';

// The report covers the whole farm, so only roles that see all plots get it.
async function build(req) {
  const me = await currentUser();
  if (!me) return [deny()];
  if (!can(me, 'allPlots')) return [deny(403)];
  const lang = new URL(req.url).searchParams.get('lang') === 'en' ? 'en' : 'th';
  const rep = weeklyReport(db());
  return [null, me, lang, rep, reportText(rep, lang)];
}

export async function GET(req) {
  const [err, , , , text] = await build(req);
  return err ?? Response.json({ text, channels: channels() });
}

// Send now: owner only.
export async function POST(req) {
  const [err, me, lang, rep, text] = await build(req);
  if (err) return err;
  if (!can(me, 'users')) return deny(403);
  return Response.json(await sendReport(text, STR[lang].rSubject(rep.from, rep.to)));
}
