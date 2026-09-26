const chains=new Map<string,Promise<void>>();

export async function withFileMutex<T>(
  filePath:string,
  fn:()=>Promise<T>
):Promise<T> {
  const previous=chains.get(filePath)??Promise.resolve();

  let release!:()=>void;
  const gate=new Promise<void>(resolve=>{release=resolve;});
  const next=previous.then(()=>gate);
  chains.set(filePath,next);

  await previous;
  try{
    return await fn();
  }finally{
    release();
    if(chains.get(filePath)===next){
      chains.delete(filePath);
    }
  }
}
