const header=one('header'), menu=one('.menu')
function setMenu(open){
  header.classList.toggle('open',open)
  menu.setAttribute('aria-expanded',open)
  menu.setAttribute('aria-label',open?'Закрыть меню':'Меню')
}
menu.onclick=()=>setMenu(!header.classList.contains('open'))
document.addEventListener('click',e=>{if(!menu.contains(e.target))setMenu(false)})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&header.classList.contains('open')){setMenu(false);menu.focus()}
})
document.addEventListener('focusin',e=>{if(!header.contains(e.target))setMenu(false)})
matchMedia('(max-width:900px)').addEventListener('change',()=>setMenu(false))

let turnJar=()=>{}
const viewer=one('.viewer')
const loadJar=new IntersectionObserver(entries=>{
  if(!entries.some(e=>e.isIntersecting))return
  loadJar.disconnect()
  const script=document.createElement('script')
  script.src='assets/three.min.js'
  script.onload=()=>{
    const model=document.createElement('script')
    model.src='jar.js?v=jar-mobile'
    document.body.append(model)
  }
  document.body.append(script)
},{rootMargin:'1200px'})
loadJar.observe(viewer)

const box=one('.box'),toggle=one('.toggle'),gift=one('#gift')
const lid=one('.lid'),spin=one('.spin'),card=one('.serial')
let current=0,animation=0,previous=0,desired=0,openTimer=0
function openBox(t){
  animation=0
  const dt=previous?Math.min(t-previous,60):16
  previous=t
  current=paused||reduced.matches||Math.abs(current-desired)<.001?desired:mix(current,desired,1-Math.exp(-dt/155))
  box.style.setProperty('--opening',current)
  const open=current>.75
  const ready=open&&viewer.classList.contains('ready')
  card.inert=!open
  box.classList.toggle('opened',open)
  viewer.inert=spin.inert=!ready
  if(ready&&!box.parentElement.classList.contains('interactive'))viewer.dispatchEvent(new Event('unveil'))
  box.parentElement.classList.toggle('interactive',ready)
  if(current!==desired)animation=requestAnimationFrame(openBox)
  else previous=0
}
function setBox(open){
  clearTimeout(openTimer)
  desired=Number(open)
  lid.setAttribute('aria-expanded',open)
  toggle.setAttribute('aria-expanded',open)
  toggle.textContent=open?'Закрыть футляр':'Открыть футляр'
  lid.setAttribute('aria-label',toggle.textContent)
  boxPosition()
}
function boxPosition(){
  if(!animation)animation=requestAnimationFrame(openBox)
}
lid.onclick=toggle.onclick=()=>setBox(!desired)
function enterCase(){
  clearTimeout(openTimer)
  if(reduced.matches || paused) setBox(true)
  else if(active===3)openTimer=setTimeout(()=>setBox(true),390)
  else openTimer=setTimeout(()=>setBox(false),640)
}
document.addEventListener('chapter',enterCase)
if(active===3||reduced.matches)enterCase()

const passport=one('#passport')
for(const button of all('[data-passport]')){
  button.onclick=()=>{
    passport.showModal()
    passport.scrollTop=0
  }
}
one('.close',passport).onclick=()=>passport.close()
passport.onclick=e=>{
  if(e.target===passport)passport.close()
}

// Demo only. There is no endpoint and the ProfileSchool links carry no form data.
const dialog=one('#order'), form=one('form'), review=one('#review')
const {person,channel,contact}=form.elements
const copy=one('#copy')
one('[data-order]').onclick=()=>{dialog.showModal();dialog.scrollTop=0}
one('.close',dialog).onclick=()=>dialog.close()
dialog.addEventListener('click',e=>{if(e.clientX<dialog.getBoundingClientRect().left)dialog.close()})
function channelFields(){
  const i=channel.selectedIndex
  one('#contact-label').textContent=['Номер телефона','Электронная почта','Имя в Telegram'][i]
  contact.type=['tel','email','text'][i]
  contact.autocomplete=['tel','email','off'][i]
  contact.value='';contact.setCustomValidity('')
}
channel.onchange=channelFields
contact.oninput=()=>{
  const s=contact.value.trim()
  const n=s.replace(/\D/g,'').length
  contact.setCustomValidity([
    n>=7&&n<=15&&/^\+?[\d ()-]+$/.test(s)?'':'Укажите номер телефона с кодом города или страны',
    '',
    /^@?[a-zA-Z0-9_]{4,32}$/.test(s)?'':'Введите имя в Telegram, например @aurel'
  ][channel.selectedIndex])
}
form.onsubmit=e=>{
  e.preventDefault()
  contact.oninput()
  if(!form.reportValidity())return
  one('p',review).textContent=['Прошу зарезервировать AUREL № 027, 250 г за 48 000 ₽.',person.value.trim(),channel.value+' — '+contact.value.trim()].join('\n')
  form.hidden=true;review.hidden=false;one('p',review).focus()
}
one('#edit').onclick=()=>{review.hidden=true;form.hidden=false;person.focus();copy.textContent='Скопировать запрос'}
copy.onclick=async()=>{
  const p=one('p',review)
  try{await navigator.clipboard.writeText(p.textContent);copy.textContent='Запрос скопирован'}
  catch{
    const range=document.createRange();range.selectNodeContents(p)
    const sel=getSelection();sel.removeAllRanges();sel.addRange(range)
    copy.textContent='Скопируйте выделенный текст'
  }
}
dialog.onclose=()=>{
  form.reset();channelFields();review.hidden=true;form.hidden=false
  one('p',review).textContent='';copy.textContent='Скопировать запрос'
}

