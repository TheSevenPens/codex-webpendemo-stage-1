async function bench(brush,frames=90){
  wipe()
  selectBrush(brush)
  const box=rect(), work=[],delay=[],gaps=[]
  const next=()=>new Promise(requestAnimationFrame)
  let previous=await next(),hud=0
  const update=refresh
  refresh=()=>{
    const start=performance.now()
    update()
    hud+=performance.now()-start
  }
  for(let i=0;i<frames;i++){
    const now=await next()
    gaps.push(now-previous)
    previous=now
    const start=performance.now()
    for(let j=0;j<3;j++){
      const t=(i+j/3)/90
      const x=box.width*(.5-.4*Math.cos(Math.PI*t))
      const y=box.height*(.5-.36*Math.cos(Math.PI*t)+.09*Math.sin(12*Math.PI*t))
      const sample=performance.now()
      move(x,y,.6,1,{tiltX:35,twist:i%360})
      delay.push(performance.now()-sample)
    }
    work.push(performance.now()-start+hud)
    hud=0
  }
  const lift=performance.now()
  up()
  const commit=performance.now()-lift
  refresh=update
  const stats=list=>{
    list.sort((a,b)=>a-b)
    return [.5,.95,.99].map(f=>+list[Math.floor(f*list.length)].toFixed(2))
  }
  const interval=stats(gaps)[0]
  return {brush,work:stats(work),delay:stats(delay),commit,interval,drops:gaps.filter(v=>v>1.5*interval).length}
}
