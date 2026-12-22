/* Linn Loaders v1 2026-12-22 - 20 loading animations.
   Usage: LinnLoaders.show('battery-charge') / .hide() / .render(el,'orbit')
          LinnLoaders.gallery(el) renders all 20 with names.
   Auto: brief rotating page-load overlay (pointer-events:none, never blocks taps). */
(function(){
'use strict';
var LIST=[
['bouncing-ball','Bouncing Ball'],['spinner-arc','Spinner Arc'],['bouncing-dots','Bouncing Dots'],
['pulse-rings','Pulse Rings'],['indeterminate-bar','Indeterminate Bar'],['skeleton-shimmer','Skeleton Shimmer'],
['orbit','Orbit'],['equalizer-bars','Equalizer Bars'],['square-morph','Square Morph'],['wave-bars','Wave Bars'],
['dot-grid-wave','Dot Grid Wave'],['infinity-trail','Infinity Trail'],['flipping-square','Flipping Square'],
['gradient-ring','Gradient Ring'],['typing-dots','Typing Dots'],['spoke-spinner','Spoke Spinner'],
['percent-bar','Percent Bar'],['chasing-squares','Chasing Squares'],['text-shimmer','Text Shimmer'],
['battery-charge','Battery Charge']];
function rep(tag,n){var s='';for(var i=0;i<n;i++)s+='<'+tag+'></'+tag+'>';return s;}
var INNER={
'bouncing-ball':'<i></i><b></b>','spinner-arc':'<i></i>','bouncing-dots':rep('i',3),
'pulse-rings':rep('i',3)+'<b></b>','indeterminate-bar':'<span><i></i></span>',
'skeleton-shimmer':rep('i',3),'orbit':'<span><i></i></span><b></b>','equalizer-bars':rep('i',5),
'square-morph':'<i></i>','wave-bars':rep('i',5),'dot-grid-wave':rep('i',9),
'infinity-trail':'<svg viewBox="0 0 100 50" aria-hidden="true"><path class="ll-inf-bg" d="M25 25c0-10 10-16 18-8l14 16c8 8 18 2 18-8s-10-16-18-8L43 33c-8 8-18 2-18-8z"/><path d="M25 25c0-10 10-16 18-8l14 16c8 8 18 2 18-8s-10-16-18-8L43 33c-8 8-18 2-18-8z"/></svg>',
'flipping-square':'<i></i>','gradient-ring':'<i></i>','typing-dots':'<span>'+rep('i',3)+'</span>',
'spoke-spinner':rep('i',8),'percent-bar':'<span><i></i></span><b class="ll-pct">0%</b>',
'chasing-squares':rep('i',4),'text-shimmer':'<b>Loading…</b>',
'battery-charge':'<span><i></i><b aria-hidden="true">ϟ</b></span>'};
function nameOf(slug){for(var i=0;i<LIST.length;i++)if(LIST[i][0]===slug)return LIST[i][1];return slug;}
function html(slug){if(!INNER[slug])slug='spinner-arc';
 return '<span class="ll ll-'+slug+'" role="status" aria-label="Loading: '+nameOf(slug)+'">'+INNER[slug]+'</span>';}
function tickPercent(root){var els=(root||document).querySelectorAll('.ll-pct');if(!els.length)return;
 var t0=Date.now();var iv=setInterval(function(){
  if(document.hidden)return;
  var p=Math.min(100,Math.round((Date.now()-t0)/22));
  var alive=false;els.forEach(function(e){if(e.isConnected&&e.getClientRects().length){alive=true;e.textContent=p+'%';}});
  if(p>=100){clearInterval(iv);if(alive)setTimeout(function(){tickPercent(root);},600);}
  else if(!alive&&(Date.now()-t0)>4000)clearInterval(iv);},120);}
function render(el,slug){if(typeof el==='string')el=document.querySelector(el);if(!el)return null;
 el.innerHTML=html(slug);tickPercent(el);return el;}
var overlay=null,hideTimer=null;
function show(slug,sub){hide(true);var d=document.createElement('div');d.className='ll-overlay';d.id='llOverlay';
 d.setAttribute('aria-hidden','true');
 d.innerHTML='<div class="ll-card">'+html(slug)+'<div class="ll-name">'+nameOf(slug)+'</div><div class="ll-sub">'+(sub||'ခဏစောင့်ပါ… Loading…')+'</div></div>';
 document.body.appendChild(d);overlay=d;tickPercent(d);return d;}
function hide(now){if(hideTimer){clearTimeout(hideTimer);hideTimer=null;}
 if(!overlay)return;var o=overlay;overlay=null;
 if(now){o.remove();return;}o.classList.add('ll-hide');setTimeout(function(){o.remove();},380);}
function gallery(el){if(typeof el==='string')el=document.querySelector(el);if(!el)return;
 el.innerHTML='<div class="ll-gallery">'+LIST.map(function(x,i){
  return '<div class="ll-tile" data-ll-tile="'+x[0]+'">'+html(x[0])+
   '<div class="ll-label"><span class="ll-num">'+(i+1)+'.</span> '+x[1]+'</div>'+
   '<button type="button" data-ll-preview="'+x[0]+'">Preview loading</button></div>';}).join('')+'</div>';
 tickPercent(el);
 el.querySelectorAll('[data-ll-preview]').forEach(function(b){b.addEventListener('click',function(){
  show(b.getAttribute('data-ll-preview'));hideTimer=setTimeout(function(){hide();},1800);});});}
function rotating(){var n=0;try{n=parseInt(localStorage.getItem('llRotate')||'0',10)||0;
 localStorage.setItem('llRotate',String(n+1));}catch(e){n=new Date().getDate();}
 return LIST[n%LIST.length][0];}
function auto(){if(window.__llNoAuto)return;
 var reduced=false;try{reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(e){}
 if(reduced)return;
 var start=Date.now();show(rotating());
 function done(){var wait=Math.max(0,750-(Date.now()-start));hideTimer=setTimeout(function(){hide();},wait);}
 if(document.readyState==='complete')done();else window.addEventListener('load',done);
 setTimeout(function(){hide();},2600); /* hard cap: never linger */}
window.LinnLoaders={list:LIST,html:html,render:render,show:show,hide:hide,gallery:gallery,rotating:rotating,version:'1.0.0'};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',auto);else auto();
})();
