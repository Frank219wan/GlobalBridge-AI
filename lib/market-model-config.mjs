import {JsonChatModelAdapter} from '@globalbridge/search-intelligence';

/** Matches A's current Beijing DashScope trial settings; never called unless a future runtime explicitly opts in. */
export function configuredTeamModel(env=process.env){
  if(env.MARKET_LLM_ENABLED!=='true')return null;
  const key=env.DASHSCOPE_API_KEY?.trim(),workspaceId=env.DASHSCOPE_WORKSPACE_ID?.trim();
  if(!key||!workspaceId||!/^[a-zA-Z0-9-]+$/.test(workspaceId))return null;
  const modelId=env.DASHSCOPE_MODEL?.trim()||'qwen-flash';
  return new JsonChatModelAdapter({endpoint:`https://${workspaceId}.cn-beijing.maas.aliyuncs.com/compatible-mode/v1/chat/completions`,modelId,apiKey:key,timeoutMs:5000,maxOutputTokens:1024});
}
