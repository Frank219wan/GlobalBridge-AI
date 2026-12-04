import {database} from './db.mjs';
import {MarketFailure} from './market-customer.mjs';

const existingForProduct=(existing,productId)=>{
  if(existing.productId!==productId)throw new MarketFailure(409,'CUSTOMER_PRODUCT_CONFLICT','该企业已关联其他产品，不能复用原客户关联');
  return {...existing,alreadySaved:true};
};

/** All reads carry workspaceId; the schema also uses composite tenant foreign keys. */
export const marketRepository={
  getProduct:(workspaceId,id)=>database().product.findFirst({where:{id,workspaceId}}),
  async saveRun(workspaceId,record){
    return database().$transaction(async tx=>{
      const run=await tx.marketRun.create({data:{workspaceId,productId:record.productId,countryCode:record.countryCode,provenance:record.provenance,status:record.status,businessStatus:record.businessStatus,permissionStatus:record.permissionStatus,providerStatuses:record.providerStatuses,summary:record.summary,marketIntelligence:record.marketIntelligence,searchedAt:new Date(record.searchedAt)}});
      if(record.sources.length)await tx.sourceEvidence.createMany({data:record.sources.map(e=>({...e,workspaceId,marketRunId:run.id,candidateId:null,retrievedAt:new Date(e.retrievedAt)}))});
      const candidates=[];
      for(const item of record.candidates){
        const {evidence,...fields}=item;
        const candidate=await tx.customerCandidate.create({data:{...fields,workspaceId,marketRunId:run.id,productId:record.productId}});
        if(evidence.length)await tx.sourceEvidence.createMany({data:evidence.map(e=>({...e,workspaceId,marketRunId:run.id,candidateId:candidate.id,retrievedAt:new Date(e.retrievedAt)}))});
        candidates.push({...candidate,evidence:evidence.map(e=>({...e,retrievedAt:new Date(e.retrievedAt)}))});
      }
      return {...run,candidates,evidence:record.sources.map(e=>({...e,retrievedAt:new Date(e.retrievedAt)}))};
    });
  },
  async listRuns(workspaceId,cursor,savedOnly=false){
    const rows=await database().marketRun.findMany({where:{workspaceId,...(cursor?{id:{gt:cursor}}:{}),...(savedOnly?{savedAt:{not:null}}:{})},orderBy:{id:'asc'},take:21,select:{id:true,productId:true,countryCode:true,provenance:true,status:true,businessStatus:true,permissionStatus:true,searchedAt:true,createdAt:true,updatedAt:true,savedAt:true,version:true,summary:true}});
    return {items:rows.slice(0,20),nextCursor:rows.length>20?rows[19].id:null};
  },
  getRun:(workspaceId,id)=>database().marketRun.findFirst({where:{id,workspaceId},include:{evidence:{where:{candidateId:null}},candidates:{include:{evidence:true}}}}),
  async saveReport(workspaceId,id,version){
    const current=await database().marketRun.findFirst({where:{id,workspaceId},select:{id:true,version:true,savedAt:true,updatedAt:true}});
    if(!current)return null;
    if(current.version!==version)throw new MarketFailure(409,'VERSION_CONFLICT','市场报告已由其他请求更新');
    if(current.savedAt)return {...current,alreadySaved:true};
    const updated=await database().marketRun.updateMany({where:{id,workspaceId,version,savedAt:null},data:{savedAt:new Date(),version:{increment:1}}});
    if(updated.count!==1){const latest=await database().marketRun.findFirst({where:{id,workspaceId},select:{id:true,version:true,savedAt:true,updatedAt:true}});if(latest?.savedAt&&latest.version===version+1)return {...latest,alreadySaved:true};throw new MarketFailure(409,'VERSION_CONFLICT','市场报告已由其他请求更新')}
    const saved=await database().marketRun.findFirst({where:{id,workspaceId},select:{id:true,version:true,savedAt:true,updatedAt:true}});
    return {...saved,alreadySaved:false};
  },
  getCandidate:(workspaceId,marketRunId,id)=>database().customerCandidate.findFirst({where:{id,marketRunId,workspaceId},include:{marketRun:true,evidence:true}}),
  async saveCustomer(workspaceId,data){
    const where={workspaceId_canonicalKey:{workspaceId,canonicalKey:data.canonicalKey}};
    for(let attempt=0;attempt<2;attempt++){
      try{return await database().$transaction(async tx=>{
        const existing=await tx.customer.findUnique({where});
        if(existing)return existingForProduct(existing,data.productId);
        const created=await tx.customer.create({data:{...data,workspaceId}});
        return {...created,alreadySaved:false};
      });}catch(error){
        if(error?.code==='P2002'){
          const existing=await database().customer.findUnique({where});
          if(existing)return existingForProduct(existing,data.productId);
        }
        if(error?.code==='P2034'&&attempt===0)continue;
        throw error;
      }
    }
  },
  getCustomer:(workspaceId,id)=>database().customer.findFirst({where:{id,workspaceId},include:{candidate:{include:{evidence:true}}}}),
  async listCustomers(workspaceId,cursor){
    const rows=await database().customer.findMany({where:{workspaceId,...(cursor?{id:{gt:cursor}}:{})},orderBy:{id:'asc'},take:21,select:{id:true,productId:true,name:true,legalName:true,website:true,countryCode:true,customerOrigin:true,verificationStatus:true,createdAt:true}});
    return {items:rows.slice(0,20),nextCursor:rows.length>20?rows[19].id:null};
  },
};
