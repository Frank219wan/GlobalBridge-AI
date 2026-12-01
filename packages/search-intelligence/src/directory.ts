export interface Directory { name:string; countryCode:string; industry:string; domain:string; sourceCategory:'INDUSTRY_DIRECTORY'; possibleRoles:string[]; existence:'HISTORICALLY_IDENTIFIED'; providerIndexed:'UNKNOWN'; automaticAccess:'UNKNOWN'; displayAndStorage:'UNKNOWN'; accessState:'UNVERIFIED'; queryTemplate:string; risk:string }
export const directories: Directory[] = [
 {name:'lieferanten.de',domain:'lieferanten.de',queryTemplate:'{product} {role} site:lieferanten.de'},
 {name:'KNX Partners',domain:'knx.org',queryTemplate:'{product} {role} KNX Partners'},
 {name:'KNX Members',domain:'knx.org',queryTemplate:'{product} {role} KNX Members'},
 {name:'Light + Building exhibitors',domain:'light-building.messefrankfurt.com',queryTemplate:'{product} {role} Light + Building exhibitors'}
].map(x=>({...x,countryCode:'DE',industry:'smart home/building automation',sourceCategory:'INDUSTRY_DIRECTORY',possibleRoles:['DISTRIBUTOR','SYSTEM_INTEGRATOR','MANUFACTURER'],existence:'HISTORICALLY_IDENTIFIED',providerIndexed:'UNKNOWN',automaticAccess:'UNKNOWN',displayAndStorage:'UNKNOWN',accessState:'UNVERIFIED',risk:'Directory existence does not grant indexing, automated access, display, or storage rights.'}));
export function selectDirectories(countryCode:string,industry:string):Directory[]{return directories.filter(d=>d.countryCode===countryCode && /smart home|sensor|building|智能家居|传感器/i.test(industry));}
