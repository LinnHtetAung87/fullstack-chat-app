/* Realtime Chat upgrade 2026-12-22: emoji picker (frontend only) */
(function(){'use strict';if(window.__luChat)return;window.__luChat=1;
function luBtn(label,title){var b=document.createElement('button');b.type='button';b.textContent=label;b.title=title;b.setAttribute('aria-label',title);b.style.cssText='min-width:40px;height:40px;padding:0 12px;border-radius:20px;border:1px solid rgba(128,128,128,.45);background:rgba(20,20,28,.85);color:#fff;font-size:15px;cursor:pointer';return b;}
function luBar(){var d=document.createElement('div');d.setAttribute('data-upgrade-app','2026-12-22');d.style.cssText='position:fixed;right:10px;bottom:10px;z-index:99990;display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;max-width:92vw';document.body.appendChild(d);return d;}
function luSet(el,val){var proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;var s=Object.getOwnPropertyDescriptor(proto,'value').set;s.call(el,val);el.dispatchEvent(new Event('input',{bubbles:true}));el.focus();}
function luInput(){return document.querySelector('textarea:not([disabled]),input[type=text]:not([disabled]),input:not([type]):not([disabled])');}

var last=null;document.addEventListener('focusin',function(e){if(e.target&&(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA'))last=e.target;});
function init(){var bar=luBar();var btn=luBtn('😀','Emoji picker');var panel=document.createElement('div');panel.style.cssText='position:fixed;right:10px;bottom:58px;z-index:99991;background:#16161f;border-radius:14px;padding:10px;display:none;max-width:280px;box-shadow:0 8px 30px rgba(0,0,0,.4)';
'😀 😂 🥰 😍 🤔 👍 👏 🙏 ❤️ 🔥 🎉 😢 😮 😴 🤝 💯 ✨ 🌙 ☀️ 🍵'.split(' ').forEach(function(em){var b=luBtn(em,'Insert '+em);b.style.cssText+=';min-width:38px;padding:0;font-size:19px;background:transparent;border:none';b.addEventListener('click',function(){var el=(last&&document.contains(last))?last:luInput();if(el){luSet(el,(el.value||'')+em);}panel.style.display='none';});panel.appendChild(b);});
document.body.appendChild(panel);btn.addEventListener('click',function(){panel.style.display=panel.style.display==='none'?'block':'none';});bar.appendChild(btn);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();})();

/* Round-2 2026-12-22 (round2-2026-12-22): message reactions (saved on this device) */
(function(){'use strict';if(window.__luReact)return;window.__luReact=1;
var EMO=['❤️','😂','👍','😮','😢','🙏'];
function load(){try{return JSON.parse(localStorage.getItem('lu-reactions')||'{}')}catch(e){return{}}}
function save(r){try{localStorage.setItem('lu-reactions',JSON.stringify(r))}catch(e){}}
function hash(s){var h=0;for(var i=0;i<s.length;i++){h=((h<<5)-h+s.charCodeAt(i))|0}return 'm'+h}
var picker=null;
function closePicker(){if(picker){picker.remove();picker=null;}}
document.addEventListener('click',function(e){if(picker&&!picker.contains(e.target))closePicker();});
function decorate(){
 var bubbles=document.querySelectorAll('.chat-bubble');var seen={};
 bubbles.forEach(function(b){
  var text=(b.querySelector('p')?b.querySelector('p').textContent:'').trim();
  if(!text)return;
  var base=hash(text);seen[base]=(seen[base]||0)+1;var key=base+'#'+seen[base];
  var row=b.querySelector('.lu-react-row');
  if(!row){row=document.createElement('div');row.className='lu-react-row';
   row.style.cssText='display:flex;gap:4px;align-items:center;margin-top:4px;flex-wrap:wrap';
   var add=document.createElement('button');add.type='button';add.textContent='＋😊';
   add.title='React to this message (saved on this device)';add.setAttribute('aria-label','React to this message');
   add.style.cssText='font-size:12px;padding:1px 7px;border-radius:12px;border:1px solid rgba(128,128,128,.5);background:transparent;color:inherit;cursor:pointer;opacity:.75';
   add.addEventListener('click',function(ev){ev.stopPropagation();closePicker();
    picker=document.createElement('div');
    picker.style.cssText='position:fixed;z-index:99995;background:#16161f;border-radius:20px;padding:6px 8px;box-shadow:0 8px 30px rgba(0,0,0,.45);display:flex;gap:2px';
    var r=add.getBoundingClientRect();
    picker.style.left=Math.max(6,Math.min(r.left,window.innerWidth-250))+'px';
    picker.style.top=Math.max(6,r.top-52)+'px';
    EMO.forEach(function(em){var eb=document.createElement('button');eb.type='button';eb.textContent=em;
     eb.setAttribute('aria-label','React '+em);
     eb.style.cssText='font-size:20px;background:none;border:none;cursor:pointer;padding:2px 4px';
     eb.addEventListener('click',function(e2){e2.stopPropagation();
      var all=load();if(all[key]===em)delete all[key];else all[key]=em;save(all);
      closePicker();decorate();
      if(window.LinnUpgrade)LinnUpgrade.toast(all[key]?('Reacted '+em):'Reaction removed');});
     picker.appendChild(eb);});
    document.body.appendChild(picker);});
   row.appendChild(add);b.appendChild(row);}
  row.querySelectorAll('.lu-react-chip').forEach(function(c){c.remove();});
  var mine=load()[key];
  if(mine){var chip=document.createElement('span');chip.className='lu-react-chip';
   chip.textContent=mine+' 1';chip.title='Your reaction — tap ＋😊 and the same emoji to remove';
   chip.style.cssText='font-size:13px;padding:1px 8px;border-radius:12px;background:rgba(128,128,128,.25)';
   row.appendChild(chip);}
 });}
function init(){decorate();
 var obs=new MutationObserver(function(){clearTimeout(obs._t);obs._t=setTimeout(decorate,250);});
 obs.observe(document.body,{childList:true,subtree:true});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();})();
