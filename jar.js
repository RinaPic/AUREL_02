// Faceted lathed bottle, with separate stopper, body, collar and gilt lips.
// A studio photograph supplies the amber colour and internal refractions.
// The bevels, changes in silhouette and softboxes are rendered in 3D.
;(async function jar(T){
  if(!T)return
  const canvas=document.createElement('canvas')
  const opts={antialias:true,alpha:true,powerPreference:'low-power',preserveDrawingBuffer:true}
  const gl=canvas.getContext('webgl2',opts)||canvas.getContext('webgl',opts)
  if(!gl)return
  const renderer=new T.WebGLRenderer({...opts,canvas,context:gl})
  const display=document.createElement('canvas')
  const output=display.getContext('2d')
  const probe=document.createElement('canvas')
  probe.width=probe.height=1
  const sample=probe.getContext('2d',{willReadFrequently:true})
  if(!output||!sample)return
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-1.29,1.29,1.29,-1.29,.1,20)
  camera.position.z=6
  const bottle=new T.Group()
  scene.add(bottle)
  const source=one('.tray')
  if(source.src.startsWith('file:')){
    const local=document.createElement('script')
    local.src='assets/local-case.js'
    await new Promise(done=>{
      local.onload=local.onerror=done
      document.head.append(local)
    })
    if(!source.src.startsWith('data:'))return
  }
  try{await source.decode()}catch{return}
  const surface=document.createElement('canvas')
  surface.width=source.naturalWidth
  surface.height=source.naturalHeight
  const textureContext=surface.getContext('2d')
  textureContext.drawImage(source,0,0)
  try{textureContext.getImageData(0,0,1,1)}catch{return}
  const map=new T.CanvasTexture(surface)
  const vertexShader=`
  varying vec3 pos, nrm;
  varying vec2 st;
  void main(){
    vec4 world=modelMatrix*vec4(position,1.);
    pos=world.xyz;
    nrm=normalize(normalMatrix*normal);
    st=uv;
    gl_Position=projectionMatrix*viewMatrix*world;
  }`
  const fragmentShader=`
  varying vec3 pos,nrm;
  varying vec2 st;
  uniform sampler2D ref;
  uniform float part;
  uniform float spot;
  uniform float sweep;
  float strip(float x,float k,float spread){
    float a=(x-k)/spread;
    return exp(-a*a);
  }
  void main(){
    vec3 n=normalize(nrm);
    float facing=clamp(n.z,0.,1.);
    vec3 r=reflect(normalize(vec3(pos.xy*.117,-1.)),n);
    float f=pow(1.-facing,3.);
    float x=pos.x, y=pos.y;
    float u=.5+x*.267;
    float v=1.-(.384-y*.267);
    vec2 tex=vec2(u,v);
    float az=fract(st.s+.5)-.5;
    if(part==1.){
      // The engraving follows the circumference of the collar.
      tex.x=.5+sin(clamp(az*6.283,-1.10,1.10))*.161;
      if(abs(az)>.112)tex.x=.392+.016*cos(az*66.);
    }
    vec3 body=texture2D(ref,tex).rgb;
    if(dot(body,body)<.00001)discard;
    float bevel=1.-smoothstep(.0,.024,min(st.t,1.-st.t));
    float lum=dot(body,vec3(.28,.59,.13));
    vec3 honey=mix(vec3(.27,.085,.012),vec3(1.,.68,.13),.52+.45*sin(27.*r.x+32.*r.y));
    float edge=smoothstep(.0,.12,body.g-body.r+.012);
    body=mix(body,honey,edge*.89);
    float sx=r.x+spot*.21+pos.x*.13;
    float white=strip(sx,-.47,.032)+.54*strip(sx,.66,.068)+.48*strip(sx,.26,.012);
    float panel=.16*strip(sx,-.72,.17)+.19*strip(sx,.97,.1);
    float flash=strip(x+.28*y,sweep,.082);
    vec3 reflected=vec3(1.,.88,.67)*(white+panel);
    if(part==1.){
      body*=.67+panel*2.7+strip(x,.26,.12)*.5;
      body+=reflected*.35;
    }else if(part==2.){
      body=vec3(1.,.66,.21)*(.34+.5*abs(n.y)+.24*sin(11.*sx))+reflected*.78;
    }else{
      float cut=abs(n.y);
      float facets=.83+.16*cos(r.x*17.+r.y*9.);
      float ridge=pow(1.-min(1.,abs(sin(3.14159*st.t))),12.);
      body*=mix(facets,1.,.34)+.12*lum;
      float inner=strip(x,0.,.56)*strip(y,-.405,.315);
      body+=vec3(1.,.51,.08)*inner*(.23+.055*cos(5.*sx));
      body+=reflected*(.41+.61*cut+.4*f);
      body+=vec3(1.,.82,.46)*strip(sx,.42,.055)*(.3+.36*ridge);
      body+=vec3(1.,.68,.28)*(.18*ridge+.28*f);
      body+=vec3(1.,.93,.75)*bevel*(.16+.28*cut);
    }
    body+=vec3(1.,.81,.41)*flash*(.20+.46*bevel+.34*abs(n.y));
    gl_FragColor=vec4(body,1.);
  }`
  const uniforms={spot:{value:0},ref:{value:map},sweep:{value:-2}}
  // Each pair defines height and circumradius. Narrow paired corners cut
  // secondary facets along the long edges of the octagonal body.
  function lathe(profile,sides,part,bevel=false){
    const xyz=[],uv=[]
    const n=bevel?sides*2:sides
    const point=(i,j)=>{
      const [y,r,off=0]=profile[j]
      const a=2*Math.PI*((bevel?(Math.floor(i/2)+(i%2?.56:.44))/sides:i/sides)+off)
      return [Math.sin(a)*r,y,Math.cos(a)*r]
    }
    for(let j=0;j<profile.length-1;j++)for(let i=0;i<n;i++){
      for(const [a,b] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
        xyz.push(...point(i+a,j+b));uv.push((i+a)/n,b)
      }
    }
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.computeVertexNormals()
    const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{...uniforms,part:{value:part}}})
    bottle.add(new T.Mesh(geometry,material))
  }
  lathe([[-1.06,.64],[-1.032,.78],[-.965,.85],[-.73,.981],[-.63,1], [.084,1],[.137,.985],[.338,.746],[.387,.624],[.41,.56]],8,0,true)
  lathe([[.39,.58],[.606,.58]],128,1)
  for(const h of [.394,.61])lathe([[h-.024,.567],[h-.01,.604],[h+.012,.607],[h+.027,.56]],96,2)
  lathe([[.638,.528],[.687,.603,.025],[.79,.638],[.9,.577,.025],[.988,.444],[1.046,.285,.025],[1.06,0]],20,0)
  const recess=[
    [34,7],[66,7],[74,11],[77,19],[74,26],[74,34],[81,36],[90,45],
    [90,74],[81,91],[75,93],[25,93],[19,91],[10,74],[10,45],[19,36],
    [26,34],[26,26],[23,19],[26,11],
  ]
  function setReady(ready){
    if(viewer.classList.contains('ready')===ready)return
    viewer.classList.toggle('ready',ready)
    boxPosition()
  }
  function showFrame(){
    const side=canvas.width
    // Keep the tray photograph exposed until WebGL supplies a usable frame.
    // Present the recess and the crystal as one 2D layer inside the CSS 3D box.
    sample.clearRect(0,0,1,1)
    sample.drawImage(canvas,side*.38,side*.56,side*.24,side*.23,0,0,1,1)
    const [red,green,blue,alpha]=sample.getImageData(0,0,1,1).data
    if(alpha<160||red+green+blue<48){
      setReady(false)
      return false
    }
    if(display.width!==side||display.height!==side)display.width=display.height=side
    output.clearRect(0,0,side,side)
    output.beginPath()
    for(const [x,y] of recess)output.lineTo(side*x/100,side*y/100)
    output.closePath()
    const shade=output.createRadialGradient(side*.5,side*.5,0,side*.5,side*.5,side*.56)
    shade.addColorStop(0,'#04130a')
    shade.addColorStop(1,'#010802')
    output.fillStyle=shade
    output.fill()
    output.drawImage(canvas,0,0)
    setReady(true)
    return true
  }
  let angle=0,goal=0,shine=0,shineGoal=0,raf=0,drag=null
  let opening=null
  viewer.addEventListener('unveil',()=>{
    if(paused||reduced.matches||drag)return
    opening=performance.now()
    queue()
  })
  function paint(time){
    raf=0
    if(gl.isContextLost()||!viewer.clientWidth){
      setReady(false)
      return
    }
    const k=reduced.matches||paused?1:.16
    if(k===1||!desired||active!==3)opening=null
    const progress=opening===null?1:clamp((time-opening)/1800)
    if(progress===1)opening=null
    // Slowly turn the complete bottle, then settle with the engraving forward.
    const reveal=.34*Math.sin(Math.PI*ease(progress))
    uniforms.sweep.value=mix(-1.6,1.6,ease(progress,.12,.96))
    angle=mix(angle,goal,k);shine=mix(shine,shineGoal,k)
    bottle.rotation.y=angle+reveal;uniforms.spot.value=shine+.65*Math.sin((angle+reveal)*3)
    try{
      renderer.render(scene,camera)
      if(!showFrame())return
    }catch{
      setReady(false)
      return
    }
    if(opening!==null||Math.abs(angle-goal)+Math.abs(shine-shineGoal)>.0003)queue()
  }
  function queue(){if(!raf)raf=requestAnimationFrame(paint)}
  function size(){
    const side=Math.max(1,Math.min(1000,Math.round(viewer.clientWidth*Math.max(2,devicePixelRatio))))
    renderer.setSize(side,side,false);queue()
  }
  function takeControl(){
    if(opening===null)return
    opening=null
    angle=goal=bottle.rotation.y
  }
  turnJar=(a,absolute=false)=>{takeControl();goal=absolute?Math.round(goal/(2*Math.PI))*2*Math.PI+a:goal+a;queue()}
  viewer.addEventListener('pointerdown',e=>{
    if(e.target.closest('button')||e.button!==0)return
    takeControl()
    drag={x:e.clientX,angle:goal};viewer.setPointerCapture(e.pointerId)
  })
  viewer.addEventListener('pointermove',e=>{
    if(drag)goal=drag.angle+(e.clientX-drag.x)*5/viewer.clientWidth
    if(!paused&&!reduced.matches)shineGoal=(e.clientX-viewer.getBoundingClientRect().left)/viewer.clientWidth*2-1
    queue()
  })
  viewer.addEventListener('lostpointercapture',()=>drag=null)
  viewer.addEventListener('keydown',e=>{
    if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();turnJar(e.key==='ArrowLeft'?-.39:.39)}
  })
  all('.spin button').forEach((b,i)=>b.onclick=()=>turnJar(i?.62:-.62))
  display.setAttribute('aria-hidden','true')
  viewer.prepend(display);size()
  new ResizeObserver(size).observe(viewer)
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault()
    setReady(false)
  })
  canvas.addEventListener('webglcontextrestored',queue)
})(window.THREE)
