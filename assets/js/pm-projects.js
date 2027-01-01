(() => {
 const deck=document.querySelector('[data-project-track]');if(!deck)return;
 const panel=deck.closest('.v9-projects'),pause=panel.querySelector('[data-project-pause]'),reduced=matchMedia('(prefers-reduced-motion: reduce)'),saveData=Boolean(navigator.connection?.saveData);
 let visible=false,paused=false,hover=false,down=false,last=0,carry=0,resumeAt=0;
 const step=el=>el.getBoundingClientRect().width+(parseFloat(getComputedStyle(deck).columnGap)||0);
 const manual=()=>{resumeAt=performance.now()+2200;carry=0;};
 const frozen=()=>paused||reduced.matches||saveData||!visible||document.hidden||hover||down||panel.contains(document.activeElement)||panel.querySelector('details[open]')||document.documentElement.classList.contains('motion-paused')||performance.now()<resumeAt;
 function rotate(){const first=deck.firstElementChild,w=step(first);if(first.contains(document.activeElement)||deck.scrollLeft<w-1)return false;const x=deck.scrollLeft;deck.append(first);deck.scrollLeft=Math.max(0,x-w);return true;}
 function move(dir){manual();if(dir>0){while(rotate()){}deck.scrollLeft+=step(deck.firstElementChild);while(rotate()){}}
 else{if(deck.scrollLeft<1){const el=deck.lastElementChild;if(!el.contains(document.activeElement)){deck.prepend(el);deck.scrollLeft=step(el);}}deck.scrollLeft-=step(deck.firstElementChild);}}
 pause.addEventListener('click',()=>{paused=!paused;pause.setAttribute('aria-pressed',String(paused));pause.textContent=paused?'Reanudar carrusel':'Pausar carrusel';manual();});
 function update(){pause.disabled=reduced.matches||saveData;manual();}update();reduced.addEventListener('change',update);
 panel.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')hover=true;});panel.addEventListener('pointerleave',()=>{hover=false;manual();});
 deck.addEventListener('pointerdown',()=>{down=true;manual();},{passive:true});window.addEventListener('pointerup',()=>{down=false;manual();},{passive:true});window.addEventListener('pointercancel',()=>{down=false;manual();},{passive:true});deck.addEventListener('wheel',manual,{passive:true});
 deck.addEventListener('keydown',e=>{if(e.target===deck&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();move(e.key==='ArrowRight'?1:-1);}});
 if('IntersectionObserver'in window)new IntersectionObserver(([e])=>{visible=e.isIntersecting;last=0;if(visible)manual();},{threshold:.12}).observe(deck);else visible=true;
 function frame(now){const dt=last?Math.min(now-last,50):0;last=now;if(!frozen()&&dt){while(rotate()){}carry+=dt*.033;const px=Math.floor(carry);if(px){deck.scrollLeft+=px;carry-=px;}}else carry=0;requestAnimationFrame(frame);}
 requestAnimationFrame(frame);
})();
