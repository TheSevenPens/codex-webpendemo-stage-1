let mode = 'width', stroke
const brushes = document.querySelector('nav')
function selectBrush(value) {
  mode = value
  document.querySelector('#hint').textContent = {
    width:'Press harder for a wider line. A mouse draws at a fixed width.',
    opacity:'Press lightly for faint ink, harder for solid ink.',
    direction:'Lean your pen in different directions. The enlarged guide follows the lean.',
    amount:'Lower your pen toward the surface to stretch the oval. The guide is enlarged.',
    twist:'Rotate the pen barrel. Few pens report twist. The guide is enlarged.'
  }[mode]
  for (const b of brushes.querySelectorAll('[data-mode]'))
    b.setAttribute('aria-pressed',b.dataset.mode === mode)
}
brushes.addEventListener('click', e => {
  const b = e.target.closest('[data-mode]')
  if (b) selectBrush(b.dataset.mode)
})
selectBrush(mode)
document.querySelector('#clear').onclick = () => {
  stroke = null // Keep input ownership until the tip actually lifts.
  clean()
}

function shape(q,brush,mouse) {
  if (!['width','opacity'].includes(brush)) {
    const length = brush==='amount' ? 6+16*(1-2*q.alt/Math.PI) : 15
    return {a:length*q.scale,b:4*q.scale,alpha:1,angle:brush==='twist'?q.turn:q.az}
  }
  const radius = q.scale * (mouse ? 3 : brush === 'width' ? 1.2+10*q.p : 10)
  return {a:radius,b:radius,alpha:brush==='opacity' && !mouse ? q.p : 1}
}

// Retain the paper under each touched tile until commit. Recompute a pixel
// from that same paper only when a stronger dab reaches it.
function stamp(q) {
  const {a,b,alpha,angle=0} = shape(q,stroke.brush,stroke.mouse)
  const {x,y} = q
  const cos=Math.cos(angle), sin=Math.sin(angle), ax=1/(a*a), by=1/(b*b)
  const extentX=Math.hypot(a*cos,b*sin), extentY=Math.hypot(a*sin,b*cos)
  const x0=Math.max(0,Math.floor(x-extentX-1)), x1=Math.min(sheet.width,Math.ceil(x+extentX+1))
  const y0=Math.max(0,Math.floor(y-extentY-1)), y1=Math.min(sheet.height,Math.ceil(y+extentY+1))
  for(let ty=y0-y0%side;ty<y1;ty+=side) for(let tx=x0-x0%side;tx<x1;tx+=side) {
    const t=tileAt(tx,ty)
    if (!stroke.saved.has(t)) stroke.saved.set(t,{paper:t.image.data.slice(),mask:new Uint8Array(side*side)})
    const {paper,mask}=stroke.saved.get(t)
    const pixels=t.image.data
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
        const weight=Math.round(255*alpha*Math.min(1,edge+.5))
        const k=(j-ty)*side+i-tx
        if(weight<=mask[k]) continue
        mask[k]=weight
        for(let c=0;c<3;c++){
          const h=k*4+c
          pixels[h]=paper[h]+(stroke.color[c]-paper[h])*weight/255
        }
      }
    }
    dirty.add(t)
  }
  stroke.last=q
  return Math.max(.5,.24*b)
}
function begin(q,e) {
  welcome.hidden=true
  stroke={brush:mode,mouse:e.pointerType==='mouse',color:e.buttons & 32 ? [215,50,67] : [21,44,68],saved:new Map(),prev:q}
  stroke.gap=stamp(q)
}
// Interpolate through the shortest angular arc, including across north.
function turn(from,to,f) {
  return from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*f
}
function extend(q) {
  if(!stroke) return
  const from=stroke.prev
  const dx=q.x-from.x, dy=q.y-from.y
  const length=Math.hypot(dx,dy)
  while(stroke.gap<=length){
    const f=stroke.gap/length
    stroke.gap+=stamp({x:from.x+dx*f,y:from.y+dy*f,scale:q.scale,p:from.p+(q.p-from.p)*f,
      az:turn(from.az,q.az,f),alt:from.alt+(q.alt-from.alt)*f,turn:turn(from.turn,q.turn,f)})
  }
  stroke.gap-=length
  stroke.prev=q
}
function finish(discard=false) {
  if(!stroke) return
  if(discard) {
    for(const [t,{paper}] of stroke.saved) {
      t.image.data.set(paper)
      dirty.add(t)
    }
  } else if(stroke.prev.x!==stroke.last.x || stroke.prev.y!==stroke.last.y) stamp(stroke.prev)
  stroke=null
}
