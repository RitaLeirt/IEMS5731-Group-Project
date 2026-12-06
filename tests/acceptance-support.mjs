import assert from 'node:assert/strict';
import { startBrowser,newContext } from './web.mjs';

export async function visit(t,profile,path,dbPath) {
  const {web,browser}=await startBrowser(t,{port:0,source:'sqlite',profile,dbPath});
  const ctx=await newContext(browser);
  const page=await ctx.newPage();
  page.setDefaultTimeout(12000);
  await page.goto(web.url+path);
  return {page,ctx,web};
}
export const byButton=(p,name)=>p.getByRole('button',{name,exact:true});
export const api=(p,path)=>p.waitForResponse(r=>new URL(r.url()).pathname.endsWith(path),{timeout:20000});

export function displayFare({currency,amountMinor}) {
  const symbol = {USD:'US$',CNY:'CN\u00a5',TWD:'NT$'}[currency];
  assert.ok(symbol && Number.isSafeInteger(amountMinor) && amountMinor>=0);
  return symbol+(amountMinor/100).toLocaleString('en-US',{minimumFractionDigits:amountMinor%100?2:0});
}
