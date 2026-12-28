import type {FolderMedia} from './studio';

function words(text:string) {
  return text.normalize('NFKC').toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک')
    .replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)%16))
    .match(/[\p{L}]+|[0-9]+(?:[.٫][0-9]+)?/gu)?.map(w=>w.replace('٫','.')) ?? [];
}

// Match one field at a time. Never combine unrelated tags into a claim.
export function shotCandidates(files:Pick<FolderMedia,'labels'|'fileName'>[], request:string) {
  const tokens=words(request);
  if(!tokens.length)return [];
  return files.flatMap((file,index)=>{
    const fields=[...file.labels.map(l=>l.name),file.fileName.replace(/\.[^.]+$/,'')];
    const hit=fields.findIndex(field=>{
      const terms=new Set(words(field));
      return tokens.every(token=>terms.has(token));
    });
    return hit<0?[]:[{index,file:file.fileName,tag:hit<file.labels.length?fields[hit]:null}];
  });
}

// These are advisory metadata matches, not proof of what actually happened.
export function coverageSuggestions(files:Pick<FolderMedia,'labels'|'fileName'>[],requests:string[]) {
  return requests.map(request => ({request, matches:shotCandidates(files,request)}));
}
