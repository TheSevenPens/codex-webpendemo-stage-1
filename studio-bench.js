async function sweeps(){
  const next=()=>new Promise(requestAnimationFrame)
  const results=[]
  for(const zoom of [0,2]){
    if(zoom)home(zoom)
    else fit()
    const times=[],gaps=[],delay=[]
    let last=await next()
    const [cx,cy]=center()
    for(let i=0;i<96;i++){
      const time=await next()
      if(i>5)gaps.push(time-last)
      last=time
      const start=performance.now()
      for(let j=0;j<3;j++){
        const t=(i+j/3)/96
        const eventStart=performance.now()
        fire(i||j?'move':'down',cx*(.42+1.16*t),cy*(.26+1.48*t+.16*Math.sin(28*t)),.7,1,{tiltX:55})
        if(i>5)delay.push(performance.now()-eventStart)
      }
      if(i>5)times.push(performance.now()-start)
    }
    const end=performance.now()
    fire('up',cx,cy)
    const lift=performance.now()-end
    function stat(list,f=.95){return +list.sort((a,b)=>a-b)[Math.floor(list.length*f)].toFixed(2)}
    results.push({z:view.z,p50:stat(times,.5),p95:stat(times),dispatch:stat(delay),lift:+lift.toFixed(2),
      long:gaps.filter(n=>n>25).length})
  }
  return results
}
