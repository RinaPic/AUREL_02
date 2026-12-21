// Still photographs and short, time-based dissolves on native scroll.
const one = (s,root=document)=>root.querySelector(s)
const all = (s,root=document)=>Array.from(root.querySelectorAll(s))
const clamp = (x,a=0,b=1)=>Math.max(a,Math.min(x,b))
const mix = (a,b,t)=>a+(b-a)*t
function ease(x,a=0,b=1){
  const t=clamp((x-a)/(b-a))
  return t*t*t*(10+t*(6*t-15))
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const hover=matchMedia('(hover:hover)')
const stage=one('.stage'), film=one('.film'), shots=all('.still'), photos=all('.still img')
const chapters=[...shots,one('#gift')], controls=one('.film-controls')
const next=one('.next'), pause=one('.motion'), frames=one('.frames')
const canvas=one('#light'), g=canvas.getContext('2d')
const mist=one('#mist')
const dissolveMs=940, pourMs=1450
const chapterReadTime=420
film.style.setProperty('--dissolve',dissolveMs+'ms')
let joining=false
let mistPlaying=false
function smokeMotion(run){
  if(mistPlaying===run)return
  mistPlaying=run
  if(run)mist.play().catch(()=>{})
  else mist.pause()
}
const names=['origin','craft','pour','gift']
const links=all('nav a')
let width,height,stops,rects,portrait,step
let active=-1,paused=false,elapsed=0,frame=0,last=0
let lastScrollY=0,chapterHoldUntil=0
let pointer=.45,lightX=.45,pointerY=.4,lightY=.4,changed=0,old=-1
const measurePhoto=(img,i)=>{
  const position=getComputedStyle(img).objectPosition.split(' ').map(parseFloat)
  const aspect=i===2&&portrait?941/1672:1672/941
  const w=Math.max(img.clientWidth,img.clientHeight*aspect),h=w/aspect
  return {w,h,x:img.offsetLeft+(img.clientWidth-w)*position[0]/100,y:(img.clientHeight-h)*position[1]/100,
    top:img.offsetTop,narrow:img.clientWidth<width}
}

function measure(){
  portrait=matchMedia('(max-aspect-ratio:1/1)').matches
  if(reduced.matches){
    stops=Object.fromEntries(names.map(n=>[n,document.getElementById(n).getBoundingClientRect().top+scrollY]))
  }else{
    width=frames.clientWidth; height=frames.clientHeight
    const pixelRatio=Math.min(1.65,devicePixelRatio)
    canvas.width=width*pixelRatio; canvas.height=height*pixelRatio
    g.setTransform(pixelRatio,0,0,pixelRatio,0,0)
    rects=photos.map(measurePhoto)
    step=(film.offsetHeight-stage.offsetHeight)/(names.length-1)
    stops=Object.fromEntries(names.map((n,i)=>[n,film.offsetTop+step*i]))
  }
  schedule()
}
function mode(){
  finishPour()
  smokeMotion(false)
  document.body.classList.toggle('cinema',!reduced.matches)
  active=-1
  chapterHoldUntil=0
  measure()
  updateNav(scrollY)
}
function plane(i){
  const r=rects[i]
  return (u,v)=>[r.x+u*r.w,r.top+r.y+v*r.h]
}
function glow(x,y,r,opacity,col='255,184,74'){
  if(x< -r||x>width+r||y< -r||y>height+r||opacity<=0)return
  const p=g.createRadialGradient(x,y,0,x,y,r)
  p.addColorStop(0,'rgba('+col+','+opacity+')')
  p.addColorStop(1,'rgba('+col+',0)')
  g.fillStyle=p; g.fillRect(x-r,y-r,r*2,r*2)
}
function shine(x,y,r,k){
  glow(x,y,r*3,k*.24)
  glow(x,y,r,k*.85,'255,235,170')
  g.save();g.translate(x,y);g.scale(1,.055);glow(0,0,4*r,k,'255,247,202');g.restore()
}
function waxLight(project,origin,opacity){
  if(paused||!hover.matches)return
  const [left,top]=project(0,0)
  const [right,bottom]=project(1,1)
  const u=clamp((lightX*width-left)/(right-left))
  const v=clamp((lightY*height-top)/(bottom-top))
  // Keep the reflection inside the sunlit wax in each photograph.
  const x=origin?clamp(u,.69,.9):clamp(u,.08,.51)
  const y=origin?clamp(v,.07,.35):clamp(v,.18,.82-x)
  const distance=Math.hypot(u-x,v-y)
  g.save();g.globalCompositeOperation='screen'
  glow(...project(x,y),height*.18,.24*opacity*(1-ease(distance,0,.27)),'255,174,55')
  g.restore()
}
// Procedural wisps. Layer soft smoke filaments over the actual fire, with
// rising buoyancy, lateral wind, and separate phases for each ribbon.
function air(project,t,k){
  g.save();g.globalCompositeOperation='screen';g.globalAlpha=k
  const [x,y]=project(.746,.87),unit=height
  if(mist.readyState>=2){
    const plume=project(.966,.87)[0]-x
    g.drawImage(mist,x-.26*plume,y-1.48*plume,plume,1.5*plume)
  }
  glow(...project(.05,.022),width*.56,.15+.08*Math.sin(t*.56))
  glow(...project(.817,.23),width*.17,.12+.07*Math.sin(t*.85))
  // Highlights stay on the wax on narrow and wide displays.
  const flares=portrait
    ? [[.665,.151,8,0],[.723,.209,9,2.1],[.709,.106,7,4.2]]
    : [[.826,.346,11,0],[.701,.181,10,2.1],[.795,.239,12,4.2]]
  for(const [u,v,r,phase] of flares){
    shine(...project(u,v),r,.34+.66*(.5+.5*Math.sin(t*.87+phase))**3)
  }
  for(let j=0;j<19;j++){
    const v=(t*.082+j/19)%1
    const drift=(.032*Math.sin(v*12-t*.6)+.15*v+.017*Math.sin(23*j+t*.48))*unit
    const sx=x+drift,sy=y-v*.53*unit
    glow(sx,sy,(.026+v*.092)*unit,.105*Math.sin(v*Math.PI),'255,211,155')
  }
  for(let i=0;i<62;i++){
    const v=(t*(.028+.014*Math.sin(i))+.618*i)%1
    const u=i*3.18,sz=height*(.01+.035*v)
    g.beginPath()
    for(let j=0;j<16;j++){
      const f=v+.006*j
      const xx=x+height*(f*.16+.033*Math.sin(f*14-.68*t)+.019*Math.cos(21*f+u+t*.54)) + sz*Math.sin(u)
      const yy=y-f*height*.48+sz*Math.cos(t*.7+f*12+u)
      if(j)g.lineTo(xx,yy);else g.moveTo(xx,yy)
    }
    g.lineWidth=1+sz*.15;g.strokeStyle='rgba(255,219,164,'+(.018*Math.sin(v*Math.PI))+')';g.stroke()
  }
  for(let i=0;i<38;i++){
    const v=(i*.731+t*(.018+.009*Math.sin(i)))%1
    const [px,py]=project(.33+.665*((i*.618)%1)+Math.sin(i+t*.34)*.014,1-v)
    const a=Math.sin(v*Math.PI)*(.22+.19*Math.cos(t+i))
    glow(px,py,1.4+i%3,a,'255,219,155')
  }
  g.restore()
}
function drop(x,y,r,tail,opacity){
  if(opacity<=0||r<=0)return
  g.save();g.translate(x,y);g.scale(r,r);g.globalAlpha=opacity
  const h=tail/r
  g.beginPath()
  g.moveTo(0,-h)
  g.bezierCurveTo(.035,-h*.39,1,-.91,1,0)
  g.bezierCurveTo(1,1.4,-1,1.4,-1,0)
  g.bezierCurveTo(-1,-.91,-.035,-h*.39,0,-h)
  const fill=g.createLinearGradient(-1,0,1,0)
  ;['#fff1ae','#bd5800','#652600','#b54b00','#ffad04','#ffdf56','#ff8a01','#ffefbb'].forEach((c,i)=>fill.addColorStop(i/7,c))
  g.fillStyle=fill;g.fill();g.strokeStyle='#ffca61';g.lineWidth=.035;g.stroke()
  g.beginPath();g.ellipse(-.6,-.2,.108,.46,.14,0,Math.PI*2)
  g.fillStyle='#fff5c7';g.fill()
  g.beginPath();g.arc(0,0,.83,.95,2.17);g.lineWidth=.12;g.strokeStyle='#fff7ce';g.stroke()
  g.restore()
  glow(x,y,r*2,.15*opacity)
}
function wave(x,y,w,v,a){
  if(v<=0||v>=1)return
  g.save();g.globalAlpha=Math.sin(Math.PI*v)*a
  g.beginPath();g.ellipse(x,y,w*v,w*.118*v,0,0,2*Math.PI)
  g.strokeStyle='#fff4be';g.lineWidth=1.8;g.shadowBlur=5;g.shadowColor='#ffc142';g.stroke()
  g.restore()
}
// Rotation around the long axis leaves the circular profile and the hanging
// stream in place. Project the engraved end and the six cylindrical rims
// through the same camera as the photograph.
function dipper(project,t,opacity){
  const [x,y]=portrait?project(408/941,170/1672):project(384/1672,162/941)
  const scale=(project(1,0)[0]-project(0,0)[0])/(portrait?941:1672)
  const angle=t*Math.PI/8
  const depth=.415
  g.save()
  g.translate(x,y)
  g.scale(scale,scale)
  g.rotate(-.499)
  // The round end is seen at an oblique angle. Its tiny mountain engraving
  // follows the handle when it rolls.
  g.save()
  g.scale(depth,1)
  g.rotate(angle)
  g.globalAlpha=.76*opacity
  g.lineWidth=1.6
  g.strokeStyle='#f4b35c'
  g.beginPath()
  g.moveTo(-15,8);g.lineTo(-6,-7);g.lineTo(-1,1);g.lineTo(6,-12)
  g.lineTo(15,8);g.lineTo(-15,8);g.moveTo(-5,8);g.lineTo(2,-3);g.lineTo(9,8)
  g.stroke()
  g.restore()
  const ribs=[[7,31,8],[38,47,10],[64,55,11],[92,58,11],[119,53,10],[143,42,8],[252,12,185]]
  // Orthographic projection of a brushed gold surface. The far side of each
  // ring is hidden. Specular highlights follow its changing surface normal.
  for(const [center,radius,band] of ribs){
    const shaft=band>100
    const axis=center+(shaft?0:.17*radius)
    for(let j=0;j<66;j++){
      const a=j*Math.PI/66-Math.PI/2
      const b=a+Math.PI/66
      const phi=a-angle
      const lighting=Math.cos(a)
      const grain=Math.pow(.5+.5*Math.cos(phi*7+axis*.016),15)
      const shine=Math.pow(.5+.5*Math.cos(phi*3),5)
      const strength=.42*shine+.22*grain-.14
      const left=axis-band/2, right=axis+band/2
      const x1=depth*radius*Math.cos(a),x2=depth*radius*Math.cos(b)
      const y1=radius*Math.sin(a),y2=radius*Math.sin(b)
      g.fillStyle=strength>0?'#fff0b6':'#692400'
      g.globalAlpha=opacity*lighting*Math.abs(strength)*(shaft?.48:1)
      g.beginPath()
      g.moveTo(left-x1,y1);g.lineTo(right-x1,y1)
      g.lineTo(right-x2,y2+.4);g.lineTo(left-x2,y2+.4);g.fill()
    }
    if(shaft)continue
    for(let i=0;i<3;i++){
      const a=angle+i*2.094+axis*.009
      const z=Math.cos(a)
      if(z<=0)continue
      const sx=axis-depth*radius*z,sy=radius*Math.sin(a)
      g.globalAlpha=opacity*z
      glow(sx,sy,band,.68,'255,214,103')
      g.fillStyle='#ffefbc'
      g.beginPath()
      g.ellipse(sx,sy,band*.37,1.35*z,0,0,Math.PI*2);g.fill()
    }
  }
  g.restore()
}

// The two photographs have different crops. Keep the tip and the liquid
// surface on a common axis as the camera follows the falling drop.
function finishPour(){
  if(!joining)return
  joining=false
  frames.classList.remove('joining')
}
const honeyX=459/1672, honeyY=856/941
function pourCut(p,x,y,source){
  const [sx,sy]=source(honeyX,honeyY)
  const r=rects[1].w*21/1672
  const align=ease(p,0,.33)
  const contact=.56
  const meeting=mix(sy,y,.46)+height*.07
  const pan=(y-meeting)*ease(p,.48,1)
  const pool=mix(sy+height*.42,meeting,ease(p,0,contact))+pan
  const gap=height*.146
  const tip=mix(sy,meeting-gap,ease(p,0,.44))+pan
  const shift=(x-sx)*align
  const reveal=ease(p,contact,.94)
  const css=frames.style
  css.setProperty('--comb-x',shift+'px')
  css.setProperty('--comb-y',tip-sy+'px')
  css.setProperty('--jar-y',pool-y+'px')
  css.setProperty('--wax',1-ease(p,.49,.88))
  const lift=ease(p,.29,.41)
  css.setProperty('--strand',mix(92,66,lift)+'%')
  css.setProperty('--end',mix(100,88,lift)+'%')
  css.setProperty('--light-x',x+'px')
  css.setProperty('--light-y',pool-gap*.5+'px')
  css.setProperty('--left-fade',(shift>0?align*10:0)+'%')
  css.setProperty('--right-fade',(rects[1].narrow?72:shift<0?100-align*10:100)+'%')
  // Reveal the mouth first, then the dipper. The mask moves with the jar.
  const rim=y-rects[2].top
  const lip=rects[2].h*(portrait?.025:.048)
  css.setProperty('--reveal',reveal)
  css.setProperty('--veil-top',mix(rim-1.9*lip,0,reveal)+'px')
  css.setProperty('--veil-bottom',mix(rim-.16*lip,0,reveal)+'px')
  const fall=clamp((p-.29)/(contact-.29))
  const release=ease(p,.34,.47)
  const radius=r*(1-.15*release)
  const bottom=tip+gap*fall*fall
  const tail=mix(bottom-tip+3*r,1.6*r,release)
  drop(sx+shift,bottom-1.05*radius,radius,tail,ease(p,.19,.29)*(1-ease(p,contact,.61)))
  shine(sx+shift,bottom-radius*.34,r*.74,1-ease(p,contact,.65))
  wave(x,pool,rects[2].w*(portrait?.14:.071),ease(p,contact,.96),.92)
  return {reveal,offset:pool-y}
}
function draw(t,progress,phase){
  const a=plane(0),b=plane(1),c=plane(2)
  const alpha=i=>active===i?progress:old===i?1-progress:0
  const cross=alpha(1)
  g.clearRect(0,0,width,height)
  canvas.style.mixBlendMode=alpha(0)>0?'screen':'normal'
  if(alpha(0)>0){air(a,t,alpha(0));waxLight(a,true,alpha(0))}
  const [destX,destY]=portrait?c(.485,.201):c(.254,.317)
  const unit=rects[2].w
  const cut=joining&&pourCut(phase,destX,destY,b)
  const show=cut?cut.reveal:alpha(2)
  if(cross>0&&!joining){
    waxLight(b,false,cross)
    glow(...b(.50,.29),height*.095,.19*cross*(.7+.3*Math.cos(t)))
    const stream=(t*.33)%1
    shine(...b(honeyX,.55+.32*stream),5,Math.sin(stream*Math.PI)*cross)
    shine(...b(honeyX,846/941),rects[1].w*.009,cross*(.6+.28*Math.sin(t*2)))
  }
  if(show>0){
    g.save()
    if(cut)g.translate(0,cut.offset)
    dipper(c,t,show)
    const w=unit*(portrait?.146:.071)
    g.save();g.globalCompositeOperation='screen';g.globalAlpha=show
    const [sx,sy]=portrait?c(.485,.124):c(.253,.219)
    for(let j=0;j<3;j++){
      const v=(t*.48+j*.333)%1
      const yy=mix(sy,destY,v)
      g.save();g.translate(sx+(j-1)*w*.036,yy);g.scale(.32,1.85)
      glow(0,0,w*.107,.58*Math.sin(v*Math.PI),'255,232,130');g.restore()
    }
    wave(destX,destY,w*.54,(t*.55)%1,.56)
    const glints=portrait?[[.26,.296],[.71,.236],[.73,.396],[.233,.448]]:[[.10,.482],[.36,.45],[.311,.752],[.41,.719]]
    glints.forEach(([u,v],i)=>shine(...c(u,v),12,(.5+.5*Math.cos(t*.91+lightX*4+2*i))**7))
    const [gx,gy]=portrait?c(.486,.26):c(.253,.413)
    g.translate(gx+w*(lightX*1.6-.8+.5*Math.sin(t*.58)),gy)
    g.scale(.46,1);glow(0,0,w*.38,.43,'255,194,89');g.restore()
    g.restore()
  }
}

function canScrollChapter(direction){
  return direction!==0&&active>=0&&Boolean(names[active+direction])
}
function chapterStop(index){
  return Math.ceil(stops[names[index]])
}
function updateNav(y,direct=false){
  const now=performance.now()
  let index=0
  if(reduced.matches){
    names.forEach((n,i)=>{if(y>=stops[n]-innerHeight*.38)index=i})
  }else{
    // A small dead band prevents a trackpad wobble from toggling two scenes.
    const pos=(y-stops.origin)/step
    index=clamp(Math.round(pos),0,names.length-1)
    if(active>=0&&Math.abs(pos-active)<.56)index=active

    const direction=Math.sign(y-lastScrollY)
    if(!direct&&canScrollChapter(direction)){
      // Trackpad momentum, touch flings and scrollbar drags can cross
      // several markers before the next frame. Keep only the next chapter.
      if(now<chapterHoldUntil){
        y=lastScrollY
        index=active
      }else if((index-active)*direction>0){
        index=active+direction
        const stop=chapterStop(index)
        y=direction>0?Math.min(y,stop):Math.max(y,stop)
      }
      if(y!==scrollY){
        scrollTo({top:y,behavior:'instant'})
        y=scrollY
      }
    }
  }
  lastScrollY=y
  if(index!==active){
    const changingChapter=active>=0
    finishPour()
    joining=active===1&&index===2&&!paused&&!reduced.matches&&now-changed>360
    if(joining)frames.classList.add('joining')
    const transitionTime=paused?0:joining?pourMs:dissolveMs
    chapterHoldUntil=changingChapter?now+transitionTime+chapterReadTime:0
    old=active
    active=index
    changed=now
    chapters.forEach((el,i)=>{
      el.inert=!reduced.matches&&i!==index
      el.classList.toggle('active',i===index)
    })
    controls.inert=index===3
    links.forEach((a,i)=>i===index?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'))
    one('.counter b').textContent='0'+(index+1)
    one('.counter strong').textContent=links[index].textContent
    one('.counter i').style.transform='scaleX('+((index+1)/names.length)+')'
    const dest=Math.min(index+1,names.length-1)
    next.href='#'+names[dest]
    next.setAttribute('aria-label','Дальше — '+links[dest].textContent)
    one('header').classList.toggle('solid',index>0)
    document.dispatchEvent(new Event('chapter'))
  }
  one('.meter').style.transform='scaleX('+clamp(y/Math.max(1,document.documentElement.scrollHeight-innerHeight))+')'
}
function render(time){
  frame=0
  const dt=last?Math.min(time-last,60):16
  last=time
  updateNav(scrollY)
  if(reduced.matches)return
  if(!paused)elapsed+=dt/1000
  lightX=mix(lightX,pointer,1-Math.exp(-dt/170))
  lightY=mix(lightY,pointerY,1-Math.exp(-dt/170))
  const phase=old===-1||paused?1:clamp((time-changed)/(joining?pourMs:dissolveMs))
  const progress=ease(phase)
  smokeMotion(!paused&&!document.hidden&&active===0)
  if(active!==3||progress<1){
    draw(elapsed,progress,phase)
    if(phase===1)finishPour()
    if(!paused)schedule()
  }else{
    g.clearRect(0,0,width,height)
    last=0
  }
}
function schedule(){if(!frame)frame=requestAnimationFrame(render)}
pause.onclick=()=>{
  paused=!paused
  document.body.classList.toggle('paused',paused)
  pause.title=paused?'Включить анимацию':'Остановить анимацию'
  pause.setAttribute('aria-label',pause.title)
  one('path',pause).setAttribute('d',paused?'M7 5 18 12 7 19Z':'M9 5v14M15 5v14')
  schedule()
}
addEventListener('scroll',schedule,{passive:true})
function scrollOneChapter(direction){
  scrollTo({top:chapterStop(active+direction),behavior:'instant'})
  updateNav(scrollY)
  schedule()
}
addEventListener('wheel',event=>{
  const direction=Math.sign(event.deltaY)
  if(reduced.matches||!canScrollChapter(direction)||
     event.ctrlKey||event.defaultPrevented||!event.cancelable||one('header.open,dialog[open]'))return
  if(performance.now()<chapterHoldUntil){
    event.preventDefault()
    return
  }
  const nextStop=chapterStop(active+direction)
  const unit=event.deltaMode===1?16:event.deltaMode===2?innerHeight:1
  if((scrollY+event.deltaY*unit-nextStop)*direction>0){
    event.preventDefault()
    scrollOneChapter(direction)
  }
},{passive:false})

// Own a vertical swipe between chapters before it gains native momentum.
// Leave sideways gestures and scrolling beyond the chapter boundaries alone.
let chapterSwipe=null
addEventListener('touchstart',event=>{
  chapterSwipe=null
  if(reduced.matches||active<0||event.touches.length!==1||
     !event.target.closest('.stage, header')||one('header.open,dialog[open]'))return
  const touch=event.touches[0]
  chapterSwipe={id:touch.identifier,x:touch.clientX,y:touch.clientY,chapter:active,direction:0,advanced:false}
},{passive:true})
addEventListener('touchmove',event=>{
  if(!chapterSwipe||event.touches.length!==1)return
  const touch=event.touches[0]
  if(touch.identifier!==chapterSwipe.id)return
  const distance=chapterSwipe.y-touch.clientY
  if(!chapterSwipe.direction){
    const sideways=Math.abs(touch.clientX-chapterSwipe.x)
    if(sideways>Math.max(Math.abs(distance),6)){
      chapterSwipe=null
      return
    }
    if(Math.abs(distance)<6||!event.cancelable)return
    const direction=Math.sign(distance)
    if(!canScrollChapter(direction)){
      chapterSwipe=null
      return
    }
    chapterSwipe.direction=direction
  }
  if(event.cancelable)event.preventDefault()
  if(distance*chapterSwipe.direction>=44&&!chapterSwipe.advanced&&
     active===chapterSwipe.chapter&&performance.now()>=chapterHoldUntil){
    chapterSwipe.advanced=true
    scrollOneChapter(chapterSwipe.direction)
  }
},{passive:false})
function clearChapterSwipe(){chapterSwipe=null}
addEventListener('touchend',clearChapterSwipe,{passive:true})
addEventListener('touchcancel',clearChapterSwipe,{passive:true})
document.addEventListener('visibilitychange',()=>{if(document.hidden)smokeMotion(false);else schedule()})
addEventListener('pointermove',e=>{
  if(paused||e.pointerType==='touch')return
  pointer=e.clientX/innerWidth
  pointerY=e.clientY/innerHeight
},{passive:true})
addEventListener('resize',measure)
addEventListener('pageshow',measure)
reduced.addEventListener('change',()=>{const here=names[active];mode();scrollTo(0,stops[here]||0)})
mode()
function go(hash){
  const pos=stops[hash==='#collection'?'pour':hash.slice(1)]
  if(pos===undefined)return
  // Jump to the selected chapter. Only that chapter fades in.
  scrollTo({top:pos,behavior:'instant'})
  updateNav(scrollY,true)
}
// Leave keyboard input alone in the bottle viewer, form and mobile menu.
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||e.shiftKey||
     e.target.closest('.viewer,.spin,dialog,input,select,textarea,[contenteditable]')||
     one('header.open,dialog[open]'))return
  if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
  const n=active+(e.key==='ArrowLeft'?-1:1)
  if(!names[n])return
  e.preventDefault()
  go('#'+names[n])
  if(location.hash)history.replaceState(null,'','#'+names[n])
})
document.addEventListener('click',e=>{
  const link=e.target.closest('a[href^="#"]')
  if(!link||e.metaKey||e.ctrlKey||e.shiftKey)return
  e.preventDefault()
  if(location.hash!==link.hash)history.pushState(null,'',link.hash)
  go(link.hash)
  if(link.classList.contains('skip'))one('.toggle').focus({preventScroll:true})
})
addEventListener('hashchange',()=>go(location.hash||'#origin'))
addEventListener('load',()=>{measure();if(location.hash)go(location.hash)})
document.fonts.ready.then(measure)

