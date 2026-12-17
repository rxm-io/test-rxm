const fs=require('node:fs'), crypto=require('node:crypto'),path=require('node:path');
const key=Buffer.from(process.env.STATE_KEY,'hex');
const [mode,...dirs]=process.argv.slice(2);
if (!['seal','open'].includes(mode) || key.length!==32) throw Error('Invalid key or operation');
for (const dir of dirs) {
  if (!fs.existsSync(dir)) continue;
  for (const file of fs.readdirSync(dir,{recursive:true,withFileTypes:true})) {
    if(!file.isFile()) continue;
    const name=path.join(file.parentPath || file.path,file.name);
    const bytes=fs.readFileSync(name);
    if(mode==='seal') {
      const iv=crypto.randomBytes(12);
      const cipher=crypto.createCipheriv('aes-256-gcm',key,iv);
      const body=Buffer.concat([cipher.update(bytes),cipher.final()]);
      fs.writeFileSync(name+'.enc',Buffer.concat([iv,cipher.getAuthTag(),body]));
    } else {
      if(!name.endsWith('.enc')) throw Error('Unexpected plaintext');
      const cipher=crypto.createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12));
      cipher.setAuthTag(bytes.subarray(12,28));
      fs.writeFileSync(name.slice(0,-4),Buffer.concat([cipher.update(bytes.subarray(28)),cipher.final()]));
    }
    fs.unlinkSync(name);
  }
}
