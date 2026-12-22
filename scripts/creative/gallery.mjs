import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {cast,props,sets,motions} from './scene.mjs';

const names=['برنامه‌نویس','ربات رومیزی','مجری زن','لپ‌تاپ','گوشی','نمایشگر','صفحه‌کلید','ماوس','هدفون','میکروفون','سرور','پایگاه داده','تراشه','مکعب API','ابر','بستهٔ داده','فلش','لامپ','تأیید','کاشی','متر','جعبه هدیه','پسته','میز کار','استیج فناوری','استودیو محصول','انتظار','پلک','نگاه','صحبت','شنیدن','اشاره','تایپ','فکر','تعجب','تأیید با سر','سلام','معرفی'];
const kinds=['شخصیت','شیء','محیط','حرکت'];
const norm=s=>s.toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s\u200c_-]+/g,'');
const intents=[
  [['api','رابطبرنامه','دیتابیس','database'],['programmer','laptop','api','server','database','arrow','packet','point','workstation','tech']],
  [['یلدا','yalda','مزه‌دونه','mazeduneh'],['gift','pistachio','studio','present']],
  [['کاشی','بازسازی','renovation'],['tile','tape','presenter','present']]
];
export function rank(items,q){
  const needle=norm(q);
  const wants=intents.filter(([words])=>words.some(w=>needle.includes(norm(w)))).flatMap(entry=>entry[1]);
  return items.map(a=>{
    const hit=norm(a.id+' '+a.title).includes(needle);
    return [a,hit?100:wants.includes(a.id)?60-wants.indexOf(a.id):0];
  }).filter(([,n])=>n).sort((a,b)=>b[1]-a[1]).map(([a])=>a);
}
const rows=[];
for(const [k,list] of [cast,props,sets,motions].entries())for(const id of list){
  const file=k===3?'motion-'+id:id;
  rows.push({id,title:names[rows.length],kind:kinds[k],file,animated:k===3});
}
if(process.argv[2]){
  process.chdir(process.argv[2]);
  const hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
  for(const a of rows){
    a.glb=a.file+'.glb';a.preview=a.file+(a.animated?'.mp4':'.png');
    a.sha256=hash(a.glb);a.previewHash=hash(a.preview);
  }
  if(!['programmer','laptop','server','database','arrow','packet','api'].every(id=>
    rank(rows,'برنامه‌نویس از طریق API به دیتابیس وصل می‌شود').some(a=>a.id===id)))throw Error('brief');
  const inventory={version:1,source:'scripts/creative/scene.mjs',author:'Cutora',
    license:{id:'Cutora-original-01',attribution:false,commercialVideo:'Cutora owner',rawRedistribution:false},
    audio:{model:'fa_IR-amir-medium',dataset:'CC0 per local MODEL_CARD',use:'local test only',redistribute:false},
    rows};
  fs.writeFileSync('inventory.json',JSON.stringify(inventory,null,2));
  fs.writeFileSync('index.html',`<!doctype html><html dir="rtl" lang="fa"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>کاتورا · کتابخانهٔ حرکت</title>
<style>
*{box-sizing:border-box}body{background:#121022;color:#faf7ff;font:16px/1.9 Tahoma,sans-serif;max-width:1180px;margin:auto;padding:28px}
header{display:flex;align-items:center;gap:32px;flex-wrap:wrap;background:#251f3d;border-radius:26px;padding:24px}header video{width:205px;border-radius:16px}h1{font-size:clamp(23px,4vw,36px);margin:0}p{color:#d2c8e3}a{color:#88efce;text-decoration:none}
nav{display:flex;flex-wrap:wrap;gap:10px;margin:26px 0;align-items:center}input,select,button{padding:10px 15px;border:1px solid #62557b;background:#28213e;border-radius:12px;color:white;font:inherit}
input{flex:1;min-width:190px}button{cursor:pointer}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(188px,1fr));gap:16px}
article{border-radius:18px;background:#251f3d;overflow:hidden;padding-bottom:14px}article img,article video{width:100%;aspect-ratio:1;display:block}article div{padding:12px 14px 0}article a{float:left;font-size:13px}small{color:#b4a1d6}
</style><header><video controls playsinline preload="metadata" src="final.mp4"></video>
<section><small>CUTORA  /  01</small><h1>کتابخانهٔ حرکت و صحنه</h1><p>از برنامه‌نویس تا پایگاه داده · ۱۵ ثانیه</p><a href="demo.glb">صحنهٔ متحرک سه‌بعدی</a>　<a href="final.mp4">تماشای ویدئو</a><br><a href="yalda.mp4">یلدای مزه‌دونه · طرح مفهومی</a>　<a href="renovation.mp4">بازسازی · شبیه‌سازی</a></section></header>
<nav><input id="q" type="search" aria-label="جست‌وجو" placeholder="داستان یا نام المان را بنویس…"><select aria-label="نوع دارایی" id="cat"><option value="">همه</option>${kinds.map(k=>'<option>'+k+'</option>').join('')}</select><button id="sample">مثال API</button><button id="reset">پاک کردن</button><span id="count"></span></nav><main></main>
<script>const rows=${JSON.stringify(rows)},intents=${JSON.stringify(intents)},norm=${norm};${rank}
const q=document.querySelector('#q'),cat=document.querySelector('#cat');
function draw(){const hits=rank(rows,q.value).filter(a=>!cat.value||a.kind===cat.value);
document.querySelector('#count').textContent=hits.length.toLocaleString('fa');
document.querySelector('main').innerHTML=hits.map(a=>'<article>'+(a.animated?'<video muted playsinline loop controls preload="metadata" src="'+a.preview+'"></video>':'<img loading="lazy" alt="'+a.title+'" src="'+a.preview+'">')+'<div><a download href="'+a.glb+'">GLB ↓</a>'+a.title+'<br><small>'+a.kind+' · '+a.id+'</small></div></article>').join('')||'موردی پیدا نشد'}
q.oninput=cat.onchange=draw;document.querySelector('#sample').onclick=()=>{cat.value='';q.value='برنامه‌نویس از طریق API به دیتابیس وصل می‌شود';draw()};document.querySelector('#reset').onclick=()=>{q.value=cat.value='';draw()};draw()</script></html>`);
}
