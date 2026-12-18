const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'coverage-test-'));
const src=path.join(dir,'bot/src'),ledger=path.join(dir,'data/ledger'),obs=path.join(dir,'data/observations');
for(const p of [src,ledger,obs]) fs.mkdirSync(p,{recursive:true});
for(const n of ['coverage.js','history.js']) fs.copyFileSync('swiggy-telegram-bot/src/'+n,path.join(src,n));
const c=require(path.join(src,'coverage'));
const write=(name,obj)=>fs.writeFileSync(path.join(ledger,name),obj);
write('tracking.jsonl','["a","A",1,0]\n["b","B",2,0]\n["c","C",3,0]\n');
write('priority.txt','c');
assert.deepEqual(c.plan('fresh',5000).targets.map(x=>x.target),['c','a']);
assert.deepEqual(c.plan('grocery',5000).targets.map(x=>x.target),['b']);
write('priority.txt','c\nb\n');
assert.deepEqual(c.plan('fresh',5000).targets.map(x=>x.target),['b','c']);
assert.deepEqual(c.plan('grocery',5000).targets.map(x=>x.target),['a']);
write('prices.jsonl','["a",1,10,[]]\n["b",2,11,[]]\n["c",3,12,[]]\n');
c.status('fresh',{partial:true,attempted:['c','a'],time:5000,limits:1,until:6000});
fs.writeFileSync(path.join(obs,'fresh.json'),'[["c",5000,9,"C"],["c",5000,9,"C"]]');
require('node:child_process').execFileSync(process.execPath,[path.join(src,'history.js'),obs]);
const summary=JSON.parse(fs.readFileSync(path.join(ledger,'coverage.json')));
assert.equal(summary.percent,33.33);
assert.equal(summary.recovered,1);
assert.equal(summary.partial,9);
assert.equal(c.plan('fresh',5100).until,6000);
assert.deepEqual(c.plan('fresh',5100).targets.map(x=>x.target),['b']);
assert.match(fs.readFileSync(path.join(ledger,'missing.tsv'),'utf8'),/a\t1970/);
console.log('Coverage tests passed');

// Exercise the actual browser batch with synthetic responses, without network access.
const vm=require('node:vm');
const code=fs.readFileSync(path.join(__dirname,'swiggy-telegram-bot/src/swiggyApi.js'),'utf8');
const body=code.slice(code.indexOf("if (m === 'aisles') {"),code.indexOf("if (m === 'keywords') {",code.indexOf("if (m === 'aisles') {")));
async function simulate(sequence,after){
  const calls=[],wait=[];
  const r=await vm.runInNewContext('(async()=>{'+body+'})()',{
    m:'aisles',window:{},baseOrigin:'',sid:'',pid:'',secid:'',makeHeaders:()=>({}),
    AbortSignal:{timeout:()=>null},pSleep:async ms=>wait.push(ms),
    opt:{subcategories:[1,2,3,4].map(id=>({id})),searchKeywords:['normal'],targets:[{query:'optional',target:'T'}]},
    fetch:async (url,args)=>{
      const b=JSON.parse(args.body);
      calls.push(b.query||b.filterId);
      return {status:sequence.shift()||200,headers:{get:()=>after},json:async()=>({data:{}})};
    }
  });
  return {calls,wait,stats:r.stats};
}
(async()=>{
  const normal=await simulate([]);
  assert.deepEqual(normal.calls,[1,2,3,4,'normal','optional']);
  const throttled=await simulate([429,429,429,200],'5');
  assert.equal(throttled.stats.pages,5);
  assert.equal(throttled.stats.limits,3);
  assert(!throttled.calls.includes('optional'));
  assert(throttled.wait.filter(n=>n===5000).length>=3);
  const stop=await simulate([429],'90');
  assert.equal(stop.calls.length,1);
  assert(stop.stats.partial);
  assert.equal((await simulate([403])).calls.length,1);
  console.log('Scan order and backoff tests passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
