const assert = require('node:assert/strict');
const { excluded, qualifies } = require('./swiggy-telegram-bot/src/alertPolicy');
const {sendDealAlert} = require('./swiggy-telegram-bot/src/notifier');
const deal = {price: 60, discount: 40, history: {usual:100}};
for (const name of ['Christmas topi','X-Mas Tree','Santa cap','Secret Santa','ChristmasLights','🎄', 'क्रिसमस टोपी','সান্টা Christmas','Reindeer ornament','Jingle Bells','Xmas stockings']) {
  assert(excluded({name}), name);
  assert(!qualifies({...deal,name,discount:99},10));
}
assert(excluded({name:'Hat',originalSubCategory:'Christmas party'}));
for (const name of ['Milk','Pasta','Masala Tea','Cashew','Shampoo','Red cap']) assert(!excluded({name}),name);
assert(qualifies(deal,80));
assert(!qualifies({...deal,price:100,discount:90},60));
assert(qualifies({...deal,history:null,discount:75},70));
assert(!qualifies({...deal,history:null,discount:45},70));
let calls = 0;
sendDealAlert({sendMessage(){calls++;}}, 1, {name:'Santa Claus costume'}).then(()=>assert.equal(calls,0));
console.log('Alert tests passed');

const runner = require('node:fs').readFileSync(require('node:path').join(__dirname,'swiggy-telegram-bot/src/cron-runner.js'),'utf8');
const windowCode = runner.slice(runner.indexOf('const minuteOfDay ='),runner.lastIndexOf('const isGitHubScheduled ='));
const within = require('node:vm').runInNewContext('(istHours,istMinutes)=>{'+windowCode+'return isWithinHours;}');
for(let m=0;m<1440;m++){
  const h=Math.floor(m/60), min=m%60;
  assert.equal(within(h,min),h===0 || (h===1 && min<=15) || h>9 || (h===9 && min>=1), 'IST minute '+m);
}
console.log('All 1440 IST schedule minutes passed');

