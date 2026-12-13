const settings={low:0,high:100,bend:0,steady:0,smooth:0,taper:0,minWidth:2}
const readings=[]
let graphPending=false
function curve(p){
  const {low,high,bend}=settings
  if(p*100<=low)return 0
  if(p*100>=high)return 1
  const t=(p*100-low)/(high-low)
  return t**(4**(-bend/100))
}
function ema(last,value,percent){
  return percent===0?value:last+(value-last)*(1-percent/100)
}
function drawCurve(){
  const points=[]
  for(let i=0;i<=200;i++)points.push(i+','+(74-72*curve(i/200)))
  $('response').setAttribute('points',points.join(' '))
}
function slider(key,title,min,max,suffix='%'){
  const label=document.createElement('label')
  label.innerHTML=title+'<input type="range" id="'+key+'" min="'+min+'" max="'+max+'"><output></output>'
  $('settings').append(label)
  const field=$(key)
  field.value=settings[key]
  field.oninput=()=>{
    if(key==='low')field.value=Math.min(+field.value,settings.high-1)
    if(key==='high')field.value=Math.max(+field.value,settings.low+1)
    settings[key]=+field.value
    field.nextElementSibling.textContent=field.value+suffix
    drawCurve()
  }
  field.oninput()
}
slider('low','Dead zone',0,99)
slider('high','Full at',1,100)
slider('bend','Bend',-100,100)
slider('steady','Position',0,95)
slider('smooth','Pressure',0,95)
slider('taper','Taper',0,200,' px')
slider('minWidth','Min width',1,16,' px')
function trace(raw,filtered,output){
  readings.push([raw,filtered,output])
  if(readings.length>240)readings.shift()
  if(!graphPending){
    graphPending=true
    requestAnimationFrame(()=>{
      graphPending=false
      for(let i=0;i<3;i++){
        const pts=readings.map((v,j)=>(240-readings.length+j)+','+(70-v[i]*68).toFixed(2))
        $('series'+i).setAttribute('points',pts.join(' '))
      }
    })
  }
}
function filter(q){
  const last=stroke.prev
  const p=stroke.mouse?1:q.p
  stroke.raw=q
  stroke.filtered=ema(stroke.filtered??p,p,settings.smooth)
  const output=curve(stroke.filtered)
  trace(p,stroke.filtered,output)
  return {...q,x:ema(last.x,q.x,settings.steady),y:ema(last.y,q.y,settings.steady),p:output}
}
function fade(distance){
  if(!settings.taper)return 1
  const t=Math.min(1,Math.max(0,distance/settings.taper))
  return t*t*(3-2*t)
}
function width(p,d){
  return p>0?Math.max(Math.min(size(),settings.minWidth),size()*p*fade(d)):0
}
function taperEnd(){
  const {saved,dabs,length}=stroke
  if(!dabs.length)return
  // Restore only tiles intersecting the final taper. Earlier crossings on
  // these tiles also need their original coverage, so replay their dabs.
  const tail=new Set()
  for(const q of dabs){
    if(length-q.d>=settings.taper)continue
    for(const key of q.keys)tail.add(key)
  }
  for(const key of tail){
    const v=saved.get(key)
    active.tiles.get(key).set(v.before||blank)
    v.mask.fill(0)
    dirty.add(key)
  }
  stroke.replay=tail
  for(const q of dabs)if(q.keys.some(key=>tail.has(key)))stamp({...q,d:Math.min(q.d,length-q.d)})
  stroke.replay=null
}
