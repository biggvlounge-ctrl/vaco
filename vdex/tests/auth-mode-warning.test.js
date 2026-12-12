'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const {spawn}=require('node:child_process');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');

function startServer(extraEnv){
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'vdex-auth-warning-test-'));
 const port=Number(52000+Math.floor(Math.random()*8000));
 const env={...process.env,PORT:String(port),VDEX_DB_PATH:path.join(temp,'db.json')};
 delete env.VDEX_AUTH_MODE;
 Object.assign(env,extraEnv);
 const child=spawn(process.execPath,['backend/server.js'],{cwd:path.join(__dirname,'..'),env,stdio:['ignore','pipe','pipe']});
 let stdout='';let stderr='';
 child.stdout.on('data',(d)=>{stdout+=d.toString()});
 child.stderr.on('data',(d)=>{stderr+=d.toString()});
 const ready=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(new Error('vdex did not start within 10s')),10000);
  child.stdout.on('data',(d)=>{if(d.toString().includes('running at'))return void(clearTimeout(timer),resolve())});
  child.on('exit',(code)=>{clearTimeout(timer);reject(new Error(`vdex exited before starting (code ${code})`))});
 });
 return {child,ready,logs:()=>({stdout,stderr}),cleanup:()=>fs.rmSync(temp,{recursive:true,force:true})};
}

test('warns loudly at boot when VDEX_AUTH_MODE is not "required"',async t=>{
 const {child,ready,logs,cleanup}=startServer({});
 t.after(()=>{child.kill();cleanup()});
 await ready;
 await new Promise((resolve)=>setTimeout(resolve,200));
 const {stderr}=logs();
 assert.match(
  stderr,
  /VDEX_AUTH_MODE is not "required" -- running in local-demo mode/,
  `expected the local-demo-mode warning on stderr, got: ${stderr||'(empty)'}`,
 );
});

test('does not warn when VDEX_AUTH_MODE=required is set', async t=>{
 const {child,ready,logs,cleanup}=startServer({VDEX_AUTH_MODE:'required',VDEX_JWT_SECRET:'auth-mode-warning-test-secret-32-bytes!!'});
 t.after(()=>{child.kill();cleanup()});
 await ready;
 await new Promise((resolve)=>setTimeout(resolve,200));
 const {stderr}=logs();
 assert.doesNotMatch(
  stderr,
  /running in local-demo mode/,
  'should not warn about local-demo mode when VDEX_AUTH_MODE=required was actually set',
 );
});
