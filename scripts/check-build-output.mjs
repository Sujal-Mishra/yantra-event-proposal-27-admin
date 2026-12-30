import {readFile,readdir,stat} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const nextDir=path.join(root,'.next');
if(!existsSync(path.join(nextDir,'BUILD_ID'))){
  console.error('Missing production build output (.next/BUILD_ID). Run npm run build first.');
  process.exit(1);
}
const manifestPath=path.join(nextDir,'app-path-routes-manifest.json');
const manifest=existsSync(manifestPath)?JSON.parse(await readFile(manifestPath,'utf8')):{};
for(const [route,target] of Object.entries(manifest)){
  if(route==='/preview'||String(target)==='/preview'||String(target).startsWith('/preview/')){
    console.error('Production app manifest unexpectedly contains the preview route:',route,target);
    process.exit(1);
  }
}
const forbidden=['Neural Buildathon','synthetic-token','organizer@example.invalid','Fixture Alternative Hall','Fixture Workshop Room','Fixture Directory Room','Fixture Same-time Hall','Fixture Analytics Hall','Fixture Oldest Draft'];
async function walk(dir){
  const entries=await readdir(dir,{withFileTypes:true});
  for(const entry of entries){
    const target=path.join(dir,entry.name);
    if(entry.isDirectory())await walk(target);
    else if(/\.(js|mjs|json|html|txt)$/.test(entry.name))await scan(target);
  }
}
async function scan(file){
  const info=await stat(file);if(info.size>5_000_000)return;
  const text=await readFile(file,'utf8');
  for(const value of forbidden)if(text.includes(value)){
    console.error(`Production build artifact ${path.relative(root,file)} contains fixture string: ${value}`);
    process.exit(1);
  }
}
async function guard(dir){
  const entries=await readdir(dir,{withFileTypes:true});
  for(const entry of entries){
    const target=path.join(dir,entry.name);
    if(entry.isDirectory())await guard(target);
    else if(entry.name==='route.js'||entry.name==='route.ts'){
      console.error(`Production build unexpectedly exposes a route handler: ${path.relative(root,target)}`);
      process.exit(1);
    } else if(entry.name.endsWith('.map')){
      console.error(`Production build unexpectedly exposes a source map: ${path.relative(root,target)}`);
      process.exit(1);
    }
  }
}
for(const target of ['static','server/app'])await walk(path.join(nextDir,target));
await guard(path.join(nextDir,'static'));
await guard(path.join(nextDir,'server/app'));
if(existsSync(path.join(nextDir,'server','app','api'))){
  console.error('Production build unexpectedly contains server API routes.');
  process.exit(1);
}
console.log('Production build output excludes preview routes and fixture records.');
