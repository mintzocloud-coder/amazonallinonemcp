type CounterKey=string;

function labels(values:Record<string,string>):string {
  const entries=Object.entries(values);
  if(!entries.length)return '';
  return '{'+entries
    .map(([key,value])=>
      key+'="'+value.replace(/\\/g,'\\\\').replace(/"/g,'\\"')+'"'
    )
    .join(',')+'}';
}

export class MetricsRegistry {
  private readonly counters=new Map<CounterKey,number>();

  increment(
    name:string,
    labelValues:Record<string,string>={},
    amount=1
  ):void {
    const key=name+'|'+JSON.stringify(labelValues);
    this.counters.set(key,(this.counters.get(key)??0)+amount);
  }

  renderPrometheus():string {
    const lines:string[]=[];
    for(const [key,value] of [...this.counters.entries()].sort()){
      const separator=key.indexOf('|');
      const name=key.slice(0,separator);
      const labelValues=JSON.parse(key.slice(separator+1)) as Record<string,string>;
      lines.push(name+labels(labelValues)+' '+value);
    }
    return lines.join('\n')+(lines.length?'\n':'');
  }

  snapshot():Record<string,number> {
    return Object.fromEntries(this.counters);
  }

  reset():void {
    this.counters.clear();
  }
}

export const metrics=new MetricsRegistry();

export function recordApiResult(
  api:'spapi'|'ads',
  operationId:string,
  outcome:'success'|'failure'|'retry'|'ambiguous'|'duplicate'
):void {
  metrics.increment('amazon_mcp_api_requests_total',{
    api,
    operation:operationId,
    outcome
  });
}
