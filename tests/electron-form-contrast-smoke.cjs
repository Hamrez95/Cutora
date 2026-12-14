const {app,BrowserWindow}=require('electron');
const fs=require('node:fs');const path=require('node:path');
app.whenReady().then(async()=>{
 const win=new BrowserWindow({show:false,webPreferences:{sandbox:true}});
 try{
  const css=['styles.css','themes.css','studio/studio.css','studio/dark-theme.css'].map(p=>fs.readFileSync(path.resolve('src/renderer',p),'utf8')).join('\n');
  await win.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(`<style>${css}</style><div class="studio"><dialog class="s-modal" open><div class="category-picker"><label class="category-search">Search<input value="کاشی" placeholder="Search categories"></label><form class="category-rename"><input value="نام تازه"></form><form class="category-create"><label>New category<input value="بازسازی"></label><label>Type<select><option>Topic</option></select></label></form></div><label>Filename<input value="نام فایل"></label></dialog></div>`));
  const results=await win.webContents.executeJavaScript(`(()=>{
    const rgb=s=>s.match(/[\\d.]+/g).slice(0,3).map(Number);
    const lum=c=>rgb(c).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
    const contrast=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
    return ['light','dark'].flatMap(theme=>{
      document.querySelector('.studio').dataset.theme=theme;
      return [...document.querySelectorAll('input,select')].map(field=>{
        const c=getComputedStyle(field),p=getComputedStyle(field,'::placeholder');
        return {theme,field:field.parentElement.className||field.parentElement.tagName,color:c.color,background:c.backgroundColor,caret:c.caretColor,textContrast:contrast(c.color,c.backgroundColor),placeholderContrast:field.placeholder?contrast(p.color,c.backgroundColor):null};
      });
    });
  })()`);
  const failures=results.filter(r=>r.textContrast<4.5||(r.placeholderContrast!==null&&r.placeholderContrast<4.5));
  console.log(JSON.stringify({status:failures.length?'fail':'pass',runtime:process.versions.electron,results}));
  if(failures.length) throw new Error('Form text contrast is below 4.5:1');
 }finally{win.destroy()}
}).then(()=>app.quit()).catch(e=>{console.error(e.message);app.exit(1)});
