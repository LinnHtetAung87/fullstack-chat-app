/* Linn Upgrade Pack 2026-12-22 */
(function(){'use strict';if(window.LinnUpgrade)return;
var toastEl,helpEl;
function toast(msg){if(!toastEl){toastEl=document.createElement('div');toastEl.className='lu-toast';toastEl.setAttribute('role','status');toastEl.setAttribute('aria-live','polite');document.body.appendChild(toastEl);}toastEl.textContent=msg;toastEl.classList.add('show');clearTimeout(toast._t);toast._t=setTimeout(function(){toastEl.classList.remove('show')},2600);}
function share(){var d={title:document.title,url:location.href};if(navigator.share){navigator.share(d).catch(function(){});}else if(navigator.clipboard){navigator.clipboard.writeText(location.href).then(function(){toast('Link copied / လင့်ခ် ကူးပြီးပြီ')});}else toast(location.href);}
function theme(){var on=document.documentElement.classList.toggle('lu-light');try{localStorage.setItem('lu-theme',on?'light':'dark')}catch(e){}toast(on?'Light theme':'Dark theme');}
function help(){if(!helpEl){helpEl=document.createElement('div');helpEl.className='lu-help';helpEl.setAttribute('role','dialog');helpEl.setAttribute('aria-label','Keyboard shortcuts');helpEl.innerHTML='<div class="lu-help-card"><h3>⌨️ Shortcuts / ဖြတ်လမ်းများ</h3><div><kbd>?</kbd> Help &nbsp; <kbd>t</kbd> Theme &nbsp; <kbd>s</kbd> Share<br><kbd>/</kbd> Search &nbsp; <kbd>Esc</kbd> Close<br><br>Upgrade pack 2026-12-22 ✨</div><p><button class="lu-btn" id="luClose">Close / ပိတ်မယ်</button></p></div>';document.body.appendChild(helpEl);helpEl.addEventListener('click',function(e){if(e.target===helpEl||e.target.id==='luClose')helpEl.classList.remove('open')});}helpEl.classList.toggle('open');}
function init(){try{if(localStorage.getItem('lu-theme')==='light')document.documentElement.classList.add('lu-light')}catch(e){}
var bar=document.createElement('div');bar.className='lu-bar';bar.setAttribute('data-upgrade','2026-12-22');
[['🌗','Theme toggle',theme],['🔗','Share / copy link',share],['?','Keyboard shortcuts help',help]].forEach(function(b){var btn=document.createElement('button');btn.className='lu-btn';btn.type='button';btn.textContent=b[0];btn.setAttribute('aria-label',b[1]);btn.title=b[1];btn.addEventListener('click',b[2]);bar.appendChild(btn);});
document.body.appendChild(bar);
document.addEventListener('keydown',function(e){var t=e.target;if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.isContentEditable))return;
if(e.key==='?')help();else if(e.key==='t'||e.key==='T')theme();else if(e.key==='s'||e.key==='S')share();
else if(e.key==='/'){var s=document.querySelector('input[type=search],input[placeholder*=earch],input[placeholder*=ရှာ]');if(s){e.preventDefault();s.focus();}}
else if(e.key==='Escape'&&helpEl)helpEl.classList.remove('open');});
window.addEventListener('offline',function(){toast('Offline / အင်တာနက် ပြတ်သွားပြီ')});
window.addEventListener('online',function(){toast('Online again / အင်တာနက် ပြန်ရပြီ')});}
window.LinnUpgrade={toast:toast,share:share,theme:theme,help:help,version:'2026-12-22'};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();})();
