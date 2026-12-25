import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { sample } from './example.mjs';
import { queue, assemble } from './print.mjs';

const order=await sample();
const alt=await sample('Fern');
function testQueue(t) {
  const q=queue();
  t.after(()=>q.close());
  return q;
}

test('one cover and twelve interior pages, invariant to arrival order', async()=>{
  const a=await assemble(order.files,order.spec);
  const b=await assemble({...order.files,pages:[...order.files.pages].reverse()}, order.spec);
  assert.equal(a.digest,b.digest);
  assert.equal((await PDFDocument.load(a.cover)).getPageCount(),1);
  const pages=(await PDFDocument.load(a.interior)).getPages();
  assert.equal(pages.length,12);
  for(const p of pages)assert.deepEqual(p.getSize(),{width:576,height:576});
  assert.notEqual(a.digest,(await assemble(alt.files,order.spec)).digest);
});

test('missing, duplicate, malformed and wrong-sized files fail before reservation', async t=>{
  const q=testQueue(t), {pages,cover}=order.files;
  let called=false;
  for(const files of [
    {cover,pages:pages.slice(1)}, {cover,pages:[...pages.slice(1),pages[1]]},
    {cover:pages[0].bytes,pages}, {cover,pages:[{number:1,bytes:cover},...pages.slice(1)]},
    {cover:new Uint8Array([1,2]),pages}
  ]) {
    await assert.rejects(q.process({...order,files},async()=>{called=true;return 'wrong'}));
    assert.equal(q.state(order),null);
  }
  assert.equal(called,false);
});

test('hold unpaid, cancelled and unapproved photo jobs', async t=>{
  const q=testQueue(t);
  for(const [change,reason] of [
    [{payment:'pending'},'awaiting-payment'], [{cancelled:true},'cancelled'],
    [{proofRequired:true,approved:false},'awaiting-approval']
  ])assert.equal(await q.process({...order,...change},async()=>{throw new Error('unexpected')}),reason);
  assert.equal(q.state(order),null);
  assert.equal(await q.process({...order,proofRequired:true,approved:true},async()=>'proofed'),'accepted');
});

test('twelve concurrent deliveries, different event IDs, one print call',async t=>{
  const q=testQueue(t);
  let calls=0;
  const results=await Promise.all(Array.from({length:12},(_,i)=>q.process({...order,event:String(i)},async()=>{
    calls++; await new Promise(r=>setTimeout(r,2));return 'printer-01';
  })));
  assert.equal(calls,1);assert.equal(results.filter(r=>r==='accepted').length,1);
  assert(results.every(r=>['accepted','duplicate','reconcile'].includes(r)));
  assert.equal(q.state(order).state,'accepted');
});

test('a different design or quantity cannot silently create a reprint',async t=>{
  const q=testQueue(t);
  let calls=0;
  const send=async()=>String(++calls);
  assert.equal(await q.process(order,send),'accepted');
  assert.equal(await q.process(order,send),'duplicate');
  assert.equal(await q.process(alt,send),'review-change');
  assert.equal(await q.process({...order,quantity:3},send),'review-change');
  assert.equal(await q.process({...order,spec:{...order.spec,edition:'new'}},send),'review-change');
  assert.equal(calls,1);
});

test('the same order can have two different personalized items',async t=>{
  const q=testQueue(t),more={...alt,line:'B',quantity:3};
  const calls=[];
  const send=async p=>{calls.push([p.ref,p.quantity]);return p.ref};
  await q.process(order,send);await q.process(more,send);
  assert.deepEqual(calls,[['demo.1001.A',1],['demo.1001.B',3]]);
  assert.equal(q.shipment(order,'demo.1001.B','wrong'),false);
  assert.equal(q.shipment(order,'demo.1001.A','shipment-1'),true);
  assert.equal(q.shipment(order,'demo.1001.A','shipment-1'),false);
  assert.equal(q.state(order).state,'shipped');
  assert.equal(q.state(more).state,'accepted');
});

test('a timed-out request stays reserved across a process restart', async()=>{
  const dir=mkdtempSync(join(tmpdir(),'print-proof-')),file=join(dir,'orders.sqlite');
  let q=queue(file), calls=0;
  try {
    assert.equal(await q.process(order,async()=>{calls++;throw new Error('transport timeout')}),'reconcile');
    q.close();q=queue(file);
    assert.equal(await q.process(order,async()=>{calls++;return 'unexpected'}),'reconcile');
    assert.equal(calls,1);
  } finally {q.close();unlinkSync(file);rmdirSync(dir)}
});

test('reject non-integer quantities and ambiguous order keys',async t=>{
  const q=testQueue(t);
  for(const patch of [{quantity:.2},{quantity:0},{line:'A.B'},{store:'not valid'},{order:''}])
    await assert.rejects(q.process({...order,...patch},async()=>'no'));
});

test('missing provider confirmation needs review',async t=>{
  const q=testQueue(t);
  assert.equal(await q.process(order,async()=>null),'reconcile');
  assert.equal(await q.process(order,async()=>'no'),'reconcile');
});
