// A two-link side-view study. The ground travels exactly one stride per cycle.
(() => {
  const tau=Math.PI*2, stride=288, support=.58, floor=482;
  function geometry(t) {
    const turn=t*tau;
    const hip={x:476+3*Math.sin(turn*2),y:253+8*Math.cos(turn*2-.5)};
    const shoulder={x:hip.x+16,y:hip.y-118};
    const legs=[0,.5].map((shift,i)=>{
      const phase=t+shift, f=phase-Math.floor(phase);
      const u=Math.max(0,(f-support)/(1-support));
      const smooth=u*u*(3-2*u);
      const patch=stride*(Math.floor(phase)+support/2-shift);
      const y=floor-22-58*Math.sin(Math.PI*u)**2;
      const foot={x:476+patch+smooth*stride-t*stride,y};
      const pelvis={x:hip.x+(i?1:-1)*8*Math.cos(turn),y:hip.y};
      const x=foot.x-pelvis.x, dy=foot.y-pelvis.y,span=Math.hypot(x,dy);
      const h=Math.sqrt(Math.max(0,122*122-span*span/4));
      const knee={x:(foot.x+pelvis.x)/2+h*dy/span,y:(foot.y+pelvis.y)/2-h*x/span};
      const shoulderPoint={x:shoulder.x-(pelvis.x-hip.x),y:shoulder.y};
      const swing=-.48*Math.cos(tau*f-.2);
      const elbow={x:shoulderPoint.x+78*Math.sin(swing),y:shoulderPoint.y+78*Math.cos(swing)};
      const wrist={x:elbow.x+73*Math.sin(swing+.53),y:elbow.y+73*Math.cos(swing+.53)};
      return {knee,foot,pelvis,elbow,wrist,shoulderPoint,contact:u===0,angle:.32*Math.sin(u*tau),ground:foot.x+t*stride};
    });
    return {hip,shoulder,legs};
  }
  function draw(ctx,t){
    const {hip,shoulder,legs}=geometry(t);
    const line=(a,b,w,ink)=>{
      ctx.lineWidth=w;ctx.lineCap='round';ctx.strokeStyle=ink;
      ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
    };
    const point=(p,r,ink)=>{ctx.beginPath();ctx.arc(p.x,p.y,r,0,tau);ctx.fillStyle=ink;ctx.fill()};
    ctx.save();ctx.scale(ctx.canvas.width/960,ctx.canvas.height/576);
    ctx.fillStyle='#192124';ctx.fillRect(0,0,960,576);
    for(let i=0;i<18;i++)line({x:44,y:53+i*24},{x:916,y:53+i*24},1,'#243035');
    for(let i=0;i<18;i++)line({x:48+i*51,y:43},{x:48+i*51,y:floor},1,'#243035');
    line({x:42,y:floor},{x:918,y:floor},2,'#afccc2');
    for(let i=-1;i<23;i++){
      const x=i*48-(stride*t)%48;
      line({x,y:floor+5},{x,y:floor+18},2,'#67827b');
    }
    function limb(l,ink,outline){
      line(l.pelvis,l.knee,42,ink);line(l.knee,l.foot,31,ink);
      ctx.save();ctx.translate(l.foot.x,l.foot.y);ctx.rotate(l.angle);
      line({x:-6,y:9},{x:31,y:9},24,ink);ctx.restore();
      if(l.contact){
        line({x:l.foot.x-16,y:floor+3},{x:l.foot.x+44,y:floor+3},6,'#a4edd2');
        line({x:l.foot.x+14,y:floor+13},{x:l.foot.x+14,y:floor+30},3,'#a4edd2');
      }
      point(l.knee,11,outline);point(l.foot,7,outline);
    }
    function arm(l,ink){
      line(l.shoulderPoint,l.elbow,27,ink);line(l.elbow,l.wrist,20,ink);
      point(l.elbow,6,'#151c20');point(l.wrist,13,ink);
    }
    arm(legs[0],'#53797a');limb(legs[0],'#53797a','#b8e4d9');
    line(hip,shoulder,61,'#e0e5d6');
    line(shoulder,{x:shoulder.x+3,y:shoulder.y-37},25,'#b3c3b9');
    point({x:shoulder.x+7,y:shoulder.y-60},36,'#efdbc1');
    line({x:shoulder.x+33,y:shoulder.y-63},{x:shoulder.x+39,y:shoulder.y-60},8,'#393629');
    limb(legs[1],'#e8ab57','#281b12');point(legs[1].pelvis,19,'#2b3636');
    arm(legs[1],'#f4cb90');point(legs[1].shoulderPoint,10,'#2b3636');
    ctx.font='600 25px Arial';ctx.fillStyle='#e6ece9';ctx.fillText('ОПОРА',60,87);
    ctx.font='600 32px Arial';ctx.fillStyle='#a4edd2';ctx.fillText(legs.every(l=>l.contact)?'Обе ноги':legs[0].contact?'Дальняя':'Ближняя',60,139);
    ctx.font='22px Arial';ctx.fillStyle='#b4c3bf';ctx.fillText('24 кадра/с',779,87);
    ctx.fillText('0',50,548);ctx.fillText('50%',459,548);ctx.fillText('100%',850,548);
    line({x:60,y:566},{x:900,y:566},5,'#465554');point({x:60+840*t,y:566},8,'#e8ab57');
    ctx.restore();return legs;
  }
  window.LibraryStep={draw,geometry};
})();
