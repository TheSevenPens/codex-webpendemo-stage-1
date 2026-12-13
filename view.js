const $ = id=>document.getElementById(id)
const sheet=$('ink'), pad=$('pad'), cursor=$('cursor')
const display=sheet.getContext('2d',{alpha:false})
const W=4000,H=3000
const paper=new OffscreenCanvas(W,H)
const image=paper.getContext('2d',{alpha:false})
image.fillStyle='white'
image.fillRect(0,0,W,H)
const view={z:1,angle:0,flip:false,x:0,y:0}
function matrix(){
  // Mirror in document space before scaling, rotating and translating.
  const a=view.angle*Math.PI/180
  const c=Math.cos(a)*view.z,s=Math.sin(a)*view.z,f=view.flip?-1:1
  return new DOMMatrix([f*c,f*s,-s,c,view.x,view.y])
}
function screen(x,y){return matrix().transformPoint({x,y})}
function local(x,y){return matrix().inverse().transformPoint({x,y})}
function mapSample(e,r){
  const q=point(e,r)
  const p=local(q.x,q.y)
  const a=q.az-view.angle*Math.PI/180
  return {...q,vx:q.x,vy:q.y,x:p.x,y:p.y,screenAz:q.az,az:view.flip?Math.PI-a:a,scale:1}
}
function redraw(bounds){
  const g=display
  g.save()
  if(bounds){
    const [x,y,u,v]=bounds
    const pts=[screen(x,y),screen(u,y),screen(x,v),screen(u,v)]
    const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y)
    const l=Math.floor(Math.min(...xs))-3,t=Math.floor(Math.min(...ys))-3
    g.beginPath()
    g.rect(l,t,Math.ceil(Math.max(...xs))-l+3,Math.ceil(Math.max(...ys))-t+3)
    g.clip()
  }
  g.fillStyle='#d9e1e8'
  g.fillRect(0,0,sheet.width,sheet.height)
  g.setTransform(matrix())
  g.imageSmoothingEnabled=view.z<1 || (view.angle%90!==0 && view.z<2)
  g.imageSmoothingQuality='high'
  g.drawImage(paper,0,0)
  g.restore()
}
function place(p,x,y){
  const after=screen(p.x,p.y)
  view.x+=x-after.x
  view.y+=y-after.y
  if(Number.isInteger(view.z) && view.angle%90===0){
    view.x=Math.round(view.x)
    view.y=Math.round(view.y)
  }
  $('zoom').textContent=+(100*view.z).toFixed(1)+'%'
  $('angle').value=view.angle
  $('reset').textContent=view.angle+'°'
  $('flip').setAttribute('aria-pressed',view.flip)
  cursor.hidden=true
  redraw()
}
function change(props,x=sheet.width/2,y=sheet.height/2){
  const p=local(x,y)
  Object.assign(view,props)
  view.z=Math.max(.025,Math.min(32,view.z))
  place(p,x,y)
}
function fit(){
  const a=view.angle*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a))
  view.z=Math.max(.01,Math.min((sheet.width-40*devicePixelRatio)/(W*c+H*s),(sheet.height-40*devicePixelRatio)/(W*s+H*c)))
  place({x:W/2,y:H/2},sheet.width/2,sheet.height/2)
}
$('fit').onclick=fit
$('actual').onclick=()=>change({z:1})
$('out').onclick=()=>change({z:view.z/1.25})
$('in').onclick=()=>change({z:view.z*1.25})
$('angle').oninput=e=>change({angle:+e.target.value})
$('reset').onclick=()=>change({angle:0})
$('flip').onclick=()=>change({flip:!view.flip})
pad.addEventListener('wheel',e=>{
  e.preventDefault()
  const q=point(e,sheet.getBoundingClientRect())
  change({z:view.z*Math.exp(-Math.sign(e.deltaY)*.16)},q.x,q.y)
},{passive:false})
let ready=false
const observer=new ResizeObserver(([entry])=>{
  const old=local(sheet.width/2,sheet.height/2)
  const box=entry.devicePixelContentBoxSize?.[0]
  sheet.width=box?.inlineSize??Math.round(entry.contentRect.width*devicePixelRatio)
  sheet.height=box?.blockSize??Math.round(entry.contentRect.height*devicePixelRatio)
  if(ready)place(old,sheet.width/2,sheet.height/2)
  else fit()
  ready=true
})
try{observer.observe(sheet,{box:'device-pixel-content-box'})}catch{observer.observe(sheet)}
