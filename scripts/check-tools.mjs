import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

async function filesUnder(dir){
  const out=[];
  for(const entry of await readdir(dir,{withFileTypes:true})){
    const path=join(dir,entry.name);
    if(entry.isDirectory())out.push(...await filesUnder(path));
    else out.push(path);
  }
  return out;
}

const mcpFiles=(await filesUnder('src/mcp'))
  .filter(path=>path.endsWith('.ts'));

const names=[];
for(const path of mcpFiles){
  const source=await readFile(path,'utf8');
  for(const match of source.matchAll(
    /registerTool\(\s*['"`]([^'"`]+)['"`]/g
  )){
    names.push({name:match[1],path});
  }
}

const byName=new Map();
for(const item of names){
  const list=byName.get(item.name)??[];
  list.push(item.path);
  byName.set(item.name,list);
}

const duplicates=[...byName.entries()]
  .filter(([,paths])=>paths.length>1);

if(duplicates.length){
  console.error('Duplicate MCP tool names detected:');
  for(const [name,paths] of duplicates){
    console.error(' - '+name+': '+paths.join(', '));
  }
  process.exit(1);
}

if(names.length<200){
  console.error(
    'Unexpected MCP surface regression: only '+names.length+
    ' tools registered; expected at least 200.'
  );
  process.exit(1);
}

const adsFiles=(await filesUnder('src/ads'))
  .filter(path=>path.endsWith('.ts'));

for(const path of adsFiles){
  const source=await readFile(path,'utf8');
  if(source.includes('/v2/hs/')){
    console.error(
      'Legacy Sponsored Brands v2/hs endpoint found in '+path+
      '. Current Sponsored Brands management must use the supported modern API.'
    );
    process.exit(1);
  }
}

console.log(
  'MCP surface audit passed: '+names.length+
  ' unique tools; no forbidden legacy Sponsored Brands endpoints.'
);
