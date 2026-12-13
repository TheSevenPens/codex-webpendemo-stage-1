let owner=null,action,space=false,stroke=null,mode='round',drag
let paintColor=[21,44,68]
const size=() => +$('size').value
function shape(q,brush,mouse,options=profiles[brush]){
  const p=mouse?1:q.p
  const power=options.pressureSize?p:1
  const alpha=!p?0:options.pressureAlpha?p:1
  const diameter=options.size
  if(brush==='air')return {a:diameter/2,b:diameter/2,alpha:alpha*options.flow/100}
  if(brush==='pencil'){
    const b=Math.max(.8,diameter/2*(.5+.5*power))
    return {a:b*(options.tilt?1+2*Math.cos(q.alt):1),b,angle:q.az,alpha}
  }
  const r=width(power,q.d??Infinity,options)/2
  return {a:r,b:r,alpha}
}
// Retain the paper under each touched tile until commit. Recompute a pixel
// from that same paper only when a stronger dab reaches it.
function stamp(q,ticks=1,s=stroke) {
  const options=s.options
  const {a,b,alpha,angle=0} = shape(q,s.brush,s.mouse,options)
  s.last=q
  if(!a||!b||!alpha||!options.strength)return .5
  const air=s.brush==='air',pencil=s.brush==='pencil'

  const soft=b*(1-options.hardness/100)
  const remember=options.taper && ['round','eraser'].includes(s.brush) && !s.replay
  if(remember){
    q.keys=[]
    s.dabs.push(q)
  }
  const {x,y} = q
  const cos=Math.cos(angle), sin=Math.sin(angle), ax=1/(a*a), by=1/(b*b)
  const extentX=Math.hypot(a*cos,b*sin), extentY=Math.hypot(a*sin,b*cos)
  const x0=Math.max(0,Math.floor(x-extentX-1)), x1=Math.min(W,Math.ceil(x+extentX+1))
  const y0=Math.max(0,Math.floor(y-extentY-1)), y1=Math.min(H,Math.ceil(y+extentY+1))
  for(let ty=y0-y0%side;ty<y1;ty+=side) for(let tx=x0-x0%side;tx<x1;tx+=side) {
    const key=keyAt(tx,ty)
    if(s.replay&&!s.replay.has(key))continue
    if(remember)q.keys.push(key)
    if(!s.saved.has(key)){
      const before=s.tiles.get(key)
      s.saved.set(key,{before,mask:air?new Float32Array(side*side):new Uint8Array(side*side)})
      s.tiles.set(key,(before||blank).slice())
    }
    const {before,mask}=s.saved.get(key)
    const paper=before||blank,pixels=s.tiles.get(key)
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
        const radial=soft?Math.max(0,Math.min(1,edge/soft)):1
        let weight
        if(air){
          if(edge<=0)continue
          const falloff=radial
          const f=ticks===1?alpha*falloff*falloff:1-(1-alpha*falloff*falloff)**ticks
          weight=mask[k]+(255-mask[k])*f
        }else{
          weight=Math.round(255*alpha*Math.min(1,edge+.5)*radial*(pencil?1-(1-grain(i,j))*options.grain/100:1))
          if(weight<=mask[k])continue
        }
        mask[k]=weight
        weight*=options.strength/100
        const h=k*4,keep=1-weight/255,ink=s.erase?0:s.alphaLock?weight*paper[h+3]/255:weight
        for(let c=0;c<3;c++)pixels[h+c]=paper[h+c]*keep+s.color[c]*ink/255
        pixels[h+3]=s.alphaLock?paper[h+3]:paper[h+3]*keep+ink
      }
    }
    if(!s.preview)dirty.add(key)
  }
  return Math.max(.5,options.spacing*.02*b)
}
function startStroke(q,brush,mouse,erase,preview=false){
  const options={...profiles[brush]}
  if(brush===mode)options.size=size()
  const s={brush,mouse,erase,preview,options,clock:performance.now(),color:paintColor,
    tiles:preview?new Map():active.tiles,alphaLock:!preview&&active.alphaLock,
    saved:new Map(),prev:q,length:0,dabs:[]}
  s.prev=filter(q,s)
  s.gap=stamp({...s.prev,d:0},1,s)
  return s
}
function begin(q,e){
  const end=!!(e.buttons&32)
  const erase=end||erasing||mode==='eraser'
  if(blocked(erase))return
  stroke=startStroke(q,end?'eraser':mode,e.pointerType==='mouse',erase)
  if(stroke.brush==='air'){
    const current=stroke
    requestAnimationFrame(()=>animateAir(current))
  }
  if(end)updateToolLabel()
}
function extend(q) {
  if(!stroke) return
  walk(filter(q))
}
function walk(q,s=stroke){
  const from=s.prev
  const dx=q.x-from.x, dy=q.y-from.y
  const length=Math.hypot(dx,dy)
  if(!from.p || !q.p){
    // Do not connect separated marks through the pressure dead zone.
    if(!q.p && from.p && (s.last.x!==from.x||s.last.y!==from.y))
      stamp({...from,d:s.length},1,s)
    s.prev=q
    s.gap=q.p?stamp({...q,d:s.length},1,s):.5
    return
  }
  while(s.gap<=length){
    const f=s.gap/length
    s.gap+=stamp({d:s.length+s.gap,x:from.x+dx*f,y:from.y+dy*f,scale:q.scale,p:from.p+(q.p-from.p)*f,
      az:turn(from.az,q.az,f),alt:from.alt+(q.alt-from.alt)*f,turn:turn(from.turn,q.turn,f)},1,s)
  }
  s.length+=length
  s.gap-=length
  s.prev=q
}
function completePath(s){
  const {raw,prev}=s
  if(raw.x!==prev.x||raw.y!==prev.y)walk({...prev,x:raw.x,y:raw.y},s)
  if(s.prev.x!==s.last.x||s.prev.y!==s.last.y)stamp({...s.prev,d:s.length},1,s)
  if(s.dabs.length)taperEnd(s)
}
function finish(discard=false){
  if(!stroke)return
  if(!discard){
    if(stroke.brush==='air')spray(performance.now())
    completePath(stroke)
  }
  endTiles(stroke.saved,discard)
  const temporary=stroke.brush!==mode
  stroke=null
  if(temporary)updateToolLabel()
}
function outline(q,r){
  const brush=stroke?.brush??mode
  const {a,b}=shape({...q,p:q.p?curve(q.p,profiles[brush]):1},brush,q.mouse)
  cursor.classList.toggle('removing',erasing||brush==='eraser')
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
  if(type==='pointerdown'){
    pad.focus({preventScroll:true})
    try{pad.setPointerCapture(id)}catch{}
  }
  const batch=type==='pointermove'&&event.getCoalescedEvents?.()
  let q
  for(const e of batch?.length?batch:[event]){
    q=mapSample(e,r)
    q.mouse=pointerType==='mouse'
    const middle=q.mouse&&!!(e.buttons&4)
    const down=type!=='pointerup'&&(contact(e)||middle)
    if(down && owner==null){
      owner=id
      action=space||middle?'pan':event.altKey?'pick':event.shiftKey?'size':'draw'
      if(action==='pan')drag={x:q.x,y:q.y}
      else if(action==='size')drag={x:q.cx,size:size()}
      else if(action==='pick')pick(q)
      else begin(q,e)
    }else if(down){
      if(action==='pan')place(drag,q.vx,q.vy)
      else if(action==='size')resizeBrush(drag.size+q.cx-drag.x)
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
  if(e.target.matches?.('input[type=text],input[type=number],textarea'))return
  if((e.ctrlKey||e.metaKey)&&['KeyZ','KeyY'].includes(e.code)){
    e.preventDefault()
    step(e.shiftKey||e.code==='KeyY')
  }
  if(e.code==='Space'){space=true;e.preventDefault();pad.style.cursor='grab'}
}
