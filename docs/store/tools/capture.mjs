import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const store = fileURLToPath(new URL('../', import.meta.url));
const scenes = JSON.parse(await readFile(new URL('scenes.json', import.meta.url)));
const icon = await readFile(path.resolve(store, '../../public/icon/128.png'));
const zip = path.resolve(process.argv[2] || '.output/lingotap-1.0.7-chrome.zip');
assert.equal(createHash('sha256').update(await readFile(zip)).digest('hex'),
  '6e9b9f452ce64bccff8552450accec5abe0aa30cea6901ef0525c52036ebd47c', 'Use the reviewed ZIP');
const temp = await mkdtemp(path.join(tmpdir(), 'lingotap-store-'));
const extension = path.join(temp, 'extension');
const sentence = 'A buffer absorbs short bursts of traffic.';
const examples = ['The buffer is full.', 'Foam acts as a buffer between the glass sheets.'];
const origin = 'https://model.example';
const article = `<!doctype html><html lang="en"><meta charset="utf-8"><style>
*{box-sizing:border-box}body{background:#20262c;color:#e4e4e2;margin:0;padding:28px 32px;font:19px/1.5 Georgia,serif}
small{font:600 13px system-ui;color:#aabbbc}h1{font-size:33px;line-height:1.15;margin:17px 0 12px}
p{margin:0}::selection{background:#47655e;color:#f1efe9}</style><small>Network engineering · Field notes</small>
<h1>Handling traffic spikes</h1><p>${sentence}</p></html>`;
const uri = buffer => 'data:image/png;base64,' + buffer.toString('base64');
const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const files = ['01-translate','02-context','03-pronunciation','04-vocabulary','05-model'];

async function findAX(cdp, predicate) {
  for (let i = 0; i < 60; i++) {
    const { nodes } = await cdp.send('Accessibility.getFullAXTree');
    const node = nodes.find(predicate);
    if (node) return node;
    await new Promise(resolve => setTimeout(resolve, 80));
  }
  throw Error('Expected product control did not appear');
}

async function clickAX(page, cdp, name) {
  const n = await findAX(cdp, n => n.role.value === 'button' && name(n.name?.value));
  const { model } = await cdp.send('DOM.getBoxModel', { backendNodeId: n.backendDOMNodeId });
  const q = model.border;
  await page.mouse.click((q[0]+q[4])/2, (q[1]+q[5])/2);
}

async function capture(scene, locale, articlePage, settings, worker, cdp) {
  const target = locale === 'en' ? 'zh-CN' : locale.replace('_','-');
  const ui = locale === 'zh_CN' ? 'zh' : locale.replace('_','-');
  const [translation, meaning, first, other, second] = scene.sample || scenes.zh_CN.sample;
  const senses = [{ meaning, examples:[{text:examples[0], translation:first}] },
    { meaning:other, examples:[{text:examples[1], translation:second}] }];
  // Only the provider boundary is simulated in this disposable worker. No network or credentials.
  await worker.evaluate(async ({ui,target,origin,translation,meaning,senses}) => {
    await chrome.storage.local.set({entries:[],config:{ui,target,provider:'custom',base:origin+'/v1',
      key:'',speechKey:'',model:'local-model',theme:'dark',speech:'system'}});
    const endpoint = origin + '/v1/chat/completions';
    chrome.permissions.contains = async ({origins}) => origins?.length===1 && origins[0]===origin+'/*';
    self.fetch = async (url, init) => {
      if(String(url)!==endpoint) throw Error('Unexpected fixture destination');
      const {messages}=JSON.parse(init.body);
      const data=messages[0].content.includes('"senses"') ? {senses} :
        {translation,sourceLanguage:'en',words:[{term:'buffer',ipa:'/ˈbʌfər/',meaning}]};
      return Response.json({choices:[{message:{content:JSON.stringify(data)}}]});
    };
  }, {ui,target,origin,translation,meaning,senses});
  await articlePage.goto('https://reading.example/notes');
  await articlePage.locator('p').click({clickCount:3});
  assert.equal((await articlePage.evaluate(()=>getSelection().toString())).trim(), sentence);
  await clickAX(articlePage, cdp, name => name?.includes(' → '));
  const waitText = value => findAX(cdp,n=>n.role.value==='StaticText' && n.name?.value===value);
  await waitText(translation);
  async function popupClip(includeArticle) {
    const n=await waitText(translation);
    const {object}=await cdp.send('DOM.resolveNode',{backendNodeId:n.backendDOMNodeId});
    const {result}=await cdp.send('Runtime.callFunctionOn',{objectId:object.objectId,returnByValue:true,
      functionDeclaration:`function(){const e=this.nodeType===1?this:this.parentElement;const r=e.closest('.box').getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}}`});
    const b=result.value;
    const clip = includeArticle ? {x:0,y:0,width:540,height:Math.ceil(b.y+b.height+22)} :
      {x:Math.floor(b.x)-2,y:Math.floor(b.y)-2,width:Math.ceil(b.width)+4,height:Math.ceil(b.height)+4};
    return articlePage.screenshot({clip});
  }
  const selection = await popupClip(true), audioPopup = await popupClip(false);
  const expand=await findAX(cdp,n=>n.role.value==='button' && n.properties?.some(p=>p.name==='expanded'&&p.value.value===false));
  await clickAX(articlePage,cdp,name=>name===expand.name.value);
  await waitText(second);
  const detail=await popupClip(false);
  // The save button has a localized accessible name and a literal plus glyph.
  const plus=await findAX(cdp,n=>n.role.value==='StaticText' && n.name?.value==='＋');
  const {model}=await cdp.send('DOM.getBoxModel',{backendNodeId:plus.backendDOMNodeId});
  await articlePage.mouse.click((model.border[0]+model.border[4])/2,(model.border[1]+model.border[5])/2);
  await settings.goto('about:blank');
  await settings.goto(worker.url().replace(/background\.js$/, 'options.html#book'));
  await settings.locator('#book article').waitFor();
  const book=await settings.locator('#book').screenshot();
  await settings.locator('#ns').click();
  assert.equal(await settings.locator('#ui').inputValue(),ui);
  const preferences=await settings.locator('fieldset').first().screenshot();
  const conn=settings.locator('fieldset').nth(1);
  const a=await conn.boundingBox(), b=await settings.locator('#baseRow').boundingBox();
  await settings.evaluate(()=>scrollTo(0,0));
  const connection=await settings.screenshot({clip:{x:a.x,y:a.y,width:a.width,height:b.y+b.height-a.y}});
  await settings.locator('#provider').selectOption('openai');
  const systemVoice=await settings.locator('fieldset').nth(2).screenshot();
  await settings.locator('#speech').selectOption('openai');
  const speech=await settings.locator('#speech').screenshot();
  return [[selection],[detail],[audioPopup,systemVoice,speech],[book],[preferences,connection]];
}

async function poster(page,locale,title,caption,images,file) {
  await page.setViewportSize({width:1280,height:800});
  await page.setContent(`<!doctype html><html lang="${locale.replace('_','-')}"><meta charset=utf-8><style>
  *{box-sizing:border-box}body{margin:0;background:#16181c;color:#e4e4e2;font:20px system-ui}
  main{height:800px;display:grid;grid-template-columns:440px minmax(0,1fr);grid-template-rows:minmax(0,1fr)}aside{padding:52px 24px 60px 52px;display:flex;flex-direction:column}
  .brand{display:flex;align-items:center;gap:12px;font:650 27px system-ui;letter-spacing:-1px}.brand img{width:43px}
  section{margin:auto 0}h1{font-size:57px;font-weight:630;letter-spacing:-.045em;line-height:1.1;text-wrap:balance;margin:0}
  :lang(ko) h1,:lang(ko) p{word-break:keep-all}
  :lang(ja) h1,:lang(zh) h1,:lang(ko) h1{line-height:1.25;letter-spacing:-.025em}
  p{font-size:23px;line-height:1.45;color:#a9bfc0;margin:26px 0 0}
  figure{min-width:0;min-height:0;margin:0;padding:45px 40px;display:flex;align-items:center;justify-content:center;background:#243034;border-left:1px solid #394648}
  .stack{width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px}
  .stack img{display:block;object-fit:contain;min-height:0;max-width:100%;width:auto;max-height:100%;border-radius:10px}
  </style><main><aside><div class="brand"><img src="${uri(icon)}">LingoTap</div><section><h1>${esc(title)}</h1>${caption?'<p>'+esc(caption)+'</p>':''}</section></aside>
  <figure><div class="stack">${images.map(buffer=>'<img src="'+uri(buffer)+'">').join('')}</div></figure></main></html>`);
  await page.evaluate(async()=>{await Promise.all([...document.images].map(i=>i.decode()));await document.fonts.ready;
    const imgs=[...document.querySelectorAll('.stack img')], stack=imgs[0].parentElement;
    const factor=Math.min(...imgs.map(i=>stack.clientWidth/i.naturalWidth),(stack.clientHeight-(imgs.length-1)*18)/imgs.reduce((n,i)=>n+i.naturalHeight,0));
    for(const i of imgs)i.style.width=i.naturalWidth*factor+'px';
    for(const el of document.querySelectorAll('h1,p,.stack img')){const r=el.getBoundingClientRect();if(r.bottom>800||r.right>1280||el.scrollWidth>el.clientWidth+1)throw Error('Clipped '+el.tagName+' '+JSON.stringify(r.toJSON()))}
  });
  await page.screenshot({path:file});
}

// Global tiles use the release icon and the same real reading capture as screenshot 01.
async function promoTiles(browser, reading) {
  const folder=path.join(store,'promotional');
  await mkdir(folder,{recursive:true});
  for(const [kind,width,height] of [['small',440,280],['marquee',1400,560]]){
    const small=kind==='small';
    const page=await browser.newPage({viewport:{width,height}});
    await page.setContent(`<!doctype html><html lang=en><meta charset=utf-8><style>
    *{box-sizing:border-box}body{margin:0;background:#16181c;color:#e4e4e2;font-family:system-ui}
    main{height:100vh;display:flex;align-items:center;justify-content:space-between}
    section{padding:${small?'28px':'58px'};flex:none}.brand{display:flex;align-items:center;gap:13px;font-weight:650;font-size:${small?23:38}px}
    .brand img{width:${small?42:62}px}h1{font-size:${small?46:78}px;line-height:1.04;letter-spacing:-.05em;margin:${small?24:42}px 0 0}
    em{font-family:Georgia,serif;font-weight:500;color:#a6c8c2}figure{width:54%;height:100vh;margin:0;background:#243034;display:grid;align-content:center;padding:44px}
    figure img{width:100%;border-radius:10px}</style><main><section><div class=brand><img src="${uri(icon)}">LingoTap</div>
    <h1>Learn English<br><em>as you browse.</em></h1></section>${small?'':'<figure><img src="'+uri(reading)+'"></figure>'}</main>`);
    await page.evaluate(async()=>{await Promise.all([...document.images].map(i=>i.decode()));await document.fonts.ready;});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await page.screenshot({path:path.join(folder,kind+'.png')});
    await page.close();
  }
}

let ctx;
try {
  await mkdir(extension);
  execFileSync('unzip',['-q',zip,'-d',extension]);
  ctx=await chromium.launchPersistentContext(path.join(temp,'profile'),{channel:'chromium',headless:true,
    viewport:{width:540,height:950},deviceScaleFactor:2,
    args:['--disable-extensions-except='+extension,'--load-extension='+extension]});
  const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker');
  const articlePage=await ctx.newPage(),settings=await ctx.newPage();
  await articlePage.route('https://reading.example/**',r=>r.fulfill({contentType:'text/html',body:article}));
  const cdp=await ctx.newCDPSession(articlePage);
  const compositor=await chromium.launch({channel:'chromium'});
  try {
    const page=await compositor.newPage();
    for(const [locale,scene] of Object.entries(scenes)){
      if(process.argv[3] && process.argv[3]!==locale)continue;
      const raw=await capture(scene,locale,articlePage,settings,worker,cdp);
      const folder=path.join(store,'screenshots',locale);await mkdir(folder,{recursive:true});
      for(const [i,title] of scene.titles.entries())await poster(page,locale,title,
        i===2?scene.voice:i===4?scene.models:'',raw[i],path.join(folder,files[i]+'.png'));
      if(locale==='en')await promoTiles(compositor,raw[0][0]);
      console.log(locale, '5 screenshots');
    }
  } finally { await compositor.close(); }
} finally {await ctx?.close();await rm(temp,{recursive:true,force:true});}
