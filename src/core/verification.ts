export interface VerificationEvidence<T=unknown> {
  verified:boolean;
  verificationStatus:'verified'|'pending';
  readBack:T;
  mismatches?:string[];
}

function isRecord(value:unknown):value is Record<string,unknown> {
  return Boolean(value)&&typeof value==='object'&&!Array.isArray(value);
}

export function deepSubsetMismatches(
  actual:unknown,
  expected:unknown,
  path='$'
):string[] {
  if(expected===undefined)return [];

  if(Array.isArray(expected)){
    if(!Array.isArray(actual)){
      return [path+': expected array'];
    }
    if(actual.length<expected.length){
      return [path+': expected at least '+expected.length+' items, got '+actual.length];
    }
    const out:string[]=[];
    for(let i=0;i<expected.length;i++){
      out.push(...deepSubsetMismatches(actual[i],expected[i],path+'['+i+']'));
    }
    return out;
  }

  if(isRecord(expected)){
    if(!isRecord(actual)){
      return [path+': expected object'];
    }
    const out:string[]=[];
    for(const [key,value] of Object.entries(expected)){
      if(value===undefined)continue;
      out.push(...deepSubsetMismatches(actual[key],value,path+'.'+key));
    }
    return out;
  }

  return Object.is(actual,expected)
    ? []
    : [path+': expected '+JSON.stringify(expected)+', got '+JSON.stringify(actual)];
}

export function pickDefined(
  value:unknown,
  keys:readonly string[]
):Record<string,unknown> {
  if(!isRecord(value))return {};
  const out:Record<string,unknown>={};
  for(const key of keys){
    if(value[key]!==undefined)out[key]=value[key];
  }
  return out;
}

export function verificationEvidence<T>(
  readBack:T,
  mismatches:string[]
):VerificationEvidence<T> {
  return mismatches.length
    ? {
        verified:false,
        verificationStatus:'pending',
        readBack,
        mismatches
      }
    : {
        verified:true,
        verificationStatus:'verified',
        readBack
      };
}

export function recordAt(
  value:unknown,
  ...path:string[]
):Record<string,unknown> {
  let current:unknown=value;
  for(const key of path){
    if(!isRecord(current))return {};
    current=current[key];
  }
  return isRecord(current)?current:{};
}
