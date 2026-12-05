import { DatabaseSync } from 'node:sqlite';
import { readFileSync, writeFileSync, linkSync, renameSync, mkdirSync, rmSync, existsSync, statSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join,dirname,resolve } from 'node:path';
import { fileURLToPath,pathToFileURL } from 'node:url';

export const defaultDatabase = fileURLToPath(new URL('../data/integration/travel-demo-simulated.sqlite',import.meta.url));
const schema = readFileSync(new URL('../data/integration/stay-inventory.sql',import.meta.url),'utf8');
export function ensureDefaultDatabase() {
  if (existsSync(defaultDatabase)) return;
  const staging = join(dirname(defaultDatabase),'restore-'+randomUUID()+'.tmp');
  try {
    writeFileSync(staging,gunzipSync(readFileSync(defaultDatabase+'.gz')),{flag:'wx'});
    try {
      renameSync(staging,defaultDatabase);
    } catch (error) {
      if (!existsSync(defaultDatabase)) throw error;
    }
  } finally {rmSync(staging,{force:true});}
}
export function prepareDatabase(source,destination) {
  if (source === defaultDatabase) ensureDefaultDatabase();
  mkdirSync(dirname(destination),{recursive:true});
  const staging = join(dirname(destination),'prep-'+randomUUID()+'.tmp');
  try {
    const original = new DatabaseSync(source,{readOnly:true});
    try {original.prepare('VACUUM INTO ?').run(staging);} finally {original.close();}
    const db = new DatabaseSync(staging);
    try {
      db.exec('PRAGMA foreign_keys=ON; BEGIN IMMEDIATE');
      if (!db.prepare("SELECT 1 FROM sqlite_master WHERE name='integration_stay_rates'").get()) db.exec(schema);
      db.exec('COMMIT');
    } finally {db.close();}
    linkSync(staging,destination); // publish atomically without overwriting another delivery
  } finally {rmSync(staging,{force:true});}
}
const snapshots = new Map();
export function defaultSnapshot(source=defaultDatabase) {
  if (source === defaultDatabase) ensureDefaultDatabase();
  const stat = statSync(source,{bigint:true});
  const wal=statSync(source+'-wal',{bigint:true,throwIfNoEntry:false});
  const stamp = [stat.ino,stat.size,stat.ctimeNs,stat.mtimeNs,wal?.size,wal?.mtimeNs].join(':');
  const cached=snapshots.get(source);
  if (cached?.stamp === stamp && existsSync(cached.path)) return cached.path;
  const digest=createHash('sha256').update(readFileSync(source)).update(schema);
  if (wal) digest.update(readFileSync(source+'-wal'));
  const key=digest.digest('hex');
  const path = join(tmpdir(),'travel-db',key.slice(0,32)+'.sqlite');
  if (!existsSync(path)) {
    try {prepareDatabase(source,path);} catch(e) {if(e.code !== 'EEXIST') throw e;}
  }
  snapshots.set(source,{stamp,path});
  return path;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) throw new Error('Usage: node backend/prepare-db.mjs NEW_DATABASE [SOURCE_DATABASE]');
  prepareDatabase(process.argv[3] ?? defaultDatabase,resolve(process.argv[2]));
  console.log('Prepared '+resolve(process.argv[2]));
}
