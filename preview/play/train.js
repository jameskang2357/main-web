(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const game = byId('journey');
  const launcher = byId('rail');
  const canvas = game.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const atlas = new Image();
  const stations = [
    ['Home','James Kang','My black cat is your conductor. Drive along the coast or pick a stop to explore my work. Visit all six to collect a souvenir.','Résumé ↗','/img/resume.pdf'],
    ['Avant','Software Developer · 2020–22','I worked on Kotlin services, React interfaces and machine learning pipelines. The new pipelines cut data extraction and model training time by over 40%.'],
    ['BILL','Data Engineer · 2022–25','Billing, risk and compliance teams used the pipelines I ran. Changing how we processed and stored data cut AWS costs by over 20%.'],
    ['Valon','Data Infrastructure · 2026–Present','Three of us run the data warehouses. One of our Slack bots reviews yesterday’s cloud spending with a language model and decides whether anything needs a closer look.'],
    ['Sushi Ya','Restaurant website','An online menu and ordering site for a sushi restaurant in Eugene, Oregon.','Visit Sushi Ya ↗','https://eugenesushi.com/'],
    ['Haechi AI','Prototype','An app to help older adults check a suspicious call or letter and get a second opinion from family.','Visit Haechi AI ↗','https://haechi.ai/']
  ];
  const stops = Array.from(game.querySelectorAll('[data-stop]'));
  const hands = [byId('back'),byId('forward')];
  const spacing = 400, end = spacing * (stops.length - 1);
  const elapsedCap = 1/15, acceleration = 180, decel = 245;
  let x=0, v=0, held=0, holding=null, target=null, braking=false, time=0, frame=0, offset=0;
  let night=!document.documentElement.hasAttribute('data-light');
  let lastText='', ready=false, lastSpeed=-1;
  const clamp=(n,a,b)=>Math.max(a, Math.min(b,n));
  const notice=byId('drive-help');
  const instructions=notice.textContent;

  const inTouch = matchMedia('(pointer: coarse)');
  function help(){
    notice.textContent=reduce.matches?'Choose a station or use the arrows to move one stop at a time.':
      inTouch.matches?'Tap an arrow for one stop. Hold to keep driving.':instructions;
  }
  const link=byId('station-link');
  function board(id,title,meta,about,label,url){
    if(id===lastText)return;
    lastText=id;
    byId('place').textContent=title;
    byId('time').textContent=meta;
    byId('about-station').textContent=about;
    link.hidden=!url;
    link.textContent=label||'';
    if(url)link.href=url;else link.removeAttribute('href');
  }
  function station(n){
    board('stop-'+n,...stations[n]);
    stops[n].classList.add('visited');
    const count=stops.filter(el=>el.classList.contains('visited')).length;
    byId('visited').textContent=count+' of '+stops.length+' stops';
    byId('visited').hidden=count===stops.length;
    byId('ticket').hidden=count!==stops.length;
    stops.forEach((el,i)=>{if(i===n)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current')});
  }
  function between(){
    stops.forEach(el=>el.removeAttribute('aria-current'));
    const i=clamp(Math.floor(x/spacing),0,stops.length-2);
    const a=stops[i].textContent,b=stops[i+1].textContent;
    if(!held&&target===null&&!braking){
      board('paused'+i,'On the coast',a+' – '+b,'The train is stopped between stations. Use the arrows to keep going or choose a stop on the line.');
    }else if(braking){
      board('braking'+i,'Slowing down',a+' – '+b,'Choose a stop or use the arrows to start driving again.');
    }else{
      const n=target===null?(held>0?i+1:i):Math.round(target/spacing);
      board('moving'+n,'To '+stations[n][0],'In transit','The train stops automatically at your destination. Hold an arrow to drive past a station or brake for a look at the scenery.');
    }
  }
  function draw(){
    if(!ready)return;
    const w=canvas.width, mid=Math.floor(w/2), palette=night?400:0, origin=mid-200;
    ctx.imageSmoothingEnabled=false;
    function layer(i,dx=0,start=0,width=400){
      ctx.drawImage(atlas,palette+start,i*116,width,116,Math.round(origin+dx+start),0,width,116);
    }
    function tile(i,speed,size=400,shift=0,mirror=false){
      const distance=x*speed+shift;
      const begin=Math.floor((distance-origin)/size);
      for(let k=begin;origin+k*size-distance<w;k++){
        const dx=Math.round(k*size-distance);
        if(mirror&&k%2){
          ctx.save();ctx.translate(2*(origin+dx)+size,0);ctx.scale(-1,1);layer(i,dx,0,size);ctx.restore();
        }else layer(i,dx,0,size);
      }
    }
    tile(0,0);
    layer(night?2:1);
    tile(3,.033);
    tile(4,.085,400,0,true);
    tile(5,.21);
    tile(6,.15);
    tile(7,1);
    tile(8,1,342,0);
    for(let i=0;i<stops.length;i++){
      const dx=i*spacing-x;
      if(Math.abs(dx)<mid+88)layer(11+i,dx);
    }
    // The camera eases ahead in the direction of travel.
    const cartOffset=Math.round(29-offset);
    layer(9,cartOffset);
    const front=mid+80-Math.round(offset),rear=mid-79-Math.round(offset);
    ctx.fillStyle=v<0?'#ff6346':'#fff6bd';ctx.fillRect(front-2,89,2,1);
    ctx.fillStyle=v<0?'#fff6bd':'#ff6346';ctx.fillRect(rear+1,89,2,1);
    if(night && Math.abs(v)>10){
      const dir=v>0?1:-1,px=dir===1?front:rear;
      for(let j=0;j<22;j++){
        ctx.fillStyle='rgba(255,220,134,'+(.36-j*.015)+')';
        ctx.fillRect(px+j*dir,89-Math.floor(j/6),1,1+2*Math.floor(j/6));
      }
    }
    tile(10,1);
  }
  function render(){
    draw();
    const speed=Math.round(Math.abs(v)*.36);
    if(speed!==lastSpeed){byId('speed').textContent=speed;lastSpeed=speed}
    game.querySelector('.line').style.setProperty('--pct',100*x/end+'%');
    hands[0].setAttribute('aria-disabled',x<=0?'true':'false');
    hands[1].setAttribute('aria-disabled',x>=end?'true':'false');
    byId('brake').setAttribute('aria-disabled',!held&&target===null&&v===0?'true':'false');
  }
  function resize(){
    if(!game.open)return;
    const box=canvas.getBoundingClientRect();
    if(!box.height)return;
    const newWidth=clamp(Math.round(116*box.width/box.height),228,720);
    if(canvas.width!==newWidth)canvas.width=newWidth;
    draw();
  }
  function resetHands(){
    held=0;holding=null;
    hands.forEach(el=>el.classList.remove('held'));
  }
  function endMotion(){
    cancelAnimationFrame(frame);frame=0;
    resetHands();target=null;v=0;braking=false;offset=0;
    byId('brake').classList.remove('held');
    const n=Math.round(x/spacing);
    if(Math.abs(n*spacing-x)<6){x=n*spacing;station(n)}else between();
    render();
  }
  function advance(now){
    frame=0;
    const dt=clamp((now-time)/1000,0,elapsedCap);time=now;
    // Use a stopping-distance curve for automatic arrivals. A held direction can pass stations.
    const dest=target??(held>0?end:0);
    const direction=held||Math.sign(dest-x);
    const limit=target!==null?Math.min(480,178+Math.abs(dest-x)*.23):205;
    const brakePower=target!==null?Math.max(decel,Math.abs(v)*1.25):decel;
    const desired=braking?0:direction*Math.min(limit,Math.sqrt(2*brakePower*Math.abs(dest-x)));
    const slowing=(v*desired<0||Math.abs(desired)<Math.abs(v));
    const rate=braking?500:slowing?brakePower:target!==null?390:acceleration;
    const before=v;
    v+=clamp(desired-v,-dt*rate,dt*rate);
    const nx=x+(before+v)*.5*dt;
    const reached=!braking && (Math.abs(dest-x)<.4||(dest-x)*(dest-nx)<=0);
    if(reached){x=dest;endMotion();return}
    x=clamp(nx,0,end);
    if((braking&&Math.abs(v)<.05)||(x===0&&v<0&&direction<0)||(x===end&&v>0&&direction>0)){endMotion();return}
    if(x===0&&v<0||x===end&&v>0)v=0;
    offset+=(clamp(v*.135,-29,29)-offset)*Math.min(1,dt*5);
    between();render();frame=requestAnimationFrame(advance);
  }
  function start(){
    if(reduce.matches){if(target!==null)x=target;endMotion();return}
    if(!frame){time=performance.now();frame=requestAnimationFrame(advance)}
  }
  function trip(n){
    resetHands();braking=false;byId('brake').classList.remove('held');
    target=clamp(n*spacing,0,end);
    if(Math.abs(target-x)<.5){x=target;endMotion();return}
    between();start();
  }
  function next(dir){
    return dir>0?Math.floor(x/spacing+.001)+1:Math.ceil(x/spacing-.001)-1;
  }
  function engage(dir,key){
    if(holding===key||!game.open)return;
    if(reduce.matches){trip(next(dir));return}
    if((x<=0&&dir<0)||(x>=end&&dir>0))return;
    resetHands();held=dir;holding=key;
    target=null;braking=false;byId('brake').classList.remove('held');
    hands[dir===1?1:0].classList.add('held');between();start();
  }
  function release(key){
    if(!held||key!==holding)return;
    const dir=held;
    resetHands();
    trip(next(dir));
  }
  function brake(){
    if(!frame)return;
    resetHands();target=null;braking=true;
    byId('brake').classList.add('held');
    if(reduce.matches||!v)endMotion();
  }
  hands.forEach((button,i)=>{
    const dir=i?1:-1;
    button.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      button.setPointerCapture(e.pointerId);
      engage(dir,'pointer'+e.pointerId);
    });
    button.addEventListener('pointerup',e=>release('pointer'+e.pointerId));
    button.addEventListener('pointercancel',e=>{if(holding==='pointer'+e.pointerId)endMotion()});
    button.addEventListener('lostpointercapture',e=>release('pointer'+e.pointerId));
    button.addEventListener('contextmenu',e=>e.preventDefault());
    button.addEventListener('click',e=>{if(e.detail===0)trip(next(dir))});
  });
  byId('brake').addEventListener('pointerdown',brake);
  byId('brake').addEventListener('click',brake);
  stops.forEach((el,i)=>el.addEventListener('click',()=>trip(i)));
  const keys={ArrowLeft:-1,ArrowRight:1,KeyA:-1,KeyD:1};
  game.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(keys[e.code]){
      e.preventDefault();
      if(!e.repeat)engage(keys[e.code],e.code);
    }else if(e.code==='Space'&&(frame||e.target===game||e.target===byId('leave'))){
      e.preventDefault();brake();
    }
  });
  window.addEventListener('keyup',e=>release(e.code));
  window.addEventListener('blur',()=>{if(game.open&&frame)endMotion()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&frame)endMotion()});
  reduce.addEventListener('change',()=>{help();if(frame)endMotion()});
  game.addEventListener('close',()=>{endMotion();document.body.classList.remove('aboard')});
  game.addEventListener('click',e=>{if(e.target===game){
    const r=game.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)game.close();
  }});
  byId('leave').onclick=()=>game.close();
  const chief=game.querySelector('.pet-chief');
  chief.onclick=()=>chief.setAttribute('aria-pressed',String(chief.getAttribute('aria-pressed')!=='true'));
  function switchMode(){
    night=!night;
    document.documentElement.toggleAttribute('data-light',!night);
    document.querySelector('meta[name="theme-color"]').content=night?'#191a19':'#fbf7ef';
    document.querySelectorAll('.mode').forEach(b=>{
      b.title=night?'Switch to day':'Switch to night';b.setAttribute('aria-label',b.title)
    });
    byId('ride-name').textContent=night?'Night Train':'Day Train';
    if(game.open)draw();
  }
  document.querySelectorAll('.mode').forEach(b=>{b.onclick=switchMode;b.hidden=false});
  function open(){
    if(game.open)return;
    game.showModal();game.scrollTop=0;help();resize();endMotion();
  }
  if(!game.showModal||!ctx)return;
  game.querySelector('.error').hidden=true;
  atlas.onload=()=>{ready=true;resize()};
  atlas.onerror=()=>game.querySelector('.error').hidden=false;
  atlas.src='coast.png';
  new ResizeObserver(resize).observe(canvas);
  launcher.disabled=false;launcher.classList.add('available');
  launcher.querySelector('.drive-label').hidden=false;
  launcher.addEventListener('click',open);
  if(location.hash==='#drive')open();
})();
