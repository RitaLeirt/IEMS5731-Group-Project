import { mkdtempSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { archive,prepareDatabase } from '../backend/prepare-db.mjs';
export function isolatedDatabase(t) {
  const dir=mkdtempSync(join(tmpdir(),'travel-accept-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'case.sqlite');
  prepareDatabase(archive,path);
  return path;
}
