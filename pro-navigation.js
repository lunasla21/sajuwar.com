'use strict';
document.addEventListener('DOMContentLoaded',()=>{
 const workspace=document.getElementById('workspace');
 const access=document.getElementById('access');
 const compare=document.getElementById('compare');
 const unlock=document.getElementById('unlock');
 document.querySelectorAll('[data-destination]').forEach(link=>link.addEventListener('click',e=>{
  const target=link.dataset.destination;
  if(target!=='#manse'&&target!=='#research')return;
  if(workspace.hidden){e.preventDefault();access.scrollIntoView({behavior:'smooth'});unlock.focus({preventScroll:true});return;}
  if(link.classList.contains('feature')&&link.querySelector('.num')?.textContent.startsWith('03')&&!compare.checked){compare.checked=true;compare.dispatchEvent(new Event('change'));}
 }));
});