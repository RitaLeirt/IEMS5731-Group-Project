import { readFileSync } from 'node:fs';
import { createServer } from 'node:https';
import { DatabaseSync } from 'node:sqlite';

const [database,certificate,key] = process.argv.slice(2);
if (!database || !certificate || !key) throw new Error('Usage: node booking-demo.mjs database.sqlite cert.pem key.pem');
const db=new DatabaseSync(database,{readOnly:true});
const lookup=db.prepare(`SELECT r.id,r.provider_label,r.check_in,r.check_out,r.max_rooms,r.max_guests,
   r.currency,r.nightly_amount_minor,COALESCE(p.name,s.demo_name_en,s.stay_id) property_name
   FROM stay_rate_booking_links b JOIN integration_stay_rates r
     ON r.id=b.rate_id AND r.stay_id=b.stay_id AND r.provider_label=b.provider_label
     AND r.check_in=b.check_in AND r.check_out=b.check_out
   JOIN stays s ON s.stay_id=r.stay_id LEFT JOIN open_stay_properties p USING(property_id)
   WHERE b.is_simulated=1 AND b.rate_id=?`);
const escape=value=>String(value).replace(/[&<>"']/g,char=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
}[char]));

const server=createServer({cert:readFileSync(certificate),key:readFileSync(key)},(req,res)=>{
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
  res.setHeader('Cache-Control','no-store');
  const matched=/^\/demo-booking\/([^/?#]+)$/.exec(req.url);
  let row;
  if (req.method==='GET' && matched) {
    try {
      row=lookup.get(decodeURIComponent(matched[1]));
    } catch (error) {
      if (!(error instanceof URIError)) throw error;
    }
  }
  if (!row) {
    res.statusCode=404;
    return res.end('<!doctype html><html lang="en"><title>Offer unavailable</title><h1>Demo offer unavailable</h1></html>');
  }
  const price=new Intl.NumberFormat('en',{style:'currency',currency:row.currency,currencyDisplay:'code'})
    .format(row.nightly_amount_minor/100);
  res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
    <title>Course demo rate</title><main><h1>Course demo rate</h1>
    <p>Simulated offer. Reservations and payments are disabled.</p><dl>
    <dt>Property</dt><dd>${escape(row.property_name)}</dd>
    <dt>Provider</dt><dd>${escape(row.provider_label)}</dd>
    <dt>Stay</dt><dd>${escape(row.check_in)} to ${escape(row.check_out)}</dd>
    <dt>Base rate per room per night</dt><dd>${escape(price)}</dd>
    <dt>Maximum rooms</dt><dd>${row.max_rooms}</dd>
    <dt>Maximum guests per room</dt><dd>${row.max_guests}</dd>
    <dt>Rate ID</dt><dd>${escape(row.id)}</dd>
    </dl></main></html>`);
});
server.listen(Number(process.env.BOOKING_DEMO_PORT ?? 8443),'127.0.0.1',()=>console.log('Course booking preview on port '+server.address().port));
