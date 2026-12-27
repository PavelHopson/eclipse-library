// Immediate-mode drawings. All coordinates use a shared 960 × 500 artboard.
// No opaque asset bundle, remote texture, random particle state or GPU dependency.
window.paintWorkshop = function paintWorkshop(c, id, t, variant=0) {
  const tau=Math.PI*2, sin=Math.sin, cos=Math.cos, pi=Math.PI;
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=f=>clamp(f)**2*(3-2*clamp(f));
  const rgb=(a,b,u)=>'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*u)).join(',')+')';
  const ink='#212624',paper='#f7f1df',white='#ffffff',rust='#c3542a';
  c.setTransform(c.canvas.width/960,0,0,c.canvas.height/500,0,0);
  c.lineJoin='round'; c.lineCap='round'; c.textAlign='left'; c.globalAlpha=1;
  function mix(x,y,r,b,colors){
    const g=c.createLinearGradient(x,y,r,b);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
  }
  function fill(color,edge,width=1){
    if(color){c.fillStyle=color;c.fill()}
    if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
  }
  function line(points,edge,width=1,color,close=false){
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    if(close)c.closePath();fill(color,edge,width);
  }
  function poly(a,f,s,w){line(a,s,w,f,true)}
  function oval(x,y,r,h,f,s,w){
    c.beginPath();c.ellipse(x,y,r,h,0,0,tau);fill(f,s,w);
  }
  function box(x,y,w,h,f,r=0,s,l){
    c.beginPath();c.roundRect(x,y,w,h,r);fill(f,s,l);
  }
  function at(x,y,scale,rad,draw){
    c.save();c.translate(x,y);c.rotate(rad);c.scale(scale,scale);draw();c.restore();
  }
  function label(msg,x,y,size,color,align='left',type='600',font='Exhibit,Arial'){
    c.fillStyle=color;c.textAlign=align;c.font=type+' '+size+'px '+font;c.fillText(msg,x,y);
  }
  function sky(a,b=a,end=500){box(0,0,960,500,mix(0,0,0,end,[a,b]))}
  function shadow(x,y,w,h,strength=.24){
    at(x,y,1,0,()=>{c.scale(w,h);const g=c.createRadialGradient(0,0,.1,0,0,1);
      g.addColorStop(0,'rgba(22,16,8,'+strength+')');g.addColorStop(1,'#11100000');oval(0,0,1,1,g)});
  }
  function chrome(x,w,tint='#b4babd') {
    return mix(x,0,x+w,0,['#303638',tint,'#f8f5e8',tint,'#595854',tint,'#f4f4e3','#4e4b46']);
  }
  function title(msg,n,color){
    label(msg,40,58,22,color,'left','600');label(String(n+1).padStart(2,'0'),915,58,24,color,'right','italic','Georgia');
  }
  const i=variant;
  function shelf(){
    sky('#d4cbb9','#f4eadd');box(0,381,960,119,mix(0,381,0,500,['#b7a593','#e0d1b9']));
    for(let k=0;k<4;k++)poly([[-190+k*330,0],[-60+k*330,0],[220+k*330,381],[90+k*330,381]],'#fff9e833');
    const names=['Pomelo','Pinède','Brume'];
    title('ATELIER     /     № 03',i,'#51483d');
    for(let j=0;j<3;j++){
      const focus=clamp(1-Math.abs(j-t*2)),x=231+j*249;
      at(x,377+focus*31,.76+.34*focus,0,()=>{
        const color=['#d79430','#57654a','#98432d'][j],shade=['#41251c','#223129','#45221e'][j];
        const w=[165,150,178][j],h=[192,224,177][j];
        shadow(20,0,w,.085*w,.48);
        box(-27,-h-24,54,36,chrome(-27,54,'#987441'),6);
        box(-44,-h-77,88,58,mix(-44,0,44,0,['#171511','#544538','#16130f']),8);
        for(let l=-40;l<=40;l+=3)line([[l,-h-72],[l,-h-24]],'#ffedd32a',1);
        box(-w/2,-h,w,h,mix(-w/2,0,w/2,0,[shade,color,'#fffada',color,color,shade]),j===2?40:19,'#fffeda',2);
        box(-w/2+8,-h+12,w-16,h-25,mix(0,-h,0,0,[color+'55',color,shade]),j===2?34:14,'#5e3a23ad',3);
        box(-w/2+12,-h+23,4,h-53,'#fff9ecaf',3);
        box(-w*.36,-h*.79,w*.72,110,'#f4eddf',1,'#36271955');
        label('N° 0'+(j+1),0,-h*.79+25,12,ink,'center');label(names[j],0,-h*.79+63,29,ink,'center','italic','Georgia');
        label('EAU DE PARFUM',0,-h*.79+93,9,ink,'center');
        box(-w/2+32,-9,w-64,3,'#fff8dc77',1);
      });
      if(focus>.05){c.globalAlpha=focus;box(x-37,451,74,3,'#312b20');c.globalAlpha=1}
    }
  }
  function coupe(){
    sky('#a3b8c2','#f5e8cf',378);oval(695,174,113,113,'#ffecb9');
    poly([[0,346],[125,304],[235,340],[435,280],[539,296],[732,233],[960,271],[960,455],[0,455]],'#7c8380');
    box(0,350,960,150,'#887d70');box(0,355,960,145,mix(0,355,0,500,['#c8beaa','#968573']));
    const f=t*2,zoom=1+1.02*Math.min(1,f);
    at(476+Math.min(f,1)*414-Math.max(0,f-1)*860,321-56*Math.min(1,f),zoom,0,()=>{
      shadow(0,57,446,26,.61);
      for(const x of [-231,216]){
        oval(x,0,66,66,'#151616');oval(x,0,53,53,'#111','#4a4943',4);
        oval(x,0,41,41,'#28282d','#b1afa7',3);oval(x,0,26,26,'#595858');
        for(let a=0;a<12;a++)at(x,0,1,a*tau/12,()=>poly([[-3,0],[-2,40],[5,40],[6,0]],chrome(-3,9)));
        oval(x,0,11,11,'#484847','#bda387',2);
      }
      const paint=mix(0,-140,0,44,['#f8eaca','#ad5033','#e17641','#722612','#bd6130','#272427']);
      c.beginPath();c.moveTo(-362,12);c.lineTo(-334,-57);c.quadraticCurveTo(-315,-74,-186,-86);
      c.bezierCurveTo(-90,-150,0,-201,169,-97);c.lineTo(305,-77);c.lineTo(353,-43);c.lineTo(365,17);
      c.lineTo(288,20);c.bezierCurveTo(282,-94,149,-104,144,20);c.lineTo(-159,20);
      c.bezierCurveTo(-158,-100,-303,-96,-303,20);c.closePath();fill(paint,'#452418',2);
      const glass=mix(0,-166,0,-73,['#bdd9dd','#2d4149','#18282f']);
      c.beginPath();c.moveTo(-157,-91);c.quadraticCurveTo(-70,-159,15,-149);c.lineTo(7,-95);c.closePath();fill(glass,ink,3);
      c.beginPath();c.moveTo(26,-146);c.quadraticCurveTo(68,-151,146,-99);c.lineTo(26,-96);c.closePath();fill(glass,ink,4);
      line([[-311,-62],[-114,-77],[228,-85],[314,-69]],'#fbe5be99',3);
      line([[-151,-79],[-124,-11],[85,-11],[110,-85]],'#6c2f21',1.8);
      box(58,-69,28,5,ink,2);box(296,-62,36,10,'#fc2c0a',4);
      poly([[-330,-46],[-284,-56],[-300,-40],[-341,-27]],'#ffebbf');
    });
    box(26,22,295,54,'#efe6d9',2);
    label('GRAND TOUR     /     1972',40,57,21,ink);
  }
  function calendar(){
    sky('#eeeae0');const number=[16,13,18][i], month=['МАЙ','ИЮНЬ','ИЮЛЬ'][i];
    const off=(new Date(Date.UTC(2027,i+4,1)).getUTCDay()+6)%7;
    label('СЕЗОН   /   2027',46,64,22,ink);label(month,46,129,50,ink);
    label(String(number),27,421,309,rust,'left','800','Arial');
    const x=452;
    for(let d=0;d<7;d++)label(['ПН','ВТ','СР','ЧТ','ПТ','СБ','ВС'][d],x+32+d*66,69,18,ink,'center');
    for(let k=0;k<6;k++)line([[x,94+k*58],[914,94+k*58]],'#afa898');
    for(let day=1;day<=[31,30,31][i];day++){
      const idx=off+day-1,cx=x+32+idx%7*66,cy=124+Math.floor(idx/7)*58;
      if(day===number)oval(cx,cy,26,26,rust);
      label(day,cx,cy+9,25,day===number?white:ink,'center');
    }
    for(let k=0;k<26;k++)box(45+k*33.6,456,16,9,ink);
  }
  function ring(x,y,r,style,light,tilt){
    const colors=['#d39841','#aabcc5','#cc7b52'];
    at(x,y,r,tilt,()=>{
      const gold=colors[style%3],gloss=mix(-94+light,-120,82+light,94,[gold,'#fffbd9','#392e25',gold,'#faf2d7','#3a2c20',gold]);
      oval(0,0,117,131,null,gloss,31);
      oval(5,2,111,125,null,'#fff1c775',4);
      for(let j=0;j<16;j++){
        const a=tau*j/16;
        oval(118*cos(a),131*sin(a),3,3,'#fff6d8ad');
      }
      const pts=[[-49,-165],[-23,-190],[24,-190],[49,-165],[0,-108]];
      poly(pts,'#e1e4d7',gold,3);
      poly([pts[1],[1,-171],pts[3]],'#fcffff');poly([pts[0],[1,-171],pts[4]],'#b2c8ca');
      poly([pts[3],[1,-171],pts[4]],'#849b9b');poly([pts[2],[4,-175],[36,-165]],'#ccdfdf');
      line([pts[1],[1,-171],pts[2]],'#f9ffff',2);
    });
  }
  function jewel(){
    sky('#0c201e','#365045');
    oval(480,223,174,174,'#233c31','#c39d5f55',1);
    shadow(496,425,183,16,.47);
    title('FORMA    /    ATELIER',i,paper);
    ring(480,266,1.14,i,t*115-70,t*.36-.25);
    label('03   /   16',904,463,17,paper,'right');
  }
  function chair(){
    sky('#cdbda8','#ede5d4');box(0,350,960,160,'#ae9983');
    poly([[0,0],[320,0],[850,500],[341,500]],'#fffbee57');
    shadow(500,415,230,31,.38);
    at(480,258,1.08,0,()=>{
      for(const [x,y,a] of [[-67,128,-.05],[70,128,.05],[-106,156,-.1],[107,156,.1]])
        line([[x*.86,-6],[x+a*100,y]],'#533727',14);
      const tones=[['#efe3c9','#ad9980'],['#dc8847','#873d1e'],['#507868','#213d34']][i];
      const cloth=mix(-145,-184,92,55,tones);
      box(-129,-183,258,208,cloth,56,'#33281d3f',2);
      for(let k=-3;k<=3;k++)line([[k*28,-158],[k*31,-3]],'#53402a31',2);
      box(-144,-46,288,100,mix(0,-46,0,54,tones),37,'#33281d3f',2);
      line([[-119,28],[119,28]],'#110d0b39',2);
      for(let k of [-1,1]){
        box(k*145-20,-106,40,143,cloth,18,'#33281d3f');
        box(k*145-19,-101,38,44,tones[0],14);
      }
    });
    title('№ 07    /    CLUB',i,ink);
    for(let j=0;j<3;j++)oval(799+47*j,433,16,16,['#decfb3','#b25b25','#274236'][j],j===i?white:'#0000',4);
  }
  function hills(p,color){
    for(let k=0;k<4;k++){
      const a=[];for(let x=0;x<=960;x+=4){
        a.push([x,252+54*k+58*sin(.009*x+k+p*k)+21*cos(.017*x-2*k)+9*cos(x*.062+.9*k)]);
      }
      poly([...a,[960,500],[0,500]],color[k]);
    }
  }
  function breath(){
    sky('#b7c8c0','#f7debd');oval(705,147-t*63,71,71,'#fff2d6');
    hills(t*.65,['#c6af8a','#8e9482','#436b62','#213d38']);
    for(let k=0;k<4;k++)oval(220,243,79+30*k+t*22,79+30*k+t*22,null,'#ffffe888',1.5);
    oval(220,243,114,114,'#163933bf');
    label(i?'Практика':'В тишине',220,261,48,white,'center','italic','Georgia');
  }
  function series(){
    sky('#18191e');title('STUDIO    /    ARCHIVE',i,paper);
    for(let j=0;j<3;j++){
      const x=51+j*289;box(x,122,277,309,['#f8d7b4','#fc6737','#c3c4dd'][(j+i)%3]);
      c.save();c.beginPath();c.rect(x,122,277,309);c.clip();
      at(x+138,285,1,(j-1)*.25,()=>{
        for(let k=0;k<12;k++){
          if(i===0)box(-112+k*19,-90+sin(k*.5)*78,15,350,ink);
          if(i===1)oval(0,120-k*23,91-32*sin(k*.62+j),19,ink,paper,1.4);
          if(i===2)at(0,0,1,tau*k/12,()=>box(8,-16,112,32,ink,15));
        }
      });c.restore();
      label('0'+(j+1),x,465,17,paper);
    }
    label(['ФОРМА','ОБЪЁМ','РИТМ'][i],480,84,66,paper,'center','800');
  }
  function look(){
    sky('#e0d9c8');title('ФОРМЫ   /   ОСЕНЬ',i,ink);shadow(460,429,240,28,.26);
    at(425,232,.94,0,()=>{
      c.globalAlpha=i===2?.38:1;
      const fabric=mix(-140,0,138,0,['#25383a','#425454','#162626','#344449','#142928']);
      poly([[-62,-144],[-153,-95],[-215,125],[-155,149],[-103,31],[-110,186],[116,186],[105,28],[170,145],[221,120],[153,-107],[61,-144]],fabric);
      poly([[-67,-141],[-52,-175],[52,-175],[64,-141],[0,-66]],'#607272');
      line([[0,-64],[0,185]],'#b2ab89',3);
      for(let u of [-1,1])line([[u*36,79],[u*84,42]],'#c8bfa47a',3);c.globalAlpha=1;
    });
    at(649,322,1,0,()=>{
      c.globalAlpha=i===1?.4:1;oval(0,-34,61,83,null,'#592e1d',10);
      box(-88,-50,176,132,mix(-90,-20,90,90,['#d18b50','#894722']),15,'#703f26',2);
      box(-87,-49,174,56,'#9b542b',14,'#6d311f');box(-11,-5,22,21,'#dab771',4);
    });
    if(i!==2){line([[349,211],[179,211],[146,184]],rust,2);label('01',138,180,22,ink,'right')}
    if(i!==1){line([[698,347],[780,347],[816,324]],rust,2);label('02',824,320,22,ink)}
  }
  function house(){
    sky('#e6e5d9','#c9d5ce');
    const lift=ease((t-.3)/.45),tilt=ease((t-.58)*2.4),ax=.39+tilt*.21;
    const project=(x,y,z=0)=>[478+.94*x-.82*y,315+(x+y)*ax-z*(1-.18*tilt)];
    const face=(pts,f,l='#172620',w=1)=>poly(pts.map(a=>project(...a)),f,l,w);
    const block=(x,y,z,w,d,h,top,front,side)=>{
      face([[x,y+d,z],[x+w,y+d,z],[x+w,y+d,z+h],[x,y+d,z+h]],front);
      face([[x+w,y,z],[x+w,y+d,z],[x+w,y+d,z+h],[x+w,y,z+h]],side);
      face([[x,y,z+h],[x+w,y,z+h],[x+w,y+d,z+h],[x,y+d,z+h]],top);
    };
    for(let n=-820;n<=820;n+=40)for(let k=0;k<2;k++)
      line(k?[project(n,-1200),project(n,1200)]:[project(-1200,n),project(1200,n)],'#5a665420');
    shadow(498,350,367,151,.37);
    block(-164,-104,0,328,208,14,'#e5e2ce','#bebdaf','#9d998e');
    const h=93-45*tilt;
    const wood=['#f3d9ac','#c68e5f','#996748'];
    const glass=['#c1dada','#588283','#305154'];
    block(-145,-93,14,290,8,93,...wood);
    block(-145,-86,14,8,180,93,...wood);
    block(-35,-85,14,8,137,75,...wood);
    block(-26,-13,14,125,8,74,...wood);
    block(-124,-68,14,65,84,18,'#eeead7','#e3dfcd','#cdc7ad');
    block(56,17,14,61,36,23,'#868a7e','#6a6e62','#474e48');
    block(-141,87,14,287,8,h,...glass);
    block(139,-85,14,7,172,h,...glass);
    for(let n=0;n<10;n++)block(-143+n*31,87,14,5,10,h,...wood);
    for(let n=0;n<6;n++)block(139,-83+n*32,14,8,5,h,...wood);
    block(-23,87,14,53,10,h,...wood);
    if(lift>.01){
      c.save();c.setLineDash([6,5]);
      for(const x of [-145,145])for(const y of [-93,93])line([project(x,y,104),project(x,y,110+85*lift)],'#38595090');
      c.restore();
    }
    c.globalAlpha=1-ease((lift-.28)/.68);
    const z=107+85*lift;
    block(-157,-102,z,314,204,12,'#293433','#434647','#252b28');
    for(let n=-150;n<155;n+=12)line([project(n,100,z+13),project(n,-102,z+13)],'#636b68',1);
    block(-102,-52,z+13,72,48,5,'#abc7c7','#648289','#475658');
    c.globalAlpha=1;
    label('АКСОНОМЕТРИЯ',40,58,22,'#2c3936');
    label('М  1 : 100',36,459,19,'#2c3936');line([[38,470],[165,470]],ink,2);
  }
  function dial(){
    sky('#15171b','#2d3034');const d=ease((t-.35)/.65);
    const x=480-198*d,y=250;
    at(x,y,1-.08*d,0,()=>{
      box(-83,-310,166,620,mix(-83,0,83,0,['#33251b','#7b4e37','#442a1d']),12);
      for(let j=-290;j<311;j+=19)for(let k of [-75,75])line([[k,j],[k,j+10]],'#c8ac83',1.5);
      box(191,-26,30,52,chrome(191,31),7);
      oval(0,0,201,201,chrome(-201,402,'#beb5a4'),'#05070a',3);
      oval(0,0,186,186,mix(-72,-172,72,166,['#111822','#476069','#111b22']),'#080c0f',5);
      for(let n=0;n<60;n++){
        const a=tau*n/60;
        at(0,0,1,a,()=>line([[0,-169],[0,n%5?-161:-145]],paper,n%5?2:6));
      }
      for(let j=3;j<=12;j+=3)label(String(j),116*sin(j*pi/6),10-116*cos(j*pi/6),27,paper,'center','500','Georgia');
      label('ORBIS',0,-60,18,paper,'center');
      at(0,0,1,-1.1+t*.48,()=>poly([[-7,18],[-5,-83],[0,-98],[5,-83],[7,18]],'#edc492'));
      at(0,0,1,.6+t*5.76,()=>poly([[-6,22],[-3,-123],[0,-142],[3,-123],[6,22]],'#fbe5be'));
      at(0,0,1,t*tau-.9,()=>line([[0,37],[0,-155]],'#fb8146',2));
      oval(0,0,8,8,'#ceaf76','#100b07');
    });
    at(x+395*d,y,1-.08*d,0,()=>{
      const g=mix(-165,-81,133,98,['#87c6ee1a','#f7fcff36','#afbccc00','#e8f4ff0d','#ffffff61']);
      oval(0,0,181,181,g,'#a8c3ccaa',2);
      c.beginPath();c.arc(0,0,173,3.54,4.76);fill(null,'#ffffff8c',5);
    });
  }
  function plan(){
    sky('#0e2944','#104367');
    for(let j=0;j<=960;j+=20)line([[j,0],[j,500]],'#b8d5f029');
    for(let j=0;j<=500;j+=20)line([[0,j],[960,j]],'#b8d5f029');
    for(const x of [165,480,795])line([[x,64],[x,443]],'#bfdff3',1);
    for(const y of [195,380,421])line([[85,y],[855,y]],'#bfdff3',1);
    for(const x of [165,480,795])line([[x-8,429],[x+8,413]],paper,2);
    label('3 150',322,448,18,paper,'center');label('3 150',637,448,18,paper,'center');
    const silhouette=[[165,380],[165,195],[480,71],[795,195],[795,380],[165,380]];
    const p=ease(t*2),phase=ease(t*2-1);
    c.save();c.setLineDash([1700]);c.lineDashOffset=1700*(1-p);line(silhouette,'#f9ffff',3);c.restore();
    if(t>.31){
      c.globalAlpha=ease((t-.31)*5);
      box(165,195,630,185,'rgba(215,160,91,'+phase+')',0,'#f4fcff',2);
      for(let j=0;j<21;j++)line([[165+j*30,195],[165+j*30,380]],'#bed3dd6e');
      poly([[144,201],[480,54],[815,201],[799,211],[480,74],[160,211]],'rgba(29,36,45,'+phase+')',paper,1);
      for(let j=0;j<5;j++){
        const d=j===2?0:30;
        box(199+j*118,228,90,152-d,'rgba(23,65,84,'+phase+')',0,paper,2);
        line([[244+j*118,228],[244+j*118,380-d]],'#e0f3ff',1);
      }
      c.globalAlpha=1;
    }
    label('F–01   /   1:50',35,47,19,paper);label('+3.600',810,183,16,paper);
  }
  function weather(){
    sky(rgb([199,217,225],[24,43,61],t),rgb([255,224,180],[122,145,157],t));
    c.globalAlpha=1-t;oval(686,162,94,94,'#fff3d4');c.globalAlpha=1;
    hills(t*.28,['#839696','#546f78','#36525c','#142932']);
    for(let k=0;k<3;k++){
      const n=Math.floor(110*clamp((t-.45)*2));
      for(let j=0;j<n;j++){
        const u=(j*133.07+k*97.31),y=(u*12.23+t*(1020+k*842))%600-65;
        const x=(u+90*sin(j*6.17)-y*.25)%1100-35;
        line([[x,y],[x-3-k*3,y+12+k*12]],'#e3f6ff72',.7+k*.65);
      }
    }
  }
  function motor(){
    sky('#101a20','#192835');
    const mode=i,tilt=ease((t-.62)/.38),gap=(mode===3?1:tilt)*64;
    const chromeFlat=mode===2;
    const warm=mode===4?'#ebaf69':'#b3c2c4';
    const piston=(x,y,side,phase,section)=>{
      const a=side*.71,offset=27*sin(phase-a);
      const h=Math.sqrt(84**2-offset**2)+27*cos(phase-a);
      const u=x+sin(a)*(h+gap),v=y-cos(a)*(h+gap);
      const crank=[x+sin(phase)*27,y-cos(phase)*27];
      if(!section){
        at(x,y,1,a,()=>{
          box(-33,-161-gap,66,119,mode===0?'#344b58':'#263f4c55',5,'#819bab',1);
          if(mode===4){
            const r=sin(phase-a)>0?'#357d9b':'#973f27';
            box(-26,-159-gap,52,Math.max(1,159-h-24),r,4);
          }
        });return;
      }
      line([crank,[u,v]],'#0d161c',22);
      line([crank,[u,v]],warm,12);
      line([crank,[u,v]],'#44525c',6);
      oval(...crank,15,15,'#343e42',warm,4);
      at(u,v,1,a,()=>{
        box(-27,-27,54,50,chromeFlat?'#203742':chrome(-27,54,warm),5,warm,1.3);
        for(let l=0;l<3;l++)line([[-26,-20+5*l],[26,-20+5*l]],'#172331',2);
        oval(0,6,9,9,'#35424a',warm,2);
      });
    };
    const center=k=>[219+176*k,319+15*k];
    shadow(476,405,402,63,.65);
    for(let k=0;k<4;k++){
      const [x,y]=center(k),phase=t*tau*2+[0,pi/2,-pi/2,pi][k];
      for(const s of [-1,1]) piston(x,y,s,phase,false);
      line([[x-71,y-6],[x+91,y+8]],'#647684',28);
      line([[x-71,y-10],[x+91,y+4]],'#b9ccce',6);
      for(const s of [-1,1]) piston(x,y,s,phase,true);
      if(!chromeFlat)oval(x,y,25,25,chrome(x-25,50),ink,2);
      oval(x,y,14,14,'#142330',warm,2);
    }
    if(!mode){
      poly([[90,261],[776,315],[873,265],[873,376],[781,439],[98,386]],'#324450b2','#78929c',2);
      for(let j=0;j<6;j++)line([[101,284+j*16],[771,339+j*16]],'#8da5ac94',2);
    }
    title('V8   /   '+['БЛОК','ПОРШНИ','КОНТУР','РАЗНЕСЕНИЕ','ФАЗЫ'][i],i,paper);
    label('Схема движения',40,466,18,'#b1c9d0');
  }
  function film(){
    sky('#6da2b6','#f8c694',335);oval(720-t*202,157,92,92,'#ffb455');
    hills(ease(t)*1.48,['#ad7966','#65444a','#392a34','#181a25']);
    c.save();c.beginPath();c.rect(68,86,863*ease((t-.62)/.31),174);c.clip();
    c.shadowBlur=15;c.shadowColor='#272026';label('ПЕРЕВАЛ',480,226,137,paper,'center','800');c.restore();
    box(0,0,960,34,'#0e1114');box(0,466,960,34,'#0e1114');
  }
  function flight(){
    sky('#1a4b70','#aad4df');
    for(let j=0;j<11;j++)oval((1420+151*j-t*520)%1240-90,220+137*sin(j*30),110,19,'#f1f8fb26');
    const xy=u=>[128+679*u,372-251*u*u];
    line(Array.from({length:72},(_,k)=>xy(t*k/71)),'#f4fffc88',8);
    const [x,y]=xy(t);
    at(x,y,.72+.5*t,Math.atan2(-502*t,679),()=>{
      poly([[-84,4],[-98,-38],[-80,-38],[-53,-7],[50,-7],[92,5],[80,11],[-56,16]],'#fffaf3',ink);
      poly([[9,6],[38,6],[-20,58],[-46,58]],'#d3e2e8',ink);
      poly([[-81,-34],[-63,-9],[-91,-9],[-97,-34]],'#d55c35');
      for(let j=0;j<9;j++)oval(-48+10*j,0,2,2,ink);
    });
  }
  function jewellery(){
    const moving=id==='travel',u=t*2,slide=ease(u)+ease(u-1);
    sky('#201414','#743b2c');box(0,375,960,125,'#915f47');
    for(let j=0;j<(moving?3:1);j++){
      const x=480+(j-slide)*443*(moving?1:0);
      const scale=moving?1-.36*clamp(Math.abs(j-slide)):1.15;
      shadow(x,405,151,23,.4);
      ring(x,255,scale,moving?j:0,moving?0:245*(t-.5),moving?(j-slide)*.19:-.25);
    }
  }
  function can(){
    const a=['#e97046','#94b139','#95abd7'][i];
    sky('#e8decb','#c0b49a');shadow(481,428,209,29,.46);
    at(480,244,1,-.12+ease(t)*.24,()=>{
      box(-98,-187,196,374,chrome(-98,196),26);
      box(-109,-163,218,333,a,15);
      c.save();c.beginPath();c.rect(-109,-151,218,290);c.clip();
      for(let k=0;k<2;k++)at(394*(k-t*.78),-4,1,-.35,()=>{
        oval(0,0,82,82,'#e8ebd9');label('МОРЕ',0,13,49,ink,'center','800');
      });
      c.restore();
      box(-109,-163,218,333,mix(-109,0,109,0,['#27120d99','#43201117','#ffffff55','#ffffff00','#59342b10','#070c1475','#fff5df99']),15);
      oval(0,-178,91,9,'#60645c','#d4d5cc',5);
      label('330 ml',0,147,17,'#21241d','center');
    });
  }
  function wake(){
    sky('#14535e','#24818a');
    for(let k=0;k<300;k++){
      const x=(137*k)%1001,y=(39.7*k)%520;
      line([[x,y],[x+11+10*sin(k),y-3]],'#c4faf838',1);
    }
    const pos=u=>[99+754*u,245+103*sin(u*5.87+1.6)];
    for(let j=0;j<9;j++)for(const side of [-1,1]){
      const points=Array.from({length:61},(_,k)=>{
        const u=k/60, [x,y]=pos(t-.42*u);
        return [x,y+side*((65+j*5)*u+7*sin(k*2.7+j*3)*u)];
      });
      line(points,'#f1fbeca1',1.7);
    }
    const [x,y]=pos(t);
    at(x,y,1,Math.atan2(605*cos(t*5.87+1.6),754),()=>{
      oval(0,0,60,21,paper);oval(3,0,47,15,'#11282d');oval(24,0,19,14,'#ea7443');
      box(-35,-10,33,20,'#515a55',8);
    });
  }
  function lamp(){
    const n=ease(t*2),d=ease(2*t-1);
    sky('#e8e4d7','#d8cbb3');
    if(d>.15){
      c.globalAlpha=d;label('Свет',92,206,68,ink,'left','italic','Georgia');label('Ø   34  см',96,264,29,ink);
      c.globalAlpha=1;
    }
    at(480+173*d,241+150*(n-d),1+1.04*n-1.11*d,-.08*(n-d),()=>{
      line([[0,-500],[0,-103]],ink,5);
      box(-29,-166,58,87,ink,12);
      const color=['#c75024','#266756','#475b79'][i];
      c.beginPath();c.arc(0,43,177,pi,tau);fill(color);
      c.beginPath();c.arc(0,43,177,pi,tau);fill(mix(-170,0,170,0,['#1e21334a','#ffffff53','#0000','#14171e87']));
      oval(0,43,177,31,'#645744',color,6);oval(0,43,154,22,'#fff0c1');
      poly([[-150,50],[-427,763],[427,763],[150,50]],mix(0,50,0,304,['#fff3ce9f','#fff6da00']));
    });
  }
  const draw={scent:shelf,car:coupe,race:calendar,jewel,chair,breath,author:series,look,
    house,dial,plan,weather,eight:motor,film,flight,ring:jewellery,can,wake,travel:jewellery,lamp};
  draw[id]();
};
