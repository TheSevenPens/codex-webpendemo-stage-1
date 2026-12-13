import {writeFileSync,readFileSync} from 'node:fs'
export async function studioTests({js,send,pen,scale,replay}){
  if(process.env.SNAP)writeFileSync(process.env.SNAP,Buffer.from((await send('Page.captureScreenshot')).data,'base64'))
  await js(`
    check($('layers').children.length===3 && $('zoom').textContent && $('editor').hidden && !$('series0'),'painter startup')
    const near=(a,b)=>Math.abs(a-b)<1e-6
    const mark=(x,y,c)=>{image.fillStyle=c;image.fillRect(x,y,10,10)}
    const px=(g,x,y)=>Array.from(g.getImageData(Math.floor(x),Math.floor(y),1,1).data)
    const rect=()=>sheet.getBoundingClientRect()
    const center=()=>[rect().width/2,rect().height/2]
    function home(z=1,angle=0,flip=false){
      Object.assign(view,{angle,z,flip})
      place({x:2000,y:1500},sheet.width/2,sheet.height/2)
    }
    function tap(x,y,p=1,extra={}){
      fire('down',x,y,p,1,extra)
      fire('up',x,y,0,0,extra)
    }
    const inkAt=(x,y)=>px(image,x,y)[0]<245
    check(Math.abs(rect().width*devicePixelRatio-sheet.width)<=1,'D1')
    for(const [z,a,f] of [[1,0,false],[.23,27,true],[2.5,-52,true],[4,90,false]]){
      home(z,a,f)
      const k=screen(1990.25,1508.1)
      const p=local(k.x,k.y)
      check(near(p.x,1990.25)&&near(p.y,1508.1),'V1')
      change({z:1.7,angle:15,flip:!f},k.x,k.y)
      const after=screen(p.x,p.y)
      check(near(k.x,after.x)&&near(k.y,after.y),'V2 '+JSON.stringify([k,after,p,view]))
    }
    home(2.5,35,true)
    const [mx,my]=center()
    tap(mx+30,my)
    const p=local((mx+30)*sheet.width/rect().width,my*sheet.height/rect().height)
    check(inkAt(p.x,p.y)&&px(display,(mx+30)*sheet.width/rect().width,my*sheet.height/rect().height)[0]<100,'V3 V7')
    home(1,90)
    const tilt=mapSample({clientX:0,clientY:0,azimuthAngle:0},rect())
    check(near(tilt.az,-Math.PI/2),'V6')
    const pattern=new ImageData(300,200)
    for(let i=0;i<60000;i++){
      const v=(i+Math.floor(i/300))%2?255:0
      pattern.data.set([v,v,v,255],i*4)
    }
    image.putImageData(pattern,1850,1400)
    home(.25)
    const gray=px(display,sheet.width/2,sheet.height/2)[0]
    check(gray>90&&gray<170,'V5 reduction '+gray)
    home(4)
    const origin=screen(2000,1500)
    for(let j=0;j<4;j++)for(let i=0;i<4;i++)
      check(px(display,origin.x+i,origin.y+j)[0]===0,'V5 block')
    for(let i=0;i<60000;i++)pattern.data.set([(i*17)%251,(i*31)%255,i%127,255],4*i)
    image.putImageData(pattern,1850,1400)
    home(1,90)
    const rot=screen(1850,1400)
    const block=display.getImageData(rot.x-200,rot.y,200,300).data
    check(pattern.data.every((v,i)=>v===block[(Math.floor(i/4)%300*200+199-Math.floor(i/1200))*4+i%4]),'V4')
    home()
    cursor.hidden=true
    frame()`)
  const shot=await send('Page.captureScreenshot')
  await js(`(async()=>{
    const img=new Image()
    img.src='data:image/png;base64,${shot.data}'
    await img.decode()
    const g=new OffscreenCanvas(300,200).getContext('2d')
    const start=screen(1850,1400)
    g.drawImage(img,-Math.round(rect().left*devicePixelRatio)-start.x,-Math.round(rect().top*devicePixelRatio)-start.y)
    const bytes=g.getImageData(0,0,300,200).data
    check(bytes.every((v,i)=>v===pattern.data[i]),'V9 screenshot')
    image.fillStyle='white'
    image.fillRect(0,0,W,H)
    home()
  })()`)
  await pen('mouseMoved',35,50)
  await pen('mousePressed',50,50,.5,1)
  await js("check(trusted&&pad.hasPointerCapture(owner),'capture')")
  await pen('mouseMoved',115,50,.8,1)
  await pen('mouseReleased',155,50)
  await js(`function atView(x,y){
    const p=local(x*sheet.width/rect().width,y*sheet.height/rect().height)
    return inkAt(p.x,p.y)
  }
  check(atView(80,50)&&!atView(150,50),'pressure release')`)
  console.log('PF7 dirty/full ms',await js(`[true,false].map(small=>{
    const start=performance.now()
    for(let i=0;i<10;i++){
      redraw(small?[1968,1468,2032,1532]:null)
      display.getImageData(0,0,1,1)
    }
    return (performance.now()-start)/10
  })`))
  await js(readFileSync('studio-input.js','utf8'))
  console.log('layers',await js(readFileSync('layer-tests.js','utf8')))
  console.log('pressure',await js(readFileSync('pressure-tests.js','utf8')))
  if(process.env.CORPUS && scale==='1'){
    await js(readFileSync('studio-corpus.js','utf8'))
    await replay(process.env.CORPUS,js)
    console.log('History',await js('longSession()'))
  }
  console.log('tools',await js(readFileSync('tool-tests.js','utf8')))
  await js(readFileSync('studio-bench.js','utf8'))
  if(process.env.VISIBLE&&!process.env.INJECT){
    for(const brush of ['round','pencil','air']){
      console.log(brush,await js("selectTool('"+brush+"');sweeps()"))
    }
    console.log('round without thumbnails',await js("selectTool('round');thumbnailsEnabled=false;sweeps()"))
    await js("thumbnailsEnabled=true;selectTool('round')")
  }
  await js(readFileSync('workspace-tests.js','utf8'))
  const dragControl=async(selector,delta,pointerType='pen')=>{
    const [x,y]=await js("(()=>{const el=document.querySelector('"+selector+"');el.scrollIntoView({block:'nearest'});const b=el.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()")
    for(const [type,dx,dy,buttons] of [['mousePressed',0,0,1],['mouseMoved',...delta,1],['mouseReleased',...delta,0]]){
      await send('Input.dispatchMouseEvent',{type,x:x+dx,y:y+dy,button:'left',buttons,clickCount:1,pointerType,force:buttons*.6})
    }
    await js('frame()')
  }
  const width=await js("openEditorTest()")
  await dragControl('#low',[width*.1,0])
  await dragControl('#high',[-width*.2,0],'mouse')
  if(process.env.EDITOR_SNAP)writeFileSync(process.env.EDITOR_SNAP,Buffer.from((await send('Page.captureScreenshot')).data,'base64'))
  await js('verifyCurve()')
  await dragControl('#low',[width*1.2,0])
  await js('check(settings.low===79,"clamp");$("resetCurve").click();editBrush(false);home();frame()')
  await js("const movedLayer=layers.at(-1);const oldCount=past.length")
  await dragControl('#layers .grip',[0,60])
  await js("check(layers.at(-2)===movedLayer && past.length===oldCount+1,'drag layer');step();check(layers.at(-1)===movedLayer,'undo reorder')")
  await js('workspaceChecks()')
  if(scale==='1')console.log('JPEG tiles',await js('fullImport()'))
  if(process.env.MUTATE)console.log('Faults',await js(readFileSync('studio-faults.js','utf8')))
}
