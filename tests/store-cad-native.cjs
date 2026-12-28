'use strict';
// Review-only integration fixture. Real Electron app, sandbox stays enabled.
// The only substituted native dialog returns a synthetic test destination.
const {app, BrowserWindow, dialog, nativeImage} = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'paker-cad-fixture-'));
const profile = path.join(root,'profile'), desktop = path.join(root,'desktop');
fs.mkdirSync(profile); fs.mkdirSync(desktop);
app.setPath('userData',profile); app.setPath('desktop',desktop);
const input = path.join(root,'fixture.dxf'), output = path.join(root,'fixture.png');
const dxf = [[0,'SECTION'],[2,'HEADER'],[9,'$INSUNITS'],[70,4],[0,'ENDSEC'],
 [0,'SECTION'],[2,'ENTITIES'],[0,'LINE'],[8,'Fixture'],[10,0],[20,0],[11,30],[21,40],
 [0,'ENDSEC'],[0,'EOF']].map(([a,b])=>a+'\n'+b).join('\n')+'\n';
fs.writeFileSync(input,dxf);
let saves=0;
dialog.showSaveDialog = async () => { saves++; return {canceled:false,filePath:output}; };
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,label) {
 for(let n=0;n<100;n++){try{const v=await fn();if(v)return v;}catch{} await delay(150);}
 throw Error('Timed out: '+label);
}
const watchdog=setTimeout(()=>{console.error('CAD fixture timeout');app.exit(1);},60000);
require('../desktop/main.js');
app.whenReady().then(async()=>{
 try {
  const win=await until(()=>BrowserWindow.getAllWindows()[0],'main window');
  const wc=win.webContents;
  const prefs=wc.getLastWebPreferences();
  assert.equal(prefs.sandbox,true);assert.equal(prefs.contextIsolation,true);assert.equal(prefs.nodeIntegration,false);
  const evalJs=code=>wc.executeJavaScript(code);
  await until(()=>evalJs("!!document.querySelector('#fIn') && !!window.paker"),'renderer');
  await evalJs("localStorage.setItem('paker-cad-lang',JSON.stringify('en'));location.reload();").catch(()=>{});
  await until(()=>evalJs("document.documentElement.lang==='en' && !!document.querySelector('#fIn')"),'English renderer');
  wc.debugger.attach('1.3');
  try {
   const doc=await wc.debugger.sendCommand('DOM.getDocument');
   const {nodeId}=await wc.debugger.sendCommand('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'#fIn'});
   assert.ok(nodeId);
   await wc.debugger.sendCommand('DOM.setFileInputFiles',{nodeId,files:[input]});
  } finally {wc.debugger.detach();}
  await until(()=>evalJs("document.querySelector('#empty').hidden && document.querySelector('#files').textContent.includes('fixture.dxf')"),'DXF imported');
  await delay(300);
  const box=await evalJs("(()=>{const r=document.querySelector('#cv').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};})()");
  assert.ok(box.w>100&&box.h>100);
  await evalJs("document.querySelector('#bFit').click();document.querySelector('#bMeas').click();");
  const s=Math.min((box.w-48)/30,(box.h-48)/40);
  const x=(box.w-30*s)/2, y=(box.h+40*s)/2;
  const click=(px,py)=>{const a=Math.round(box.x+px),b=Math.round(box.y+py);wc.sendInputEvent({type:'mouseDown',x:a,y:b,button:'left',clickCount:1});wc.sendInputEvent({type:'mouseUp',x:a,y:b,button:'left',clickCount:1});};
  win.focus();click(x,y);await delay(200);click(x+30*s,y-40*s);
  const measured=await until(async()=>{const t=await evalJs("document.querySelector('#hud').textContent");return /Distance 50 mm/.test(t)?t:null;},'50 mm measurement');
  await evalJs("document.querySelector('#bPng').click();");
  await until(()=>fs.existsSync(output)&&fs.statSync(output).size>100,'PNG saved through native IPC');
  const png=nativeImage.createFromPath(output);
  assert.equal(png.isEmpty(),false);assert.ok(png.getSize().width>100&&png.getSize().height>100);
  assert.equal(saves,1);
  assert.equal(fs.readFileSync(input,'utf8'),dxf);
  console.log('PASS_REAL_CAD_DXF_MEASURE_PNG '+measured+' '+JSON.stringify(png.getSize()));
  clearTimeout(watchdog);app.exit(0);
 }catch(e){clearTimeout(watchdog);console.error(e.stack||e);app.exit(1);}
});
