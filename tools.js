const toolNames={round:'Round',pencil:'Pencil',air:'Airbrush',eraser:'Eraser'}
let previousTool='pencil',previewPending=false
function updateToolLabel(){
  const tool=stroke?.brush??mode
  $('current').textContent=toolNames[tool]+(erasing&&tool!=='eraser'?' · Erase':'')
  $('erase').setAttribute('aria-pressed',erasing)
  $('erase').disabled=mode==='eraser'
  $('previous').title='Return to '+toolNames[previousTool]+' (B)'
}
function selectTool(value){
  if(owner!=null)return
  settings.size=size()
  if(value!==mode&&mode!=='eraser')previousTool=mode
  mode=value
  erasing=false
  settings=profiles[value]
  for(const button of document.querySelectorAll('[data-tool]'))
    button.setAttribute('aria-pressed',button.dataset.tool===mode)
  for(const key of ['size','strength']){
    $(key).value=settings[key]
    $(key).oninput()
  }
  updateToolLabel()
  refreshEditor()
}
for(const key of ['size','strength']){
  $(key).oninput=()=>{
    settings[key]=+$(key).value
    $(key).nextElementSibling.textContent=settings[key]+(key==='size'?' px':'%')
    requestPreview()
  }
}
function resizeBrush(n){
  $('size').value=Math.round(n)
  $('size').oninput()
}
for(const button of document.querySelectorAll('[data-tool]'))button.onclick=()=>selectTool(button.dataset.tool)
$('previous').onclick=()=>selectTool(previousTool)
$('erase').onclick=()=>{
  if(owner!=null)return
  erasing=!erasing
  updateToolLabel()
  requestPreview()
}
function editBrush(show){
  $('editor').hidden=!show
  $('editBrush').setAttribute('aria-expanded',show)
  if(show)refreshEditor()
}
$('editBrush').onclick=()=>editBrush($('editor').hidden)
$('closeEditor').onclick=()=>editBrush(false)
// Consume a dismissing contact, including its moves, before they reach the pad.
let dismissId=null
window.addEventListener('pointerdown',e=>{
  if($('editor').hidden||!pad.contains(e.target)||e.pointerType==='touch')return
  editBrush(false)
  dismissId=e.pointerId
  if(e.isTrusted)pad.setPointerCapture(e.pointerId)
},true)
for(const type of ['pointerdown','pointermove','pointerup','pointercancel']){
  window.addEventListener(type,e=>{
    if(e.pointerId!==dismissId)return
    e.stopPropagation()
    if(type==='pointerup'||type==='pointercancel')dismissId=null
  },true)
}
window.addEventListener('blur',()=>dismissId=null)

// Stroke Corpus, TheSevenPens, CC BY 4.0. See README for source and changes.
const example=[27,125,122,129,135,144,152,174,186,222,244,258,263,273,284,297,300,303,310,318,326,337,348,366,385,404,419,434,453,471,489,510,526,549,574,591,608,631,658,691,706,724,746,756,761,765,773,777,777,776,773,774,771,769,768,771,774,774,776,776,779,778,780,778,775,767,756,737,716,692,671,653,642,635,626,602,585,549,528,505,478,470,464,452,438,405,386,378,375,372,362,326,302,255,220,165,127,14]
function requestPreview(){
  if($('editor').hidden||previewPending)return
  previewPending=true
  requestAnimationFrame(()=>{
    previewPending=false
    if(!$('editor').hidden)renderPreview()
  })
}
function renderPreview(){
  const g=$('preview').getContext('2d')
  const erase=erasing||mode==='eraser'
  const dark=erase||paintColor.every(c=>c>200)
  g.fillStyle=dark?'#344757':'#eff3f6'
  g.fillRect(0,0,560,120)
  let sample
  for(let i=0;i<example.length;i++){
    const t=i/(example.length-1)
    const q={x:45+t*470,y:63+21*Math.cos(2*Math.PI*t),p:example[i]/1024,az:-.6,alt:.65,turn:0,scale:1}
    if(!sample)sample=startStroke(q,mode,false,false,true)
    else walk(filter(q,sample),sample)
  }
  completePath(sample)
  const patch=g.createImageData(side,side)
  for(const [key,pixels] of sample.tiles){
    for(let i=0;i<bytes;i+=4){
      for(let c=0;c<3;c++)patch.data[i+c]=erase?245:sample.color[c]
      patch.data[i+3]=pixels[i+3]
    }
    g.putImageData(patch,key%W,Math.floor(key/W))
  }
}
const recent=['#227575','#69c9af','#f3ce68','#e58355','#c64b5d','#885aa3','#4e7bb4','#ffffff']
function fromHex(hex){return hex.slice(1).match(/../g).map(v=>parseInt(v,16))}
function setColor(color,remember=true){
  paintColor=color
  const hex='#'+color.map(c=>c.toString(16).padStart(2,'0')).join('')
  $('color').value=hex
  $('hex').value=hex.toUpperCase()
  if(remember){
    const index=recent.indexOf(hex)
    if(index>=0)recent.splice(index,1)
    recent.unshift(hex)
    recent.length=Math.min(9,recent.length)
    $('recent').replaceChildren(...recent.map(v=>{
      const b=document.createElement('button')
      b.style.background=v
      b.title=v
      b.setAttribute('aria-label',v)
      b.onclick=()=>setColor(fromHex(v))
      return b
    }))
  }
  requestPreview()
}
$('color').oninput=e=>setColor(fromHex(e.target.value),false)
$('color').onchange=e=>setColor(fromHex(e.target.value))
$('hex').onchange=e=>{
  const v=e.target.value.trim().replace(/^#/,'')
  if(/^[0-9a-f]{6}$/i.test(v))setColor(fromHex('#'+v))
  else e.target.value=$('color').value
}
$('hex').onkeydown=e=>{
  if(e.key==='Escape')e.target.value=$('color').value
  if(['Escape','Enter'].includes(e.key))e.target.blur()
}
$('swap').onclick=()=>{
  const old=$('color').value
  setColor(fromHex($('back').value))
  $('back').value=old
}
$('defaults').onclick=()=>{setColor([0,0,0]);$('back').value='#ffffff'}
function pick(q){
  const x=Math.floor(q.x),y=Math.floor(q.y)
  if(x<0||y<0||x>=W||y>=H)return
  const pixels=compose(keyAt(x-x%side,y-y%side))
  const k=4*((y%side)*side+x%side)
  setColor([...pixels.slice(k,k+3)])
}

function grain(x,y){
  let h=Math.imul(x,374761393)+Math.imul(y,668265263)
  h=Math.imul(h^(h>>>13),1274126177)
  return .24+.76*((h^(h>>>16))&255)/255
}
function spray(now){
  if(stroke?.brush!=='air')return
  const rate=stroke.options.rate
  const ticks=Math.floor((now-stroke.clock)*rate/1000)
  if(ticks<=0)return
  stroke.clock+=ticks*1000/rate
  // Combine identical stationary flow dabs into a single coverage update.
  stamp(stroke.prev,Math.min(ticks,10))
  present()
}
function animateAir(current){
  if(current!==stroke)return
  spray(performance.now())
  requestAnimationFrame(()=>animateAir(current))
}

function focusCanvas(){
  editBrush(false)
  $('restore').hidden=!document.body.classList.toggle('focus')
  pad.focus({preventScroll:true})
}
$('focus').onclick=$('restore').onclick=focusCanvas
window.addEventListener('keydown',e=>{
  if(e.target.matches?.('textarea,input[type=text],input[type=number]')||e.ctrlKey||e.metaKey)return
  if(e.key==='Alt')e.preventDefault()
  if(e.key==='Escape'){
    if(!$('editor').hidden)editBrush(false)
    else if(document.body.classList.contains('focus'))focusCanvas()
  }
  if(e.key==='Tab'&&!e.shiftKey&&(e.target===pad||e.target===document.body||!$('restore').hidden)){
    e.preventDefault()
    focusCanvas()
  }
  if(e.altKey||owner!=null)return
  if(e.key==='['||e.key===']'){
    e.preventDefault()
    const change=Math.max(1,Math.round(size()*.1))
    resizeBrush(size()+(e.key==='['?-change:change))
  }
  if(e.repeat)return
  if(e.code==='KeyB')selectTool(erasing?mode:previousTool)
  if(e.code==='KeyE')selectTool(mode==='eraser'?previousTool:'eraser')
  if(e.code==='KeyX')$('swap').click()
  if(e.code==='KeyD')$('defaults').click()
})
for(const range of document.querySelectorAll('input[type=range]')){
  const out=range.nextElementSibling
  if(!out)continue
  out.title='Enter an exact value'
  out.tabIndex=0
  out.setAttribute('role','button')
  out.onkeydown=e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();out.click()}
  }
  out.onclick=e=>{
    e.preventDefault()
    if(range.disabled||out.hidden)return
    const field=document.createElement('input')
    field.className='numeric'
    field.type='number'
    field.min=range.min
    field.max=range.max
    field.value=range.value
    field.setAttribute('aria-label',range.parentNode.firstChild.textContent.trim())
    out.hidden=true
    out.after(field)
    field.onkeydown=e=>{
      if(e.key==='Escape')field.value=''
      if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();field.blur();out.focus()}
    }
    field.onblur=()=>{
      field.remove()
      out.hidden=false
      if(field.value==='')return
      range.value=field.value
      range.dispatchEvent(new Event('input'))
      range.dispatchEvent(new Event('change'))
    }
    field.focus()
    field.select()
  }
}
selectTool('round')
setColor(paintColor)
