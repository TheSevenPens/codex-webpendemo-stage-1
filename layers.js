const side=64, bytes=side*side*4, blank=new Uint8ClampedArray(bytes)
const dirty=new Set(), past=[], future=[]
let limit=192*1024*1024
let used=0, evicted=0, serial=0, erasing=false
function newLayer(){
  return {name:'Layer '+(++serial),visible:true,opacity:1,tiles:new Map()}
}
let layers=[newLayer(),newLayer(),newLayer()],active=layers[2]
const keyAt=(x,y)=>y*W+x
const transfer=new OffscreenCanvas(side,side).getContext('2d',{alpha:false,willReadFrequently:true})
const composite=new ImageData(side,side)
function compose(key){
  const data=composite.data
  data.fill(255)
  for(const l of layers){
    const src=l.tiles.get(key)
    if(!l.visible||!src||!l.opacity)continue
    const alpha=l.opacity
    for(let i=0;i<bytes;i+=4){
      if(!src[i+3])continue
      const keep=1-src[i+3]*alpha/255
      data[i]=src[i]*alpha+data[i]*keep
      data[i+1]=src[i+1]*alpha+data[i+1]*keep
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
function syncHistory(){
  $('undo').disabled=!past.length
  $('redo').disabled=!future.length
}
function recordEdit(edit){
  for(const old of future)used-=old.cost
  future.length=0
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
  else recordEdit({cost:bytes*other.size,swap(){
    active=layer
    swapTiles(layer,other)
    present()
  }})
}
function step(redo=false){
  const src=redo?future:past
  if(owner!=null||!src.length)return
  const edit=src.pop()
  edit.swap()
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
    invalidate(l)
  }})
}
function structure(add){
  if(owner!=null || (!add && layers.length===1))return
  const index=layers.indexOf(active)+(add?1:0)
  const layer=add?newLayer():active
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
}
function panel(){
  const list=$('layers')
  list.replaceChildren()
  for(const l of [...layers].reverse()){
    const row=document.createElement('div')
    const eye=document.createElement('button'),name=document.createElement('button')
    eye.textContent=l.visible?'◉':'○'
    eye.title=(l.visible?'Hide ':'Show ')+l.name
    eye.onclick=()=>{
      if(owner!=null)return
      l.visible=!l.visible
      property(l,'visible',!l.visible)
      invalidate(l)
      panel()
    }
    name.textContent=l.name
    name.setAttribute('aria-pressed',l===active)
    name.onclick=()=>{if(owner==null){active=l;panel()}}
    row.append(eye,name)
    list.append(row)
  }
  $('opacity').value=active.opacity*100
  $('opacityVal').textContent=Math.round(active.opacity*100)+'%'
  $('delete').disabled=layers.length===1
  $('status').textContent=active.visible?'Space + drag to pan · Wheel to zoom · Alt + click to sample · [ ] size':active.name+' is hidden'
  syncHistory()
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
$('erase').onclick=()=>{
  erasing=!erasing
  $('erase').setAttribute('aria-pressed',erasing)
}
panel()
