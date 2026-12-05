import { start,newContext } from './web.mjs';
import { launchBrowser } from './browser-support.mjs';

export async function visit(t,profile,path,dbPath) {
  const web=await start({port:0,source:'sqlite',profile,dbPath});
  t.after(()=>web.close());
  const browser=await launchBrowser();
  t.after(()=>browser.close());
  const ctx=await newContext(browser);
  const page=await ctx.newPage();
  page.setDefaultTimeout(5500);
  await page.goto(web.url+path);
  return {page,ctx,web};
}
export const byButton=(p,name)=>p.getByRole('button',{name,exact:true});
export const api=(p,path)=>p.waitForResponse(r=>new URL(r.url()).pathname.endsWith(path),{timeout:6500});
