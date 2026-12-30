import {existsSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
export const base=process.env.YANTRA_PREVIEW_URL||'http://localhost:3000';
const defaultDriver=fileURLToPath(new URL('../node_modules/playwright-core/index.mjs',import.meta.url));
const driver=process.env.YANTRA_BROWSER_DRIVER||defaultDriver;
export const executablePath=process.env.YANTRA_CHROME_EXECUTABLE||['/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/usr/bin/chromium-browser'].find(existsSync);
export const browserSkip=process.env.YANTRA_REQUIRE_BROWSER==='1'?false:!executablePath;
export async function launchBrowser(){
  if(!existsSync(driver))throw new Error('Playwright driver not found at '+driver);
  const {chromium}=await import(pathToFileURL(driver).href);
  return chromium.launch({headless:true,...(executablePath?{executablePath}:{}),args:['--disable-extensions','--no-first-run','--no-sandbox']});
}
