import { readFileSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';

const catalog = JSON.parse(readFileSync(new URL('../data/integration/stay-photo-catalog.json',import.meta.url),'utf8'));
const folder = '/travel-media/stays/';

export function seedStayPhotos(db) {
  const pools = {hotel:[], vacation_rental:[]};
  for (const photo of catalog) {
    if (!existsSync(new URL('../public'+folder+photo.file,import.meta.url))) throw new Error('Missing photo '+photo.file);
    pools[photo.file.startsWith('hotel/')?'hotel':'vacation_rental'].push(photo);
  }
  // Keep stored identifiers, gallery order and any existing non-generated photos.
  const rows = db.prepare(`SELECT s.stay_id,s.stay_type,p.id,p.position,p.url
    FROM stays s LEFT JOIN stay_photos p USING(stay_id)
    ORDER BY s.stay_id,p.position,p.id`).all();
  const write = db.prepare(`INSERT INTO stay_photos(id,stay_id,position,url,alt,category) VALUES(?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET url=excluded.url,alt=excluded.alt,category=excluded.category`);
  for (const row of rows) {
    if (row.id && !/^data:image\/(svg\+xml|png)/i.test(row.url)) continue;
    const pool = pools[row.stay_type];
    let start = 7;
    for (const letter of row.stay_id) start = (start*31+letter.charCodeAt(0)) >>> 0;
    const position = row.position ?? 0;
    const photo = pool[(start+position*11)%pool.length];
    write.run(row.id ?? 'photo:'+row.stay_id,row.stay_id,position,folder+photo.file,photo.label,photo.category);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.argv[2];
  if (!file || !existsSync(file)) throw new Error('Supply an existing demo SQLite database.');
  const db = new DatabaseSync(file);
  try {
    db.exec('PRAGMA foreign_keys=ON; BEGIN IMMEDIATE');
    seedStayPhotos(db);
    db.exec('COMMIT');
  } finally { db.close(); }
}
