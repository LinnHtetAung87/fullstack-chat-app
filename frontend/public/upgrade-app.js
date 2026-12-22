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
