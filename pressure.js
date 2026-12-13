const profiles={}
for(const [key,diameter] of Object.entries({round:32,air:100,pencil:10,eraser:54})){
  profiles[key]={size:diameter,low:0,high:100,bend:0,steady:0,smooth:0,taper:0,minWidth:2,
    strength:100,hardness:key==='air'?0:100,spacing:key==='air'?16:12,
    grain:100,flow:4,rate:60,pressureSize:true,pressureAlpha:key==='pencil'||key==='air',tilt:true}
}
let settings=profiles.round
function curve(p,options=settings){
  const {low,high,bend}=options
  if(p*100<=low)return 0
  if(p*100>=high)return 1
  return ((p*100-low)/(high-low))**(4**(-bend/100))
}
function ema(last,value,percent){
  return percent===0?value:last+(value-last)*(1-percent/100)
}
function filter(q,s=stroke){
  const last=s.prev
  const p=s.mouse?1:q.p
  s.raw=q
  s.filtered=ema(s.filtered??p,p,s.options.smooth)
  const output=curve(s.filtered,s.options)
  return {...q,x:ema(last.x,q.x,s.options.steady),y:ema(last.y,q.y,s.options.steady),p:output}
}
function fade(distance,options=settings){
  if(!options.taper)return 1
  const t=Math.min(1,Math.max(0,distance/options.taper))
  return t*t*(3-2*t)
}
function width(p,d,options=settings){
  return p>0?Math.max(Math.min(options.size,options.minWidth),options.size*p*fade(d,options)):0
}
function taperEnd(s){
  const options=s.options
  const {saved,dabs,length}=s
  if(!dabs.length)return
  // Restore only tiles intersecting the final taper. Earlier crossings on
  // these tiles also need their original coverage, so replay their dabs.
  const tail=new Set()
  for(const q of dabs){
    if(length-q.d>=options.taper)continue
    for(const key of q.keys)tail.add(key)
  }
  for(const key of tail){
    const v=saved.get(key)
    s.tiles.get(key).set(v.before||blank)
    v.mask.fill(0)
    if(!s.preview)dirty.add(key)
  }
  s.replay=tail
  for(const q of dabs)if(q.keys.some(key=>tail.has(key)))stamp({...q,d:Math.min(q.d,length-q.d)},1,s)
  s.replay=null
}

function drawCurve(){
  const points=[]
  for(let i=0;i<=200;i++)points.push(i/2+','+100*(1-curve(i/200)))
  $('response').setAttribute('points',points.join(' '))
  for(const key of ['low','high']){
    const h=$(key),v=settings[key]
    h.style.left=v+'%'
    h.setAttribute('aria-valuenow',v)
    h.setAttribute('aria-valuemin',key==='low'?0:settings.low+1)
    h.setAttribute('aria-valuemax',key==='low'?settings.high-1:100)
    $(key+'Val').textContent=(key==='low'?'Dead zone ':'Full at ')+v+'%'
  }
  requestPreview()
}
function endpoint(key,value){
  settings[key]=key==='low'?Math.max(0,Math.min(settings.high-1,value)):Math.min(100,Math.max(settings.low+1,value))
  drawCurve()
}
for(const key of ['low','high']){
  const handle=$(key)
  handle.onpointerdown=e=>{
    if(e.button!==0)return
    handle.setPointerCapture(e.pointerId)
    e.preventDefault()
    handle.focus({preventScroll:true})
  }
  handle.onpointermove=e=>{
    if(!handle.hasPointerCapture(e.pointerId))return
    const r=$('plot').getBoundingClientRect()
    endpoint(key,Math.round(100*(e.clientX-r.left)/r.width))
  }
  handle.onkeydown=e=>{
    const offset={ArrowLeft:-1,ArrowRight:1,Home:-100,End:100}[e.key]
    if(offset){e.preventDefault();endpoint(key,settings[key]+offset)}
  }
}
$('resetCurve').onclick=()=>{
  Object.assign(settings,{low:0,high:100,bend:0})
  refreshEditor()
}
function slider(key,title,min,max,suffix='%',forBrush=''){
  const label=document.createElement('label')
  label.textContent=title
  label.dataset.brush=forBrush
  const field=document.createElement('input')
  field.id=key
  field.type=min==null?'checkbox':'range'
  if(min!=null){field.min=min;field.max=max}
  label.append(field,document.createElement('output'))
  $('settings').append(label)
  field.oninput=()=>{
    settings[key]=min==null?field.checked:+field.value
    field.nextElementSibling.textContent=min==null?'':field.value+suffix
    if(key==='bend')drawCurve()
    else requestPreview()
  }
}
slider('bend','Bend',-100,100)
slider('steady','Position smoothing',0,95)
slider('smooth','Pressure smoothing',0,95)
slider('hardness','Hardness',0,100)
slider('spacing','Spacing',2,50)
slider('taper','Taper',0,200,' px','round eraser')
slider('minWidth','Min width',1,16,' px','round eraser')
slider('grain','Grain',0,100,'%','pencil')
slider('flow','Flow',1,100,'%','air')
slider('rate','Spray rate',1,120,'/s','air')
slider('pressureSize','Pressure controls size',null,null,'','round eraser pencil')
slider('pressureAlpha','Pressure controls opacity')
slider('tilt','Use pen tilt',null,null,'','pencil')
function refreshEditor(){
  $('brushTitle').textContent=toolNames[mode]+' settings'
  for(const field of $('settings').querySelectorAll('input')){
    const group=field.parentElement.dataset.brush
    field.parentElement.hidden=!!group&&!group.split(' ').includes(mode)
    if(field.type==='checkbox')field.checked=settings[field.id]
    else field.value=settings[field.id]
    field.oninput()
  }
  drawCurve()
}
