export const motions=['idle','blink','look','talk','listen','point','type','think','surprise','nod','wave','present'];
export const cast=['programmer','robot','presenter'];
export const props=['laptop','phone','monitor','keyboard','mouse','headphones','mic','server','database','chip','api','cloud','packet','arrow','bulb','check','tile','tape','gift','pistachio'];
export const sets=['workstation','tech','studio'];
const ink='191534',cream='ffeccc',gold='ffad4a',teal='59f7d8',lilac='9872fa',red='eb5463',navy='302856';
const wave=t=>Math.sin(2*Math.PI*t);
export function scene(t=0,mode='demo',motion='idle',voice=0){
  const nodes=[],demo=mode==='demo';
  let parent='',camera=[0,0,6,36],background=[22,14,43,78,40,97];
  const add=(id,kind,p,s,color,r=[0,0,0],glow=false)=>{
    nodes.push({id:parent?parent+'/'+id:id,parent,kind,p,r,s,color,glow});
  };
  function group(id,p,r,fn){
    const was=parent;
    add(id,null,p,null,null,r);
    parent=nodes.at(-1).id;fn();parent=was;
  }
  const b=(id,p,s,c,r,g)=>add(id,'soft',p,s,c,r,g);
  const ball=(id,p,s,c,r,g)=>add(id,'ball',p,s,c,r,g);
  const cyl=(id,p,s,c,r,g)=>add(id,'disk',p,s,c,r,g);
  const unit=(id,p,size,c)=>b(id,p,[size,size,size],c);
  function actor(which,x,y,z,act,turn=0){
    const robot=which==='robot',woman=which==='presenter',skin=woman?'cf815e':'f7ae7a',hair=woman?'51213f':'24172e';
    const coat=woman?'d85056':'6352bd';
    const point=act==='point',speak=act==='talk'||(demo&&point),shock=act==='surprise',thinking=act==='think';
    const blink=act==='blink'?Math.max(0,1-12*Math.abs(t%1-.5)):Math.max(0,1-11*Math.abs(t%3.2-1.6));
    const energy=speak?(demo?voice:Math.abs(wave(t*2.7))):0;
    const gap=speak?.011+.067*energy:shock?.083:.014;
    const mouthWidth=shock?.069:.113+energy*.029*wave(t*3);
    const reach=demo&&point?ease((t-6)/.46)*ease((10-t)/.52):1;
    const gaze=act==='look'?.05*wave(t*.5):turn*.12;
    const nod=act==='nod'?.17*wave(t*1.5):speak?.05*wave(2*t):0;
    group(which,[x,y+.018*wave(t*.45),z],[0,turn,0],()=>{
      if(robot){
        cyl('base',[0,-.55,0],[.44,.09,.36],ink);
        cyl('ring',[0,-.49,0],[.39,.025,.32],teal,undefined,true);
        b('body',[0,-.34,0],[.34,.24,.25],'b9bfe5');
        for(const h of [-1,1])ball('fin'+h,[h*.37,-.31,0],[.105,.195,.13],cream,[0,0,h*(shock?.85:.22)]);
      }else{
        b('jacket',[0,-1.03,0],[.61,.62,.4],coat);
        cyl('neck',[0,-.55,0],[.23,.23,.22],skin);
        cyl('collar',[0,-.65,0],[.32,.095,.31],woman?cream:'3d2e83');
        for(const h of [-1,1]){
          b('trouser'+h,[h*.26,-1.82,0],[.22,.42,.26],navy);
          b('shoe'+h,[h*.27,-2.25,.085],[.235,.12,.34],cream);
          const lift=h>0&&(point||act==='wave'||act==='present'||thinking);
          const angle=lift?(point?.25+reach*(2.49+.041*wave(t)):thinking?1.18:act==='wave'?2.45+.22*wave(1.7*t):1.56):.25;
          group('shoulder'+h,[h*.51,-.85,0],[-.26,0,h*angle],()=>{
            b('sleeve',[0,-.26,0],[.155,.34,.17],coat);
            group('elbow',[0,-.52,0],[act==='type'?-1.35+.19*wave(t*3+h):thinking&&lift?-1.8:point&&lift?-.73+reach*.49:lift?-.26:-.73,0,0],()=>{
              b('cuff',[0,-.17,0],[.137,.21,.155],coat);
              ball('palm',[0,-.42,0],[.149,.176,.145],skin);
              ball('thumb',[-h*.108,-.376,.09],[.074,.095,.072],skin);
              if(lift&&point)ball('finger',[0,-.61,0],[.063,.17,.068],skin);
            });
          });
        }
        if(!woman)for(const h of [-1,1])cyl('cord'+h,[h*.14,-.94,.39],[.018,.17,.018],cream);
        else ball('pendant',[0,-.88,.41],[.07,.08,.04],gold);
      }
      group('neckRig',[0,robot?.11:0,0],[nod-(point?.19*reach:0),.043*wave(t*.4),act==='listen'?.12:thinking?-.16:0],()=>{
        if(robot){
          b('shell',[0,0,0],[.61,.45,.4],'e4e6f4');
          b('visor',[0,0,.24],[.55,.37,.22],'080e24');
          cyl('antenna',[.21,.48,0],[.024,.12,.024],ink);
          ball('led',[.21,.63,0],[.074,.074,.074],gold,undefined,true);
          for(const h of [-1,1])cyl('receiver'+h,[h*.61,0,0],[.16,.06,.16],lilac,[0,0,1.57]);
        }else{
          if(woman)b('hairBack',[0,-.04,-.26],[.84,.93,.53],hair);
          add('face','soft',[0,0,0],[.708,.684,.605],skin);
          if(!woman){
            b('beard',[0,-.366,.122],[.686,.362,.525],hair);
            b('cheeks',[0,-.12,.24],[.642,.352,.392],skin);
            b('headband',[0,.4,-.127],[.794,.48,.32],ink);
          }
          b('hair',[0,.5,-.05],[.752,.326,.674],hair);
          for(let j=0;j<4;j++)ball('lock'+j,[-.48+j*.28,.611+.045*j,.36],[.242,.26,.274],hair,[0,0,-.52]);
          if(woman){
            ball('bun',[.33,.89,-.27],[.384,.41,.38],hair);
            ball('fringe',[-.39,.46,.51],[.405,.184,.174],hair,[0,0,.49]);
          }
          for(const h of [-1,1]){
            ball('ear'+h,[h*.69,-.08,0],[.133,.176,.126],skin);
            if(woman)ball('earring'+h,[h*.738,-.225,.09],[.07,.09,.068],gold);
            else{
              cyl('headphone'+h,[h*.772,.013,0],[.32,.14,.32],ink,[0,0,1.57]);
              cyl('pad'+h,[h*.906,.013,0],[.227,.034,.227],gold,[0,0,1.57]);
            }
          }
          ball('nose',[0,-.117,.642],[.085,.082,.08],'df805b');
        }
        for(const h of [-1,1]){
          const X=(robot?.208:.277)*h+gaze,Z=robot?.467:.629;
          const eye=(robot?.106:.109)*(1-.94*blink)*(shock?1.28:1);
          b('eye'+h,[X,.004,Z],[robot?.058:.068,eye,.033],robot?teal:ink,undefined,robot);
          if(!robot){
            ball('glint'+h,[X-.014,.045*(1-blink),Z+.032],[.019,.021*(1-blink),.01],cream);
            ball('blush'+h,[h*.406,-.147,.581],[.092,.044,.026],'ef876d');
          }
          b('brow'+h,[h*.264,.214+(shock?.062:thinking&&h>0?.065:0),Z-.046],[.126,.034,.044],
            robot?teal:hair,[0,0,-h*(shock?.25:.095)],robot);
        }
        if(!robot)ball('lip',[0,-.319,.642],[.16,.037+.054*energy,.035],woman?skin:'cb694e');
        if(!robot&&speak)ball('tongue',[0,-.324-gap*.41,.705],[.06*energy+.001,gap*.26,.012],'ff8d8a');
        b('jaw',[0,robot?-.196:-.323,robot?.49:.679],[mouthWidth,gap*(robot?.6:1),.025],robot?teal:woman?'902442':'100b21',undefined,robot);
      });
    });
  }
  function object(id,x,y,z,k=1,angle=0){
    const first=nodes.length;
    group(id,[x,y,z],[['mouse','keyboard'].includes(mode)?1.05:0,angle,0],()=>{
      if(['laptop','phone','monitor'].includes(id)){
        const w=id==='phone'?.41:.88,h=id==='phone'?.81:.545;
        if(id==='monitor'){
          b('stand',[0,-.55,0],[.09,.24,.1],lilac);
          b('foot',[0,-.792,0],[.42,.04,.18],ink);
        }
        if(id==='laptop'){
          b('deck',[0,-.55,.47],[.89,.05,.57],'afa7da');
          b('keys',[0,-.497,.4],[.79,.02,.32],ink);
        }
        b('frame',[0,0,0],[w,h,.072],ink);
        b('glass',[0,0,.07],[w-.054,h-.057,.016],navy);
        for(let i=0;i<5;i++) b('line'+i,[-w*.16,.26-i*.125,.094],[w*(.38+.14*Math.cos(i)),.024,.01],i%2?teal:lilac);
      }
      if(id==='keyboard'){
        b('board',[0,0,0],[.88,.07,.37],navy);
        for(let i=0;i<30;i++)b('key'+i,[(i%10-4.5)*.165,.075,(Math.floor(i/10)-1)*.21],[.071,.04,.087],i===9?gold:cream);
      }
      if(id==='mouse'){
        add('housing','soft',[0,0,0],[.42,.26,.68],cream);
        ball('wheel',[0,.249,-.22],[.06,.08,.115],navy);
      }
      if(id==='headphones'){
        for(let j=0;j<13;j++){
          const a=j*Math.PI/12;
          ball('band'+j,[.6*Math.cos(a),.6*Math.sin(a),0],[.104,.108,.13],navy);
        }
        for(const h of [-1,1])b('cup'+h,[h*.55,-.17,0],[.18,.34,.29],gold);
      }
      if(id==='mic'){
        cyl('foot',[0,-.72,0],[.39,.06,.36],ink);
        cyl('stem',[0,-.47,0],[.055,.23,.055],ink);
        add('capsule','cap',[0,.16,0],[.34,.57,.34],lilac);
        for(let j=0;j<4;j++)b('slot'+j,[0,.17+j*.103,.327],[.153,.023,.023],ink);
      }
      if(id==='server'||id==='database')for(let j=0;j<3;j++){
        const Y=.425*(j-1);
        if(id==='server'){
          b('rack'+j,[0,Y,0],[.69,.195,.44],navy);
          b('slot'+j,[-.14,Y,.45],[.361,.027,.02],lilac);
          ball('led'+j,[.47,Y,.44],[.053,.053,.04],teal,undefined,true);
        }else cyl('disk'+j,[0,Y,0],[.62,.19,.62],j===2?teal:'3c9fbc');
      }
      if(id==='chip'){
        b('core',[0,0,0],[.55,.55,.13],navy);
        b('die',[0,0,.13],[.376,.376,.052],teal);
        for(let j=0;j<6;j++)for(const h of [-1,1]){
          b('pinX'+h+j,[h*.61,.145*(j-2.5),0],[.106,.037,.04],gold);
          b('pinY'+h+j,[.145*(j-2.5),h*.61,0],[.037,.106,.04],gold);
        }
      }
      if(id==='api'){
        unit('core',[0,0,0],.59,lilac);
        for(const h of [-1,1])for(const v of [-1,1])
          b('bracket'+h+v,[h*.32,v*.095,.61],[.123,.032,.024],cream,[0,0,-h*v*.83]);
        b('slash',[0,0,.61],[.028,.24,.02],cream,[0,0,-.31]);
      }
      if(id==='cloud')for(let i=-1;i<=1;i++)ball('puff'+i,[i*.44,-.14*Math.abs(i),0],[.414,.535-.154*Math.abs(i),.4],cream);
      if(id==='packet'){
        b('envelope',[0,0,0],[.77,.5,.122],gold);
        for(const h of [-1,1])b('fold'+h,[h*.34,.132,.131],[.411,.034,.024],cream,[0,0,h*.572]);
      }
      if(id==='arrow'||id==='check'){
        if(id==='arrow')b('shaft',[-.072,0,0],[.69,.077,.08],teal);
        for(const h of [-1,1])b('line'+h,id==='arrow'?[.461,h*.197,0]:[h*.32,h*.122,0],
          [id==='arrow'?.34:.461+h*.135,.077,.08],teal,[0,0,id==='arrow'?-h*.744:h*.82]);
      }
      if(id==='bulb'){
        ball('glass',[0,.16,0],[.5,.524,.5],gold);
        for(let i=0;i<3;i++)cyl('socket'+i,[0,-.35-.129*i,0],[.22,.058,.22],navy);
      }
      if(id==='tile'){
        b('ceramic',[0,0,0],[.69,.69,.067],cream);
        for(let j=0;j<4;j++)ball('petal'+j,[.28*Math.cos(j*1.571),.28*Math.sin(j*1.571),.072],[.267,.128,.018],j%2?teal:navy,[0,0,j*1.571]);
      }
      if(id==='tape'){
        b('case',[0,.04,0],[.51,.497,.26],gold);
        cyl('button',[0,.04,.27],[.26,.04,.26],ink,[1.57,0,0]);
        b('strip',[.48,-.41,.03],[.52,.04,.104],cream);
        b('tip',[.98,-.438,.03],[.03,.12,.105],ink);
      }
      if(id==='gift'){
        b('base',[0,-.12,0],[.67,.51,.57],red);
        b('lid',[0,.376,0],[.71,.13,.61],'ff7678');
        b('ribbon',[0,-.03,0],[.102,.615,.616],gold);
        for(const h of [-1,1])ball('bow'+h,[h*.18,.61,0],[.229,.114,.126],gold,[0,0,h*.43]);
      }
      if(id==='pistachio'){
        ball('nut',[0,.11,0],[.279,.56,.303],'a8d136');
        for(const h of [-1,1])ball('shell'+h,[h*.279,-.044,-.06],[.177,.684,.386],cream,[0,0,-h*.283]);
      }
    });
    for(const n of nodes.slice(first+1)){
      n.p=n.p.map(v=>v*k);n.s=n.s.map(v=>v*k);
    }
  }
  const ease=f=>{const v=Math.min(1,Math.max(0,f));return v*v*(3-2*v)};
  if(mode==='yalda'){
    background=[30,8,24,106,27,42];
    const arrive=ease((t-8.6)/1.3),open=ease((t-10)/1.4),end=ease((t-14)/1.7);
    camera=[.16*wave(t/12),.36,6.35-.48*wave(t/14),45];
    cyl('podium',[0,-1.23,0],[1.84,.45,1.42],'7b2434');
    cyl('lip',[0,-.8,0],[1.85,.042,1.43],gold);
    for(let i=0;i<30;i++){
      const a=i*2.4,r=1.09+(i%6)*.22;
      const size=.023+.009*wave(t*.5+i);
      ball('dust'+i,[Math.cos(a)*r,Math.sin(a)*r+.36,-1],[size,size,size],gold,undefined,true);
    }
    const p=ease(t/2.84);
    group('pomegranate',[-2.28*(1-p)+1.75*end,.04+.62*Math.abs(wave(t*.65))*(1-p)-3*ease((t-3)/1.3)+2.55*end,.45-1.42*end],
      [0,-.18,3.8*(1-p)],()=>{
      ball('fruit',[0,0,0],[.777,.78,.758],'b91739');
      for(let j=0;j<6;j++){
        const a=Math.PI*j/3;
        b('crown'+j,[.145*Math.cos(a),.764,.145*Math.sin(a)],[.071,.164,.061],'cc3941',[0,a,-.31]);
      }
    });
    for(let i=0;i<48;i++){
      const a=i*2.4+Math.PI*.67*ease((t-3)/6),d=Math.sqrt(i/48)*1.12;
      const f=ease((t-3-i*.036)/2.62),exit=ease((t-8-i*.016)/1.22);
      const r=f*(1-exit)*d+exit*2.68;
      const s=.008+.135*f;
      ball('aril'+i,[r*Math.cos(a),r*Math.sin(a)+.21,.86+.13*Math.cos(a*4)],[s*.75,s,s*.71],i%4?'ec2748':'ff9765',[0,0,a]);
    }
    group('package',[0,-3.96+3.99*arrive,.06],[.24,.33*wave(t*.13),0],()=>{
      b('base',[0,-.21,0],[.863,.466,.704],'135d4d');
      b('foil',[0,.199,0],[.874,.04,.716],gold);
      b('inside',[0,.237,0],[.8,.026,.64],'301424');
      b('label',[0,-.19,.714],[.358,.204,.016],gold);
      for(const h of [-1,1])ball('leaf'+h,[h*.086,-.175,.741],[.066,.136,.021],'165241',[0,0,-h*.52]);
      group('lid',[0,.385+1.57*open+2.01*end,-.3*open],[-.42*open,0,.14*open],()=>{
        b('top',[0,0,0],[.916,.14,.759],'1b7859');
        b('band',[0,0,0],[.101,.15,.769],gold);
        for(const h of [-1,1])ball('bow'+h,[h*.18,.22,0],[.215,.105,.118],gold,[0,0,h*.4]);
      });
      for(let i=0;i<9;i++){
        const x=(i%3-1)*.477,z=(Math.floor(i/3)-1)*.39;
        const f=ease((t-11.2-i*.259)/1.28);
        group('nut'+i,[x+(1-f)*(i%2?3.5:-3.5),.398+(1-f)*1.42,z],[.39,i,1.28+3*(1-f)],()=>{
          if(i%3===0)object('pistachio',0,0,0,.293);
          else if(i%3===1)ball('almond',[0,0,0],[.101,.193,.094],'c5814b');
          else for(let j=0;j<4;j++)ball('walnut'+j,[(j%2-.5)*.136,.14*(Math.floor(j/2)-.5),0],[.103,.108,.13],'ca955e');
        });
      }
    });
  }else if(mode==='renovation'){
    background=[46,37,44,138,101,68];
    const choose=ease((t-2.58)/1.08);
    camera=[.083*wave(t/8),0,6.25-.36*wave(t/11),46];
    b('wall',[0,0,-.77],[2.5,3.74,.19],'b68b73');
    for(let i=0;i<36;i++){
      const x=(i%4-1.5)*.963, y=(Math.floor(i/4)-4)*.68;
      b('brick'+i,[x,y,-.55],[.462,.32,.053],i%2?'9a5444':'b97156');
    }
    for(let i=0;i<15;i++){
      const x=(i%3-1)*.994, y=(Math.floor(i/3)-2)*.994;
      const f=ease((t-4-i*.389)/.67);
      group('row'+i,[x+(1-f)*4,y,-.33+(1-f)*1.37],[0,1.48*(1-f),0],()=>{
        object('tile',0,0,0,.708);
      });
    }
    group('sample',[0,.11+4*choose,.92],[0,.43*wave(t/4),0],()=>object('tile',0,0,0,1.27));
    group('ledge',[0,-4+2.77*ease((t-10.7)/1.13),0],[0,0,0],()=>{
      b('wood',[0,0,.35],[2.33,.102,.41],'985330');
      cyl('pot',[.79,.396,.32],[.282,.29,.26],cream);
      for(const h of [-1,0,1])ball('leaf'+h,[.79+h*.18,.824,.29],[.113,.323,.063],'248462',[0,0,-h*.54]);
      object('bulb',-.765,.49,.28,.59);
    });
  }else if(cast.includes(mode)){

    actor(mode,0,0,0,motion,.18);
    camera=[0,mode==='robot'?0:-.54,6,40];
  }else if(props.includes(mode)){
    object(mode,0,0,0,1,.43+t);
    camera=[0,.03,5,28];
  }else if(mode==='studio'){
    background=[60,19,24,107,48,17];
    cyl('plinth',[0,-.89,0],[1.83,.29,1.3],'912e40');
    cyl('trim',[0,-.61,0],[1.81,.026,1.27],gold);
    object('gift',0,.21,0,1.27,.32+.1*t);
    object('pistachio',-.98,-.19,.88,.53,-.42);
    camera=[0,.38,6,44];
  }else if(mode==='tech'){
    background=[9,12,23,29,44,52];
    object('api',0,.1,0,1,.35+t*.3);
    object('chip',-.987,.84,-.38,.54,-.26);
    object('database',.929,-.87,-.16,.65,.16);
    object('packet',-.837,-.844,-.24,.39,.2);
    camera=[.16*wave(t*.22),0,6-.32*wave(t*.21),45];
  }else{
    for(let i=0;i<9;i++)b('slat'+i,[(i-4)*.981,0,-2.61],[.06,5,.06],i===1||i===7?'ed945d':'432456');
    for(let i=0;i<3;i++)b('lamp'+i,[1.47,1.04+i*.28,-1.7],[.49,.045,.04],i===1?lilac:gold,undefined,true);
    b('desk',[0,-1.43,.04],[4.4,.155,1.4],'974f43');
    b('edge',[0,-1.35,1.43],[4.4,.027,.04],gold);
    b('front',[0,-2.81,.21],[4.2,1.26,.94],'44233c');
    for(const [i,x,z,w] of [[0,.905,.54,.538],[1,-1.11,.829,.78],[2,.066,.939,.18]])
      cyl('contact'+i,[x,-1.267,z],[w,.005,w*.78],'663639');
    const chart=demo&&t>=6&&t<10;
    actor('programmer',-.69,-.036,-.1,!demo?'idle':t<3||t>=13?'talk':chart?'point':'listen',.28);
    actor('robot',.905,-.635,.54,!demo?'idle':t>=3.28&&t<4.96?'surprise':t>=10&&t<13?'talk':'listen',-.38);
    object('laptop',-1.11,-.855,.829,.704,2.85);
    object('mouse',.066,-1.18,.939,.26,.1);
    camera=mode==='workstation'?[0,0,6.8,46]:t<3?[-.636,.042,5.62-.055*t,42]:t<6?[.963,-.513,4.52-.07*(t-3),42]:
      chart?[0,.45,7.57-.086*(t-6),48]:t<13?[.953,-.425,4.57,41]:[0,0,7.29+.14*(t-13),47];
    if(chart){
      const f=Math.min(1,(t-6)*4),Y=1.36+f*.42;
      b('panel',[0,Y,-.29],[1.53,.632,.075],ink);
      object('api',-.978,Y,0,.496,.29);
      object('server',0,Y,0,.482,-.21);
      object('database',.978,Y,0,.48,0);
      for(const h of [-1,1]){
        b('path'+h,[h*.5,Y,0],[.17,.026,.023],teal);
        ball('data'+h,[h*.5+((t%1)-.5)*.37,Y,.13],[.066,.066,.066],gold,undefined,true);
      }
      for(let j=0;j<15;j++)b('bar'+j,[-1.28+j*.18,Y-.467,0],[.044,.027+.085*voice*Math.abs(wave(t*2+j*.21)),.012],teal);
    }
  }
  return {nodes,camera,background};
}
