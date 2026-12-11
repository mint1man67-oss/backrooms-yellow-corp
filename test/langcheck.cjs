const puppeteer=require('/downloads/testenv/node_modules/puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// Run against a local server: node test/langcheck.cjs   (BASE overrides the URL)
const BASE=process.env.BASE||'http://127.0.0.1:8124/';
// A Latin word on an Arabic screen is a miss unless it is one of these:
// the brand, a key name, or the language-toggle label.
const ALLOW=/^(Yellow|Corp|PA|Q|E|V|F|W|A|S|D|MOUSE|SHIFT|TAB|ESC|ENTER|Tab|Esc|Shift|Ctrl|WASD|EN|English|HR|MB|KB|FPS|Instinct)$/;
(async()=>{
 const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars','--use-angle=swiftshader','--enable-unsafe-swiftshader'],
  defaultViewport:{width:390,height:844,deviceScaleFactor:2}});
 const p=await b.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto(BASE+'?autostart=1&seed=999&level=1&lobby=1',{waitUntil:'domcontentloaded'});
 await p.waitForFunction('window.__ready===true',{timeout:80000});
 await p.evaluate(async()=>{ const { store } = await import('./js/save.js'); store.money=4150; store.owned={battery:2}; store.perms={carry:true};
   window.__game.setLanguage('ar'); });
 const bad=[];
 const scan=async(tag)=>{
   const txt=await p.evaluate(()=>document.getElementById('lobbyBody').innerText);
   const words=(txt.match(/[A-Za-z][A-Za-z'’+.]*/g)||[]).map(w=>w.replace(/[.]+$/,'')).filter(w=>!ALLOW.test(w));
   if(words.length) bad.push({where:tag,words:[...new Set(words)]});
 };
 
 await p.evaluate(()=>{ window.__game.renderLobbyPanel('shop'); });
 await sleep(400); await scan('shop-list');
 const n=await p.evaluate(()=>document.querySelectorAll('#lobbyBody .shopCard').length);
 for(let i=0;i<n;i++){
   const name=await p.evaluate((i)=>{const c=[...document.querySelectorAll('#lobbyBody .shopCard')][i]; if(!c) return null; const nm=c.innerText; c.click(); return nm.split('\n')[0];},i);
   await sleep(120); await scan('shop-detail:'+name);
   await p.evaluate(()=>{const b=document.querySelector('#lobbyBody .shopBack'); if(b) b.click();}); await sleep(80);
 }
 // cosmetics tab
 await p.evaluate(()=>{ window.__game.renderLobbyPanel('cos'); });
 await sleep(400); await scan('cosmetics');
 console.log(JSON.stringify({items:n,bad,errs:errs.slice(0,3)}));
 await b.close();
})().catch(e=>{console.error('FATAL',e.message);process.exit(1)});
