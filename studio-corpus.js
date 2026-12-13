const samples=[]
function recording(points,index){
  samples.push(points)
  const original={...settings}
  Object.assign(settings,{steady:72,smooth:63})
  const start=past.length
  replayStroke(index,index)
  check(!stroke && past.length>start,'recording '+index)
  step()
  Object.assign(settings,original)
}
function replayStroke(i,record=i%50){
  const points=samples[record]
  active=layers[i%3]
  const ox=150+(i*421)%3350,oy=120+(i*127)%2400
  let down=false
  for(const [x,y,p,time,on] of points){
    const q={x:ox+x,y:oy+y,p,az:0,alt:Math.PI/2,turn:0,time}
    if(on){
      if(down)extend(q)
      else begin(q,{pointerType:'pen',buttons:1})
    }else if(down)finish()
    down=on
  }
  finish()
  present()
}
function snapshot(){
  return layers.map(l=>({name:l.name,visible:l.visible,opacity:l.opacity,
    data:new Map([...l.tiles].map(([k,v])=>[k,v.slice()]))}))
}
function compare(state){
  check(layers.length===state.length,'layer count')
  state.forEach(({name,visible,opacity,data},i)=>{
    const l=layers[i]
    check(name===l.name && visible===l.visible && opacity===l.opacity && data.size===l.tiles.size,'layer state')
    for(const [k,v] of data){
      const t=l.tiles.get(k)
      check(t&&v.every((byte,j)=>byte===t[j]),'tile mismatch')
    }
  })
}
function longSession(){
  $('size').value=12
  const budget=limit
  limit=12*1024*1024 // Exercise the same eviction policy on a short workload.
  const log=[]
  let checkpoint,edits=0
  for(let i=0;i<200;i++){
    replayStroke(i)
    if(i===150){checkpoint=snapshot();edits=past.length+evicted}
    if(i%50===49){
      setOpacity(60+i%29)
      log.push([past.length,used,evicted])
    }
  }
  const end=snapshot()
  check(past.length>=50 && past.length+evicted-edits===50,'depth')
  for(let i=0;i<50;i++)step()
  compare(checkpoint)
  for(let i=0;i<50;i++)step(true)
  compare(end)
  check(used<=limit && evicted>0,'budget')
  limit=budget
  $('size').value=32
  return log
}
