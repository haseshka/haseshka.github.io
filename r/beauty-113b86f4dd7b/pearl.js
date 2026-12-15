// A closed, folded porcelain ribbon. Parametric mesh with analytic studio reflections.
(() => {
  const mount=document.querySelector('.art'), canvas=mount.querySelector('canvas')
  const reduce=matchMedia('(prefers-reduced-motion:reduce)')
  mount.dataset.mode='static'
  if(reduce.matches || navigator.connection?.saveData || navigator.hardwareConcurrency<=2 ||
     navigator.deviceMemory<=2 || !window.IntersectionObserver) return
  let active=false, frame, last=0
  const stop=()=>{active=false;cancelAnimationFrame(frame);mount.dataset.mode='static'}
  canvas.addEventListener('webglcontextlost',stop)
  reduce.addEventListener?.('change',()=>{if(reduce.matches)stop()})
  function init() {
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power'})
    if(!gl)return
    const program=gl.createProgram()
    function add(kind,code){
      const s=gl.createShader(kind)
      gl.shaderSource(s,code)
      gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error('shader')
      gl.attachShader(program,s)
    }
    add(gl.VERTEX_SHADER,`
      attribute vec2 uv;
      uniform float angle;
      varying vec3 normal,position;
      mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
      vec3 ribbon(vec2 p){
        float u=p.x, v=p.y;
        vec2 crossSection=rot(1.5*u+.38*sin(angle))*vec2(.325*cos(v),.096*sin(v));
        float r=.58+.062*cos(3.*u)+crossSection.x;
        vec3 q=vec3(r*cos(u),r*sin(u),.196*sin(3.*u)+crossSection.y);
        q.xz=rot(.36*sin(angle*1.7))*q.xz;
        q.yz=rot(.45+.28*cos(angle))*q.yz;
        q.xy=rot(angle)*q.xy;
        return q;
      }
      void main(){
        position=ribbon(uv);
        normal=normalize(cross(ribbon(uv+vec2(.003,0.))-ribbon(uv-vec2(.003,0.)),
                               ribbon(uv+vec2(0.,.003))-ribbon(uv-vec2(0.,.003))));
        gl_Position=vec4(position.xy,-position.z*.6,1.);
      }`)
    add(gl.FRAGMENT_SHADER,`
      precision mediump float;
      varying vec3 normal,position;
      void main(){
        vec3 n=normalize(normal),v=vec3(0.,0.,1.);
        vec3 r=reflect(-v,n);
        float f=pow(1.-abs(n.z),2.3);
        float lit=.5+.5*dot(n,normalize(vec3(-.6,.95,.4)));
        vec3 color=mix(vec3(.24,.086,.07),vec3(.99,.88,.72),lit);
        color*=.78+.22*smoothstep(-.4,.15,position.z);
        color+=.13*vec3(sin(r.y*5.),sin(r.y*5.+1.),cos(r.x*4.))*f;
        color+=vec3(.48,.43,.36)*pow(max(0.,1.-abs(r.y-.42)),12.);
        color+=vec3(.33,.31,.29)*pow(max(0.,1.-abs(r.x+.56)),24.);
        color+=vec3(.27,.18,.14)*f;
        gl_FragColor=vec4(color,1.);
      }`)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))return
    gl.useProgram(program)
    const coords=[],idx=[],N=128,M=28
    for(let i=0;i<=N;i++)for(let j=0;j<=M;j++){
      coords.push(2*Math.PI*i/N,2*Math.PI*j/M)
      const a=i*(M+1)+j,b=a+M+1
      if(i<N && j<M)idx.push(a,b,a+1,b,b+1,a+1)
    }
    function buffer(type,data){
      gl.bindBuffer(type,gl.createBuffer())
      gl.bufferData(type,data,gl.STATIC_DRAW)
    }
    buffer(gl.ARRAY_BUFFER,new Float32Array(coords))
    buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx))
    const loc=gl.getAttribLocation(program,'uv'),angle=gl.getUniformLocation(program,'angle')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0)
    gl.enable(gl.DEPTH_TEST)
    function draw(t){
      if(!active)return
      frame=requestAnimationFrame(draw)
      if(t-last<33)return
      last=t
      const size=Math.min(560,Math.round(canvas.clientWidth*Math.min(devicePixelRatio,2)))
      if(canvas.width!==size)canvas.width=canvas.height=size
      gl.viewport(0,0,size,size)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.uniform1f(angle,t*.00018+mount.getBoundingClientRect().top/innerHeight*1.25)
      gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_SHORT,0)
      mount.dataset.mode='webgl'
    }
    return draw
  }
  let draw
  new IntersectionObserver(([entry])=>{
    active=entry.isIntersecting && !reduce.matches
    cancelAnimationFrame(frame)
    if(!active)return
    try{
      if(!draw)draw=init()
      if(draw)frame=requestAnimationFrame(draw)
    }catch{stop()}
  },{rootMargin:'80px'}).observe(mount)
})()
