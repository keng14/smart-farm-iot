import { db } from '../../../../lib/db.js';
import { can } from '../../../../lib/auth.js';
import { deleteDevice, listDevices } from '../../../../lib/devices.js';
import { currentUser, deny } from '../../../../lib/session.js';

export async function DELETE(_req, { params }) {
  const me = await currentUser();
  if (!me) return deny();
  if (!can(me, 'users')) return deny(403);
  deleteDevice(db(), Number((await params).id));
  return Response.json(listDevices(db()));
}
