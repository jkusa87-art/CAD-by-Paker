'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
(async () => {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'paker-folder-review-'));
  const desktop=path.join(root,'desktop'), chosen=path.join(root,'selected');
  fs.mkdirSync(desktop); fs.mkdirSync(chosen);
  const counters={dialog:0,open:0,fallback:0};
  let handler;
  const frame={url:'file:///fixture/index.html'}, contents={mainFrame:frame};
  const event={sender:contents,senderFrame:frame};
  const allowed=e=>!!e && e.sender===contents && e.senderFrame===frame && e.senderFrame.url==='file:///fixture/index.html';
  const electron={
    app:{getPath:k=>k==='desktop'?desktop:path.join(root,'userData'),getLocale:()=> 'en'},
    ipcMain:{handle:(name,fn)=>{assert.equal(name,'paker-folder');handler=fn;}},
    dialog:{showOpenDialog:async()=>{counters.dialog++;return {canceled:false,filePaths:[chosen]};}},
    shell:{openPath:async()=>{counters.open++;return '';},showItemInFolder:()=>{counters.fallback++;}},
    BrowserWindow:{fromWebContents:()=>({})}
  };
  const ctx={module:{exports:{}},require:n=>n==='electron'?electron:require(n)};
  try {
    vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../desktop/paker-folder.js'),'utf8'),ctx);
    const make=ctx.module.exports;
    make('Test','Test',null,allowed);
    for(const bad of [null,{}, {sender:contents,senderFrame:null},{sender:{},senderFrame:frame},{sender:contents,senderFrame:{url:frame.url}},{sender:contents,senderFrame:{url:'https://example.invalid/'}}]) {
      for(const act of ['state','pick','reset','open']) assert.equal(await handler(bad,act),null);
    }
    assert.deepEqual(counters,{dialog:0,open:0,fallback:0});
    assert.equal(fs.existsSync(path.join(root,'userData')),false);
    assert.equal((await handler(event,'state')).dir,path.join(desktop,'Paker','Test'));
    assert.equal((await handler(event,'pick')).dir,chosen);
    assert.equal(counters.dialog,1);
    await handler(event,'open'); assert.equal(counters.open,1);
    assert.equal((await handler(event,'reset')).dir,path.join(desktop,'Paker','Test'));
    make('Test','Test',null,undefined);
    assert.equal(await handler(event,'pick'),null);
    assert.equal(counters.dialog,1);
    make('Test','Test',null,()=>{throw Error('fixture');});
    assert.equal(await handler(event,'open'),null);
    assert.equal(counters.open,1);
    console.log('PASS_FOLDER_AUTHORITY: denied sender no side effects; allowed state/pick/open/reset; missing/throwing guard fail closed');
  } finally { fs.rmSync(root,{recursive:true,force:true}); }
})().catch(e=>{console.error(e);process.exitCode=1;});
