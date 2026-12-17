// Three parametric surfaces, one studio lighting rig. Coordinates in object space.
(() => {
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const small=matchMedia('(max-width:700px)')
 if(reduced.matches || navigator.connection?.saveData || !window.IntersectionObserver) return
 const vs=`
 attribute vec2 coord;
 uniform float time,turn,kind,shift,bead;
 varying vec3 normal,position;
 mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 vec3 surface(vec2 p){
   float u=p.x, v=p.y;
   float t=time+turn;
   vec3 q;
   if(bead>0.){
     q=vec3(cos(u)*cos(v),sin(u)*cos(v),sin(v))*(bead<1.5?.083:.048);
     q+=vec3(bead<1.5?.63:-.58,bead<1.5?.59:-.69,.2+.12*cos(t));
   }else if(kind<.5){
     // Closed, inflated lobes, with a subtle alternating twist.
     float petal=pow(.5+.5*cos(u*6.),.54);
     float radius=(.42+(.48+.045*sin(t*2.))*petal)*cos(v);
     float thick=.235+.045*petal;
     q=vec3(radius*cos(u),radius*sin(u),thick*sin(v)+radius*radius*.19*sin(3.*u+t));
   }else{
     float twist=kind<1.5?1.5:2.;
     float wave=kind<1.5?.09:.18;
     vec2 tube=rot(twist*u+t*.85)*vec2((kind<1.5?.203:.27)*cos(v),.115*sin(v));
     float radius=(kind<1.5?.615:.53)+tube.x+wave*cos(3.*u+time);
     q=vec3(radius*cos(u),radius*sin(u),.215*sin(3.*u+time)+tube.y);
     if(kind>1.5)q.y*=.82;
   }
   q.xz=rot(.36*sin(t*1.35)+shift)*q.xz;
   q.yz=rot(.33*cos(t)+(kind>1.5?.58:.1))*q.yz;
   q.xy=rot(t*.73+kind*.55)*q.xy;
   return q;
 }
 void main(){
   position=surface(coord);
   vec2 eps=vec2(.004,0.);
   normal=normalize(cross(surface(coord+eps)-surface(coord-eps),surface(coord+eps.yx)-surface(coord-eps.yx)));
   gl_Position=vec4(position.xy,-position.z*.7,1.);
 }`
 const fs=`
 precision highp float;
 varying vec3 normal,position;
 uniform float time,turn,kind,shift,bead;
 uniform vec3 tint;
 float panel(float x,float edge,float w){return 1.-smoothstep(edge,edge+w,abs(x));}
 void main(){
   vec3 n=normalize(normal);
   vec3 r=reflect(normalize(vec3(position.xy*.25,-1.)),n);
   float y=r.y+.27*r.x+.16*sin(4.*r.z+shift+time*.42)+.085*cos(r.x*6.+turn);
   vec3 chrome=mix(vec3(.055,.058,.098),vec3(.81,.88,.99),smoothstep(-.4,.64,y));
   chrome=mix(chrome,vec3(.9,.95,1.),smoothstep(.76,1.,r.z)*.76);
   chrome=mix(chrome,vec3(.055,.063,.12),panel(y-.28,.068,.035)*.95);
   chrome=mix(chrome,vec3(.86,.9,1.),panel(y+.53,.128,.09)*.89);
   chrome+=vec3(.85)*panel(y-.52,.075,.075);
   chrome+=vec3(.97)*panel(y+.1,.036,.025)*smoothstep(-.9,-.35,r.z);
   chrome+=vec3(.85)*panel(r.x-.58+.25*r.z,.058,.048)*smoothstep(-.42,.24,r.y);
   chrome*=1.-.86*panel(r.x+.62-.22*r.y,.1,.049)*smoothstep(-.52,.55,r.z);
   chrome=mix(chrome,tint,.67*panel(y+.8,.083,.15));
   chrome=mix(chrome,vec3(.25,.38,1.),.52*panel(r.x+.75,.12,.19));
   chrome+=vec3(.37)*pow(1.-abs(n.z),3.);
   gl_FragColor=vec4(chrome,1.);
 }`
 const models={bloom:0,loop:1,curl:2}
 const palette=[[.87,.016,.075],[.028,.13,.98],[.85,.61,1]]
 let pointer=0
 addEventListener('pointermove',e=>{pointer=e.clientX/innerWidth-.5},{passive:true})
 function meshData(N,M,kind){
   const coord=[],indices=[]
   function append(n,m,sphere){
     const offset=indices.length,start=coord.length/2
     for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
       coord.push(2*Math.PI*i/n,Math.PI*(sphere?(j/m-.5)*.9998:2*j/m))
       if(i<n&&j<m){
         const a=start+i*(m+1)+j,b=a+m+1
         indices.push(a,b,a+1,b,b+1,a+1)
       }
     }
     return [indices.length-offset,offset*2]
   }
   const main=append(N,M,kind===0),ball=append(32,16,true)
   return {coordinates:new Float32Array(coord),indices:new Uint16Array(indices),main,ball}
 }
 function drawScene(gl,uniform,kind,main,ball){
   for(let i=0;i<=(kind===2?0:2);i++){
     gl.uniform1f(uniform.bead,i)
     const [count,offset]=i?ball:main
     gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,offset)
   }
 }
 async function init(canvas) {
   const gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power'})
   if(!gl)return
   const kind=models[canvas.dataset.model],hero=kind===0
   const program=gl.createProgram(),shaders=[]
   const parallel=gl.getExtension('KHR_parallel_shader_compile')
   for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
     const shader=gl.createShader(type)
     gl.shaderSource(shader,source)
     gl.compileShader(shader)
     gl.attachShader(program,shader)
     shaders.push(shader)
   }
   gl.linkProgram(program)
   if(parallel){
     while(!gl.getProgramParameter(program,parallel.COMPLETION_STATUS_KHR)){
       if(gl.isContextLost())return
       await new Promise(resolve=>setTimeout(resolve,16))
     }
   }
   if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
     const reason=gl.getProgramInfoLog(program)
     shaders.forEach(shader=>gl.deleteShader(shader))
     gl.deleteProgram(program)
     throw Error(reason)
   }
   shaders.forEach(shader=>gl.deleteShader(shader))
   gl.useProgram(program)
   const {coordinates,indices,main,ball}=meshData(small.matches?100:160,small.matches?26:42,kind)
   for(const [type,data] of [[gl.ARRAY_BUFFER,coordinates],[gl.ELEMENT_ARRAY_BUFFER,indices]]){
     gl.bindBuffer(type,gl.createBuffer());gl.bufferData(type,data,gl.STATIC_DRAW)
   }
   const loc=gl.getAttribLocation(program,'coord')
   gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0)
   gl.enable(gl.DEPTH_TEST)
   const uniform=Object.fromEntries(['kind','time','turn','shift','tint','bead'].map(k=>[k,gl.getUniformLocation(program,k)]))
   gl.uniform1f(uniform.kind,kind)
   let x=0,spin=0,last=0,raf,visible=false,lost=false,clock=0
   const tint=[...palette[+document.body.dataset.look]]
   const wrap=canvas.parentElement
   // Cache layout dimensions outside the rendering loop.
   let width=0,base=0,density=0,size=0
   function measure(){
    width=canvas.clientWidth
    base=canvas.getBoundingClientRect().top+scrollY
   }
   const glMax=Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),gl.getParameter(gl.MAX_VIEWPORT_DIMS)[0])
   measure()
   const resizeObserver=new ResizeObserver(measure)
   resizeObserver.observe(wrap)
   // Upload first frame once before lower sections enter the viewport.
   function render(now){
     if(!visible||lost||document.hidden||reduced.matches){if(lost||reduced.matches)wrap.classList.remove('ready');last=0;return}
     raf=requestAnimationFrame(render)
     const dt=last?now-last:0
     last=now
     const elapsed=Math.min(60,dt)
     clock+=elapsed
     // Keep the drawing buffer stable at the device pixel density.
     // Reallocate only on an actual resize or density change.
     const dpr=devicePixelRatio||1
     const next=Math.min(glMax,Math.max(1,Math.round(width*dpr)))
     if(density!==dpr||size!==next){
       density=dpr;size=next
       canvas.width=canvas.height=size
       gl.viewport(0,0,size,size)
     }
     const smoothing=elapsed/(1000/30)
     const amount=weight=>1-Math.pow(1-weight,smoothing)
     x+=(pointer-x)*amount(.12)
     spin+=((+document.body.dataset.look)*1.5-spin)*amount(.07)
     gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
     gl.uniform1f(uniform.time,clock*.00037)
     gl.uniform1f(uniform.turn,spin)
     gl.uniform1f(uniform.shift,x)
     const target=palette[+document.body.dataset.look]
     for(let j=0;j<3;j++)tint[j]+=(target[j]-tint[j])*amount(.19)
     gl.uniform3fv(uniform.tint,tint)
     drawScene(gl,uniform,kind,main,ball)
     if(!wrap.classList.contains('ready'))wrap.classList.add('ready')
   }
   if(!hero){
     // Warm the lower scene's shader while its poster is still off screen.
     gl.viewport(0,0,1,1)
     gl.uniform3fv(uniform.tint,tint)
     drawScene(gl,uniform,kind,main,ball)
   }
   function schedule(){cancelAnimationFrame(raf);raf=requestAnimationFrame(render)}
   const visibilityObserver=new IntersectionObserver(([e])=>{
     visible=e.isIntersecting
     schedule()
   })
   visibilityObserver.observe(canvas)
   const listeners=new AbortController()
   const options={signal:listeners.signal}
   canvas.addEventListener('webglcontextlost',event=>{
     event.preventDefault()
     lost=true
     wrap.classList.remove('ready')
     cancelAnimationFrame(raf)
   },options)
   canvas.addEventListener('webglcontextrestored',()=>{
     listeners.abort()
     resizeObserver.disconnect()
     visibilityObserver.disconnect()
     init(canvas).catch(()=>{})
   },options)
   document.addEventListener('visibilitychange',schedule,options)
   reduced.addEventListener('change',schedule,options)
 }
 // The cover starts after the portrait. Lower scenes compile near their section.
 const idle=callback=>window.requestIdleCallback?requestIdleCallback(callback,{timeout:350}):setTimeout(callback,0)
 function prepare(canvas){
   idle(()=>{init(canvas).catch(()=>{/* The approved static render stays visible. */})})
 }
 // Chromium configurations without parallel compile can stall on the first
 // WebGL draw. Keep the two lower scenes off the page's animation thread.
 function lowerWorker(){
   const scenes=new Map()
   const frame=typeof requestAnimationFrame==='function'?requestAnimationFrame:cb=>setTimeout(()=>cb(performance.now()),16)
   const cancel=typeof cancelAnimationFrame==='function'?cancelAnimationFrame:clearTimeout
   function open(scene){
     const {canvas,kind,vs,fs,N,M}=scene
     const gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power'})
     if(!gl)throw Error('WebGL unavailable in worker')
     const program=gl.createProgram()
     for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
       const shader=gl.createShader(type)
       gl.shaderSource(shader,source);gl.compileShader(shader)
       gl.attachShader(program,shader);gl.deleteShader(shader)
     }
     gl.linkProgram(program)
     if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
     gl.useProgram(program)
     const {coordinates,indices,main,ball}=meshData(N,M,kind)
     for(const [type,data] of [[gl.ARRAY_BUFFER,coordinates],[gl.ELEMENT_ARRAY_BUFFER,indices]]){
       gl.bindBuffer(type,gl.createBuffer());gl.bufferData(type,data,gl.STATIC_DRAW)
     }
     const loc=gl.getAttribLocation(program,'coord')
     gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0)
     gl.enable(gl.DEPTH_TEST)
     const uniform=Object.fromEntries(['kind','time','turn','shift','tint','bead'].map(k=>[k,gl.getUniformLocation(program,k)]))
     gl.uniform1f(uniform.kind,kind)
     gl.viewport(0,0,1,1)
     drawScene(gl,uniform,kind,main,ball)
     Object.assign(scene,{gl,uniform,main,ball,maximum:Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),gl.getParameter(gl.MAX_VIEWPORT_DIMS)[0]),size:0,last:0,lost:false,ready:false,aa:gl.getContextAttributes().antialias})
   }
   function render(scene,now){
     if(!scene.active||scene.lost){scene.last=0;scene.raf=undefined;return}
     scene.raf=frame(next=>render(scene,next))
     const elapsed=scene.last?Math.min(60,now-scene.last):0
     scene.last=now;scene.clock+=elapsed
     const amount=w=>1-Math.pow(1-w,elapsed/(1000/30))
     const {gl,canvas,uniform}=scene
     const size=Math.max(1,Math.min(scene.maximum,scene.density))
     if(size!==scene.size){
       canvas.width=canvas.height=size;scene.size=size
       gl.viewport(0,0,size,size)
     }
     scene.x+=(scene.targetShift-scene.x)*amount(.12)
     scene.spin+=(scene.look*1.5-scene.spin)*amount(.07)
     for(let j=0;j<3;j++)scene.tint[j]+=(scene.palette[scene.look][j]-scene.tint[j])*amount(.19)
     gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
     gl.uniform1f(uniform.time,scene.clock*.00037)
     gl.uniform1f(uniform.turn,scene.spin)
     gl.uniform1f(uniform.shift,scene.x)
     gl.uniform3fv(uniform.tint,scene.tint)
     drawScene(gl,uniform,scene.kind,scene.main,scene.ball)
     if(!scene.ready||scene.reported!==size){
       scene.ready=true;scene.reported=size
       postMessage({id:scene.kind,ready:true,size,aa:scene.aa})
     }
   }
   function start(scene){
     if(scene.active&&!scene.lost&&scene.raf===undefined)scene.raf=frame(now=>render(scene,now))
   }
   self.onmessage=({data})=>{
     if(data.canvas){
       const scene={...data,last:0,clock:0,x:0,spin:0,tint:[...data.palette[data.look]]}
       scenes.set(data.kind,scene)
       try{
         open(scene)
         scene.canvas.addEventListener('webglcontextlost',event=>{
           event.preventDefault();scene.lost=true
           if(scene.raf!==undefined)cancel(scene.raf)
           scene.raf=undefined
           postMessage({id:scene.kind,ready:false})
         })
         scene.canvas.addEventListener('webglcontextrestored',()=>{
           try{open(scene);start(scene)}catch{postMessage({id:scene.kind,failed:true})}
         })
         start(scene)
       }catch{postMessage({id:data.kind,failed:true})}
     }else{
       const scene=scenes.get(data.kind)
       if(!scene)return
       if(!scene.active&&data.active)scene.ready=false
       Object.assign(scene,data)
       start(scene)
     }
   }
 }
 let worker,workerDisabled=false
 const transfers=new Map()
 function renderer(canvas){
   if(workerDisabled||!/Chrome\//.test(navigator.userAgent)||!window.Worker||!canvas.transferControlToOffscreen)return false
   if(!worker){
     const source=URL.createObjectURL(new Blob([meshData.toString(),drawScene.toString(),'('+lowerWorker.toString()+')()'],{type:'text/javascript'}))
     try{worker=new Worker(source)}catch{workerDisabled=true;return false}finally{URL.revokeObjectURL(source)}
     worker.onmessage=({data})=>{
       const scene=transfers.get(data.id)
       if(!scene)return
       if(data.failed){scene.fallback();return}
       if(data.ready){scene.canvas.dataset.bufferSize=data.size;scene.canvas.dataset.antialias=data.aa}
       scene.paint()
       scene.canvas.parentElement.classList.toggle('ready',data.ready&&!reduced.matches)
     }
     worker.onerror=()=>{
       workerDisabled=true
       for(const scene of transfers.values())scene.fallback()
       worker.terminate()
     }
   }
   const kind=models[canvas.dataset.model],controller=new AbortController()
   let visible=false,width=canvas.clientWidth,base=canvas.getBoundingClientRect().top+scrollY,scheduled=false,observer,resize
   const payload=()=>({kind,active:visible&&!document.hidden&&!reduced.matches,look:+document.body.dataset.look,
     density:Math.max(1,Math.round(width*(devicePixelRatio||1))),targetShift:pointer})
   const paint=()=>{if(reduced.matches)canvas.parentElement.classList.remove('ready')}
   function send(){
     if(scheduled)return
     scheduled=true
     requestAnimationFrame(()=>{
       scheduled=false
       if(!controller.signal.aborted){paint();worker.postMessage(payload())}
     })
   }
   function fallback(){
     controller.abort();observer?.disconnect();resize?.disconnect();stateObserver.disconnect()
     transfers.delete(kind)
     const replacement=document.createElement('canvas')
     replacement.dataset.model=canvas.dataset.model
     canvas.parentElement.classList.remove('ready')
     canvas.replaceWith(replacement)
     prepare(replacement)
   }
   const stateObserver=new MutationObserver(send)
   transfers.set(kind,{canvas,fallback,paint})
   try{
     const offscreen=canvas.transferControlToOffscreen()
     worker.postMessage({...payload(),canvas:offscreen,vs,fs,palette,N:small.matches?100:160,M:small.matches?26:42},[offscreen])
   }catch{fallback();return true}
   observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;send()})
   observer.observe(canvas)
   resize=new ResizeObserver(()=>{width=canvas.clientWidth;base=canvas.getBoundingClientRect().top+scrollY;send()})
   resize.observe(canvas.parentElement)
   stateObserver.observe(document.body,{attributes:true,attributeFilter:['data-look']})
   const options={signal:controller.signal,passive:true}
   addEventListener('scroll',send,options)
   addEventListener('pointermove',send,options)
   addEventListener('resize',send,options)
   document.addEventListener('visibilitychange',send,options)
   reduced.addEventListener('change',send,options)
   return true
 }
 const approaching=new IntersectionObserver(entries=>{
   for(const entry of entries){
     if(!entry.isIntersecting)continue
     approaching.unobserve(entry.target)
     if(!renderer(entry.target))prepare(entry.target)
   }
 },{rootMargin:'1050px'})
 for(const canvas of document.querySelectorAll('canvas')){
   if(canvas.closest('.hero')){if(!renderer(canvas))prepare(canvas)}
   else approaching.observe(canvas)
 }
})()
