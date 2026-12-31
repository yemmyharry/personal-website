(() => {
 'use strict';
 const root=document.documentElement;
 const palettes=['sage','blue','peach'];
 const patterns=['dots','grid','diagonal','rings'];
 function seasonForDate(date=new Date()){
  const month=date.getMonth(),day=date.getDate();
  if(month===11||(month===0&&day<=6))return 'holiday';
  if(month===0||month===1)return 'winter';
  if(month>=2&&month<=4)return 'spring';
  if(month>=5&&month<=7)return 'summer';
  return 'autumn';
 }
 function timeOfDayForDate(date=new Date()){
  const hour=date.getHours();
  if(hour>=5&&hour<=11)return 'morning';
  if(hour>=12&&hour<=16)return 'afternoon';
  if(hour>=17&&hour<=20)return 'evening';
  return 'night';
 }
 function forDate(date=new Date()){
  // Use the visitor's calendar date; UTC arithmetic avoids daylight-saving drift.
  const year=date.getFullYear(),month=date.getMonth(),day=date.getDate();
  const ordinal=Math.floor(Date.UTC(year,month,day)/86400000);
  return {date:`${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`,palette:palettes[((ordinal%3)+3)%3],artwork:patterns[((ordinal%4)+4)%4],season:seasonForDate(date),daytime:timeOfDayForDate(date)};
 }
 function updateLabel(){
  const button=document.getElementById('workbench-mood');
  if(button){
   button.setAttribute('aria-label',`Change accent color; current palette ${root.dataset.palette}`);
   button.title=`Accent palette: ${root.dataset.palette}. Try another color.`;
  }
 }
 function refresh(){
  const look=forDate();
  if(root.dataset.appearanceDate!==look.date){
   root.dataset.appearanceDate=look.date;
   root.dataset.palette=look.palette;
   root.dataset.artwork=look.artwork;
  }
  const changed=root.dataset.season!==look.season||root.dataset.daytime!==look.daytime;
  root.dataset.season=look.season;
  root.dataset.daytime=look.daytime;
  if(changed&&typeof window.dispatchEvent==='function'&&typeof Event==='function'){
   window.dispatchEvent(new Event('portfolio-appearance-change'));
  }
  updateLabel();
 }
 function cyclePalette(){
  root.dataset.palette=palettes[(palettes.indexOf(root.dataset.palette)+1)%palettes.length];
  updateLabel();
 }
 let midnightTimer;
 function schedule(){
  clearTimeout(midnightTimer);
  const now=new Date();
  const nextHour=new Date(now.getFullYear(),now.getMonth(),now.getDate(),now.getHours()+1);
  midnightTimer=setTimeout(()=>{refresh();schedule();},nextHour-now+100);
 }
 window.PortfolioAppearance={forDate,seasonForDate,timeOfDayForDate,refresh,cyclePalette};
 refresh();schedule();
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){refresh();schedule();}});
 window.addEventListener('pageshow',()=>{refresh();schedule();});
})();
