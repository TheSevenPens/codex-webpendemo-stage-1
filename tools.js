const sizes={round:32,air:100,pencil:10}
function selectTool(value){
  sizes[mode]=size()
  mode=value
  erasing=false
  $('erase').setAttribute('aria-pressed',false)
  for(const button of document.querySelectorAll('[data-tool]'))
    button.setAttribute('aria-pressed',button.dataset.tool===mode)
  $('size').value=sizes[value]
  $('size').oninput()
  for(const key of ['taper','minWidth'])$(key).disabled=value!=='round'
}
for(const button of document.querySelectorAll('[data-tool]'))button.onclick=()=>selectTool(button.dataset.tool)
function setColor(color){
  paintColor=color
  $('color').value='#'+color.map(c=>c.toString(16).padStart(2,'0')).join('')
}
$('color').oninput=e=>setColor(e.target.value.slice(1).match(/../g).map(v=>parseInt(v,16)))
function pick(q){
  const x=Math.floor(q.x),y=Math.floor(q.y)
  if(x<0||y<0||x>=W||y>=H)return
  const pixels=compose(keyAt(x-x%side,y-y%side))
  const k=4*((y%side)*side+x%side)
  setColor([...pixels.slice(k,k+3)])
}
function exportPNG(){
  present()
  return paper.convertToBlob({type:'image/png'})
}
$('export').onclick=async()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(await exportPNG())
  a.download='Pen Studio.png'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function grain(x,y){
  let h=Math.imul(x,374761393)+Math.imul(y,668265263)
  h=Math.imul(h^(h>>>13),1274126177)
  return .24+.76*((h^(h>>>16))&255)/255
}
function spray(now){
  if(stroke?.brush!=='air')return
  const ticks=Math.floor((now-stroke.clock)*.06)
  if(ticks<=0)return
  stroke.clock+=ticks/.06
  // Combine identical stationary flow dabs into a single coverage update.
  stamp(stroke.prev,Math.min(ticks,10))
  present()
}
function animateAir(current){
  if(current!==stroke)return
  spray(performance.now())
  requestAnimationFrame(()=>animateAir(current))
}
window.addEventListener('keydown',e=>{
  if(e.target.matches?.('textarea,input[type=text]'))return
  if(e.key==='Alt')e.preventDefault()
  if(e.key==='['||e.key===']'){
    e.preventDefault()
    const change=Math.max(1,Math.round(size()*.1))
    $('size').value=size()+(e.key==='['?-change:change)
    $('size').oninput()
  }
})
selectTool('round')
setColor(paintColor)
