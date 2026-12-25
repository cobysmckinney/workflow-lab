import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {route} from './routing.mjs';
import {scenario} from './fixture.mjs';
const base={location:'North',lead:'1'};
const phone={callback:true,at:0,evidence:'sample-v1'};
const start=(consent=phone)=>({...base,type:'web_lead',at:0,event:'0',consent});
const due=(at=12)=>({...base,type:'callback_due',at,event:'1'});

test('fixture and stored receipt match the code',()=>{
  const r=route(scenario());
  assert.deepEqual(r,JSON.parse(readFileSync(new URL('receipt.json',import.meta.url))));
  assert.deepEqual(r.totals,{events:16,leads:4,callbacks:1,followUps:1,bookings:1,held:5});
  assert.deepEqual(r.audit.filter(a=>['callback','follow_up'].includes(a.action)).map(a=>[a.lead,a.at]),[['A',12],['D',190]]);
});
test('workflow contains the tested logic and no action or scheduled trigger',()=>{
 const wf=JSON.parse(readFileSync(new URL('manual-replay.json',import.meta.url)));
 assert.equal(wf.active,false);
 assert.equal(wf.nodes[0].type,'n8n-nodes-base.manualTrigger');
 assert(wf.nodes.slice(1).every(n=>n.type==='n8n-nodes-base.code' && !n.credentials));
 assert(wf.nodes[2].parameters.jsCode.includes(route.toString()));
 assert(wf.nodes[1].parameters.jsCode.includes(scenario.toString()));
});
test('documented permission with timestamp is required',()=>{
 for(const c of [null,{}, {...phone,evidence:''},{...phone,callback:'yes'},{...phone,callback:false},{...phone,at:1}])
    assert.equal(route([start(c),due()]).totals.callbacks,0);
 assert.equal(route([start(),due(59)]).totals.callbacks,1);
 assert.equal(route([start(),due(60)]).totals.callbacks,0);
});
test('duplicate events, repeated lead and repeated timers cannot double queue',()=>{
 const data=[start(), {...start(),event:'copy'}, due(), due(), {...due(),event:'again'}];
 assert.equal(route(data).totals.callbacks,1);
});
test('unknown lead or unrecognized type does not cause outreach',()=>{
 assert.equal(route([due()]).totals.held,1);
 assert.equal(route([start(),{...due(),type:'other'}]).totals.held,1);
});
test('reply, booking, acceptance and opt-out override earlier permission',()=>{
 for(const type of ['reply','booked','accepted','opt_out']){
  const stop={...base,at:1,type,event:'S'};
  assert.equal(route([start(),stop,due()]).totals.callbacks,0);
  const ev=[start({...phone,quoteFollowUp:true}),{...base,at:0,type:'quote_open',quote:'q',event:'q'},stop,{...due(),type:'follow_up_due',quote:'q'}];
  assert.equal(route(ev).totals.followUps,0);
 }
});
test('a callback opt-in does not authorize quote follow-ups',()=>{
 const quote={...base,at:1,type:'quote_open',quote:'a',event:'quote'};
 const follow={...due(),type:'follow_up_due',quote:'a'};
 assert.equal(route([start(),quote,follow]).totals.followUps,0);
 const yes=start({...phone,quoteFollowUp:true});
 assert.equal(route([yes,quote,{...follow,quote:'b'}]).totals.followUps,0);
 assert.equal(route([yes,quote,follow,{...follow,event:'again'}]).totals.followUps,1);
});
test('locations have isolated event and lead keys',()=>{
 const second={...start(),location:'South'};
 assert.equal(route([start(),second,due(),{...due(),location:'South'}]).totals.callbacks,2);
});
test('reject disordered processing clocks and conflicting identities',()=>{
 assert.throws(()=>route([due(),start()]),/ordered/);
 assert.throws(()=>route([start(),{...start(),lead:'2'}]),/Conflicting/);
});
