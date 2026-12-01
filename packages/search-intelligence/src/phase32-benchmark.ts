import {ExaProvider} from './live-providers.js';
const queries=[
 'German KNX sensor distributors B2B',
 'Germany building automation equipment wholesalers sensors',
 'Smart home sensor importers Germany B2B',
 'KNX Sensoren Großhändler Deutschland',
 'Smart Home Sensoren Vertriebspartner Deutschland',
 'Gebäudeautomation Sensorik Großhandel Deutschland',
 'German smart home sensor channel partners',
 'IoT building sensor distributors Germany',
 'KNX Smart Home Fachhandel B2B Deutschland',
 'German building automation sensor importers'
];
const provider=new ExaProvider();let cost=0;const rows=[];
for(const [index,query] of queries.entries()){
 if(cost>=0.12)break;
 const r=await provider.search({query,countryCode:'DE',language:index<3||index>5?'en':'de',maxResults:5,timeoutMs:8000,provenance:'LIVE',purpose:'COMPANY_DISCOVERY'});
 cost+=r.metrics?.costUsd??0;rows.push({queryIndex:index+1,status:r.status,httpStatus:r.metrics?.httpStatus??null,durationMs:r.metrics?.durationMs??null,results:r.results.length,structuredCompanies:r.results.filter(x=>x.metadata?.entityType==='COMPANY').length,costUsd:r.metrics?.costUsd??null,errorKind:r.error?.kind??null});
}
const durations=rows.map(x=>x.durationMs).filter((x):x is number=>x!==null).sort((a,b)=>a-b);const pct=(p:number)=>durations.length?durations[Math.ceil(p*durations.length)-1]:null;
console.log(JSON.stringify({requests:rows.length,httpSuccess:rows.filter(x=>x.httpStatus===200).length,nonEmpty:rows.filter(x=>x.results>0).length,p50Ms:pct(.5),p95Ms:pct(.95),knownCostUsd:cost,rows,rights:'DEFAULT_UNKNOWN_OUTPUT_NOT_USED'},null,2));
