const {app,BrowserWindow,Tray,Menu,ipcMain,dialog,screen,globalShortcut}=require('electron');
const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),crypto=require('crypto');
let items=[],wins=new Map(),manager,tray,hidden=false,through=false,timer,dir,file;
const EXT=['.png','.jpg','.jpeg','.gif','.webp'];
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
function write(){clearTimeout(timer);fs.writeFileSync(file+'.tmp',JSON.stringify(items));fs.renameSync(file+'.tmp',file)}
function save(){clearTimeout(timer);timer=setTimeout(write,300)}
function load(){
  if(!fs.existsSync(file))return;
  try{items=JSON.parse(fs.readFileSync(file,'utf8')).filter(i=>i&&i.id)}
  catch{fs.copyFileSync(file,file+'.bad')}
}
// x,y are the object's centre, so resizing and rotating keep it in place
function bounds(i){
  let w,h;
  if(i.type==='snowman'){w=Math.max(i.size,150);h=Math.round(i.size*1.2)+80}
  else{const a=i.rot*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a)),ih=i.size*i.ratio;
    w=Math.max(40,Math.ceil(i.size*c+ih*s));h=Math.max(40,Math.ceil(i.size*s+ih*c))}
  return{x:Math.round(i.x-w/2),y:Math.round(i.y-h/2),width:w,height:h};
}
function onScreen(i){
  if(screen.getAllDisplays().some(({bounds:b})=>i.x>=b.x&&i.x<b.x+b.width&&i.y>=b.y&&i.y<b.y+b.height))return;
  const a=screen.getPrimaryDisplay().workArea;i.x=a.x+a.width/2;i.y=a.y+a.height/2;
}
const prefs={preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true};
const view=i=>({...i,url:i.name?pathToFileURL(path.join(dir,i.name)).href:null});
function spawn(i){
  onScreen(i);
  const w=new BrowserWindow({...bounds(i),transparent:true,frame:false,thickFrame:false,resizable:false,hasShadow:false,
    skipTaskbar:true,maximizable:false,fullscreenable:false,focusable:false,show:false,webPreferences:prefs});
  w.setAlwaysOnTop(true,'screen-saver');w.setIgnoreMouseEvents(through);
  w.loadFile(i.type==='snowman'?'snowman.html':'image.html');
  w.once('ready-to-show',()=>{if(!hidden)w.showInactive()});
  wins.set(i.id,w);
}
function refresh(){
  if(manager&&!manager.isDestroyed())manager.webContents.send('state',{items:items.map(view),hidden,through});
  if(tray)tray.setContextMenu(Menu.buildFromTemplate([
    {label:'Open manager',click:openManager},{label:'Add picture…',click:addImage},{label:'Add snowman',click:()=>add({type:'snowman',size:120})},{type:'separator'},
    {label:hidden?'Show all':'Hide all',accelerator:'Ctrl+Alt+H',click:toggleHide},
    {label:'Click-through',type:'checkbox',checked:through,accelerator:'Ctrl+Alt+B',click:toggleThrough},
    {type:'separator'},{label:'Quit',click:()=>app.quit()}]));
}
function add(o){
  const a=screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea,n=items.length%8*24;
  const i={id:crypto.randomUUID(),x:a.x+a.width/2+n,y:a.y+a.height/2+n,rot:0,ratio:1,...o};
  items.push(i);spawn(i);save();refresh();
}
async function addImage(){
  const r=await dialog.showOpenDialog({properties:['openFile','multiSelections'],filters:[{name:'Images',extensions:EXT.map(e=>e.slice(1))}]});
  for(const p of r.filePaths){
    try{
      const ext=path.extname(p).toLowerCase(),s=fs.statSync(p);
      if(!EXT.includes(ext)||!s.isFile()||s.size>25e6)throw Error('Use a PNG, JPG, GIF or WebP under 25 MB.');
      const name=crypto.randomUUID()+ext;fs.copyFileSync(p,path.join(dir,name));
      add({type:'image',name,label:path.basename(p),size:160});
    }catch(e){dialog.showErrorBox('Picture not added',e.message)}
  }
}
function remove(id){
  const i=items.find(x=>x.id===id);if(!i)return;
  wins.get(id)?.destroy();wins.delete(id);items=items.filter(x=>x!==i);
  if(i.name)fs.rmSync(path.join(dir,path.basename(i.name)),{force:true});
  save();refresh();
}
function change(i,p){
  if(Number.isFinite(p.size))i.size=Math.round(clamp(p.size,16,1200));
  if(Number.isFinite(p.rot))i.rot=(p.rot%360+360)%360;
  const w=wins.get(i.id);w.setBounds(bounds(i));w.webContents.send('item',view(i));save();refresh();
}
function toggleHide(){hidden=!hidden;wins.forEach(w=>hidden?w.hide():w.showInactive());refresh()}
function toggleThrough(){through=!through;wins.forEach(w=>w.setIgnoreMouseEvents(through));refresh()}
function openManager(){
  if(manager&&!manager.isDestroyed()){manager.show();return manager.focus()}
  manager=new BrowserWindow({width:380,height:520,title:'Desktop Buddies',autoHideMenuBar:true,icon:path.join(__dirname,'icon.png'),webPreferences:prefs});
  manager.loadFile('manager.html');
}
const own=e=>items.find(i=>wins.get(i.id)?.webContents===e.sender);
const drags=new Map();
ipcMain.handle('get',e=>{const i=own(e);return i?view(i):{items:items.map(view),hidden,through}});
ipcMain.on('drag',(e,phase)=>{
  const i=own(e);if(!i)return;const c=screen.getCursorScreenPoint();
  if(phase==='start')return drags.set(i.id,{dx:i.x-c.x,dy:i.y-c.y});
  const d=drags.get(i.id);if(!d)return;
  i.x=c.x+d.dx;i.y=c.y+d.dy;wins.get(i.id).setBounds(bounds(i));
  if(phase==='end'){drags.delete(i.id);save()}
});
ipcMain.on('nudge',(e,p)=>{const i=own(e);if(i)change(i,{size:i.size*(p.scale||1),rot:i.rot+(p.turn||0)})});
ipcMain.on('ratio',(e,r)=>{const i=own(e);if(i&&r>0&&Number.isFinite(r)&&r!==i.ratio){i.ratio=r;change(i,{})}});
ipcMain.on('menu',e=>{const i=own(e);if(!i)return;const w=wins.get(i.id);
  Menu.buildFromTemplate([
    ...(i.type==='snowman'?['wave','shy','sleepy'].map(m=>({label:{wave:'Say hi',shy:'Compliment',sleepy:'Nap time'}[m],click:()=>w.webContents.send('mood',m)})):
      [{label:'Rotate 15°',click:()=>change(i,{rot:i.rot+15})},{label:'Reset rotation',click:()=>change(i,{rot:0})}]),
    {label:'Bigger',click:()=>change(i,{size:i.size*1.25})},{label:'Smaller',click:()=>change(i,{size:i.size*.8})},
    {type:'separator'},{label:'Open manager',click:openManager},{label:'Remove',click:()=>remove(i.id)}]).popup({window:w});
});
ipcMain.on('manage',(e,a,id,v)=>{
  if(e.sender!==manager?.webContents)return;
  const i=items.find(x=>x.id===id);
  if(a==='image')addImage();else if(a==='snowman')add({type:'snowman',size:120});
  else if(a==='hide')toggleHide();else if(a==='through')toggleThrough();
  else if(a==='remove')remove(id);else if(a==='size'&&i)change(i,{size:v});
});
if(!app.requestSingleInstanceLock())app.quit();
else app.whenReady().then(()=>{
  dir=path.join(app.getPath('userData'),'images');fs.mkdirSync(dir,{recursive:true});
  file=path.join(app.getPath('userData'),'buddies.json');
  const first=!fs.existsSync(file);load();items.forEach(spawn);
  tray=new Tray(path.join(__dirname,'icon.png'));tray.setToolTip('Desktop Buddies');tray.on('click',openManager);
  globalShortcut.register('Control+Alt+H',toggleHide);globalShortcut.register('Control+Alt+B',toggleThrough);
  if(first)add({type:'snowman',size:120});
  refresh();openManager();
  app.on('second-instance',openManager);
});
app.on('window-all-closed',()=>{});
app.on('before-quit',()=>{if(file)write()});
