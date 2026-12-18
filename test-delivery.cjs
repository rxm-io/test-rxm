const assert = require('node:assert/strict');
const {deliver,key}=require('./delivery.cjs');
const {formatDealMessage}=require('./swiggy-telegram-bot/src/notifier');
const a={historyKey:'S1',skuId:'S1',pack:'500 g x 3',name:'Tawa',price:50,discount:90,mrp:500,history:{low:50,usual:50,days:7}};
const b={...a,name:'Pan',historyKey:'S2'};
const ok={ok:true,result:{message_id:1}};
const noop=()=>{};
async function test(){
  assert.equal((formatDealMessage(a).match(/₹50(?!\d)/g)||[]).length,1);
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
