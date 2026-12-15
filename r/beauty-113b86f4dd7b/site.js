(() => {
  const $ = sel => document.querySelector(sel)
  const all = sel => Array.from(document.querySelectorAll(sel))
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const plates = all('.plates img')
  let current = 0, selected = 0
  async function change(delta) {
    const next = (current + delta + plates.length) % plates.length
    const pic = plates[next]
    if (!pic.src) pic.src = pic.dataset.src
    try { await pic.decode() } catch { return }
    plates[current].className = 'out'
    pic.className = 'active'
    current = next
    const caption = $('.strip small')
    caption.textContent = current === 0 && caption.dataset.original === 'yes' ? 'Фото студии' : 'Демо-фото'
    $('.count span').textContent = '0' + (next + 1)
    $('meter').value = next + 1
  }
  function controls(container, callback) {
    all(container + ' button').forEach((btn, i) => btn.onclick = () => callback(i ? 1 : -1))
  }
  controls('.strip .switch', change)
  const frames = all('.frame img')
  const box = $('#lightbox')
  function view(n) {
    selected = (n + frames.length) % frames.length
    $('#lightbox img').src = frames[selected].src
    if (!box.open) box.showModal()
  }
  frames.forEach((img,i) => img.parentElement.onclick = () => view(i))
  controls('#lightbox .switch', delta => view(selected + delta))
  box.onkeydown = e => {
    if (e.key === 'ArrowLeft') view(selected - 1)
    if (e.key === 'ArrowRight') view(selected + 1)
  }
  function swipe(el, callback) {
    let x,y
    el.addEventListener('touchstart', e => {
      x=e.touches[0].clientX
      y=e.touches[0].clientY
    }, {passive:true})
    el.addEventListener('touchend', e => {
      const dx = x - e.changedTouches[0].clientX
      if (Math.abs(dx)>55 && Math.abs(dx)>1.5*Math.abs(y-e.changedTouches[0].clientY)) callback(Math.sign(dx))
    }, {passive:true})
  }
  swipe($('.cover'),change)
  swipe(box,delta=>view(selected+delta))
  $('#menu nav').innerHTML = $('header nav').innerHTML
  all('dialog').forEach(d => {
    d.onclick = e => {
      if(e.target.closest('.close,a')) d.close()
      else if(e.target===d) {
        const r=d.getBoundingClientRect()
        if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()
      }
    }
  })
  all('[data-show],[data-book]').forEach(b=>b.onclick=()=>{
    b.closest('dialog')?.close()
    if(b.hasAttribute('data-book')) $('#book h3').textContent=b.dataset.book||'Запись'
    document.getElementById(b.dataset.show||'book').showModal()
  })
  all('details').forEach(row=>row.addEventListener('toggle',()=>{
    if(row.open) all('details[open]').forEach(other=>{if(other!==row)other.open=false})
  }))
  const title=$('h1')
  function fit(){
    title.style.fontSize=''
    const base=parseFloat(getComputedStyle(title).fontSize)
    const words=title.textContent.trim().split(/\s+/)
    const ctx=document.createElement('canvas').getContext('2d')
    ctx.font=base+'px Cormorant'
    const max=Math.max(...words.map(w=>ctx.measureText(w).width-.033*base*(w.length-1)))
    if(max>title.clientWidth)title.style.fontSize=Math.max(32,base*title.clientWidth/max*.98)+'px'
  }
  document.fonts.ready.then(fit)
  addEventListener('resize',fit)
  if (motion.matches || !('IntersectionObserver' in window)) return
  const io=new IntersectionObserver(entries=>entries.forEach(e=>{
    if(e.isIntersecting){
      e.target.classList.add('seen')
      io.unobserve(e.target)
    }
  }),{rootMargin:'0px 0px 6%'})
  all('.reveal').forEach(el=>{el.classList.add('watch');io.observe(el)})
  let queued=false
  const room=$('.interior'), cover=$('.cover')
  addEventListener('scroll',()=>{
    if(queued||motion.matches)return
    queued=true
    requestAnimationFrame(()=>{
      if(scrollY<cover.offsetHeight) $('.plates').style.translate='0 '+scrollY*.13+'px'
      const r=room.getBoundingClientRect()
      if(r.top<innerHeight&&r.bottom>0)room.firstElementChild.style.translate='0 '+(6-12*r.bottom/(r.height+innerHeight))+'%'
      queued=false
    })
  },{passive:true})
})()
