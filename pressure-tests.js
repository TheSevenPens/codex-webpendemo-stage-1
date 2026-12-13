function pressureChecks(){
  const initial={...settings}
  Object.assign(settings,{low:10,high:70,bend:0})
  check(curve(.09)===0&&curve(.7)===1&&near(curve(.4),.5),'Q1')
  for(const bend of [-90,90]){
    settings.bend=bend
    for(let i=1;i<=100;i++)check(curve(i/100)>=curve((i-1)/100),'monotonic')
    check(bend>0?curve(.4)>.5:curve(.4)<.5,'bend')
  }
  home()
  const count=past.length
  tap(mx,my+120,.05)
  check(past.length===count && !atView(mx,my+120),'Q6')
  Object.assign(settings,initial,{smooth:85,steady:85})
  const q={x:500,y:400,p:.1,az:0,alt:1,turn:0}
  begin(q,{pointerType:'pen',buttons:1})
  let jitter=0,wobble=0
  for(let i=1;i<=100;i++){
    const polarity=i%2?1:-1,last=stroke.prev
    extend({...q,x:q.x+i*2,y:q.y+polarity*5,p:q.p+polarity*.03})
    jitter+=Math.abs(last.y-stroke.prev.y)
    wobble+=Math.abs(last.p-stroke.prev.p)
  }
  check(jitter<500&&wobble<3&&ema(.4,.23,0)===.23,'Q2 Q3')
  finish()
  present()
  check(inkAt(700,395),'Q4')
  Object.assign(settings,initial,{taper:60,minWidth:3})
  begin({...q,p:1},{pointerType:'pen',buttons:1})
  extend({...q,x:800,p:1})
  finish()
  present()
  check(!inkAt(501,409)&&inkAt(600,409)&&!inkAt(799,409)&&inkAt(800,400)&&width(.0001,100)===3,'Q5')
  Object.assign(settings,initial)
  return {jitter,wobble}
}
pressureChecks()
