const fs = require('node:fs');
const crypto = require('node:crypto');
const {formatDealMessage} = require('./swiggy-telegram-bot/src/notifier');
const {excluded} = require('./swiggy-telegram-bot/src/alertPolicy');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const day = 86400000;
const cents = n => Math.round(n*100);
const istDay = ms => Math.floor((ms + 330*60000) / day);
function key(d) {
  const identity = d.historyKey || d.skuId || d.productId || d.name;
  const pack = String(d.pack || '').toLowerCase().replace(/[×*]/g,'x').replace(/\s+/g,'');
  return crypto.createHash('sha256').update(JSON.stringify([String(identity),pack])).digest('hex');
}
async function send(text, request, pause) {
  for(let i=0;i<3;i++) {
    let result;
    try { result=await request(text); } catch { result={error_code:0}; }
    if(result?.ok && result.result?.message_id) return true;
    const code=Number(result?.error_code || 0);
    console.warn('[Telegram] No receipt, attempt',i+1,'status',code || 'network');
    if(i===2 || (code>0 && code<500 && code!==429 && code!==408)) break;
    // Space out the existing three attempts when Telegram is unreachable.
    const backoff=code===0 || code===408 || code>=500 ? [5,30] : [2,5];
    const seconds=Math.max(backoff[i],Number(result?.parameters?.retry_after || 0));
    if(!Number.isFinite(seconds) || seconds>60) break;
    console.log('[Telegram] Retrying unconfirmed message in',seconds,'seconds');
    await pause(seconds*1000);
  }
  return false;
}
async function deliver(deals,state,request,save,pause=sleep,now=Date.now()) {
  const grouped=new Map(), conflicts=new Set();
  let sent=0,failed=0,skipped=0;
  for(const d of deals) {
    if(excluded(d) || !(d.price>0) || !Number.isFinite(d.price)) continue;
    const id=key(d);
    const other=grouped.get(id);
    if(other && cents(other.price)!==cents(d.price)) conflicts.add(id);
    if(!other || (d.previous?.time || 0)>(other.previous?.time || 0)) grouped.set(id,d);
  }
  for(const [id,d] of grouped) {
    if(conflicts.has(id)){skipped++;continue;}
    const row=state[id] ||= {};
    // Migrate the last known receipt from the legacy per-worker cache.
    if(!row.sent && !row.failed && d.previous?.price>0) row.sent=d.previous;
    const prior=row.sent;
    const price=cents(d.price);
    // Within one IST day only a strictly better price can trigger another alert.
    if(prior && istDay(prior.time)===istDay(now) && price>=cents(prior.price)){
      skipped++;continue;
    }
    const cooldown=(d.cooldown || 3)*day;
    const high=d.history?.rebound;
    const returned=Boolean(prior && high && high.time>prior.time && high.time<now &&
      cents(high.price)>cents(prior.price) && price*100<=cents(high.price)*70);
    // A high observed before the last receipt cannot rearm a repeat.
    if(!returned && (d.requiresReturn ||
       (prior && (price===cents(prior.price) ||
       (now-prior.time<cooldown && price>cents(prior.price)))))){
      skipped++;continue;
    }
    if(sent+failed) await pause(1200);
    const ok=await send(formatDealMessage({...d,returned,prevPrice:prior?.price}),request,pause);
    if(ok) {
      row.sent={price:d.price,time:now};
      delete row.failed;
      sent++;
    } else {
      row.failed={price:d.price,time:now};
      failed++;
    }
    save(state);
  }
  save(state);
  return {sent,failed,skipped,conflicts:conflicts.size};
}
async function main(){
  const file='data/ledger/receipts.json';
  const state=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};
  const folder='data/observations/';
  const deals=[];
  for(const f of fs.readdirSync(folder).filter(n=>n.endsWith('.alerts.json')).sort()){
    for(const d of JSON.parse(fs.readFileSync(folder+f,'utf8'))){
      // Old lifestyle cache marked a failed send as delivered in the 12:05 IST run.
      if(f==='lifestyle.alerts.json' && d.previous?.time>=Date.parse('2026-12-18T06:35:00Z') &&
          d.previous.time<Date.parse('2026-12-18T06:41:00Z')) delete d.previous;
      deals.push(d);
    }
  }
  const {TELEGRAM_BOT_TOKEN:token,TELEGRAM_CHAT_ID:chat}=process.env;
  if(!token || !chat) throw Error('Missing Telegram configuration');
  const request=async text=>{
    const res=await fetch('https://api.telegram.org/bot'+token+'/sendMessage',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({chat_id:chat,text,parse_mode:'HTML',disable_web_page_preview:true}),
      signal:AbortSignal.timeout(15000)
    });
    const receipt=await res.json().catch(()=>({error_code:res.status}));
    if(receipt.ok && receipt.result?.message_id){
      await require('./members.cjs').broadcast({chat_id:chat,text,parse_mode:'HTML',disable_web_page_preview:true},token)
        .catch(()=>console.warn('::warning::Subscriber delivery unavailable'));
    }
    return receipt;
  };
  const result=await deliver(deals,state,request,data=>{
    fs.writeFileSync(file+'.tmp',JSON.stringify(data));
    fs.renameSync(file+'.tmp',file);
  });
  console.log('[Telegram] Delivery summary',result);
  if(result.failed) process.exitCode=1;
}
module.exports={deliver,key};
if(require.main===module) main().catch(()=>{console.error('Delivery failed; check receipts');process.exitCode=1});
