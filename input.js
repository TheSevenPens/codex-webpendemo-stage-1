const pad = document.querySelector('#pad')
const state = document.querySelector('#status')
const labels = ['Pointer', 'X / Y', 'Pressure', 'Tilt X / Y', 'Azimuth', 'Altitude', 'Twist', 'Buttons', 'Eraser', 'Samples/s']
const fields = labels.map(label => {
  const value = document.createElement('dd')
  value.textContent = '—'
  document.querySelector('#data').append(Object.assign(document.createElement('dt'), {textContent: label}), value)
  return value
})
if (/Windows/.test(navigator.userAgent) && +navigator.userAgent.match(/Chrome\/(\d+)/)?.[1] < 157)
  document.querySelector('#warning').textContent = 'This Windows Chromium version can repeat 0–179° twice per turn.'

let owner, latest, lastTime, pending, received = [], seenTwist = false
function contact(e) {
  return e.pointerType === 'pen' ? !!(e.buttons & 33) || e.pressure > 0 :
    e.pointerType === 'mouse' && !!(e.buttons & 1)
}
function buttonText(e) {
  const names = e.pointerType === 'pen' ? ['Tip','Barrel','','','','Eraser'] :
    ['Primary','Right','Middle','Back','Forward']
  return [e.buttons, ...names.filter((n,i) => n && (e.buttons & (1 << i)))].join(' ')
}
const degrees = a => Number.isFinite(a) ? (a * 180 / Math.PI).toFixed(1)+'°' : '—'
const historyPoints=[]
let graphChanged=false
function record(e) {
  if(historyPoints.length>=4096) historyPoints.splice(0,512)
  historyPoints.push({t:e.timeStamp,p:e.pressure})
  graphChanged=true
}
function graph() {
  if (!graphChanged) return
  graphChanged=false
  const last=historyPoints.at(-1)
  const start=last.t-4000
  let first=0
  while(first<historyPoints.length && historyPoints[first].t<start) first++
  historyPoints.splice(0,first)
  let path='', fill='', segment='', left, right, previous=-Infinity
  for(const {t,p} of historyPoints){
    const x=(28+229*(t-start)/4000).toFixed(2)
    if(t-previous>=300){
      if(segment) fill+=segment+'L'+right+' 100H'+left+'Z'
      path+=segment
      segment=''
      left=x
    }
    segment+=(segment?'L':'M')+x+' '+(100-p*90).toFixed(2)
    right=x
    previous=t
  }
  document.querySelector('#trace').setAttribute('d',path+segment)
  fill+=segment+'L'+right+' 100H'+left+'Z'
  document.querySelector('#fill').setAttribute('d',fill)
  document.querySelector('#level').textContent=last.p.toFixed(4)
}
function refresh() {
  graph()
  present()
  pending = false
  const e = latest
  const now = performance.now()
  while (received.length && received[0] <= now-1000) received.shift()
  const active = e && now-lastTime < 1000
  state.classList.toggle('active', !!active)
  const message = active ? e.pointerType + (e.pointerType==='touch' ? ' · Read only' : contact(e) ? ' · Drawing' : e.buttons ? ' · Button held' : ' · Hover') : 'No recent input'
  if (state.textContent !== message) state.textContent = message
  const rotation = document.querySelector('#rotation')
  const note = seenTwist ? 'Nonzero pen twist received.' : 'No nonzero twist received. Most pens don’t report rotation.'
  if (rotation.textContent !== note) rotation.textContent=note
  const values = e ? [e.pointerType, e.clientX.toFixed(2)+' / '+e.clientY.toFixed(2), e.pressure.toFixed(4),
    e.tiltX+'° / '+e.tiltY+'°', degrees(e.azimuthAngle), degrees(e.altitudeAngle), e.twist+'°',
    buttonText(e), e.buttons & 32 ? 'Yes' : 'No', received.length] : labels.map(()=>'—')
  fields.forEach((f,i) => {
    if (f.textContent !== String(values[i])) f.textContent = values[i]
  })
}
function schedule() {
  if (!pending) requestAnimationFrame(refresh)
  pending = true
}
setInterval(() => { if (received.length || state.classList.contains('active')) schedule() }, 100)

const guide = document.querySelector('#guide')
let preview
function outline(q,brush,mouse) {
  const {a,b,angle=0}=shape(q,brush,mouse)
  const zoom=brush==='width'||brush==='opacity' ? 1 : 2.6
  guide.style.width=Math.max(6,2*a*zoom/q.scale)+'px'
  guide.style.height=Math.max(6,2*b*zoom/q.scale)+'px'
  guide.style.transform='translate('+q.cx+'px,'+q.cy+'px) translate(-50%,-50%) rotate('+angle+'rad)'
  guide.hidden=false
}
function handle(event) {
  const {type, pointerId:id, pointerType} = event
  if (owner != null && id !== owner) return
  if (type === 'pointerdown') {
    try { pad.setPointerCapture(id) } catch {} // No active pointer in scripted replays
  }
  const rect = sheet.getBoundingClientRect()
  const batch = type === 'pointermove' && event.getCoalescedEvents?.()
  lastTime = performance.now()
  for (const e of batch?.length ? batch : [event]) {
    if (type === 'pointermove') received.push(lastTime)
    record(e)
    latest = e
    if (pointerType === 'pen' && e.twist) seenTwist = true
    if (pointerType === 'touch') { guide.hidden=true; continue }
    const down = contact(e) && type !== 'pointerup'
    const q = point(e,rect)
    preview = q
    if (down) {
      if (owner == null) begin(q,e)
      else extend(q)
    } else if (owner != null) {
      if (type === 'pointerup' && pointerType === 'pen' && e.pressure > 0) extend(q)
      finish()
    }
    owner = down ? id : null
  }
  if(pointerType !== 'touch') {
    if(preview.cx<0 || preview.cy<0 || preview.cx>=rect.width || preview.cy>=rect.height) guide.hidden=true
    else outline(preview,stroke?.brush ?? mode,pointerType==='mouse')
  }
  present()
  schedule()
}
function leave(e) {
  if (latest?.pointerId === e.pointerId) {
    guide.hidden = true
    latest = null
    schedule()
  }
}
function cancel(e) {
  if (owner === e.pointerId) { finish(true); owner = null; schedule() }
  else if (e.type === 'lostpointercapture') return
  leave(e)
}
for (const name of ['pointerdown','pointermove','pointerup']) pad.addEventListener(name, handle)
pad.addEventListener('pointerleave', leave)
pad.addEventListener('pointercancel', cancel)
pad.addEventListener('lostpointercapture', cancel)
pad.addEventListener('contextmenu', e => e.preventDefault())
