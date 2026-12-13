// Browser-only negative controls. Replace one function at a time in the test tab.
(async()=>{
  const killed=[]
  function probe(name,fn,before,after,expected,run=strokes){
    const original=window[fn]
    check(original.toString().includes(before),'obsolete mutation '+name)
    const broken=eval('('+original.toString().replace(before,after)+')')
    function swap(a,b){
      if(fn==='handle')for(const event of ['pointerdown','pointermove','pointerup']){
        pad.removeEventListener(event,a)
        pad.addEventListener(event,b)
      }
      window[fn]=b
    }
    swap(original,broken)
    let reason=''
    try {run()}catch(e){reason=e.message}
    finally {swap(broken,original);owner=null;wipe();selectBrush('width')}
    check(reason.includes(expected),name+' survived or wrong failure: '+reason)
    killed.push(name)
  }
  probe('tip required','contact','|| e.pressure > 0','','barrel')
  probe('draw release','handle','e.pressure > 0','true','release')
  probe('ignore capture loss rollback','finish','if(discard)','if(false)','discard')
  probe('other pointer','handle','id !== owner','false','ownership')
  probe('outer only','handle','batch?.length','false','batch')
  probe('clear restart','handle','owner == null','!stroke','clear')
  probe('build up','stamp','weight<=mask[k]','weight<=0','max opacity',()=>{
    const save=stamp
    stamp=function(q){const result=save(q);if(mode==='opacity')stroke.saved.clear();return result}
    strokes()
  })
  probe('no pressure','shape','1.2+10*q.p','5','ramp')
  probe('no interpolation','extend','from.p+(q.p-from.p)*f','q.p','ramp')
  probe('reset carry','extend','stroke.gap-=length','stroke.gap=.5','distance carry')
  probe('round mapping','point','(e.clientX-r.left)','Math.round(e.clientX-r.left)','mapping',()=>{
    const r=rect()
    check(Math.abs(point({clientX:r.left+.25},r).x-.25*sheet.width/r.width)<1e-6,'mapping')
  })
  probe('twist follows tilt','shape','q.turn:q.az','q.az:q.az','guide angle',()=>oval('twist',{tiltX:50,twist:90},false,true))
  probe('no stretch','shape','6+16','6+0','ellipse',()=>oval('amount',{tiltX:85},true,false))
  probe('no eraser','begin','e.buttons & 32','false','eraser',()=>{
    fire('down',120,80,.75,32)
    check(rgb(120,80)[0]>rgb(120,80)[2],'eraser')
  })
  probe('flat graph','graph','100-p*90','100','graph',()=>{
    move(100,80,.75)
    graph()
    check(document.querySelector('#trace').getAttribute('d').endsWith('257.00 32.50'),'graph')
  })
  return killed
})()
