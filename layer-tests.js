function dot(x,y,color,erase=false){
  const q={x,y,az:0,alt:Math.PI/2,p:1,turn:0,scale:1}
  const old=paintColor
  paintColor=color
  begin(q,{pointerType:'pen',buttons:erase?32:1})
  finish()
  present()
  paintColor=old
}
function setOpacity(n){
  $('opacity').value=n
  $('opacity').oninput({target:$('opacity')})
  $('opacity').onchange()
}
function layerChecks(){
  home()
  active=layers[1]
  dot(1500,1500,[255,0,0])
  setOpacity(50)
  check(px(image,1500,1500).join()==='255,128,128,255','L1')
  step()
  check(active.opacity===1,'L6 opacity')
  step(true)
  check(active.opacity===.5,'L6 redo')
  setOpacity(100)
  dot(2000,1500,[0,0,255])
  active=layers[2]
  dot(2000,1500,[255,0,0])
  const before=px(image,2000,1500)
  fire('down',mx,my,1,32)
  check(px(image,2000,1500)[2]===255,'L2 live')
  fire('up',mx,my)
  const after=px(image,2000,1500)
  check(after.join()==='0,0,255,255' && active.tiles.get(keyAt(1984,1472))[(28*64+16)*4+3]===0,'L2')
  step()
  check(px(image,2000,1500).join()===before.join(),'L4 undo')
  step(true)
  check(px(image,2000,1500).join()===after.join(),'L4 redo')
  structure(true)
  check(layers.length===4,'add')
  step()
  check(layers.length===3,'L6 add')
  step(true)
  dot(2000,1500,[100,150,200])
  structure(false)
  step()
  check(layers.length===4 && px(image,2000,1500)[1]===150,'undo delete')
  $('layers').querySelector('button').click()
  check(px(image,2000,1500)[1]===0,'hide')
  step()
  check(px(image,2000,1500)[1]===150,'show')
  structure(false)
  home()
  fire('down',mx,my,1,1)
  fire('move',mx+60*rect().width/sheet.width,my,1,1)
  fire('up',mx,my)
  const cost=past.at(-1).cost
  check(cost<=6*bytes,'L5')
  const sample={p:1,x:100,y:100,az:0,alt:Math.PI/2,turn:0}
  begin(sample,{pointerType:'pen',buttons:1})
  extend({...sample,x:3900,y:2900})
  present()
  const lift=performance.now()
  finish()
  const commit=performance.now()-lift
  present()
  step()
  const start=performance.now()
  for(let i=0;i<100;i++)for(let j=0;j<16;j++)compose(keyAt(1984,1472))
  return {cost,commit,composite256:(performance.now()-start)/100}
}
layerChecks()
