const $ = id=>document.getElementById(id)
const sheet=$('ink'), pad=$('pad'), cursor=$('cursor')
const display=sheet.getContext('2d',{alpha:false})
const W=4000,H=3000
const paper=new OffscreenCanvas(W,H)
const image=paper.getContext('2d',{alpha:false})
image.fillStyle='white'
image.fillRect(0,0,W,H)
const view={z:1,angle:0,flip:false,vertical:false,x:0,y:0}
function matrix(){
  // Mirror in document space before scaling, rotating and translating.
  const a=view.angle*Math.PI/180
  const c=Math.cos(a)*view.z,s=Math.sin(a)*view.z,f=view.flip?-1:1,v=view.vertical?-1:1
  return new DOMMatrix([f*c,f*s,-v*s,v*c,view.x,view.y])
}
function screen(x,y){return matrix().transformPoint({x,y})}
function local(x,y){return matrix().inverse().transformPoint({x,y})}
function mapSample(e,r){
  const q=point(e,r)
  const p=local(q.x,q.y)
  const a=(q.az-view.angle*Math.PI/180)*(view.vertical?-1:1)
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
  if(gridVisible&&view.z>=8)pixelGrid(g)
  g.restore()
  scheduleMap()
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
  $('vertical').setAttribute('aria-pressed',view.vertical)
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
let gridVisible=false,mapPending=false
$('vertical').onclick=()=>change({vertical:!view.vertical})
$('grid').onclick=()=>{
  gridVisible=!gridVisible
  $('grid').setAttribute('aria-pressed',gridVisible)
  if(gridVisible&&view.z<8)notice('Pixel grid appears at 800% and above')
  redraw()
}
for(const n of [25,50,100,200,400,800,1600]){
  const button=document.createElement('button')
  button.textContent=n+'%'
  button.onclick=()=>{change({z:n/100});$('zooms').hidePopover()}
  $('zooms').append(button)
}
function corners(){
  return [local(0,0),local(sheet.width,0),local(sheet.width,sheet.height),local(0,sheet.height)]
}
function pixelGrid(g){
  const xs=corners().map(p=>p.x),ys=corners().map(p=>p.y)
  const l=Math.max(0,Math.floor(Math.min(...xs))),r=Math.min(W,Math.ceil(Math.max(...xs)))
  const t=Math.max(0,Math.floor(Math.min(...ys))),b=Math.min(H,Math.ceil(Math.max(...ys)))
  if(l>r||t>b)return
  g.lineWidth=1/view.z
  g.strokeStyle='#54637566'
  g.beginPath()
  for(let i=l;i<=r;i++){g.moveTo(i,t);g.lineTo(i,b)}
  for(let j=t;j<=b;j++){g.moveTo(l,j);g.lineTo(r,j)}
  g.stroke()
}
function scheduleMap(){
  if(mapPending||!$('navigatorPanel').open)return
  mapPending=true
  requestAnimationFrame(()=>{
    mapPending=false
    const g=$('map').getContext('2d')
    g.drawImage(paper,0,0,400,300)
    g.beginPath()
    for(const p of corners())g.lineTo(p.x/10,p.y/10)
    g.closePath()
    g.strokeStyle='#008576'
    g.lineWidth=3
    g.stroke()
  })
}
$('navigatorPanel').ontoggle=scheduleMap
function panMap(e){
  const r=$('map').getBoundingClientRect()
  const x=W*(e.clientX-r.left)/r.width,y=H*(e.clientY-r.top)/r.height
  place({x,y},sheet.width/2,sheet.height/2)
}
$('map').onpointerdown=e=>{$('map').setPointerCapture(e.pointerId);panMap(e)}
$('map').onpointermove=e=>{if($('map').hasPointerCapture(e.pointerId))panMap(e)}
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
