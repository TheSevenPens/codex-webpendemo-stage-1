import {studioTests} from './studio-tests.mjs'
import {replay} from './corpus.mjs'
import {spawn,execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {once} from 'node:events'
import assert from 'node:assert/strict'

for (const scale of (process.argv[2] || '1,1.25,1.5,1.75,2,3').split(',')) {
  const profile = mkdtempSync(resolve(tmpdir(),'pen-check-'))
  const chrome = spawn(process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    ['--remote-debugging-pipe','--user-data-dir='+profile,'--no-first-run','--no-default-browser-check',
     '--force-device-scale-factor='+scale,'--window-size=1200,860',process.env.VISIBLE ? '--new-window' : '--headless','about:blank'],
    {stdio:['ignore','ignore','inherit','pipe','pipe']})
  const errors=[]
  const waiting = new Map()
  let sequence=0, buffer='', sessionId
  chrome.stdio[4].setEncoding('utf8').on('data',part=>{
    const chunks=(buffer+part).split('\0')
    buffer=chunks.pop()
    for(const chunk of chunks){
      const msg=JSON.parse(chunk)
      if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails.exception?.description)
      if(msg.method==='Network.loadingFailed' && ['Script','Stylesheet'].includes(msg.params.type))errors.push(msg.params.errorText)
      waiting.get(msg.id)?.(msg)
      waiting.delete(msg.id)
    }
  })
  function send(method,params={}){
    return new Promise((ok,fail)=>{
      const id=++sequence
      waiting.set(id,m=>m.error?fail(Error(JSON.stringify(m.error))):ok(m.result))
      chrome.stdio[3].write(JSON.stringify({method,params,id,sessionId})+'\0')
    })
  }
  const js=async expression=>{
    const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})
    if(r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
    return r.result.value
  }
  let held='none'
  const pen=(type,x,y,force=0,buttons=0,pointerType='pen')=>send('Input.dispatchMouseEvent',
    {type,x:x+left,y:y+top,force,buttons,pointerType,tiltX:25,tiltY:-10,twist:225,
      button:type==='mouseReleased'?held:(held=buttons===2?'right':buttons?'left':'none'),clickCount:1})
  const timeout=setTimeout(()=>{chrome.kill();throw Error('Chrome timeout')},60000)
  try {
    const {targetId}=await send('Target.createTarget',{url:'about:blank'})
    ;({sessionId}=await send('Target.attachToTarget',{targetId,flatten:true}))
    const file=process.env.STUDIO?'paint.html':'index.html'
    const url=process.env.LIVE?'http://127.0.0.1:5500/'+file:pathToFileURL(resolve(file)).href
    const html=readFileSync(file,'utf8')
    assert(/<html[^>]*>\s*<head>[\s\S]*<\/head>\s*<body>[\s\S]*<\/body>\s*<\/html>/i.test(html),'explicit document tags')
    await send('Runtime.enable')
    await send('Network.enable')
    await send('Page.navigate',{url})
    while(!await js("!!document.querySelector('#pad') && document.readyState==='complete'")) await new Promise(r=>setTimeout(r,40))
    await js(`const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))
      let trusted=false
      pad.addEventListener('pointermove',e=>trusted=e.isTrusted)
      function check(test,label){if(!test)throw Error(label)}
      function fire(type,x,y,pressure=0,buttons=0,opts={}){
        const r=pad.getBoundingClientRect()
        pad.dispatchEvent(new PointerEvent('pointer'+type,{pointerType:'pen',pointerId:45,
          clientX:r.left+x,clientY:r.top+y,pressure,buttons,...opts}))
      }
      frame()`)
    var [left,top]=await js('[pad.getBoundingClientRect().left,pad.getBoundingClientRect().top]')
    console.log(scale,await js('[navigator.userAgent,devicePixelRatio,pad.clientWidth,pad.clientHeight]'))
    if(process.env.INJECT && process.env.VISIBLE){
      await send('Page.bringToFront')
      await js(`const os=[], all=[]; window.addEventListener("pointermove",e=>all.push([e.pointerType,e.clientX,e.clientY]))
        for(const name of ['pointermove','pointerdown','pointerup'])pad.addEventListener(name,e=>{
          if(e.isTrusted && e.pointerType==='pen')os.push([e.buttons,e.pressure,e.twist,e.tiltX,e.getCoalescedEvents().length])
        })`)
      execFileSync('pwsh.exe',['-NoProfile','-File','inject.ps1',chrome.pid,Math.round((left+120)*scale),Math.round((top+140)*scale)],{stdio:'inherit',timeout:10000})
      console.log('injected')
      await send('Page.bringToFront')
      await new Promise(r=>setTimeout(r,300))
      console.log(await js('[document.visibilityState,document.hasFocus(),innerWidth,innerHeight,all.length,all[1],all.at(-1)]'))
      console.log('Windows',await js('[os.length,os[5],os.at(-5),Math.max(...os.map(v=>v[4])),[...new Set(os.map(v=>v[0]))]]'))
      assert(await js("os.some(v=>v[2]===225 && v[3]===30 && v[1]>0)"))
    }
    if(process.env.STUDIO){
      await studioTests({js,send,pen,scale,replay})
      assert.deepEqual(errors,[])
      console.log('PASS studio')
      continue
    }
    await pen('mouseMoved',25,30)
    await js('frame()')
    assert(await js("trusted && fields[0].textContent==='pen' && state.textContent.includes('Hover')"))
    await pen('mousePressed',30,30,.25,1)
    await js('frame()')
    assert(await js("fields[2].textContent==='0.2500' && fields[3].textContent==='25° / -10°' && fields[6].textContent==='225°' && pad.hasPointerCapture(owner)"))
    await pen('mouseMoved',100,30,.75,1)
    await js('frame()')
    assert(await js("fields[2].textContent==='0.7500'"))
    await pen('mouseReleased',105,30)
    await js(`fire('move',10.25,20,0,2)
      frame().then(()=>check(!owner && fields[7].textContent.includes('Barrel') && fields[1].textContent.startsWith((pad.getBoundingClientRect().left+10.25).toFixed(2)),'readout'))`)
    console.log('tile ms',await js(`
      const rect=()=>sheet.getBoundingClientRect()
      const r=rect()
      check(Math.abs(sheet.width-r.width*devicePixelRatio)<=1 && Math.abs(sheet.height-r.height*devicePixelRatio)<=1,'resolution')
      for(const f of [0,0.317,1]){
        const q=point({clientX:r.left+r.width*f,clientY:r.top+r.height*f},r)
        check(Math.abs(q.x-sheet.width*f)<1e-6 && Math.abs(q.y-sheet.height*f)<1e-6,'mapping')
      }
      clean()
      const tile=tileAt(64,64)
      for(let i=0;i<4096;i++) if((i+Math.floor(i/64))%2)tile.image.data.fill(0,i*4,i*4+3)
      for(let i=0;i<50;i++){dirty.add(tile);present()}
      const start=performance.now()
      for(let i=0;i<200;i++){dirty.add(tile);present()}
      (performance.now()-start)/200`))
    await js('frame()')
    const shot=await send('Page.captureScreenshot')

    await js(`(async()=>{
      const image=new Image()
      image.src='data:image/png;base64,${shot.data}'
      await image.decode()
      const g=new OffscreenCanvas(48,48).getContext('2d')
      g.drawImage(image,-Math.round(r.left*devicePixelRatio)-72,-Math.round(r.top*devicePixelRatio)-72)
      const pixels=g.getImageData(0,0,48,48).data
      for(let i=0;i<2304;i++){
        const v=pixels[4*i]
        check((v===0||v===255)&&(!(i%48)||pixels[4*i-4]!==v)&&(i<48||pixels[4*i-192]!==v),'screen checker')
      }
      clean()
    })()`)
    await js(readFileSync('tests.js','utf8'))
    await pen('mouseMoved',10,10,0,0,'mouse')
    await pen('mousePressed',40,80,.15,1)
    await pen('mouseMoved',140,80,.9,1)
    await pen('mouseMoved',140,-12,.9,1)
    await pen('mouseMoved',200,80,.9,1)
    await pen('mouseReleased',270,80)
    await js("check(dark(40,80)&&!dark(40,86)&&dark(140,86)&&dark(140,1)&&dark(200,80)&&!dark(250,80),'trusted capture pressure');wipe()")
    await pen('mousePressed',40,80,0,2)
    await pen('mouseMoved',85,80,.45,2)
    await pen('mouseMoved',130,80,0,2)
    await pen('mouseMoved',180,80,.45,2)
    await pen('mouseReleased',190,80)
    await js("check(!dark(40,80)&&dark(85,80)&&!dark(130,80)&&dark(180,80),'trusted barrel');wipe()")
    if(process.env.CORPUS && scale==='1') await replay(process.env.CORPUS,js)
    if(process.env.VISIBLE && !process.env.INJECT){
      await js(readFileSync('bench.js','utf8'))
      await js("bench('width',25)")
      for(const brush of await js("Array.from(brushes.querySelectorAll('[data-mode]'),b=>b.dataset.mode)"))
        console.log(JSON.stringify(await js("bench('"+brush+"')")))
    }
    if(process.env.LONG && process.env.VISIBLE && !process.env.INJECT) console.log('Long',await js("bench('width',610)"))
    console.log('outline ms',await js(`
      wipe()
      selectBrush('twist')
      const before=sheet.toDataURL()
      const sweep=performance.now()
      for(let i=0;i<200;i++)move(40+i,100,0,0,{twist:i})
      const elapsed=(performance.now()-sweep)/200
      check(!guide.hidden && sheet.toDataURL()===before,'hover ink')
      fire('leave',250,100)
      check(guide.hidden,'leave')
      selectBrush("width")
      elapsed`))
    await js(`
      function oval(modeName,opts,wide,tall){
        wipe()
        selectBrush(modeName)
        move(60,60,0,0,opts)
        const angle=parseFloat(guide.style.transform.split('rotate(')[1])
        check(!guide.hidden && (Math.abs(Math.sin(angle))>.9)===tall,'guide angle '+modeName)
        tap(60,60,.5,opts)
        check(dark(72,60)===wide && dark(60,72)===tall && dark(60,60),'ellipse '+modeName)
      }
      oval('direction',{tiltY:45,twist:0},false,true)
      oval('direction',{tiltX:45,twist:90},true,false)
      oval('amount',{tiltX:0},false,false)
      oval('amount',{tiltX:85},true,false)
      oval('twist',{tiltX:50,twist:90},false,true)
      oval('twist',{tiltY:50,twist:0},true,false)
      check(Math.abs(Math.sin(turn(6.2,.08,.5)))<.01,'wrap')
      wipe()
      selectBrush('width')`)
    await js(`
      tap(80,80)
      fire('down',120,80,.75,32,{button:5})
      check(rgb(120,80)[0]>rgb(120,80)[2] && rgb(80,80)[2]>rgb(80,80)[0],'eraser')
      frame().then(()=>{
        check(fields[8].textContent==='Yes' && document.querySelector('#trace').getAttribute('d').endsWith('257.00 32.50'),'eraser and graph')
        up()
        wipe()
      })`)
    await js(`wipe()
      tap(40,40,.1,{pointerType:'mouse'})
      tap(100,40,.9,{pointerType:'mouse'})
      check(dark(40,40)&&dark(100,40)&&!dark(100,45)&&!dark(40,45),'fixed mouse')
      move(80,90,.3)
      fire('up',140,90,.25)
      check(dark(135,90),'positive release')
      wipe()
      received=[]
      move(45,80,0,0)
      frame().then(()=>check(fields[9].textContent==='1','rate'))`)
    await js(`new Promise(r=>setTimeout(r,1200)).then(()=>check(fields[9].textContent==='0' && state.textContent==='No recent input','idle'))`)
    await js(`const oldWidth=sheet.width
      document.querySelector('main').style.width='calc(100% + 80px)'
      frame().then(()=>{
        check(sheet.width>oldWidth,'resize')
        const x=rect().width-20
        tap(x,80)
        check(dark(x,80),'new space')
      })`)
    if(process.env.MUTATE) console.log('Faults caught',await js(readFileSync('faults.js','utf8')))
    console.log('PASS')
  } finally {
    clearTimeout(timeout)
    const exited=once(chrome,'exit')
    chrome.kill()
    await exited
    rmSync(profile,{recursive:true,force:true,maxRetries:5})
  }
}
