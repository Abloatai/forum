import Ablo,{type AbloHttpClient} from '@abloatai/ablo';
import {setTimeout as delay} from 'node:timers/promises';
import {SessionIssuer} from '@abloatai/ablo/sessions';
import {schema as abloSchema} from './schema.js';
export {schema as abloSchema} from './schema.js';
export type Client=AbloHttpClient<typeof abloSchema.models>;

// Contention is safe to retry unchanged. Stale captured reads must reach the caller.
export async function commit(client:Client,input:Parameters<Client['commits']['create']>[0]){
  for(let attempt=0;;attempt++){
    try{return await client.commits.create(input);}
    catch(error){
      if(!error||typeof error!=='object'||!('code' in error)||error.code!=='decision_contended'||attempt>=5)throw error;
      await delay(25*2**attempt+Math.floor(Math.random()*25));
    }
  }
}

export type AbloSettings=ReturnType<typeof abloSettings>;
/** Where Forum's data is, and the key it signs its sessions with. */
export function abloSettings(){
  const setting=(name:string)=>{const value=process.env[name];if(!value)throw new Error(`Forum needs ${name}. See "Connect Ablo" in README.md.`);return value;};
  return {organization:setting('ABLO_ORGANIZATION'),project:setting('ABLO_PROJECT'),branch:setting('ABLO_BRANCH'),issuer:setting('ABLO_ISSUER'),audience:setting('ABLO_AUDIENCE'),key:setting('ABLO_SIGNING_KEY'),baseURL:process.env.ABLO_API_URL};
}
// Forum's models name no group, so Ablo gives their rows to the group of its own organization. Forum's server
// separates the workspaces itself, and no session leaves it.
const everyRow=({organization}:AbloSettings)=>[`org:${organization}`] as const;

/** The only sessions that may touch stored ChatGPT accounts. */
export function codexClient(settings=abloSettings()):Client{
  const issuer=SessionIssuer({schema:abloSchema,...settings});
  return Ablo({schema:abloSchema,baseURL:settings.baseURL,transport:'http',session:()=>issuer.create({service:{id:'codex'},can:['forumCodexConnections.create','forumCodexConnections.update'],groups:everyRow(settings)})});
}

// The signing key and actor sessions stay in the native authority process.
export function actorClients(settings=abloSettings()){
  const issuer=SessionIssuer({schema:abloSchema,...settings});
  const clients=new Map<string,Client>();
  return {
    // Unsent drafts on a device are kept under this name.
    async workspace(){return `${settings.organization}:${settings.project}:${settings.branch}`;},
    get(id:string,agent=false){
      let client=clients.get(id);
      if(!client){
        if(clients.size>=256)throw new Error('workspace_busy');
        const can={forumDocuments:['read','update',...(!agent?['create' as const]:[])],forumSteps:['read','create'],forumReceipts:['read','create'],forumMessages:['read','create'],forumRuns:['read','create','update']} as const;
        client=Ablo({schema:abloSchema,baseURL:settings.baseURL,transport:'http',session:()=>issuer.create({...agent?{agent:{id}}:{user:{id}},can,groups:everyRow(settings)})});
        clients.set(id,client);
      }
      return client;
    },
    async release(id:string){const client=clients.get(id);clients.delete(id);await client?.dispose();},
    async close(){await Promise.all([...clients.values()].map(client=>client.dispose()));clients.clear();},
  };
}
