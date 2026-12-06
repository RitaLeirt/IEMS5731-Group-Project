import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { rename, mkdir, readFile, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pipeline } from 'node:stream/promises';
import { createBrotliDecompress } from 'node:zlib';

export const releaseDir = fileURLToPath(new URL('../data/integration/current/', import.meta.url));

async function checksum(path) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
}

export async function restoreRelease() {
  const manifest = JSON.parse(await readFile(join(releaseDir,'manifest.json'), 'utf8'));
  if (!/^[a-f0-9]{64}$/.test(manifest.sha256) || !Number.isSafeInteger(manifest.bytes) || manifest.bytes <= 0 ||
      !Array.isArray(manifest.parts) || !manifest.parts.length ||
      !manifest.parts.every(name => /^integration\.br(?:\.part\d+)?$/.test(name))) {
    throw new Error('Invalid integration database manifest.');
  }
  const cacheDir = join(releaseDir, '../.runtime');
  await mkdir(cacheDir, {recursive:true});
  const database = join(cacheDir, manifest.sha256+'.sqlite');
  const existing = await stat(database).catch(err => { if(err.code !== 'ENOENT') throw err; });
  if (existing && existing.size===manifest.bytes && await checksum(database)===manifest.sha256) return database;
  if (existing) throw new Error('The local release cache was modified. Remove '+database+' and restart to restore it.');

  async function* compressedParts() {
    for(const name of manifest.parts) yield* createReadStream(join(releaseDir,name));
  }
  const staging = join(cacheDir, randomUUID()+'.tmp');
  try {
    await pipeline(compressedParts(),createBrotliDecompress(),createWriteStream(staging,{flags:'wx'}));
    if ((await stat(staging)).size!==manifest.bytes || await checksum(staging)!==manifest.sha256)
      throw new Error('Integration database failed SHA-256 verification.');
    try { await rename(staging,database); }
    catch(err) {
      if (!['EEXIST','EPERM','EACCES'].includes(err.code) || !await stat(database).catch(()=>null) ||
          await checksum(database)!==manifest.sha256) throw err;
    }
  } finally { await rm(staging,{force:true}); }
  return database;
}
