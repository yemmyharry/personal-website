import assert from 'node:assert/strict';
import {readFile,readdir,stat} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import vm from 'node:vm';
import {roles,projects} from '../content/portfolio.mjs';
const root=resolve(import.meta.dirname,'..');
const pages=[];
async function walk(dir){for(const e of await readdir(dir,{withFileTypes:true})){if(e.name.startsWith('.')||['assets','docs','node_modules'].includes(e.name))continue;const p=resolve(dir,e.name);if(e.isDirectory())await walk(p);else if(e.name.endsWith('.html')&&!e.name.startsWith('google'))pages.push(p);}}
await walk(root);
let links=0;
for(const path of pages){const html=await readFile(path,'utf8');assert.equal((html.match(/<h1[ >]/g)||[]).length,1,`${path}: one h1`);const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length,`${path}: unique ids`);assert.match(html,/<link rel="canonical"/);for(const m of html.matchAll(/(?:href|src)="([^\"]+)"/g)){const u=m[1].replaceAll('&amp;','&');if(/^(https?:|data:|mailto:)/.test(u))continue;const [part,hash]=u.split('#');const clean=part.split('?')[0];let target=clean?resolve(clean.startsWith('/')?root:dirname(path),clean.replace(/^\//,'')):path;try{if((await stat(target)).isDirectory())target=resolve(target,'index.html');await stat(target);}catch{assert.fail(`${path}: missing link ${u}`);}if(hash){const linked=await readFile(target,'utf8');assert.ok(linked.includes(`id="${hash}"`),`${path}: missing fragment ${u}`);}links++;}}
for(const [r,config] of Object.entries(roles)){const html=await readFile(resolve(root,'.'+config.path,'index.html'),'utf8');for(const id of config.projects)assert.ok(html.includes(`${config.path}work/${id}/`));if(r!=='all'){assert.ok(html.includes('Full portfolio'));assert.ok(!html.includes('class="perspectives'));assert.ok(!html.includes('href="/work/'));}if(r==='frontend'){assert.ok(html.includes('data-ui-state'));assert.ok(!html.includes('id="opensource"'));}if(r==='backend'){assert.ok(!html.includes('id="opensource"'));assert.ok(!html.includes('id="writing"'));assert.ok(html.includes('Performanta'));assert.ok(html.includes('Secured Space'));}}
assert.equal(roles.fullstack,undefined);
assert.equal(projects.celltek,undefined);
assert.equal(projects.pressplay,undefined);
assert.deepEqual(roles.frontend.projects,['clooza','performanta','ipile']);
for(const path of pages){
 const html=await readFile(path,'utf8');
 assert.ok(!/Lagos|BASED IN LAGOS|a software engineer in Lagos/i.test(html),`${path}: no personal location`);
 assert.ok(!html.includes('Celltek Clinic')&&!html.includes('Press Play'),`${path}: only curated projects`);
 assert.ok(!html.includes('fonts.googleapis.com')&&!html.includes('fonts.gstatic.com'),`${path}: self-hosted fonts only`);
 if(html.includes('id="contact-form"'))assert.ok(html.includes('name="_gotcha"'),`${path}: contact honeypot`);
 const artCount=(html.match(/class="project-art /g)||[]).length;
 assert.equal((html.match(/class="art-notes"/g)||[]).length,artCount,`${path}: captions use flow layout`);
}
for(const r of ['frontend','backend','bitcoin']){
 const home=await readFile(resolve(root,r,'index.html'),'utf8');
 assert.ok(home.includes(`og-${r}.png`),`${r}: specialty OG image`);
 const res=await readFile(resolve(root,r,'resume/index.html'),'utf8');
 assert.ok(res.includes('name="robots" content="noindex"'),`${r}/resume: noindex`);
 for(const id of roles[r].projects){
  const cs=await readFile(resolve(root,r,'work',id,'index.html'),'utf8');
  assert.ok(cs.includes(`rel="canonical" href="https://yemmyharry.is-a.dev/work/${id}/"`),`${r}/work/${id}: canonical to primary`);
 }
}
const sitemap=await readFile(resolve(root,'sitemap.xml'),'utf8');
assert.ok(sitemap.includes('<lastmod>'),'sitemap includes lastmod');
assert.ok(!sitemap.includes('/frontend/resume/'),'sitemap excludes role resumes');
assert.ok(!sitemap.includes('/frontend/work/'),'sitemap excludes role-scoped case studies');

await assert.rejects(stat(resolve(root,'fullstack/index.html')));
const payContext={window:{}};vm.runInNewContext(await readFile(resolve(root,'payment-lab.js'),'utf8'),payContext);const lab=payContext.window.PaymentLab;let state={...lab.initial(),id:'p1',status:'pending'};let result=lab.reduce(state,{version:2,status:'succeeded'});assert.equal(result.recorded,true);state=result.state;result=lab.reduce(state,{version:1,status:'pending'});assert.equal(result.outcome,'stale');assert.equal(result.state.status,'succeeded');assert.equal(lab.reduce(state,{version:3,status:'succeeded'}).recorded,false);assert.equal(lab.reduce(state,{version:4,status:'failed'}).outcome,'rejected');state={...lab.initial(),id:'p2',status:'pending'};state=lab.reduce(state,{version:1,status:'failed'}).state;assert.equal(lab.reduce(state,{version:2,status:'succeeded'}).recorded,true);
const analytics=await readFile(resolve(root,'analytics.js'),'utf8');
function environment(config={}){const storage=new Map(),scripts=[],events=[];const sandbox={Event,window:{dispatchEvent:()=>{},PORTFOLIO_ANALYTICS:config,umami:{track:(...args)=>events.push(args)}},navigator:{},location:{hostname:'yemmyharry.is-a.dev',origin:'https://yemmyharry.is-a.dev',pathname:'/frontend/',href:'https://yemmyharry.is-a.dev/frontend/'},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},URL,URLSearchParams,document:{body:{dataset:{role:'frontend'}},getElementById:()=>null,createElement:()=>({dataset:{}}),head:{append:s=>scripts.push(s)},addEventListener:()=>{}}};vm.runInNewContext(analytics,sandbox);return {sandbox,storage,scripts,events};}
let env=environment();assert.equal(env.scripts.length,0,'Unconfigured analytics sends nothing');env=environment({websiteId:'public-id',scriptUrl:'https://cloud.umami.is/script.js',domains:['yemmyharry.is-a.dev']});assert.equal(env.scripts.length,1);env.sandbox.window.portfolioTrack('test',{project:'clooza',email:'private@example.com',message:'secret'});assert.equal(env.events.length,1);assert.equal(env.events[0][1].email,undefined);const clean=env.sandbox.window.portfolioBeforeSend('event',{url:'/frontend/?email=private&utm_source=linkedin#contact',referrer:'https://example.org/path?token=secret'});assert.equal(clean.url,'/frontend/?utm_source=linkedin');assert.equal(clean.referrer,'https://example.org/path');env.sandbox.window.portfolioAnalytics.setOptOut(true);env.sandbox.window.portfolioTrack('blocked');assert.equal(env.events.length,1);assert.equal(env.sandbox.window.portfolioBeforeSend('event',{}),false);env.sandbox.window.portfolioAnalytics.setOptOut(false);env.sandbox.navigator.doNotTrack='1';assert.equal(env.sandbox.window.portfolioBeforeSend('event',{}),false);
console.log(`Passed: ${pages.length} HTML pages, ${links} local links/assets, specialty scoping, payment transitions, and analytics privacy/configuration.`);

// Diagnose exclusions and tracker loading without changing privacy preferences.
const diagnosis=environment({websiteId:'public-id',scriptUrl:'https://cloud.umami.is/script.js',domains:['yemmyharry.is-a.dev']});
assert.match(diagnosis.sandbox.window.portfolioAnalytics.status(),/loading/);
diagnosis.scripts[0].onerror();assert.match(diagnosis.sandbox.window.portfolioAnalytics.status(),/could not load/);
diagnosis.scripts[0].onload();assert.match(diagnosis.sandbox.window.portfolioAnalytics.status(),/script loaded/);
diagnosis.sandbox.navigator.globalPrivacyControl=true;assert.match(diagnosis.sandbox.window.portfolioAnalytics.status(),/Global Privacy Control/);
assert.equal(diagnosis.sandbox.window.portfolioBeforeSend('event',{}),false);
delete diagnosis.sandbox.navigator.globalPrivacyControl;
diagnosis.sandbox.navigator.doNotTrack='1';assert.match(diagnosis.sandbox.window.portfolioAnalytics.status(),/Do Not Track/);
delete diagnosis.sandbox.navigator.doNotTrack;
diagnosis.storage.set('umami.disabled','1');assert.match(diagnosis.sandbox.window.portfolioAnalytics.status(),/Umami opt-out/);
diagnosis.storage.delete('umami.disabled');diagnosis.sandbox.location.hostname='localhost';assert.match(diagnosis.sandbox.window.portfolioAnalytics.status(),/preview/);


// Calendar boundaries, suspended tabs, and manual palette changes.
const appearanceRoot={dataset:{theme:'light',motion:'off'}};
let appearanceNow=new Date(2026,10,24,23,59,59),scheduledAppearance;
const appearanceEvents={};
const appearanceLabel={setAttribute:(key,value)=>{appearanceLabel[key]=value;}};
class AppearanceDate extends Date{constructor(...args){super(...(args.length?args:[appearanceNow.getTime()]));}}
const appearanceContext={Date:AppearanceDate,window:{addEventListener:(name,fn)=>{appearanceEvents[name]=fn;}},document:{documentElement:appearanceRoot,hidden:false,getElementById:()=>appearanceLabel,addEventListener:(name,fn)=>{appearanceEvents[name]=fn;}},setTimeout:(fn,delay)=>{scheduledAppearance={fn,delay};return 1;},clearTimeout:()=>{}};
vm.runInNewContext(await readFile(resolve(root,'daily-look.js'),'utf8'),appearanceContext);
const appearance=appearanceContext.window.PortfolioAppearance;
const firstLook=JSON.stringify(appearanceRoot.dataset);
appearance.refresh();assert.equal(JSON.stringify(appearanceRoot.dataset),firstLook,'Same date keeps the same appearance');
assert.ok(scheduledAppearance.delay>0&&scheduledAppearance.delay<2000,'Refresh scheduled at the next local midnight');
appearance.cyclePalette();const manualPalette=appearanceRoot.dataset.palette;
appearanceEvents.visibilitychange();assert.equal(appearanceRoot.dataset.palette,manualPalette,'Returning on the same day preserves manual choice');
appearanceNow=new Date(2026,10,25,0,0,1);scheduledAppearance.fn();
assert.equal(appearanceRoot.dataset.appearanceDate,'2026-11-25');
assert.equal(appearanceRoot.dataset.palette,appearance.forDate(appearanceNow).palette);
assert.equal(appearanceRoot.dataset.theme,'light');assert.equal(appearanceRoot.dataset.motion,'off');
appearanceNow=new Date(2027,0,1);appearanceEvents.pageshow();assert.equal(appearanceRoot.dataset.appearanceDate,'2027-01-01','A restored tab catches up to the current date');
for(const [year,month,day] of [[2026,2,7],[2026,9,31],[2028,1,28],[2026,11,31]]){
 const today=appearance.forDate(new Date(year,month,day,0));
 const late=appearance.forDate(new Date(year,month,day,23,59));
 const tomorrow=appearance.forDate(new Date(year,month,day+1));
 assert.equal(JSON.stringify(today),JSON.stringify(late),'Appearance is stable throughout a calendar day');
 assert.notEqual(today.palette,tomorrow.palette);assert.notEqual(today.artwork,tomorrow.artwork);
}
const cycle=Array.from({length:12},(_,offset)=>appearance.forDate(new Date(2026,10,24+offset)));
assert.equal(new Set(cycle.map(x=>x.palette)).size,3);assert.equal(new Set(cycle.map(x=>x.artwork)).size,4);
assert.equal(appearance.seasonForDate(new Date(2026,11,31)),'holiday');
assert.equal(appearance.seasonForDate(new Date(2027,0,5)),'holiday');
assert.equal(appearance.seasonForDate(new Date(2027,0,20)),'winter');
assert.equal(appearance.seasonForDate(new Date(2027,3,10)),'spring');
assert.equal(appearance.seasonForDate(new Date(2027,6,15)),'summer');
assert.equal(appearance.seasonForDate(new Date(2027,9,20)),'autumn');
assert.equal(appearance.timeOfDayForDate(new Date(2026,11,31,8)),'morning');
assert.equal(appearance.timeOfDayForDate(new Date(2026,11,31,14)),'afternoon');
assert.equal(appearance.timeOfDayForDate(new Date(2026,11,31,18)),'evening');
assert.equal(appearance.timeOfDayForDate(new Date(2026,11,31,23)),'night');
console.log('Passed: daily appearance, seasons, time of day, midnight refresh, restored tabs, and calendar boundaries.');
