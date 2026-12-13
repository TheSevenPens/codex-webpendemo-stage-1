const welcome = document.querySelector('#welcome')
const sheet = document.querySelector('#ink')
const ctx = sheet.getContext('2d', {alpha:false})
const side = 64
const tiles = new Map(), dirty = new Set()
function tileAt(x,y) {
  const key = y * 1000000 + x
  if (!tiles.has(key)) {
    const image = new ImageData(side,side)
    image.data.fill(255)
    tiles.set(key,{x,y,image})
  }
  return tiles.get(key)
}
const transfer = new OffscreenCanvas(side,side).getContext('2d',{alpha:false,willReadFrequently:true})
function present() {
  for (const t of dirty) {
    transfer.putImageData(t.image,0,0)
    ctx.drawImage(transfer.canvas,t.x,t.y)
  }
  dirty.clear()
}
function clean() {
  welcome.hidden=false
  tiles.clear()
  dirty.clear()
  ctx.fillStyle = 'white'
  ctx.fillRect(0,0,sheet.width,sheet.height)
}
function resize([entry]) {
  const box = entry.devicePixelContentBoxSize?.[0]
  sheet.width = box?.inlineSize ?? Math.round(entry.contentRect.width * devicePixelRatio)
  sheet.height = box?.blockSize ?? Math.round(entry.contentRect.height * devicePixelRatio)
  ctx.fillStyle = 'white'
  ctx.fillRect(0,0,sheet.width,sheet.height)
  for (const t of tiles.values()) dirty.add(t)
  present()
}
const observer = new ResizeObserver(resize)
try { observer.observe(sheet,{box:'device-pixel-content-box'}) }
catch { observer.observe(sheet) }

function point(e,r) {
  return {cx:e.clientX-r.left,cy:e.clientY-r.top,x:(e.clientX-r.left)*sheet.width/r.width, y:(e.clientY-r.top)*sheet.height/r.height,
    scale:sheet.width/r.width, p:e.pressure,
    az:e.azimuthAngle ?? Math.atan2(Math.tan(e.tiltY*Math.PI/180),Math.tan(e.tiltX*Math.PI/180)),
    alt:e.altitudeAngle ?? Math.PI/2, turn:e.twist*Math.PI/180}
}
