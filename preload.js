const {contextBridge,ipcRenderer:r}=require('electron');
contextBridge.exposeInMainWorld('buddy',{
  get:()=>r.invoke('get'),drag:p=>r.send('drag',p),nudge:p=>r.send('nudge',p),ratio:n=>r.send('ratio',n),menu:()=>r.send('menu'),progress:t=>r.send('progress',t),ended:()=>r.send('ended'),
  manage:(a,id,v)=>r.send('manage',a,id,v),
  on:(c,f)=>{if(['item','mood','state','cmd'].includes(c))r.on(c,(_,d)=>f(d))}
});
