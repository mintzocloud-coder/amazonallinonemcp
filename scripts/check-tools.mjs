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
const dynamicSchemaUses=[];

for(const path of mcpFiles){
  const source=await readFile(path,'utf8');

  for(const match of source.matchAll(
    /registerTool\(\s*['"`]([^'"`]+)['"`]/g
  )){
    names.push({name:match[1],path});
  }

  const lines=source.split('\n');
  for(let index=0;index<lines.length;index++){
    if(!lines[index].includes('z.unknown()'))continue;

    let tool;
    for(let cursor=index;cursor>=Math.max(0,index-40);cursor--){
      const match=lines[cursor].match(
        /registerTool\(\s*['"`]([^'"`]+)['"`]/
      );
      if(match){
        tool=match[1];
        break;
      }
    }

    dynamicSchemaUses.push({
      path,
      line:index+1,
      tool,
      sourceLine:lines[index].trim()
    });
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

if(names.length<240){
  console.error(
    'Unexpected MCP surface regression: only '+names.length+
    ' tools registered; expected at least 240.'
  );
  process.exit(1);
}

const allowedDynamicSchemaTools=new Set([
  // Amazon Ads official MCP payloads are externally versioned.
  'ads_check_product_eligibility',
  'ads_create_campaign_report',
  'ads_create_report',

  // Notification filters are notification-type-specific dynamic objects.
  'create_notification_subscription',

  // Listing attribute value shapes are Product Type Definition driven.
  'patch_listing',
  'put_listing',

  // JSON_LISTINGS_FEED messages are product-type/schema driven documents.
  'submit_json_listings_feed',
  'start_json_listings_feed_job'
]);

// Amazon Shipping v2 returns a rate-specific JSON schema from
// getAdditionalInputs. The corresponding purchaseShipment.additionalInputs
// object is therefore intentionally dynamic and cannot be safely replaced by
// a guessed fixed local schema.
const allowedDynamicSchemaLocations=new Set([
  'src/mcp/schemas/shipping-v2.ts|additionalInputs:z.record(z.unknown()).optional()'
]);

const unexpectedDynamicSchemas=
  dynamicSchemaUses.filter(item=>{
    if(item.tool && allowedDynamicSchemaTools.has(item.tool))return false;
    return !allowedDynamicSchemaLocations.has(
      item.path+'|'+item.sourceLine
    );
  });

if(unexpectedDynamicSchemas.length){
  console.error(
    'Unexpected generic z.unknown() MCP input schemas detected. '+
    'Add an official typed schema or explicitly review/allow the dynamic contract:'
  );
  for(const item of unexpectedDynamicSchemas){
    console.error(
      ' - '+item.path+':'+item.line+
      ' ('+(item.tool??'outside tool')+')'
    );
  }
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

const sbUnified=await readFile(
  'src/ads/sb-unified.ts',
  'utf8'
);

if(!sbUnified.includes('/adsApi/v1/')){
  console.error(
    'Sponsored Brands Unified API implementation is missing /adsApi/v1/ endpoints.'
  );
  process.exit(1);
}

const sdV3=await readFile(
  'src/ads/sd-v3.ts',
  'utf8'
);

// The current Amazon-owned Postman contract we have verified contains the
// Sponsored Display create/list subset implemented in sd-v3.ts. Do not expand
// mutation methods from old community SDKs without updating this guard together
// with an Amazon-owned/current contract source and tests.
for(const forbiddenMethod of [
  "'PUT'",
  "'PATCH'",
  "'DELETE'"
]){
  if(sdV3.includes(forbiddenMethod)){
    console.error(
      'Unreviewed Sponsored Display mutation method '+
      forbiddenMethod+
      ' found in src/ads/sd-v3.ts. Verify it against a current Amazon-owned contract before enabling it.'
    );
    process.exit(1);
  }
}

if(
  sdV3.includes("createProductAds") ||
  sdV3.includes("updateProductAds") ||
  sdV3.includes("deleteProductAds")
){
  console.error(
    'Sponsored Display product-ad writes are intentionally withheld until a current seller-specific Amazon-owned contract is verified.'
  );
  process.exit(1);
}

console.log(
  'MCP surface audit passed: '+names.length+
  ' unique tools; '+dynamicSchemaUses.length+
  ' reviewed dynamic-schema uses; modern Ads contract guards passed.'
);
