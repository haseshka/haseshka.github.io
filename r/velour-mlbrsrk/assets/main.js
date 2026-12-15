(() => {
 const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const quiet=()=>reduce.matches||navigator.hardwareConcurrency<=2
 const curves='cubic-bezier(.16,.76,.18,1)'
 const animate=(node,frames,duration=700,delay=0)=>quiet()?null:node.animate(frames,{duration,easing:curves,delay,fill:'backwards'})
 const faces=all('.face'), dots=all('.swatches button'), letters=all('h1 path')
 let look=0,request=0,transition=null
 dots[0].setAttribute('aria-pressed','true')
 async function change(index){
   const id=++request
   index=(index+3)%3
   const next=faces[index],img=next.firstElementChild
   if(!img.src) img.src=img.dataset.src
   try{await img.decode()}catch{return}
   if(id!==request)return
   if(transition){const done=transition.onfinish;transition.onfinish=null;transition.cancel();done()}
   if(index===look)return
   const old=faces[look]
   look=index
   document.body.dataset.look=index
   $('.num').textContent='0'+(index+1)
   $('.lookname').textContent=dots[index].getAttribute('aria-label')
   dots.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
   next.classList.add('moving')
   const finish=()=>{old.classList.remove('on');next.classList.remove('moving');next.classList.add('on');transition=null}
   if(quiet()){finish();return}
   // Offset teeth make an iris like the teeth of a hair comb.
   const comb=y=>'polygon(0 100%,100% 100%,'+Array.from({length:25},(_,j)=>
     (100-j*100/24)+'% '+(y+Math.sin(j*.83)*12+(j%2?7:0))+'%').join(',')+')'
   transition=animate(next,[{clipPath:comb(115)},{clipPath:comb(-23)}],820)
   animate(img,[{transform:'scale(1.13) rotate(-4deg)'},{transform:'none'}],930)
   animate(old,[{filter:'blur(0)'},{filter:'blur(8px)'}],790)
   animate($('.lookname'),[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0)'}],530)
   letters.forEach((p,i)=>animate(p,[{transform:'none'},{transform:'scaleY(.63) skewX(-5deg)'},{transform:'none'}],630,i*55))
   transition.onfinish=finish
 }
 function swipe(el,cb){
   let x,y
   el.addEventListener('touchstart',e=>{x=e.touches[0].pageX;y=e.touches[0].pageY},{passive:true})
   el.addEventListener('touchend',e=>{const delta=x-e.changedTouches[0].pageX;if(Math.abs(delta)>48&&Math.abs(delta)>Math.abs(y-e.changedTouches[0].pageY)*1.6)cb(Math.sign(delta))},{passive:true})
 }
 function arrows(el,cb){
   $(el+' .prev').onclick=()=>cb(-1)
   $(el+' .next').onclick=()=>cb(1)
   swipe($(el),cb)
 }
 arrows('.hero',d=>change(look+d))
 dots.forEach((b,i)=>b.onclick=()=>change(i))
 const zoom=$('#zoom')
 let photo=0
 function show(i){
   photo=(i+3)%3
   $('.closeup').style.setProperty('--x',photo*50+'%')
   if(!zoom.open)zoom.showModal()
   animate($('.closeup'),[{clipPath:'ellipse(5% 80%)'},{clipPath:'ellipse(85% 85%)'}],550)
 }
 arrows('#zoom',d=>show(photo+d))
 zoom.onkeydown=e=>{if(e.key==='ArrowLeft')show(photo-1);if(e.key==='ArrowRight')show(photo+1)}
 all('.triptych button').forEach((b,i)=>b.onclick=()=>show(i))
 $('#menu nav').innerHTML=$('header nav').innerHTML
 all('dialog').forEach(d=>{
   d.querySelector('.exit').onclick=()=>d.close()
   d.addEventListener('click',e=>{
     if(e.target.closest('a'))d.close()
     const r=d.getBoundingClientRect()
     if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close()
   })
 })
 all('[data-show],[data-book]').forEach(b=>b.onclick=()=>{
   b.closest('dialog')?.close()
   $('#booking h3').textContent=b.dataset.book||'Записаться'
   document.getElementById(b.dataset.show||'booking').showModal()
 })
 const cut=$('.cutout'),title=$('.priceHead h2')
 const chars=Array.from(title.textContent,ch=>{const el=document.createElement('span');el.textContent=ch;return el})
 title.setAttribute('aria-label',title.textContent)
 title.replaceChildren(...chars)
 chars.forEach(c=>c.setAttribute('aria-hidden','true'))
 all('details').forEach((row,i)=>row.addEventListener('toggle',()=>{
   if(!row.open)return
   all('details').forEach(other=>{if(row!==other)other.open=false})
   cut.style.setProperty('--pic','url('+['blue','red','detail','pearl'][i]+'.webp)')
   animate(cut,[{borderRadius:'4%',transform:'rotate(12deg) scale(.8)'},{borderRadius:'50%',transform:'rotate(-17deg)'}])
   const label=row.querySelector('summary span')
   animate(label,[{letterSpacing:'.06em',clipPath:'inset(0 98% 0 0)'},{letterSpacing:'-.035em',clipPath:'inset(0)'}],520)
 }))
 const tape=$('.tape'),piece=tape.firstElementChild
 for(let i=0;i<3;i++)tape.appendChild(piece.cloneNode(true))
 const hero=$('.hero'),studio=$('figure'),looks=$('#looks'),cast=$('.cast'),bloom=$('.bloom'),loop=$('.loop')
 const clamp=x=>Math.max(0,Math.min(1,x))
 const panels=all('.triptych button')
 let pending=false
 function scrollFrame(){
   pending=false
   const h=innerHeight, progress=quiet()?0:clamp(scrollY/hero.offsetHeight)
   if(progress<1){
     $('h1').style.transform='scaleY('+(1+progress*.62)+') translateY('+progress*26+'%)'
     cast.style.transform='translateY('+progress*18+'%) scale('+(1+.15*progress)+')'
     bloom.style.transform='translate('+progress*42+'%,'+progress*60+'%) rotate('+progress*95+'deg)'
     loop.style.transform='translate('+(-progress*21)+'%,'+(-progress*60)+'%)'
   }
   const bar=tape.getBoundingClientRect()
   if(bar.top<h&&bar.bottom>0)tape.style.setProperty('--slide',quiet()?'0px':(bar.top-h)*.56+'px')
   const pr=title.getBoundingClientRect()
   if(pr.top<h&&pr.bottom>0){
     chars.forEach((c,i)=>{
       const q=quiet()?1:clamp((h-pr.top)/(.27*h)+.17-.045*i)
       c.style.transform='rotateX('+(-85*(1-q))+'deg) translateY('+(1-q)*54+'%)'
     })
   }
   const g=looks.getBoundingClientRect()
   if(g.top<h&&g.bottom>0){
     const r=quiet()?1:clamp((h-g.top)/(h*.65))
     $('#looks h2').style.transform='translateX('+(-15+15*r)+'%)'
     $('#looks h2 span').style.transform='translateX('+(32-32*r)+'%)'
     panels.forEach((p,i)=>{
       const f=quiet()?1:clamp((h-p.getBoundingClientRect().top)/(h*.39)+.14-i*.05)
       p.style.clipPath='polygon(0 '+(1-f)*38+'%,100% 0,100% '+f*100+'%,0 '+(38+62*f)+'%)'
     })
   }
   const room=studio.getBoundingClientRect()
   if(room.top<h&&room.bottom>0){
     const s=quiet()?1:clamp((h-room.top)/Math.min(h*.78,room.height*.87))
     $('#studio .mark').style.transform='rotate('+(s*160)+'deg)'
     studio.style.clipPath='inset(0 '+(1-s)*23+'% 0 round '+(1-s)*49+'%)'
     studio.firstElementChild.style.transform='translateY('+(quiet()?0:(room.bottom/(h+room.height)-.5)*12)+'%) scale('+(1+.28*(1-s))+')'
   }
 }
 function update(){if(!pending){pending=true;requestAnimationFrame(scrollFrame)}}
 addEventListener('scroll',update,{passive:true})
 addEventListener('resize',update)
 reduce.addEventListener('change',update)
 update()
})()
