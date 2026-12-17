const fs = require('node:fs');
const time = Date.now();
const midnight = Math.floor((time/1000 + 19800)/86400)*86400-19800;
const start = midnight-86400;
const day = new Date((start+19800)*1000).toISOString().slice(0,10);
let count=0, observations=0, down=0, up=0, flat=0;
for(const line of fs.readFileSync('data/ledger/prices.jsonl','utf8').trim().split('\n')){
  const samples=JSON.parse(line)[3].filter(([t])=>t>=start && t<midnight).sort((a,b)=>a[0]-b[0]);
  if (!samples.length) continue;
  count++;
  observations+=samples.length;
  if(samples.length<2) continue;
  const delta=samples.at(-1)[1]-samples[0][1];
  if(delta<0) down++;
  else if(delta>0) up++;
  else flat++;
}
if(!count) {
  console.log('No observations yesterday. Nothing to publish.');
  process.exit(0);
}
const file='daily-prices.csv';
const old=fs.existsSync(file)?fs.readFileSync(file,'utf8'):'date_ist,unique_variants,observations,lower,higher,unchanged,single_sample\n';
const rows=old.trimEnd().split('\n').filter(x=>!x.startsWith(day+','));
rows.push([day,count,observations,down,up,flat,count-down-up-flat].join(','));
fs.writeFileSync(file,rows.join('\n')+'\n');
console.log('Daily summary',rows.at(-1));
