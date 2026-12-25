// Elapsed seconds in a short, fictional working day. The clock is simulated.
export function scenario() {
  const input=[];
  const event=(at,lead,type,extra={})=>input.push({event:'e'+input.length,location:'West',at,lead,type,...extra});
  const ok={callback:true,quoteFollowUp:true,evidence:'sample-form-v1',at:0};
  event(0,'A','web_lead',{consent:ok});
  event(1,'B','web_lead',{consent:{callback:false}});
  event(2,'C','web_lead',{consent:ok});
  event(3,'D','web_lead',{consent:{...ok,callback:false}});
  event(4,'C','opt_out');
  event(12,'A','callback_due');
  event(13,'A','callback_due',{event:'e5'});
  event(15,'B','callback_due');
  event(18,'C','callback_due');
  event(150,'A','quote_open',{quote:'work-1'});
  event(160,'D','quote_open',{quote:'work-2'});
  event(170,'A','reply');
  event(180,'A','follow_up_due',{quote:'work-1'});
  event(190,'D','follow_up_due',{quote:'work-2'});
  event(200,'D','booked');
  event(220,'D','follow_up_due',{quote:'work-2'});
  return input;
}
