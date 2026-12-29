// Three parametric surfaces, one studio lighting rig. Coordinates in object space.
(() => {
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const small=matchMedia('(max-width:700px)')
 if(reduced.matches || navigator.connection?.saveData || navigator.hardwareConcurrency<=2 || navigator.deviceMemory<=2 || !window.IntersectionObserver) return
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
 async function init(canvas) {
   const gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power'})
   if(!gl)return
   const asyncCompile=gl.getExtension('KHR_parallel_shader_compile')
   const program=gl.createProgram()
   for(const [kind,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
     const sh=gl.createShader(kind)
     gl.shaderSource(sh,source)
     gl.compileShader(sh)

     gl.attachShader(program,sh)
   }
   gl.linkProgram(program)
   while(asyncCompile && !gl.isContextLost() && !gl.getProgramParameter(program,asyncCompile.COMPLETION_STATUS_KHR))
     await new Promise(resolve=>requestAnimationFrame(resolve))
   if(gl.isContextLost())return
   if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
   gl.useProgram(program)
   const kind=models[canvas.dataset.model],N=small.matches?100:160,M=small.matches?26:42
   const coord=[],indices=[]
   function mesh(n,m,sphere){
     const off=indices.length,start=coord.length/2
     for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
       coord.push(2*Math.PI*i/n, Math.PI*(sphere?(j/m-.5)*.9998:2*j/m))
       if(i<n && j<m){
         const a=start+i*(m+1)+j,b=a+m+1
         indices.push(a,b,a+1,b,b+1,a+1)
       }
     }
     return [indices.length-off,off*2]
   }
   const main=mesh(N,M,kind===0),ball=mesh(32,16,true)
   for (const [type,data] of [[gl.ARRAY_BUFFER,new Float32Array(coord)],[gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices)]]) {
     gl.bindBuffer(type,gl.createBuffer());gl.bufferData(type,data,gl.STATIC_DRAW)
   }
   const loc=gl.getAttribLocation(program,'coord')
   gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0)
   gl.enable(gl.DEPTH_TEST)
   const uniform=Object.fromEntries(['kind','time','turn','shift','tint','bead'].map(k=>[k,gl.getUniformLocation(program,k)]))
   gl.uniform1f(uniform.kind,kind)
   let ready=false
   let x=0,spin=0,last=0,raf,visible=false,lost=false,clock=0,pace=0
   const tint=[...palette[+document.body.dataset.look]]
   const wrap=canvas.parentElement
   let width=canvas.clientWidth
   new ResizeObserver(()=>{width=canvas.clientWidth}).observe(canvas)
   function render(now){
     if(!visible||lost||document.hidden||reduced.matches){if(lost||reduced.matches){ready=false;wrap.classList.remove('ready')}last=0;return}
     raf=requestAnimationFrame(render)
     const dt=last?now-last:0
     if(dt && dt<(small.matches?32:15)+pace)return
     if(dt>43)pace=Math.min(24,pace+3)
     else if(dt<39)pace=Math.max(0,pace-.35)
     last=now
     clock+=Math.min(60,dt)
     const size=Math.min(small.matches?318:540,Math.round(width*Math.min(devicePixelRatio,2)))
     if(!size)return
     if(canvas.width!==size||canvas.height!==size){canvas.width=canvas.height=size;gl.viewport(0,0,size,size)}
     x+=(pointer-x)*(1-Math.pow(.88,dt/33.33))
     spin+=((+document.body.dataset.look)*1.5-spin)*(1-Math.pow(.93,dt/33.33))
     gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
     gl.uniform1f(uniform.time,clock*.00037)
     gl.uniform1f(uniform.turn,spin)
     gl.uniform1f(uniform.shift,x)
     const target=palette[+document.body.dataset.look]
     for(let j=0;j<3;j++)tint[j]+=(target[j]-tint[j])*(1-Math.pow(.81,dt/33.33))
     gl.uniform3fv(uniform.tint,tint)
     for(let i=0;i<=(kind===2?0:2);i++){
       gl.uniform1f(uniform.bead,i)
       const [count,offset]=i?ball:main
       gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,offset)
     }
     if(!ready){wrap.classList.add('ready');ready=true}
   }
   function schedule(){cancelAnimationFrame(raf);raf=requestAnimationFrame(render)}
   canvas.addEventListener('webglcontextlost',()=>{lost=true;schedule()})
   document.addEventListener('visibilitychange',schedule)
   reduced.addEventListener('change',schedule)
   new IntersectionObserver(([e])=>{visible=e.isIntersecting;schedule()},{rootMargin:'0px'}).observe(canvas)
 }
 const lazy=new IntersectionObserver(entries=>entries.forEach(e=>{
   if(!e.isIntersecting)return
   lazy.unobserve(e.target)
   init(e.target).catch(err=>console.warn('Static material',err.message))
 }),{rootMargin:'650px 0px'})
 document.querySelectorAll('canvas').forEach(c=>lazy.observe(c))
})()
