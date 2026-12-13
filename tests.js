const wipe=()=>document.querySelector('#clear').click()
const rgb=(x,y)=>{
  present()
  return ctx.getImageData(Math.floor(x*sheet.width/rect().width),Math.floor(y*sheet.height/rect().height),1,1).data
}
const dark=(x,y)=>rgb(x,y)[0]<250
const move=(x,y,p=.5,b=1,o)=>fire('move',x,y,p,b,o)
const up=(x=200,y=100)=>fire('up',x,y)
const tap=(x,y,p=.5,extra={})=>{
  fire('down',x,y,p,1,extra)
  fire('up',x,y,0,0,extra)
}
async function recording(points,index){
  wipe()
  const startTime=performance.now()
  let bucket=0
  for(const [x,y,p,time,on] of points){
    // Preserve arrival timestamps. Also pace one full take in wall time.
    if(index===0 && time>=bucket){
      await new Promise(r=>setTimeout(r,Math.max(0,startTime+time-performance.now())))
      bucket=time+4
    }
    const r=rect()
    const e=new PointerEvent('pointermove',{pointerId:45,pointerType:'pen',
      clientX:r.left+x,clientY:r.top+y,pressure:p,buttons:on?1:0})
    Object.defineProperty(e,'timeStamp',{value:startTime+time})
    pad.dispatchEvent(e)
  }
  up()
  present()
  const w=Math.ceil(340*devicePixelRatio)
  const pixels=ctx.getImageData(0,0,w,w).data
  const stack=[]
  let total=0
  for(let i=0;i<w*w;i++) if(pixels[i*4]<=138){
    if(!total)stack.push(i)
    total++
  }
  check(total>0,'corpus empty '+index)
  while(stack.length){
    const i=stack.pop()
    if(pixels[i*4]>138)continue
    pixels[i*4]=255
    total--
    for(const d of [-w-1,-w,-w+1,-1,1,w-1,w,w+1]) if(pixels[(i+d)*4]<=138)stack.push(i+d)
  }
  check(total===0,'corpus split '+index)
  wipe()
}
function strokes(){
  check(getComputedStyle(pad).touchAction==='none'&&!pad.dispatchEvent(new MouseEvent('contextmenu',{cancelable:true})),'gestures')
  wipe()
  tap(40,50,.001)
  check(dark(40,50),'tap')
  move(70,80,0,2)
  move(90,80,.3,2)
  move(120,80,.5,3)
  move(140,80,0,2)
  move(180,80,.6,2)
  up()
  check(!dark(70,80)&&dark(105,80)&&!dark(140,80)&&dark(180,80)&&!dark(198,99),'barrel and release')
  wipe()
  for(const end of ['pointercancel','lostpointercapture']){
    move(100,100)
    present()
    pad.dispatchEvent(new PointerEvent(end,{pointerId:45}))
    check(!dark(100,100)&&owner==null,'discard '+end)
  }
  move(100,100)
  wipe()
  move(150,100)
  up()
  check(!dark(150,100)&&!dark(100,100),'clear')
  move(30,50,.5,2,{pointerType:'mouse'})
  move(60,50,.5,1,{pointerType:'touch'})
  check(!dark(30,50)&&!dark(60,50),'palm and right')
  move(50,100)
  tap(130,150,.5,{pointerId:60})
  tap(150,180,.5,{pointerType:'touch',pointerId:61})
  check(owner===45 && !dark(130,150)&&!dark(150,180),'ownership')
  const event=new PointerEvent('pointermove',{pointerId:45,pointerType:'pen'})
  event.getCoalescedEvents=()=>[[50,200],[150,200]].map(([x,y])=>new PointerEvent('pointermove',
    {pointerType:'pen',clientX:rect().left+x,clientY:rect().top+y,pressure:.4,buttons:1}))
  pad.dispatchEvent(event)
  up(200,200)
  check(dark(50,200)&&dark(140,200)&&!dark(190,200),'batch and tail')
  wipe()
  selectBrush('opacity')
  move(20,80,.2)
  for(let x=21;x<=180;x++)move(x,80,.2)
  move(20,80,.2)
  up()
  const alpha=x=>(255-rgb(x,80)[0])/234
  for(const x of [20,60,120,175])check(Math.abs(alpha(x)-.2)<.006,'max opacity')
  tap(60,80,.2)
  check(Math.abs(alpha(60)-.36)<.006,'separate strokes')
  selectBrush('width')
  wipe()
  const render=(n)=>{
    move(20,50,.125)
    for(let i=1;i<=n;i++)move(20+200*i/n,50,.125+.75*i/n)
    up()
    present()
    return ctx.getImageData(0,0,Math.ceil(240*devicePixelRatio),Math.ceil(80*devicePixelRatio)).data
  }
  const one=render(1)
  check(!dark(30,55)&&dark(120,55)&&dark(210,58),'ramp')
  wipe()
  const many=render(100)
  check(one.every((v,i)=>v===many[i]),'distance carry')
  wipe()
}
strokes()

// Centre of mass across the stroke, measured on its shorter axis.
function lines(){
  const scale=sheet.width/rect().width
  for(const degrees of [0,12,30,44,45,46,60,89,90,135,225,315]){
    wipe()
    const dx=Math.cos(degrees*Math.PI/180),dy=Math.sin(degrees*Math.PI/180)
    move(130-100*dx,130-100*dy)
    move(130+100*dx,130+100*dy)
    up()
    const w=Math.ceil(260*scale)
    const pixels=ctx.getImageData(0,0,w,w).data
    const swap=Math.abs(dy)>Math.abs(dx)
    const originX=scale*130,originY=sheet.height/rect().height*130
    const slope=swap ? (dx*originX)/(dy*originY) : (dy*originY)/(dx*originX)
    for(let i=Math.floor(80*scale);i<180*scale;i++){
      const ideal=(swap?originX:originY)+(i+.5-(swap?originY:originX))*slope
      let sum=0,mass=0
      for(let j=0;j<w;j++){
        const weight=255-pixels[(swap?j+i*w:i+j*w)*4]
        mass+=weight
        sum+=weight*(j+.5)
      }
      check(Math.abs(sum/mass-ideal)<.1,'line centre '+degrees+' '+(sum/mass-ideal))
    }
  }
  wipe()
}
lines()
