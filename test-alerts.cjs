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
