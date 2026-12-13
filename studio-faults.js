// In-memory substitutions only in the test page. Require each assertion to
// succeed on the real function and fail for the specified behavioral change.
(async()=>{
  const caught=[]
  async function fault(label,name,broken,assertion){
    const original=window[name]
    try{
      check(await assertion(),label+' baseline')
      window[name]=broken(original)
      check(!await assertion(),label+' survived')
      caught.push(label)
    }finally{window[name]=original}
  }
  home(2.5,35,true)
  await fault('inverse','local',()=>((x,y)=>({x,y})),()=>{
    const p=screen(1970,1400)
    return near(local(p.x,p.y).x,1970)
  })
  home(1,90)
  await fault('tilt','mapSample',f=>((e,r)=>({...f(e,r),az:0})),
    ()=>near(mapSample({clientX:0,clientY:0,azimuthAngle:0},rect()).az,-Math.PI/2))
  home()
  await fault('snap','place',f=>((...a)=>{f(...a);view.x+=.4}),()=>{
    home()
    return Number.isInteger(screen(0,0).x)
  })
  home()
  await fault('barrel','contact',()=>e=>!!(e.buttons&1),
    ()=>contact({pointerType:'pen',buttons:2,pressure:.4}))
  await fault('dead zone','curve',()=>p=>p,()=>{
    settings.low=10
    const test=curve(.05)===0
    settings.low=0
    return test
  })
  await fault('smoothing','ema',()=>((last,p)=>p),()=>ema(0,1,85)<.2)
  await fault('minimum','width',()=>p=>size()*p,()=>width(.001,40)>=2)
  await fault('taper','fade',()=>()=>1,()=>{
    settings.taper=50
    const pass=width(1,0)<width(1,Infinity)
    settings.taper=0
    return pass
  })
  const pos={x:1240,y:1080,az:0,alt:Math.PI/2,p:1,turn:0}
  active=layers[2]
  dot(pos.x,pos.y,[255,0,0])
  setOpacity(50)
  const key=keyAt(1216,1024)
  const index=(56*64+24)*4
  await fault('opacity','compose',f=>k=>{
    active.opacity=1
    const result=f(k)
    active.opacity=.5
    return result
  },()=>compose(key)[index+1]===128)
  setOpacity(100)
  await fault('eraser','begin',f=>((q,e)=>f(q,{...e,buttons:1})),()=>{
    dot(pos.x,pos.y,[0,0,0],true)
    const pass=active.tiles.get(key)[index+3]===0
    step()
    return pass
  })
  await fault('undo','swapTiles',()=>()=>{},()=>{
    dot(pos.x,pos.y,[0,0,0])
    step()
    return px(image,pos.x,pos.y)[0]===255
  })
  await fault('pencil tilt','shape',f=>((...a)=>{const q=f(...a);return {...q,a:q.b}}),()=>{
    const {a,b}=shape({...pos,alt:.1},'pencil',false)
    return a>1.6*b
  })
  await fault('texture','grain',()=>()=>1,()=>grain(10,20)!==grain(11,20))
  selectTool('air')
  await fault('clock','spray',()=>()=>{},()=>{
    begin({...pos,x:3000,y:2300},{pointerType:'pen',buttons:1})
    present()
    const old=px(image,3000,2300)[0]
    spray(stroke.clock+120)
    const pass=px(image,3000,2300)[0]<old
    finish(true)
    present()
    return pass
  })
  selectTool('round')
  await fault('eyedropper','pick',()=>()=>{},()=>{
    setColor([222,22,22])
    pick(pos)
    return paintColor.join()===px(image,pos.x,pos.y).slice(0,3).join()
  })
  await fault('full PNG','exportPNG',()=>()=>new OffscreenCanvas(20,20).getContext('2d').canvas.convertToBlob(),async()=>{
    const bitmap=await createImageBitmap(await exportPNG())
    const pass=bitmap.width===W&&bitmap.height===H
    bitmap.close()
    return pass
  })
  return caught
})()
