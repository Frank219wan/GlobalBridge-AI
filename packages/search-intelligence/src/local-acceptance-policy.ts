import type {SourceUsagePolicy} from './contracts.js';
/** Explicit policy for this user's local acceptance run. Provider defaults remain UNKNOWN. */
export function localAcceptancePolicy(source:'zhihu'|'exa'|'tavily'|'official-site'):SourceUsagePolicy {
 if(process.env.NODE_ENV==='production')throw Error('Local acceptance policy is unavailable in production');
 const basis:Record<typeof source,string>={zhihu:'USER_REPORTED_HACKATHON_ORGANIZER_CONFIRMATION_2026-11-26',exa:'USER_CONFIRMED_EXA_AUTHORIZATION_2026-11-26',tavily:'USER_ATTESTATION_AND_TAVILY_PUBLIC_TERMS_REVIEW_2026-11-26','official-site':'USER_AUTHORIZED_LIMITED_PUBLIC_FACT_REVIEW_2026-11-26_ROBOTS_SEPARATE'};
 return {provenance:'LIVE',authorization:'CONFIRMED',authorizationBasis:basis[source],authorizationScope:{environment:'LOCAL_ACCEPTANCE',providerId:source,accountRef:'USER_ACCOUNT_NOT_INDEPENDENTLY_VERIFIED',purpose:'BOUNDED_LOCAL_ACCEPTANCE'},processingAllowed:true,displayAllowed:true,llmProcessingAllowed:false,cachingAllowed:false,metadataStorageAllowed:source==='tavily',excerptStorageAllowed:source==='tavily',fullContentStorageAllowed:false,derivedDataStorageAllowed:source==='tavily',attributionRequired:true};
}
