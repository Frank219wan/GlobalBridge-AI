import {lookup} from 'node:dns/promises';
import {request as httpRequest,type IncomingHttpHeaders} from 'node:http';
import {request as httpsRequest} from 'node:https';
import {isIP} from 'node:net';
import {Readable} from 'node:stream';
import {gunzipSync,inflateSync,brotliDecompressSync} from 'node:zlib';
import ipaddr from 'ipaddr.js';

export type ResolveHost=(hostname:string)=>Promise<string[]>;
export const resolveHost:ResolveHost=async host=>(await lookup(host,{all:true,verbatim:true})).map(x=>x.address);
export function isPublicAddress(address:string):boolean{try{const parsed=ipaddr.parse(address);if(parsed.kind()==='ipv6'){const ipv6=parsed as ipaddr.IPv6;if(ipv6.isIPv4MappedAddress())return isPublicAddress(ipv6.toIPv4Address().toString())}return parsed.range()==='unicast'}catch{return false}}
export function isPublicIPv4(address:string):boolean{return isIP(address)===4&&isPublicAddress(address)}
export async function validatePublicUrl(raw:string,resolve:ResolveHost=resolveHost):Promise<{url:URL;pinnedAddress:string}>{const url=new URL(raw);if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.port&&url.port!==(url.protocol==='https:'?'443':'80'))throw Error('Unsafe URL');const host=url.hostname.toLowerCase().replace(/\.$/,'').replace(/^\[|\]$/g,'');if(host==='localhost'||host.endsWith('.localhost')||host.endsWith('.local')||host.endsWith('.internal')||isIP(host)!==0)throw Error('Unsafe hostname');const addresses=await resolve(host);if(!addresses.length||addresses.some(a=>!isPublicAddress(a)))throw Error('Unsafe DNS result');return {url,pinnedAddress:addresses[0]!}}

export interface SafePage {url:string;status:number;contentType:string;body:string;retrievedAt:string}
export type FetchStage='DNS'|'HEADERS'|'BODY'|'DECODE'|'COMPLETE'|'ERROR';
export interface FetchObservation {stage:FetchStage;url:string;redirectCount:number;httpStatus?:number;contentType?:string;contentEncoding?:string;contentLength?:number;transferBytes?:number;decodedBytes?:number;durationMs:number;failure?:string}
export type ObserveFetch=(observation:FetchObservation)=>void;
export type TransportObservation=Omit<FetchObservation,'url'|'redirectCount'|'durationMs'>;
export type PinnedTransport=(url:URL,pinnedAddress:string,signal:AbortSignal,maxTransferBytes:number,maxDecodedBytes?:number,observe?:(observation:TransportObservation)=>void)=>Promise<{status:number;headers:Record<string,string|undefined>;body:string}>;

export const MAX_TRANSFER_BYTES=2*1024*1024;
export const MAX_DECODED_BYTES=4*1024*1024;
const DEFAULT_BYTES=256000;
const clamp=(value:number|undefined,fallback:number,maximum:number)=>Math.max(1,Math.min(Number.isFinite(value)?Math.floor(value!):fallback,maximum));
export function resolveFetchLimits(options:{maxBytes?:number;maxTransferBytes?:number;maxDecodedBytes?:number}={}):{maxTransferBytes:number;maxDecodedBytes:number}{
 const legacy=options.maxBytes;
 return {maxTransferBytes:clamp(options.maxTransferBytes??legacy,DEFAULT_BYTES,MAX_TRANSFER_BYTES),maxDecodedBytes:clamp(options.maxDecodedBytes??legacy,options.maxTransferBytes??legacy??DEFAULT_BYTES,MAX_DECODED_BYTES)};
}
export function decodeBoundedBody(raw:Buffer,encoding:string|undefined,maxDecodedBytes:number):string{
 const kind=(encoding??'identity').toLowerCase().trim();let decoded:Buffer;
 try{decoded=kind==='identity'?raw:kind==='gzip'?gunzipSync(raw,{maxOutputLength:maxDecodedBytes+1}):kind==='deflate'?inflateSync(raw,{maxOutputLength:maxDecodedBytes+1}):kind==='br'?brotliDecompressSync(raw,{maxOutputLength:maxDecodedBytes+1}):(()=>{throw Error('Unsupported content encoding')})()}
 catch(e){if((e as NodeJS.ErrnoException).code==='ERR_BUFFER_TOO_LARGE')throw Error('Response too large');if(e instanceof Error&&e.message==='Unsupported content encoding')throw e;throw Error('Content decode failed')}
 if(decoded.length>maxDecodedBytes)throw Error('Response too large');return decoded.toString('utf8');
}

export type HttpReadable=Readable&{statusCode?:number;headers:IncomingHttpHeaders};
export async function readBoundedResponse(res:HttpReadable,maxTransferBytes:number,maxDecodedBytes:number,observe?:(observation:TransportObservation)=>void):Promise<{status:number;headers:Record<string,string|undefined>;body:string}>{
 const status=res.statusCode??0,contentType=res.headers['content-type'],contentEncoding=res.headers['content-encoding'];
 const declared=res.headers['content-length'];const contentLength=typeof declared==='string'&&/^\d+$/.test(declared)?Number(declared):undefined;
 let received=0;const metadata=()=>({httpStatus:status||undefined,contentType,contentEncoding,contentLength,transferBytes:received});
 observe?.({stage:'HEADERS',...metadata()});
 const fail=(error:Error,stage:FetchStage):never=>{observe?.({stage,...metadata(),failure:error.message});res.destroy();throw error};
 if(contentLength!==undefined&&contentLength>maxTransferBytes)fail(Error('Response too large'),'BODY');
 if(status===200&&!['identity','gzip','deflate','br'].includes((contentEncoding??'identity').toLowerCase().trim()))fail(Error('Unsupported content encoding'),'DECODE');
 // One bounded buffer avoids keeping all chunks and then a second concatenated copy.
 const raw=status===200?Buffer.allocUnsafe(maxTransferBytes):undefined;
 try{for await(const value of res){const chunk=Buffer.isBuffer(value)?value:Buffer.from(value as Uint8Array);received+=chunk.length;if(received>maxTransferBytes)fail(Error('Response too large'),'BODY');if(raw)chunk.copy(raw,received-chunk.length)}}catch(error){if(!(error instanceof Error&&['Response too large','Unsupported content encoding'].includes(error.message)))observe?.({stage:'ERROR',...metadata(),failure:error instanceof Error?error.message:String(error)});throw error}
 try{const body=status===200?decodeBoundedBody(raw!.subarray(0,received),contentEncoding,maxDecodedBytes):'';const decodedBytes=Buffer.byteLength(body);observe?.({stage:'COMPLETE',...metadata(),decodedBytes});return {status,headers:{location:res.headers.location,contentType,contentEncoding:'identity',observedContentEncoding:contentEncoding,observedRawBytes:String(received),observedDecodedBytes:String(decodedBytes)},body}}
 catch(error){return fail(error instanceof Error?error:Error(String(error)),'DECODE')}
}
export const nodePinnedTransport:PinnedTransport=(url,pinnedAddress,signal,maxTransferBytes,maxDecodedBytes=maxTransferBytes,observe)=>new Promise((resolve,reject)=>{
 const family=isIP(pinnedAddress),impl=url.protocol==='https:'?httpsRequest:httpRequest;
 const req=impl(url,{method:'GET',signal,headers:{'User-Agent':'GlobalBridgeAI-Verification/0.1','Accept':'text/html,text/plain','Accept-Encoding':'gzip, deflate, br'},lookup:(_host,options,callback)=>{if(options.all)(callback as (error:NodeJS.ErrnoException|null,addresses:{address:string;family:number}[])=>void)(null,[{address:pinnedAddress,family}]);else (callback as (error:NodeJS.ErrnoException|null,address:string,family:number)=>void)(null,pinnedAddress,family)},maxHeaderSize:16384},res=>{readBoundedResponse(res,maxTransferBytes,maxDecodedBytes,observe).then(resolve,error=>{req.destroy();reject(error)})});
 req.on('error',error=>{observe?.({stage:'ERROR',failure:error.message});reject(error)});req.end();
});

const lastAccess=new Map<string,number>();
export interface SafeFetchOptions {resolve?:ResolveHost;transport?:PinnedTransport;timeoutMs?:number;maxBytes?:number;maxTransferBytes?:number;maxDecodedBytes?:number;maxRedirects?:number;minHostIntervalMs?:number;signal?:AbortSignal;accessAllowed?:(url:URL)=>Promise<boolean>;onObservation?:ObserveFetch}
export async function safeFetchPublicPage(raw:string,options:SafeFetchOptions={}):Promise<SafePage>{
 const resolve=options.resolve??resolveHost,transport=options.transport??nodePinnedTransport;
 const timeoutMs=clamp(options.timeoutMs,8000,30000),{maxTransferBytes,maxDecodedBytes}=resolveFetchLimits(options),maxRedirects=Math.max(0,Math.min(options.maxRedirects??3,5));
 const started=Date.now();const observe=(event:Omit<FetchObservation,'durationMs'>)=>options.onObservation?.({...event,durationMs:Date.now()-started});
 const bounded=async<T>(promise:Promise<T>,ms=timeoutMs-(Date.now()-started)):Promise<T>=>{if(ms<=0)throw Error('Timeout');let timer:ReturnType<typeof setTimeout>|undefined;try{return await Promise.race([promise,new Promise<T>((_resolve,reject)=>{timer=setTimeout(()=>reject(Error('Timeout')),ms)})])}finally{if(timer)clearTimeout(timer)}};
 let current=raw,previousHost:string|undefined;
 for(let hop=0;hop<=maxRedirects;hop++){
  if(options.signal?.aborted)throw Error('Aborted');
  const {url,pinnedAddress}=await bounded(validatePublicUrl(current,resolve));
  observe({stage:'DNS',url:url.toString(),redirectCount:hop});
  if(!options.accessAllowed||!(await bounded(options.accessAllowed(url))))throw Error('Access conditions not approved');
  if(previousHost!==url.hostname){const last=lastAccess.get(url.hostname)??0;if(Date.now()-last<(options.minHostIntervalMs??1000))throw Error('Per-host rate limit');lastAccess.set(url.hostname,Date.now())}
  previousHost=url.hostname;const remaining=timeoutMs-(Date.now()-started);if(remaining<=0)throw Error('Timeout');
  const controller=new AbortController(),relay=()=>controller.abort();options.signal?.addEventListener('abort',relay,{once:true});const timer=setTimeout(()=>controller.abort(),remaining);
  let result:Awaited<ReturnType<PinnedTransport>>;
  try{result=await transport(url,pinnedAddress,controller.signal,maxTransferBytes,maxDecodedBytes,o=>observe({...o,url:url.toString(),redirectCount:hop}))}
  finally{clearTimeout(timer);options.signal?.removeEventListener('abort',relay)}
  if(Buffer.byteLength(result.body)>maxDecodedBytes)throw Error('Response too large');
  if(result.headers.contentEncoding&&result.headers.contentEncoding.toLowerCase()!=='identity')throw Error('Unsupported content encoding');
  if([301,302,303,307,308].includes(result.status)){if(!result.headers.location||hop===maxRedirects)throw Error('Redirect limit');const next=new URL(result.headers.location,url);if(url.protocol==='https:'&&next.protocol==='http:')throw Error('HTTPS downgrade');current=next.toString();continue}
  const contentType=result.headers.contentType??'';if(result.status!==200)return {url:url.toString(),status:result.status,contentType,body:'',retrievedAt:new Date().toISOString()};
  if(!/^text\/(html|plain)(;|$)/i.test(contentType))throw Error('Unsupported content type');
  return {url:url.toString(),status:result.status,contentType,body:result.body,retrievedAt:new Date().toISOString()};
 }
 throw Error('Redirect limit');
}
