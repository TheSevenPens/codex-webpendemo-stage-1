const side=64, bytes=side*side*4, blank=new Uint8ClampedArray(bytes)
const dirty=new Set(), past=[], future=[]
let limit=192*1024*1024
let used=0, evicted=0, serial=0, erasing=false
function newLayer(){
  return {name:'Layer '+(++serial),locked:false,alphaLock:false,visible:true,opacity:1,tiles:new Map()}
}
let layers=[newLayer(),newLayer(),newLayer()],active=layers[2]
const keyAt=(x,y)=>y*W+x
const transfer=new OffscreenCanvas(side,side).getContext('2d',{alpha:false,willReadFrequently:true})
const composite=new ImageData(side,side)
function compose(key,transparent=false){
  const data=composite.data
  data.fill(transparent?0:255)
  for(const l of layers){
    const src=l.tiles.get(key)
    if(!l.visible||!src||!l.opacity)continue
    const alpha=l.opacity
    for(let i=0;i<bytes;i+=4){
      if(!src[i+3])continue
      const keep=1-src[i+3]*alpha/255
      data[i]=src[i]*alpha+data[i]*keep
      data[i+1]=src[i+1]*alpha+data[i+1]*keep
      if(transparent)data[i+3]=src[i+3]*alpha+data[i+3]*keep
      data[i+2]=src[i+2]*alpha+data[i+2]*keep
    }
  }
  return data
}
function present(){
  if(!dirty.size)return
  let x=W,y=H,u=0,v=0
  for(const key of dirty){
    const tx=key%W,ty=(key-tx)/W
    x=Math.min(x,tx);y=Math.min(y,ty);u=Math.max(u,tx+side);v=Math.max(v,ty+side)
    compose(key)
    transfer.putImageData(composite,0,0)
    image.drawImage(transfer.canvas,tx,ty)
  }
  dirty.clear()
  redraw([x,y,u,v])
}
function invalidate(l){
  for(const key of l.tiles.keys())dirty.add(key)
  present()
}
// An edit holds just the opposite state. Undo and redo exchange tile references.
function swapTiles(layer,other){
  for(const [key,pixels] of other){
    other.set(key,layer.tiles.get(key))
    if(pixels)layer.tiles.set(key,pixels)
    else layer.tiles.delete(key)
    dirty.add(key)
  }
}
let revision=0,sequence=0
function warnBeforeClose(e){
  if(!revision&&!stroke)return
  e.preventDefault()
  e.returnValue=true
}
window.addEventListener('beforeunload',warnBeforeClose)
function syncHistory(){
  document.title='Pen Studio · Untitled'+(revision?' *':'')
  $('undo').disabled=!past.length
  $('redo').disabled=!future.length
}
function recordEdit(edit){
  for(const old of future)used-=old.cost
  future.length=0
  edit.before=revision
  edit.after=revision=++sequence
  past.push(edit)
  used+=edit.cost
  while(used>limit || past.length>1000){
    used-=past.shift().cost
    evicted++
  }
  syncHistory()
}
function endTiles(saved,discard){
  if(!saved.size)return
  const layer=active, other=new Map()
  for(const [key,v] of saved)other.set(key,v.before)
  if(discard)swapTiles(layer,other)
  else {
    thumbnail(layer,other.keys())
    recordEdit({cost:bytes*other.size,swap(){
      active=layer
      swapTiles(layer,other)
      thumbnail(layer,other.keys())
      present()
    }})
  }
}
function step(redo=false){
  const src=redo?future:past
  if(owner!=null||!src.length)return
  const edit=src.pop()
  edit.swap()
  revision=redo?edit.after:edit.before
  ;(redo?past:future).push(edit)
  panel()
}
function property(l,field,old){
  if(old===l[field])return
  recordEdit({cost:64,swap(){
    const tmp=l[field]
    l[field]=old
    old=tmp
    active=l
    if(field==='visible'||field==='opacity')invalidate(l)
  }})
}
function structure(add,provided){
  if(owner!=null || (!add && layers.length===1))return
  if(!add&&active.locked){blocked();return}
  const index=layers.indexOf(active)+(add?1:0)
  const layer=add?(provided||newLayer()):active
  const fallback=add?active:layers[index-1]||layers[1]
  const edit={cost:128+layer.tiles.size*bytes,swap(){
    if(layers.includes(layer)){
      layers.splice(index,1)
      active=fallback
    }else{
      layers.splice(index,0,layer)
      active=layer
    }
    invalidate(layer)
  }}
  edit.swap()
  recordEdit(edit)
  panel()
  active.row.scrollIntoView({block:'nearest'})
}

// Update only the thumbnail cells corresponding to committed or restored tiles.
let thumbnailsEnabled=true
function thumbnail(l,keys){
  l.changes??=new Set()
  for(const key of keys)l.changes.add(key)
  if(l.queued||!thumbnailsEnabled)return
  l.queued=true
  requestAnimationFrame(()=>{
    l.queued=false
    if(!l.thumb)return
    const ctx=l.thumb.getContext('2d')
    const patch=ctx.createImageData(4,4)
    for(const key of l.changes){
      const tx=key%W,ty=(key-tx)/W
      const src=l.tiles.get(key)
      if(!src){ctx.clearRect(tx/16,ty/16,4,4);continue}
      for(let y=0;y<4;y++)for(let x=0;x<4;x++){
        let r=0,g=0,b=0,a=0
        for(let row=0;row<16;row++){
          let i=((16*y+row)*side+x*16)*4
          for(let n=0;n<16;n++,i+=4){
            r+=src[i];g+=src[i+1];b+=src[i+2];a+=src[i+3]
          }
        }
        const k=4*(4*y+x)
        const f=a?255/a:0
        patch.data[k]=r*f
        patch.data[k+1]=g*f
        patch.data[k+2]=b*f
        patch.data[k+3]=a/256
      }
      ctx.putImageData(patch,tx/16,ty/16)
    }
    l.changes.clear()
  })
}
let messageTimer
function notice(message){
  $('notice').textContent=message
  $('notice').hidden=false
  clearTimeout(messageTimer)
  messageTimer=setTimeout(()=>$('notice').hidden=true,2600)
}
function blocked(erase=false){
  const reason=active.locked?'locked':!active.visible?'hidden':erase&&active.alphaLock?'alpha locked':null
  if(!reason)return false
  notice(active.name+' is '+reason)
  const row=$('layers').querySelector('.selected')
  row?.classList.add('blocked')
  setTimeout(()=>row?.classList.remove('blocked'),1600)
  return true
}
function reorder(l,to){
  if(owner!=null||to<0||to>=layers.length||layers.indexOf(l)===to)return
  const selected=active
  const edit={cost:64,swap(){
    const from=layers.indexOf(l)
    layers.splice(from,1)
    layers.splice(to,0,l)
    to=from
    active=selected
    invalidate(l)
  }}
  edit.swap()
  recordEdit(edit)
  panel()
}
function moveHandle(handle,l){
  handle.onkeydown=e=>{
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      e.preventDefault()
      reorder(l,layers.indexOf(l)+(e.key==='ArrowUp'?1:-1))
      l.row.querySelector('.grip').focus()
    }
  }
  handle.onpointerdown=e=>{
    if(owner!=null||e.button!==0)return
    handle.setPointerCapture(e.pointerId)
    const list=$('layers')
    const rows=[...list.children]
    const source=rows.indexOf(l.row)
    let target=source
    l.row.classList.add('moving')
    handle.onpointermove=event=>{
      const y=event.clientY
      const box=list.getBoundingClientRect()
      if(y<box.top+15)list.scrollTop-=16
      if(y>box.bottom-15)list.scrollTop+=16
      const centers=rows.map(r=>{const b=r.getBoundingClientRect();return b.top+b.height/2})
      rows[target].classList.remove('above','below')
      target=centers.filter(c=>c<y).length
      if(target>source)target--
      if(target!==source)rows[target].classList.add(target<source?'above':'below')
    }
    const stop=commit=>{
      handle.onpointermove=handle.onpointerup=handle.onlostpointercapture=null
      l.row.classList.remove('moving')
      rows[target].classList.remove('above','below')
      if(commit)reorder(l,layers.length-target-1)
    }
    handle.onpointerup=()=>stop(true)
    handle.onlostpointercapture=()=>stop(false)
  }
}
function rename(l,button){
  if(owner!=null)return
  const field=document.createElement('input')
  field.type='text'
  field.maxLength=64
  field.value=l.name
  field.setAttribute('aria-label','Layer name')
  button.replaceWith(field)
  field.focus()
  field.select()
  field.onkeydown=e=>{
    if(e.key==='Escape')field.value=l.name
    if(['Enter','Escape'].includes(e.key)){e.preventDefault();field.blur()}
  }
  field.onblur=()=>{
    const old=l.name
    l.name=field.value.trim()||old
    property(l,'name',old)
    button.textContent=l.name
    field.replaceWith(button)
    panelState()
  }
}
function panelState(){
  for(const l of layers){
    l.row.classList.toggle('selected',active===l)
    l.row.querySelector('.name')?.setAttribute('aria-current',active===l)
  }
  $('opacity').value=active.opacity*100
  $('opacityVal').textContent=Math.round(active.opacity*100)+'%'
  $('delete').disabled=layers.length===1||active.locked
  $('clear').disabled=active.locked||active.alphaLock
  $('alphaLock').setAttribute('aria-pressed',active.alphaLock)
  $('status').textContent=active.locked||!active.visible?active.name+(active.locked?' is locked':' is hidden'):'Space + drag to pan · Wheel to zoom · Alt + click to sample · Tab for canvas'
  syncHistory()
}
function panel(){
  const list=$('layers')
  const position=list.scrollTop
  list.replaceChildren()
  for(const l of [...layers].reverse()){
    const row=l.row=document.createElement('div')
    row.className='layer'
    const control=(title,icon)=>{
      const b=document.createElement('button')
      b.title=title
      b.setAttribute('aria-label',title)
      if(icon)b.innerHTML='<svg viewBox="0 0 24 24">'+icon+'</svg>'
      row.append(b)
      return b
    }
    const eye=control((l.visible?'Hide ':'Show ')+l.name,l.visible?
      '<path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>':'<path d="M3 3L21 21M2 12Q6 18 12 19M8 6Q16 3 22 12L19 16"/>')
    const grip=control('Drag or use arrow keys to reorder '+l.name)
    grip.className='grip'
    grip.textContent='⠿'
    moveHandle(grip,l)
    if(!l.thumb){
      l.thumb=document.createElement('canvas')
      l.thumb.width=250
      l.thumb.height=188
      thumbnail(l,l.tiles.keys())
    }
    row.append(l.thumb)
    const name=control('Select '+l.name+' · double-click to rename')
    name.className='name'
    name.textContent=l.name
    name.onclick=l.thumb.onclick=()=>{if(owner==null){active=l;panelState()}}
    name.ondblclick=()=>rename(l,name)
    name.onkeydown=e=>{if(e.key==='F2')rename(l,name)}
    const lock=control((l.locked?'Unlock ':'Lock ')+l.name,
      '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7A4 4 0 0 1 16 7'+(l.locked?'V10':'')+' M12 14V17"/>')
    lock.style.opacity=l.locked?'1':'.48'
    function toggle(field){
      if(owner!=null)return
      l[field]=!l[field]
      property(l,field,!l[field])
      if(field==='visible')invalidate(l)
      panel()
    }
    eye.onclick=()=>toggle('visible')
    lock.onclick=()=>toggle('locked')
    list.append(row)
  }
  list.scrollTop=position
  panelState()
}
$('alphaLock').onclick=()=>{
  if(owner!=null)return
  active.alphaLock=!active.alphaLock
  property(active,'alphaLock',!active.alphaLock)
  panelState()
}
$('duplicate').onclick=()=>{
  if(owner!=null)return
  // Stroke edits replace tiles on first write, so sharing unmodified tiles is safe.
  const copy={...newLayer(),name:active.name+' copy',tiles:new Map(active.tiles),opacity:active.opacity,alphaLock:active.alphaLock}
  structure(true,copy)
}
$('clear').onclick=()=>{
  if(owner!=null||blocked(true)||!active.tiles.size)return
  const layer=active
  let other=new Map()
  const edit={cost:layer.tiles.size*bytes,swap(){
    active=layer
    const tmp=layer.tiles
    layer.tiles=other
    other=tmp
    const keys=layer.tiles.size?layer.tiles:other
    thumbnail(layer,keys.keys())
    for(const k of keys.keys())dirty.add(k)
    present()
  }}
  edit.swap()
  recordEdit(edit)
}
let opacityDrag
$('opacity').oninput=e=>{
  if(owner!=null){e.target.value=active.opacity*100;return}
  opacityDrag??={l:active,old:active.opacity}
  active.opacity=e.target.value/100
  $('opacityVal').textContent=e.target.value+'%'
  invalidate(active)
}
$('opacity').onchange=()=>{
  if(opacityDrag)property(opacityDrag.l,'opacity',opacityDrag.old)
  opacityDrag=null
}
$('undo').onclick=()=>step()
$('redo').onclick=()=>step(true)
$('add').onclick=()=>structure(true)
$('delete').onclick=()=>structure(false)
panel()
