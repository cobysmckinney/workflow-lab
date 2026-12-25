import { route } from './routing.mjs';
import { scenario } from './fixture.mjs';
import {writeFileSync} from 'node:fs';

const manual={parameters:{},id:'f8cd66f1-e179-400c-89df-6f2277d639ba',name:'Start offline replay',type:'n8n-nodes-base.manualTrigger',typeVersion:1,position:[0,0]};
const code=(name,id,x,jsCode)=>({parameters:{jsCode,mode:'runOnceForAllItems'},type:'n8n-nodes-base.code',typeVersion:2,position:[x,0],id,name});
const cases=code('Four synthetic leads','76b2960a-bcfb-4868-a6b4-52d74666b442',240,
  scenario.toString()+'\nreturn scenario().map(json=>({json}));');
const routing=code('Recheck each action','5058dd49-f225-449f-9886-7b2b01ebb162',480,
  route.toString()+'\nreturn [{json:route($input.all().map(i=>i.json))}];');
const receipt=code('Verify the replay','e3c08c1a-3ab0-45af-95db-39cf4f45cbc1',720,
  "const report=$input.first().json;\nconst t=report.totals;\nif(t.events!==16||t.callbacks!==1||t.followUps!==1||t.bookings!==1||t.held!==5)throw Error('Check the action counts');\nreturn [{json:report}];");
const chain=[manual,cases,routing,receipt];
const connections=Object.fromEntries(chain.slice(0,-1).map((step,i)=>[step.name,{main:[[{node:chain[i+1].name,type:'main',index:0}]]}]));
const flow={id:'offlineleadreview',name:'Callback and quote replay',active:false,nodes:chain,connections,settings:{executionOrder:'v1'}};
writeFileSync(new URL('manual-replay.json',import.meta.url),JSON.stringify(flow,null,2)+'\n');
writeFileSync(new URL('receipt.json',import.meta.url),JSON.stringify(route(scenario()),null,2)+'\n');
