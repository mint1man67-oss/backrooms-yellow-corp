const puppeteer=require('/downloads/testenv/node_modules/puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const OUT='/downloads/shots-v2/';
const ALLOW=new Set(['Yellow','Corp','PA','Q','E','V','F','G','R','T','M','W','A','S','D','MOUSE','SHIFT','TAB','ESC','ENTER','Tab','Esc','Shift','Ctrl','WASD','HR','MB','KB','FPS','EN','English','Instinct']);
(async()=>{
 const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars','--use-angle=swiftshader','--enable-unsafe-swiftshader'],
  defaultViewport:{width:390,height:844,deviceScaleFactor:2}});
 const p=await b.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://127.0.0.1:8124/?autostart=1&seed=999&level=1&lobby=1',{waitUntil:'domcontentloaded'});
 await p.waitForFunction('window.__ready===true',{timeout:80000});
 await p.evaluate(async()=>{ const { store } = await import('./js/save.js'); store.money=4150; store.owned={battery:2}; store.perms={carry:true};
   window.__game.setLanguage('ar'); });
 await sleep(400);
 const bad=[];
 const scan=async(tag)=>{ const txt=await p.evaluate(()=>document.body.innerText);
   const w=(txt.match(/[A-Za-z][A-Za-z'’+.]*/g)||[]).filter(x=>!ALLOW.has(x));
   if(w.length) bad.push({where:tag,words:[...new Set(w)]}); };
 // intercom on, then open shop
 await p.evaluate(()=>{ window.__game.showIntercom(); window.__game.renderLobbyPanel('shop'); window.__game.updateLobbyHeader(); });
 await sleep(500);
 const ic=await p.evaluate(()=>{const e=document.getElementById('intercom'); const r=e.getBoundingClientRect(); const cs=getComputedStyle(e);
   return {display:cs.display, hidden:e.classList.contains('hidden'), top:Math.round(r.top), bottom:Math.round(r.bottom), panelTop:Math.round(document.querySelector('.lobbyPanel').getBoundingClientRect().top)};});
 await p.screenshot({path:OUT+'AR8-shop-list.png'}); await scan('shop-list');
 await p.evaluate(()=>{ const c=[...document.querySelectorAll('#lobbyBody .shopCard')].find(x=>/مياه اللوز/.test(x.textContent)); c && c.click(); });
 await sleep(500); await p.screenshot({path:OUT+'AR9-shop-detail.png'}); await scan('shop-detail-almond');
 const nums=await p.evaluate(()=>[...document.querySelectorAll('#lobbyBody .nums div')].map(d=>d.innerText.replace(/\n/g,' = ')));
 // walk all items
 const n=await p.evaluate(()=>document.querySelectorAll('#lobbyBody .shopCard').length);
 for(let i=0;i<n;i++){
   await p.evaluate(()=>{const bb=document.querySelector('#lobbyBody .shopBack'); if(bb) bb.click();}); await sleep(60);
   const nm=await p.evaluate((i)=>{const c=[...document.querySelectorAll('#lobbyBody .shopCard')][i]; if(!c)return null; const t=c.innerText.split('\n')[0]; c.click(); return t;},i);
   await sleep(90); await scan('detail:'+nm);
 }
 await p.evaluate(()=>{const bb=document.querySelector('#lobbyBody .shopBack'); if(bb) bb.click();}); await sleep(150);
 await p.evaluate(()=>{ window.__game.renderLobbyPanel('cos'); }); await sleep(300); await scan('cosmetics');
 // help + settings + menu in arabic
 await p.evaluate(()=>window.__game.setState('menu')); await sleep(400); await scan('menu');
 await p.evaluate(()=>document.querySelector('#settingsBtn').click()); await sleep(400); await scan('settings');
 await p.evaluate(()=>document.querySelector('#settingsClose').click()); await sleep(250);
 await p.evaluate(()=>window.__game.openHelp()); await sleep(500);
 await p.screenshot({path:OUT+'C4-help-ar-1.png'}); await scan('help-1');
 for(let i=0;i<3;i++){ const nx=await p.$('#helpNext'); if(!nx)break; await nx.click(); await sleep(300); await scan('help-'+(i+2)); }
 await p.screenshot({path:OUT+'C5-help-ar-2.png'});
 await p.evaluate(()=>document.querySelector('#helpClose').click()); await sleep(250);
 console.log(JSON.stringify({ic,nums,items:n,bad,errs:errs.slice(0,3)}));
 await b.close();
})().catch(e=>{console.error('FATAL',e.message);process.exit(1)});
