import {scene} from './scene.mjs';
import {render} from './mesh.mjs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs';
const [root,source]=process.argv.slice(2);
const voice=JSON.parse(fs.readFileSync(source+'/voice.json'));
fs.mkdirSync(root,{recursive:true});
for(const [i,name] of ['panel','programmer','robot'].entries()){
  const args=['-v','error','-n','-f','rawvideo','-s','540x320','-pix_fmt','rgb24','-r','25','-i','-'];
  if(i===1)args.push('-i',source+'/mix.wav','-c:a','aac');
  const ff=spawn('ffmpeg',[...args,'-c:v','libx264','-preset','veryfast','-threads','2','-pix_fmt','yuv420p',root+'/'+name+'.mp4'],{stdio:['pipe','ignore','inherit']});
  const done=once(ff,'exit');
  for(let n=0;n<375;n++){
    const t=n/25;
    const pose=scene(i===0?6+(t%4):t,'demo','idle',voice[n]);
    const visible=[['panel','api','server','database','path','data','bar','slat'],
      ['programmer','desk','edge','front','laptop','slat','lamp','contact1'],
      ['robot','desk','edge','front','slat','lamp','contact0']][i];
    pose.nodes=pose.nodes.filter(n=>visible.some(prefix=>n.id.startsWith(prefix)));
    pose.camera=[[0,1.74,5.6,23],[-.7,-.06,4.52,32],[.87,-.54,4.38,28]][i];
    if(!ff.stdin.write(render(pose,540,320)))await once(ff.stdin,'drain');
  }
  ff.stdin.end();
  if((await done)[0])throw Error(name);
}
