const {app,shell}=require('electron');
const fs=require('node:fs/promises');const os=require('node:os');const path=require('node:path');
const {FolderStudio,CatalogWorkerClient,prepareLibrary}=require('../.vite/test-worker/studio-native-api.cjs');
app.whenReady().then(async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'cutora-native-trash-'));
 let catalog;
 try {
  const store=path.join(root,'store');await fs.mkdir(store);const prepared=await prepareLibrary(store);
  catalog=new CatalogWorkerClient(path.resolve('.vite/test-worker/catalog-worker.cjs'),path.join(store,'catalog','cutora.sqlite'),prepared.marker.libraryId);
  const source=path.join(root,'source');await fs.mkdir(source);await fs.writeFile(path.join(source,'disposable.mp4'),'Cutora synthetic trash fixture');await fs.writeFile(path.join(source,'keep.txt'),'keep');
  const studio=new FolderStudio(catalog,()=>null,()=>{});const folder=await studio.create('Synthetic','mint',source);await studio.scan(folder.id);await studio.waitUntilIdle();
  const item=(await studio.list({folderId:folder.id,search:'',offset:0,limit:10})).items[0];
  const deleted=await studio.trash(folder.id,item.assetId,async()=>true,file=>shell.trashItem(file));
  if(!deleted || (await studio.list({folderId:folder.id,search:'',offset:0,limit:10})).total!==0)throw new Error('Trash catalog did not reconcile');
  if(await fs.readFile(path.join(source,'keep.txt'),'utf8')!=='keep')throw new Error('Unselected file changed');
  console.log(JSON.stringify({status:'pass',runtime:process.versions.electron,nativeRecycleBin:true,catalogReconciled:true,unselectedPreserved:true}));
 }finally{if(catalog)await catalog.close();const resolved=await fs.realpath(root);if(path.dirname(resolved).toLowerCase()!==(await fs.realpath(os.tmpdir())).toLowerCase()||!path.basename(resolved).startsWith('cutora-native-trash-'))throw new Error('Fixture cleanup boundary');await fs.rm(resolved,{recursive:true,force:true});}
}).then(()=>app.quit()).catch(e=>{console.error(e);app.exit(1)});
