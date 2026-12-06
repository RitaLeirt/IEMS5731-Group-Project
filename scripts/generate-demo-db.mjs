import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, mkdtemp, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join, dirname, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { createBrotliCompress, constants } from 'node:zlib';

const [source, output] = process.argv.slice(2);
if (!source || !output) throw new Error('Usage: node scripts/generate-demo-db.mjs DATABASE NEW_RELEASE_DIRECTORY');
const destination=resolve(output);
await mkdir(dirname(destination),{recursive:true});
if (await stat(destination).catch(error=>{if(error.code!=='ENOENT')throw error;}))
  throw new Error('Choose a new output directory to preserve the existing release.');
const staging=await mkdtemp(join(dirname(destination),'.pack-integration-'));
const snapshot=join(staging,'snapshot.sqlite');
try {
  const db=new DatabaseSync(resolve(source),{readOnly:true});
  try {
    for(const table of ['v1_offers','stay_photos','flight_price_history','demo_booking_sellers','demo_booking_observations','demo_flight_leg_climate','hotel_photo_assets']) {
      if(!db.prepare('SELECT 1 FROM '+table+' LIMIT 1').get()) throw new Error('Missing integration data in '+table);
    }
    db.prepare('VACUUM INTO ?').run(snapshot);
  } finally { db.close(); }
  const restored=new DatabaseSync(snapshot,{readOnly:true});
  try {
    if(restored.prepare('PRAGMA integrity_check').get().integrity_check!=='ok' || restored.prepare('PRAGMA foreign_key_check').get())
      throw new Error('SQLite validation failed.');
  } finally { restored.close(); }
  const bytes=(await stat(snapshot)).size;
  const hash=createHash('sha256');
  const compressed=join(staging,'integration.br');
  const input=createReadStream(snapshot);
  input.on('data',chunk=>hash.update(chunk));
  await pipeline(input,createBrotliCompress({params:{[constants.BROTLI_PARAM_QUALITY]:5}}),createWriteStream(compressed));
  const size=(await stat(compressed)).size;
  const parts=[];
  if(size<=95*1024*1024) parts.push('integration.br');
  else {
    const chunkSize=40*1024*1024;
    for(let start=0;start<size;start+=chunkSize) {
      const name='integration.br.part'+(parts.length+1);
      await pipeline(createReadStream(compressed,{start,end:Math.min(size,start+chunkSize)-1}),createWriteStream(join(staging,name)));
      parts.push(name);
    }
    await rm(compressed);
  }
  await writeFile(join(staging,'manifest.json'),JSON.stringify({sha256:hash.digest('hex'),bytes,parts},null,2)+'\n');
  await rm(snapshot);
  await rename(staging,destination);
  console.log('Published local release:',destination,parts.length,'file(s),',size,'compressed bytes');
} finally { await rm(staging,{recursive:true,force:true}); }
