let owner=null,action,space=false,stroke=null,mode='round',drag
let paintColor=[21,44,68]
const size=() => +$('size').value
$('size').oninput=()=>$('size').nextElementSibling.textContent=size()+' px'
function shape(q,brush,mouse){
  const p=mouse?1:q.p
  if(brush==='air')return {a:size()/2,b:size()/2,alpha:p*.04}
  if(brush==='pencil'){
    const b=Math.max(.8,size()/2*(.5+.5*p))
    return {a:b*(1+2*Math.cos(q.alt)),b,angle:q.az,alpha:p}
  }
  const r=width(p,q.d??Infinity)/2
  return {a:r,b:r,alpha:1}
}
// Retain the paper under each touched tile until commit. Recompute a pixel
// from that same paper only when a stronger dab reaches it.
function stamp(q,ticks=1) {
  const {a,b,alpha,angle=0} = shape(q,stroke.brush,stroke.mouse)
  stroke.last=q
  if(!a||!b||!alpha)return .5
  const air=stroke.brush==='air',pencil=stroke.brush==='pencil'

  const remember=settings.taper && stroke.brush==='round' && !stroke.replay
  if(remember){
    q.keys=[]
    stroke.dabs.push(q)
  }
  const {x,y} = q
  const cos=Math.cos(angle), sin=Math.sin(angle), ax=1/(a*a), by=1/(b*b)
  const extentX=Math.hypot(a*cos,b*sin), extentY=Math.hypot(a*sin,b*cos)
  const x0=Math.max(0,Math.floor(x-extentX-1)), x1=Math.min(W,Math.ceil(x+extentX+1))
  const y0=Math.max(0,Math.floor(y-extentY-1)), y1=Math.min(H,Math.ceil(y+extentY+1))
  for(let ty=y0-y0%side;ty<y1;ty+=side) for(let tx=x0-x0%side;tx<x1;tx+=side) {
    const key=keyAt(tx,ty)
    if(stroke.replay&&!stroke.replay.has(key))continue
    if(remember)q.keys.push(key)
    if(!stroke.saved.has(key)){
      const before=active.tiles.get(key)
      stroke.saved.set(key,{before,mask:air?new Float32Array(side*side):new Uint8Array(side*side)})
      active.tiles.set(key,(before||blank).slice())
    }
    const {before,mask}=stroke.saved.get(key)
    const paper=before||blank,pixels=active.tiles.get(key)
    const right=Math.min(x1,tx+side), bottom=Math.min(y1,ty+side)
    for(let j=Math.max(y0,ty);j<bottom;j++){
      const dy=j+.5-y
      for(let i=Math.max(x0,tx);i<right;i++){
        const dx=i+.5-x
        let edge
        if(a===b) edge=a-Math.sqrt(dx*dx+dy*dy)
        else {
          const u=dx*cos+dy*sin, v=dy*cos-dx*sin
          const gx=u*ax, gy=v*by
          edge=(1-u*gx-v*gy)/(2*Math.sqrt(gx*gx+gy*gy) || 1)
        }
        if(edge<=-.5)continue
        const k=(j-ty)*side+i-tx
        let weight
        if(air){
          if(edge<=0)continue
          const falloff=edge/a
          const f=ticks===1?alpha*falloff*falloff:1-(1-alpha*falloff*falloff)**ticks
          weight=mask[k]+(255-mask[k])*f
        }else{
          weight=Math.round(255*alpha*Math.min(1,edge+.5)*(pencil?grain(i,j):1))
          if(weight<=mask[k])continue
        }
        mask[k]=weight
        const h=k*4,keep=1-weight/255,ink=stroke.erase?0:weight
        for(let c=0;c<3;c++)pixels[h+c]=paper[h+c]*keep+stroke.color[c]*ink/255
        pixels[h+3]=paper[h+3]*keep+ink
      }
    }
    dirty.add(key)
  }
  return Math.max(.5,(air ? .32 : .24)*b)
}
function begin(q,e) {

  if(!active.visible)return
  stroke={erase:erasing||!!(e.buttons&32),brush:mode,mouse:e.pointerType==='mouse',color:paintColor,saved:new Map(),prev:q,length:0,dabs:[]}
  if(mode==='air'){
    stroke.clock=performance.now()
    const current=stroke
    requestAnimationFrame(()=>animateAir(current))
  }
  stroke.prev=filter(q)
  stroke.gap=stamp({...stroke.prev,d:0})
}
function extend(q) {
  if(!stroke) return
  walk(filter(q))
}
function walk(q){
  const from=stroke.prev
  const dx=q.x-from.x, dy=q.y-from.y
  const length=Math.hypot(dx,dy)
  if(!from.p || !q.p){
    // Do not connect separated marks through the pressure dead zone.
    if(!q.p && from.p && (stroke.last.x!==from.x||stroke.last.y!==from.y))
      stamp({...from,d:stroke.length})
    stroke.prev=q
    stroke.gap=q.p?stamp({...q,d:stroke.length}):.5
    return
  }
  while(stroke.gap<=length){
    const f=stroke.gap/length
    stroke.gap+=stamp({d:stroke.length+stroke.gap,x:from.x+dx*f,y:from.y+dy*f,scale:q.scale,p:from.p+(q.p-from.p)*f,
      az:turn(from.az,q.az,f),alt:from.alt+(q.alt-from.alt)*f,turn:turn(from.turn,q.turn,f)})
  }
  stroke.length+=length
  stroke.gap-=length
  stroke.prev=q
}
function finish(discard=false) {
  if(!stroke) return
  if(!discard){
    if(stroke.brush==='air')spray(performance.now())
    const {raw,prev}=stroke
    if(raw.x!==prev.x||raw.y!==prev.y)walk({...prev,x:raw.x,y:raw.y})
    if(stroke.prev.x!==stroke.last.x||stroke.prev.y!==stroke.last.y)stamp({...stroke.prev,d:stroke.length})
    if(stroke.dabs.length)taperEnd()
  }
  endTiles(stroke.saved,discard)
  stroke=null
}
function outline(q,r){
  const {a,b}=shape({...q,p:q.p?curve(q.p):1},mode,q.mouse)
  cursor.style.width=Math.max(4,2*a*view.z*r.width/sheet.width)+'px'
  cursor.style.height=Math.max(4,2*b*view.z*r.height/sheet.height)+'px'
  cursor.style.transform='translate('+q.cx+'px,'+q.cy+'px) translate(-50%,-50%) rotate('+q.screenAz+'rad)'
  cursor.hidden=q.cx<0||q.cy<0||q.cx>=r.width||q.cy>=r.height||space
}
function handle(event){
  const {type,pointerId:id,pointerType}=event
  if(!['pen','mouse'].includes(pointerType)|| (owner!=null && id!==owner))return
  const r=sheet.getBoundingClientRect()
  if(!r.width||!r.height)return
  if(type==='pointerdown')try{pad.setPointerCapture(id)}catch{}
  const batch=type==='pointermove'&&event.getCoalescedEvents?.()
  let q
  for(const e of batch?.length?batch:[event]){
    q=mapSample(e,r)
    q.mouse=pointerType==='mouse'
    const down=type!=='pointerup'&&contact(e)
    if(down && owner==null){
      owner=id
      action=space?'pan':event.altKey?'pick':'draw'
      if(action==='pan')drag={x:q.x,y:q.y}
      else if(action==='pick')pick(q)
      else begin(q,e)
    }else if(down){
      if(action==='pan')place(drag,q.vx,q.vy)
      else if(action==='draw')extend(q)
    }else if(owner!=null){
      if(stroke && type==='pointerup' && pointerType==='pen' && e.pressure>0)extend(q)
      finish()
      owner=null
    }
  }
  present()
  outline(q,r)
}
function cancel(e){
  if(e?.pointerType==='touch'||(owner!=null&&e&&e.pointerId!==owner))return
  if(owner!=null && (!e || owner===e.pointerId)){
    finish(true)
    owner=null
    present()
  }
  cursor.hidden=true
}
for(const name of ['pointerdown','pointermove','pointerup'])pad.addEventListener(name,handle)
pad.onpointerleave=e=>{
  if(e.pointerType!=='touch'&&(owner==null||owner===e.pointerId))cursor.hidden=true
}
pad.onpointercancel=cancel
pad.onlostpointercapture=cancel
pad.oncontextmenu=e=>e.preventDefault()
window.onblur=()=>{space=false;pad.style.cursor='';cancel()}
window.onkeyup=e=>{if(e.code==='Space'){space=false;pad.style.cursor=''}}
window.onkeydown=e=>{
  if((e.ctrlKey||e.metaKey)&&['KeyZ','KeyY'].includes(e.code)){
    e.preventDefault()
    step(e.shiftKey||e.code==='KeyY')
  }
  if(e.code==='Space'){space=true;e.preventDefault();pad.style.cursor='grab'}
}
