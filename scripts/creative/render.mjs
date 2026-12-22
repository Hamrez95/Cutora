import {scene,cast,props,sets,motions} from './scene.mjs';
import {render,mesh,meshes} from './mesh.mjs';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs';
import path from 'node:path';


const [root,action='preview']=process.argv.slice(2);
process.chdir(root);
const voice=JSON.parse(fs.readFileSync('voice.json'));
const frame=i=>scene(i/25,'demo','idle',voice[i]);
const items=[...cast,...props,...sets];
function store(name,value){fs.writeFileSync(name,JSON.stringify(value));}
function still(id,model,w,h){
  const res=spawnSync('ffmpeg',['-v','error','-y','-f','rawvideo','-s',w+'x'+h,'-pix_fmt','rgb24','-i','-','-frames:v','1',id+'.png'],{input:render(model,w,h)});
  if(res.status)throw Error(res.stderr.toString());
}
if(action==='timeline'){
  store('demo.json',Array.from({length:375},(_,i)=>frame(i)));
}else if(action==='motions'){
  for(const id of motions) {
    const name=path.join('motion-'+id+'.mp4');
    if(fs.existsSync(name))continue;
    const child=spawn('ffmpeg',['-v','error','-n','-f','rawvideo','-s','320x320','-pix_fmt','rgb24','-r','25','-i','-',
      '-c:v','libx264','-preset','veryfast','-threads','2','-pix_fmt','yuv420p','-movflags','+faststart',name],
      {stdio:['pipe','ignore','inherit']});
    const done=once(child,'exit');
    const poses=[];
    for(let i=0;i<50;i++){
      const pose=scene(i/25,'programmer',id);
      poses.push(pose);
      if(!child.stdin.write(render(pose,320,320)))await once(child.stdin,'drain');
    }
    child.stdin.end();
    if((await done)[0])throw Error(name);
    store('motion-'+id+'.json',poses);
  }
}else if(action==='gallery'){
  for(const id of items) {
    const model=scene(.15,id,'wave');
    if(!fs.existsSync(id+'.png') || process.argv.slice(4).includes(id))still(id,model,480,480);
    store(id+'.json',model);
  }
  const clips={};
  for(const act of motions){
    const sample=Array.from({length:50},(_,i)=>scene(i/25,'programmer',act));
    clips[act]={loop:!['wave','point','surprise','nod','present'].includes(act),frames:sample.map(({nodes})=>
      Object.fromEntries(nodes.map(n=>[n.id,[n.p,n.r,n.s]])))};
  }
  store('motions.json',clips);
  const frames=Array.from({length:375},(_,i)=>frame(i));
  for(const {nodes} of frames)for(const {kind} of nodes)if(kind)mesh(kind);
  for(const kind of ['box','cap','disk','soft','ball','facet'])mesh(kind);
  store('meshes.json',meshes);
  store('demo.json',frames);
  store('catalog.json',{cast,props,sets,motions});
}else{
  const spot=['yalda','renovation'].includes(action);
  if(!spot&&!['preview','final'].includes(action))throw Error('Unknown render');
  if(fs.existsSync(action+'.mp4'))throw Error('Choose an empty output directory');
  const w=action==='final'||spot?720:360,h=w*16/9;
  const count=action==='yalda'?500:375;
  const poses=[];
  const child=spawn('ffmpeg',['-v','error','-n','-f','rawvideo','-s',w+'x'+h,'-pix_fmt','rgb24','-r','25','-i','-','-i',spot?action+'.wav':'mix.wav',
    '-vf',"subtitles="+(spot?action:'dialog')+".srt:force_style='FontName=Tahoma,FontSize=9,BorderStyle=3,OutlineColour=&H30170F21,Outline=2,Shadow=0,MarginV=40,Alignment=2',format=yuv420p",
    '-c:v','libx264','-preset','veryfast','-crf','17','-threads','3','-c:a','aac','-b:a','128k','-movflags','+faststart',action+'.mp4'],
    {stdio:['pipe','ignore','inherit']});
  const done=once(child,'exit');
  for(let i=0;i<count;i++){
    const pose=spot?scene(i/25,action):frame(i);
    if(spot)poses.push(pose);
    if(!child.stdin.write(render(pose,w,h)))await once(child.stdin,'drain');
  }
  child.stdin.end();
  if((await done)[0])throw Error('FFmpeg failed');
  if(spot) store(action+'.json',poses);
}
