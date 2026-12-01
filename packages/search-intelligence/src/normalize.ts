import {domainToASCII} from 'node:url';import {getDomain} from 'tldts';
import type {SearchResult} from './contracts.js';
const tracking=new Set(['utm_source','utm_medium','utm_campaign','utm_term','utm_content','gclid','fbclid','msclkid']);
export function cleanUrl(raw:string):string{const url=new URL(raw);if(!['http:','https:'].includes(url.protocol))throw Error('Unsupported URL');url.hash='';for(const key of [...url.searchParams.keys()])if(tracking.has(key.toLowerCase()))url.searchParams.delete(key);return url.toString()}
export function normalizedHost(raw:string):string{const host=new URL(raw).hostname.toLowerCase().replace(/\.$/,'').replace(/^www\./,'');const ascii=domainToASCII(host);if(!ascii||ascii==='localhost'||!ascii.includes('.'))throw Error('Invalid public hostname');return ascii}
export function normalizedDomain(raw:string):string{const host=normalizedHost(raw);const domain=getDomain(host,{allowPrivateDomains:true});if(!domain)throw Error('Unrecognized public suffix');return domain}
export interface NormalizedResult extends SearchResult {normalizedUrl:string;normalizedDomain:string}
export function normalizeResult(result:SearchResult):NormalizedResult {return {...result,normalizedUrl:cleanUrl(result.url),normalizedDomain:normalizedDomain(result.url)}}
