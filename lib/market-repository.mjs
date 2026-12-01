import {database} from './db.mjs';

/** All reads carry workspaceId; the schema also uses composite tenant foreign keys. */
export const marketRepository={
  getProduct:(workspaceId,id)=>database().product.findFirst({where:{id,workspaceId}}),
  async saveRun(workspaceId,record){
    return database().$transaction(async tx=>{
      const run=await tx.marketRun.create({data:{workspaceId,productId:record.productId,countryCode:record.countryCode,provenance:record.provenance,status:record.status,businessStatus:record.businessStatus,permissionStatus:record.permissionStatus,providerStatuses:record.providerStatuses,summary:record.summary,searchedAt:new Date(record.searchedAt)}});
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
  async listRuns(workspaceId,cursor){
    const rows=await database().marketRun.findMany({where:{workspaceId,...(cursor?{id:{gt:cursor}}:{})},orderBy:{id:'asc'},take:21,select:{id:true,productId:true,countryCode:true,provenance:true,status:true,businessStatus:true,permissionStatus:true,searchedAt:true,createdAt:true,summary:true}});
    return {items:rows.slice(0,20),nextCursor:rows.length>20?rows[19].id:null};
  },
  getRun:(workspaceId,id)=>database().marketRun.findFirst({where:{id,workspaceId},include:{evidence:{where:{candidateId:null}},candidates:{include:{evidence:true}}}}),
  getCandidate:(workspaceId,marketRunId,id)=>database().customerCandidate.findFirst({where:{id,marketRunId,workspaceId},include:{marketRun:true,evidence:true}}),
  async saveCustomer(workspaceId,data){
    const where={workspaceId_canonicalKey:{workspaceId,canonicalKey:data.canonicalKey}};
    try{return await database().$transaction(async tx=>{
      const existing=await tx.customer.findUnique({where});
      if(existing)return {...existing,alreadySaved:true};
      const created=await tx.customer.create({data:{...data,workspaceId}});
      return {...created,alreadySaved:false};
    });}catch(error){
      // A concurrent request may win the workspace-scoped unique constraint.
      if(error?.code!=='P2002')throw error;
      const existing=await database().customer.findUnique({where});
      if(!existing)throw error;
      return {...existing,alreadySaved:true};
    }
  },
  getCustomer:(workspaceId,id)=>database().customer.findFirst({where:{id,workspaceId},include:{candidate:{include:{evidence:true}}}}),
  async listCustomers(workspaceId,cursor){
    const rows=await database().customer.findMany({where:{workspaceId,...(cursor?{id:{gt:cursor}}:{})},orderBy:{id:'asc'},take:21,select:{id:true,productId:true,name:true,legalName:true,website:true,countryCode:true,verificationStatus:true,createdAt:true}});
    return {items:rows.slice(0,20),nextCursor:rows.length>20?rows[19].id:null};
  },
};
