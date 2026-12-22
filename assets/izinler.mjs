// [codex] ureten: codex · Form alanlarının gerçek değerleri tek kaynak.
for(const group of document.querySelectorAll('form [data-izinler]')){
 const form=group.closest('form'),terms=group.querySelector('[name="termsAccepted"]'),extra=group.querySelector('.ay-more');
 if(!form||!terms||!extra)continue;
 const caption=extra.querySelector('summary span');
 function sync(){
  const count=extra.querySelectorAll('input[data-izin]:checked:enabled').length;
  const label=count?count+' tercih açık':'İsteğe bağlı';
  if(caption.textContent!==label)caption.textContent=label;
 }
 group.addEventListener('change',sync);
 form.addEventListener('submit',e=>{
   const section=terms.closest('[data-ae-step],[data-career-step]');
   if(section?.hidden){
     const next=form.querySelector('#ae-next,#career-next');
     e.preventDefault();e.stopImmediatePropagation();
     if(next&&!next.hidden&&!next.matches(':disabled'))next.click();
     return;
   }
   if(terms.checked&&!terms.matches(':disabled'))return;
   e.preventDefault();e.stopImmediatePropagation();terms.reportValidity();
 },true);
 form.addEventListener('reset',()=>{extra.open=false;queueMicrotask(sync)});
 window.addEventListener('pageshow',sync);
 new MutationObserver(sync).observe(form,{subtree:true,attributes:true,attributeFilter:['hidden','disabled']});
 sync();
}
