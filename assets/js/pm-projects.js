(() => {
 const deck=document.querySelector('[data-project-track]');if(!deck)return;
 const panel=deck.closest('.v9-projects'),pause=panel.querySelector('[data-project-pause]'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const saver=()=>Boolean(navigator.connection?.saveData);
 const DWELL=4200, MANUAL_DWELL=5200, MOVE_MS=900;
 let visible=false,paused=false,hover=false,down=false,timer=0,animation=0,animating=false,manualTimer=0;
 const step=el=>el.getBoundingClientRect().width+(parseFloat(getComputedStyle(deck).columnGap)||0);
 const frozen=()=>paused||reduced.matches||saver()||!visible||document.hidden||hover||down||panel.contains(document.activeElement)||panel.querySelector('details[open]')||document.documentElement.classList.contains('motion-paused');
 function clear(){clearTimeout(timer);timer=0;}
 function stop(){clear();if(animation)cancelAnimationFrame(animation);animation=0;animating=false;}
 function rotate(){
   const first=deck.firstElementChild,w=step(first);
   if(first.contains(document.activeElement)||deck.scrollLeft<w-1)return false;
   const x=deck.scrollLeft;deck.append(first);deck.scrollLeft=Math.max(0,x-w);return true;
 }
 function normalize(){for(let i=0;i<deck.children.length&&rotate();i++){}}
 function arm(delay=DWELL){clear();if(!frozen())timer=setTimeout(advance,delay);}
 // Only run animation frames during an actual transition. Each card arrives
 // entirely visible, has time to be read, then the same real DOM nodes loop.
 function advance(){
   if(frozen())return;
   normalize();
   const from=deck.scrollLeft,to=step(deck.firstElementChild),start=performance.now();
   animating=true;
   function frame(now){
     if(frozen()){stop();return;}
     const t=Math.min(1,(now-start)/MOVE_MS),ease=t*t*(3-2*t);
     deck.scrollLeft=from+(to-from)*ease;
     if(t<1){animation=requestAnimationFrame(frame);return;}
     deck.scrollLeft=to;normalize();animation=0;animating=false;arm();
   }
   animation=requestAnimationFrame(frame);
 }
 function manual(){stop();clearTimeout(manualTimer);manualTimer=setTimeout(()=>{if(!down){normalize();arm(MANUAL_DWELL);}},180);}
 function move(dir){
   stop();
   if(dir>0){normalize();deck.scrollLeft+=step(deck.firstElementChild);normalize();}
   else if(deck.scrollLeft<1){const el=deck.lastElementChild;if(!el.contains(document.activeElement)){deck.prepend(el);deck.scrollLeft=step(el);}deck.scrollLeft=Math.max(0,deck.scrollLeft-step(deck.firstElementChild));}
   else deck.scrollLeft=Math.max(0,deck.scrollLeft-step(deck.firstElementChild));
   arm(MANUAL_DWELL);
 }
 pause.addEventListener('click',()=>{paused=!paused;pause.setAttribute('aria-pressed',String(paused));pause.textContent=paused?'Reanudar carrusel':'Pausar carrusel';stop();arm();});
 function update(){pause.disabled=reduced.matches||saver();stop();arm();}
 update();reduced.addEventListener('change',update);navigator.connection?.addEventListener?.('change',update);
 panel.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=true;stop();}});
 panel.addEventListener('pointerleave',()=>{hover=false;arm(MANUAL_DWELL);});
 panel.addEventListener('focusin',stop);panel.addEventListener('focusout',()=>setTimeout(()=>arm(MANUAL_DWELL),0));
 panel.addEventListener('toggle',()=>{stop();arm(MANUAL_DWELL);},true);
 deck.addEventListener('pointerdown',()=>{down=true;stop();},{passive:true});
 window.addEventListener('pointerup',()=>{if(down){down=false;manual();}},{passive:true});
 window.addEventListener('pointercancel',()=>{if(down){down=false;manual();}},{passive:true});
 deck.addEventListener('wheel',manual,{passive:true});
 deck.addEventListener('scroll',()=>{if(!animating&&!down)arm(MANUAL_DWELL);},{passive:true});
 deck.addEventListener('keydown',e=>{if(e.target===deck&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();move(e.key==='ArrowRight'?1:-1);}});
 document.addEventListener('visibilitychange',()=>{stop();arm();});
 let globalPaused=document.documentElement.classList.contains('motion-paused');
 new MutationObserver(()=>{const next=document.documentElement.classList.contains('motion-paused');if(next===globalPaused)return;globalPaused=next;stop();arm();}).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
 if('IntersectionObserver'in window)new IntersectionObserver(([e])=>{const next=e.isIntersecting&&e.intersectionRatio>=.35;if(next===visible)return;visible=next;stop();arm();},{threshold:.35}).observe(deck);
 else{visible=true;arm();}
})();
