import { join } from 'node:path';

export function sanitizeSellerId(sellerId:string):string {
  const sanitized=sellerId
    .replace(/[^A-Za-z0-9_-]/g,'')
    .slice(0,64);

  if(!sanitized){
    throw new Error('sellerId must contain at least one safe character');
  }

  return sanitized;
}

export function sellerScopedPath(
  explicitPath:string|undefined,
  fileName:string,
  sellerId:string,
  baseDir='.data'
):string {
  if(explicitPath)return explicitPath;

  return join(
    baseDir,
    'sellers',
    sanitizeSellerId(sellerId),
    fileName
  );
}
