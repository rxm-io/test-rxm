const assert = require('node:assert/strict');
const {deliver,key}=require('./delivery.cjs');
const {formatDealMessage}=require('./swiggy-telegram-bot/src/notifier');
const a={historyKey:'S1',skuId:'S1',pack:'500 g x 3',name:'Tawa',price:50,discount:90,mrp:500,history:{low:50,usual:50,days:7}};
const b={...a,name:'Pan',historyKey:'S2'};
const ok={ok:true,result:{message_id:1}};
const noop=()=>{};
async function test(){
  assert.match(formatDealMessage(a),/Matched previous low ₹50/);
  const {compare}=require('./swiggy-telegram-bot/src/history');
  const {qualifies}=require('./swiggy-telegram-bot/src/alertPolicy');
  async function scenario(prices, expected) {
    const samples=[], receipts={}, actual=[];
    for(const [i,price] of prices.entries()){
      const time=1800000000+i*1800;
      const history=compare({samples,first:time-86400,low:Math.min(110,...samples.map(r=>r[1]))},110,time,price);
      const item={...a,historyKey:'paneer',name:'Noice paneer',pack:'200 g',price,mrp:110,
        discount:Math.round(100*(1-price/110)),history};
      item.requiresReturn=!qualifies(item,60);
      if(qualifies(item,60,true)) await deliver([item,item],receipts,text=>{
        actual.push(price);
        if(price===history.low) assert.match(text,/Matched previous low/);
        return ok;
      },noop,noop,time*1000);
      samples.push([time,price]);
    }
    assert.deepEqual(actual,expected);
  }
  await scenario([110,110,110,50,50,50,110,110,40,40,40,110,40,40],[50,40]);
  await scenario([110,110,110,40,40,40,40,41,40,110,40,40],[40]);
  await scenario([110,110,110,50,40,40,40],[50,40]);
  await scenario([110,110,110,40,40,40,40,40,40],[40]);
  await scenario([110,110,110,50,110,40,110,50],[50,40]);
  const midnight=Date.parse('2026-12-19T00:00:00+05:30');
  const previous={time:midnight-3600000,price:50};
  const back={...a,previous,history:{...a.history,rebound:{time:midnight-600000,price:110}}};
  const ledger={};
  assert.equal((await deliver([back],ledger,()=>ok,noop,noop,midnight-1)).skipped,1);
  assert.equal((await deliver([back],JSON.parse(JSON.stringify(ledger)),()=>ok,noop,noop,midnight)).sent,1);
  assert.equal((await deliver([a],ledger,()=>ok,noop,noop,midnight)).skipped,1);
  assert.notEqual(key(a),key({...a,pack:'500 g'}));
  assert.equal(key(a),key({...a,pack:'500g × 3'}));
  const state={};
  let calls=0;
  const result=await deliver([a,b,a],state,async text=>{
    calls++;
    if(text.includes('Pan'))throw Error('network');
    return ok;
  },noop,noop);
  assert.equal(calls,4);
  assert.equal(result.failed,1);
  assert(!state[key(b)].sent);
  assert.equal(state[key(a)].sent.price,50);
  const retry=await deliver([a,b],state,async text=>{
    assert.match(text,/Pan/);return ok;
  },noop,noop);
  assert.equal(retry.sent,1);
  assert.equal((await deliver([a,b],state,noop,noop,noop,Date.now()+8*86400000)).skipped,2);
  assert.equal((await deliver([{...a,price:45}],state,()=>ok,noop,noop)).sent,1);
  assert.equal((await deliver([a,{...a,price:30}],{},noop,noop,noop)).conflicts,1);
  assert.equal((await deliver([{...a,previous:{price:50,time:Date.now()}}],{},noop,noop,noop)).skipped,1);
  let attempts=0;
  assert.equal((await deliver([a],{},()=>++attempts===1?{error_code:429,parameters:{retry_after:3}}:ok,noop,noop)).sent,1);
  assert.equal(attempts,2);
  const waits=[];
  let tries=0;
  const recovered=await deliver([a],{},async()=>{
    if(++tries===1) throw Error('offline');
    return tries===2?{error_code:503}:ok;
  },noop,ms=>waits.push(ms));
  assert.deepEqual(waits,[5000,30000]);
  assert.equal(recovered.sent,1);
  assert.equal(tries,3);
  assert.equal((await deliver([a],{},()=>({error_code:403}),noop,()=>assert.fail())).failed,1);
  console.log('Delivery tests passed');
}
test().catch(e=>{console.error(e);process.exitCode=1});
const tracker = require('./swiggy-telegram-bot/src/dealTracker');
const store=require('node:fs');
process.env.COLLECT_ALERTS='1';
const sample={name:'Test rice',price:40,mrp:200,discount:80,skuId:'test',historyKey:'test',pack:'500 g'};
const queued=tracker.findAlertWorthyDeals([sample,{...sample,skuId:'test3',historyKey:'test3',pack:'500 g x 3'}],60,'dryrun');
assert.equal(queued.length,2);
assert.equal(JSON.parse(store.readFileSync(__dirname+'/data/observations/dryrun.alerts.json')).length,2);
assert.equal(store.existsSync(__dirname+'/swiggy-telegram-bot/data/deals_cache_dryrun.json'),false);
