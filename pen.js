function contact(e) {
  return e.pointerType === 'pen' ? !!(e.buttons & 33) || e.pressure > 0 :
    e.pointerType === 'mouse' && !!(e.buttons & 1)
}

function point(e,r) {
  return {cx:e.clientX-r.left,cy:e.clientY-r.top,x:(e.clientX-r.left)*sheet.width/r.width, y:(e.clientY-r.top)*sheet.height/r.height,
    scale:sheet.width/r.width, p:e.pressure,
    az:e.azimuthAngle ?? Math.atan2(Math.tan(e.tiltY*Math.PI/180),Math.tan(e.tiltX*Math.PI/180)),
    alt:e.altitudeAngle ?? Math.PI/2, turn:e.twist*Math.PI/180}
}
// Interpolate through the shortest angular arc, including across north.
function turn(from,to,f) {
  return from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*f
}
