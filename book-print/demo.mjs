import { mkdir, writeFile } from 'node:fs/promises';
import { queue } from './print.mjs';
import { sample } from './example.mjs';
const run = queue();
const order = await sample();
await mkdir('out',{recursive:true});
let printRequests = 0;
async function printer({cover, interior}) {
  printRequests++;
  await writeFile('out/cover.pdf', cover);
  await writeFile('out/interior.pdf', interior);
  return 'mock-001';
}
const events = [];
const record = (step,outcome) => events.push({step,outcome});
try {
  record('Pages received',order.files.pages.map(p=>p.number).join(', '));
  record('Unpaid order', await run.process({...order, payment:'pending'},printer));
  record('Paid order', await run.process(order,printer));
  record('Payment replay', await run.process({...order, eventId:'002'},printer));
  record('Edited quantity', await run.process({...order,quantity:2},printer));
  record('Shipment accepted', run.shipment(order,'mock-001','SAMPLE-TRACKING'));
  record('Duplicate shipment accepted', run.shipment(order,'mock-001','SAMPLE-TRACKING'));
  record('Total print requests', printRequests);
  const uncertain={...order,line:'B'};
  let attempts=0;
  const timeout=async()=>{attempts++;throw new Error('Lost response')};
  record('Printer timeout on a second item', await run.process(uncertain,timeout));
  record('Retry after timeout', await run.process(uncertain,timeout));
  record('Attempts on second item',attempts);
  console.table(events);
  await writeFile('out/receipt.json',JSON.stringify({mode:'offline simulation',events},null,2)+'\n');
} finally {run.close()}
