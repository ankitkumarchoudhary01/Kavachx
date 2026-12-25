import { onValue, push, ref, remove, set, update } from 'firebase/database';
import { db } from '../config/firebase';

export const adminPaths = {
  soldiers: 'admin/soldiers',
  equipment: 'admin/equipment',
  thresholds: 'admin/settings/thresholds',
  panicLogs: 'admin/panicLogs',
};

export const rtdb = {
  ref: (path: string) => ref(db, path),
  onValue,
  push,
  set,
  update,
  remove,
};