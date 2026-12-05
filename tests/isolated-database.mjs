import { mkdtempSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defaultDatabase,prepareDatabase } from '../backend/prepare-db.mjs';
export function isolatedDatabase(t) {
  const dir=mkdtempSync(join(tmpdir(),'travel-accept-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'case.sqlite');
  prepareDatabase(defaultDatabase,path);
  return path;
}
