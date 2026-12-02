(() => {
  document.querySelectorAll('.drop').forEach(menu=>{
    const close=()=>menu.removeAttribute('open');
    document.addEventListener('click',e=>{if(!menu.contains(e.target))close()});
    menu.addEventListener('keydown',e=>{if(e.key==='Escape'){close();menu.querySelector('summary').focus()}});
  });
  if('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('inview');observer.unobserve(e.target)}}),{threshold:.13});
    document.querySelectorAll('.sheet,.ledger,.accessband').forEach(e=>observer.observe(e));
  }
  const source=[
    ['A batch enters review','An imported stock record ties 24 packs to a branch, a supplier invoice and an expiry date. At 32 days to expiry, the team reviews the batch against its own policy.','Available','24 packs','Unit cost','₹100','Source evidence','Import row + purchase invoice'],
    ['The team selects a return','The team checks the supplier’s terms and packaging condition. An authorised reviewer approves a return of the exact 24 packs. Those packs are reserved for this case.','Reserved','24 packs','Case state','Approved','Decision evidence','Return terms + approval'],
    ['The supplier takes custody','Dispatch moves the packs out of branch stock. The team keeps the case open until it can match the supplier’s receipt to the quantity sent. In this example all 24 are acknowledged.','Dispatched','24 packs','Acknowledged','24 packs','Custody evidence','Dispatch note + receipt'],
    ['A credit reaches the invoice','The supplier approves ₹2,000 of the ₹2,400 claim. Applying ₹1,500 to an invoice leaves ₹500 of approved credit outstanding.','Credit applied','₹1,500','Unapplied credit','₹500','Financial evidence','Credit note + invoice application']
  ];
  const steps=[...document.querySelectorAll('[data-step]')],target=document.querySelector('#casebody');
  function reveal(i){steps.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));const s=source[i];target.innerHTML='<h3>'+s[0]+'</h3><p>'+s[1]+'</p><dl class="facts"><div><dt>'+s[2]+'</dt><dd>'+s[3]+'</dd></div><div><dt>'+s[4]+'</dt><dd>'+s[5]+'</dd></div></dl><div class="sheetfoot"><div><span class="minor">'+s[6]+'</span><br>'+s[7]+'</div><i aria-hidden="true" class="bar"></i></div>'}
  steps.forEach((b,i)=>b.onclick=()=>reveal(i));if(target)reveal(0);
})();
