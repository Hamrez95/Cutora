import {scene,cast,motions} from './scene.mjs';
import {render} from './mesh.mjs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs';
import {createHash} from 'node:crypto';

const root=process.argv[2];
if(!root) throw Error('Specify an empty asset library');
fs.mkdirSync(root,{recursive:true});
process.chdir(root);
const actors=['برنامه‌نویس','ربات','مجری'];
const labels=['انتظار','پلک','نگاه','صحبت','شنیدن','اشاره','تایپ','فکر','تعجب','تأیید','سلام','معرفی'];
const assets=[];
for(const [i,actor] of cast.entries())for(const [j,act] of motions.entries()){
  if(actor==='robot' && ['point','type','wave','present'].includes(act)) continue;
  const id=actor+'-'+act, file=id+'.mov';
  const ff=spawn('ffmpeg',['-v','error','-n','-f','rawvideo','-s','768x768','-pix_fmt','rgba','-r','25','-i','-',
    '-vf','scale=512:512:flags=lanczos','-threads','2','-c:v','qtrle','-pix_fmt','argb',id+'.partial.mov'],{stdio:['pipe','ignore','inherit']});
  const done=once(ff,'exit');
  for(let n=0;n<50;n++){
    const pose=scene(n/25,actor,act);
    if(actor==='robot')pose.camera=[0,0,3.2,36];
    if(!ff.stdin.write(render(pose,768,768,true)))await once(ff.stdin,'drain');
  }
  ff.stdin.end();
  if((await done)[0])throw Error(id);
  if(fs.existsSync(file))throw Error('Asset already exists: '+file);
  fs.renameSync(id+'.partial.mov',file);
  assets.push({id,type:'3d',tags:[actors[i],labels[j],actor,act],render:file,
    sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex')});
  console.log(id);
}
fs.writeFileSync('motion3d.json',JSON.stringify({version:'1.0.0',schema:1,source:'scripts/creative/scene.mjs',
  origin:'Cutora',license:{author:'Cutora',commercial:'Cutora productions',rawRedistribution:false,attribution:false},
  style:'soft-low-poly',fps:25,size:[512,512],seconds:2,anchor:[.5,.5],safeBounds:[.05,.05,.95,.95],
  parameters:['speed','hue','x','y','size','start','end'],assets},null,2)+'\n',{flag:'wx'});
