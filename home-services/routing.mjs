// A finite, ordered replay of synthetic events. No phone or message APIs.
// Store the event log and outbox together transactionally in a live system.
export function route(events) {
  const seen=new Map(), state=new Map(), pending=new Set(), audit=[];
  const nonempty=s=>typeof s==='string' && !!s.trim();
  const terminal=new Set(['reply','booked','opt_out','accepted']);
  const permission=(e,scope)=>e.consent?.[scope]===true && nonempty(e.consent.evidence)
    && Number.isSafeInteger(e.consent.at) && e.consent.at>=0 && e.consent.at<=e.at;
  const key=(...k)=>JSON.stringify(k);
  let clock=-1;
  for(const e of events) {
    if(![e.event,e.lead,e.location,e.type].every(nonempty) || !Number.isSafeInteger(e.at) || e.at<clock)
      throw Error('Each event needs a location, lead, event ID, type and ordered processing time');
    clock=e.at;
    const eventKey=key(e.location,e.event), leadKey=key(e.location,e.lead);
    const log=(action,reason)=>audit.push({at:e.at,lead:e.lead,location:e.location,type:e.type,action,reason});
    const entry=state.get(leadKey) || {seenLead:false,stop:null,phone:false,quote:false,booked:false};
    state.set(leadKey,entry);
    const prior=seen.get(eventKey);
    if(prior) {
      if(prior!==key(e.lead,e.type)) throw Error('Conflicting event identity');
      log('hold','Event already received'); continue;
    }
    seen.set(eventKey,key(e.lead,e.type));
    if(terminal.has(e.type)) {
      if(e.type==='booked') entry.booked=true;
      if(!entry.stop || e.type==='opt_out') entry.stop=e.type;
      entry.phone=false;entry.quote=false;
      log('stop',({booked:'Booking confirmed',reply:'Customer replied',opt_out:'Opt-out recorded',accepted:'Quote accepted'})[e.type]);
      continue;
    }
    if(entry.stop) {
      const reason={booked:'Booking already confirmed',reply:'Customer already replied',opt_out:'Customer opted out',accepted:'Quote already accepted'};
      log('hold',reason[entry.stop]);continue;
    }
    if(e.type==='web_lead') {
      if(entry.seenLead) {log('hold','Lead already received');continue}
      entry.seenLead=true;
      entry.start=e.at;
      entry.phone=permission(e,'callback');
      entry.quote=permission(e,'quoteFollowUp');
      // Synthetic delivery attempts are separate events so consent can be
      // rechecked just before dispatch. Only the intent is recorded here.
      log('review',entry.phone?'Callback permission documented':'No documented callback permission');
      continue;
    }
    if(!entry.seenLead) {log('hold','Unknown lead');continue}
    if(e.type==='callback_due') {
      if(!entry.phone) {log('hold','Callback permission missing');continue}
      if(e.at-entry.start>=60) {log('hold','Missed one-minute window');continue}
      const callback=key(e.location,e.lead,'callback');
      if(pending.has(callback)) {log('hold','Callback already queued');continue}
      pending.add(callback);
      log('callback','Eligible at +'+(e.at-entry.start)+'s');continue;
    }
    if(e.type==='quote_open') {
      if(!nonempty(e.quote)) {log('hold','Missing quote ID');continue}
      entry.open=e.quote;
      log('review','Open estimate recorded');continue;
    }
    if(e.type==='follow_up_due') {
      if(!entry.quote) {log('hold','Follow-up permission missing');continue}
      if(!nonempty(e.quote)||entry.open!==e.quote) {log('hold','No matching open estimate');continue}
      const msg=key(e.location,e.lead,e.quote,'follow_up');
      if(pending.has(msg)) {log('hold','Follow-up already queued');continue}
      pending.add(msg);
      log('follow_up','Open estimate with permission'); continue;
    }
    log('hold','Unsupported event type');
  }
  const count=a=>audit.filter(line=>line.action===a).length;
  return {
    audit,
    totals:{events:events.length,leads:[...state.values()].filter(v=>v.seenLead).length,
      callbacks:count('callback'),followUps:count('follow_up'),held:count('hold'),
      bookings:[...state.values()].filter(v=>v.seenLead&&v.booked).length}
  };
}
