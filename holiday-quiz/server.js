const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const Q=require('./questions.json'),PUB=path.join(__dirname,'public'),TL=20,TM=40;
const TOTAL=Q.filter(q=>q.t!=='info').length,games={};
const MT={'.html':'text/html; charset=utf-8','.jpg':'image/jpeg','.txt':'text/plain'};
const srv=http.createServer((req,res)=>{let u=decodeURIComponent(req.url.split('?')[0]);if(u==='/')u='/index.html';
 const f=path.join(PUB,path.normalize(u));
 if(!f.startsWith(PUB)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':MT[path.extname(f)]||'application/octet-stream','Cache-Control':'public,max-age=3600'});fs.createReadStream(f).pipe(res)});
const wss=new WebSocketServer({server:srv,maxPayload:4096});
const send=(w,o)=>{if(w&&w.readyState===1)w.send(JSON.stringify(o))};
const hav=(a,b)=>{const r=Math.PI/180,h=Math.sin((b[1]-a[1])*r/2)**2+Math.cos(a[1]*r)*Math.cos(b[1]*r)*Math.sin((b[0]-a[0])*r/2)**2;return 12742*Math.asin(Math.sqrt(h))};
const plist=g=>[...g.players.values()],live=g=>plist(g).filter(p=>p.ws&&p.ws.readyState===1);
const board=g=>plist(g).sort((a,b)=>b.score-a.score).map(p=>({name:p.name,score:p.score,gain:p.gain}));
function cur(g,p){const m={...g.cur};
 if(m.dl)m.ms=Math.max(0,m.dl-Date.now());
 if(m.s==='lobby')m.names=plist(g).map(x=>x.name);
 if(p&&(m.s==='reveal'||m.s==='end'))m.me=p.me;
 if(p&&m.s==='q'&&p.ans)m.locked=true;return m}
function bcast(g,o){g.cur=o;send(g.host,cur(g,null));plist(g).forEach(p=>send(p.ws,cur(g,p)))}
function next(g){clearTimeout(g.tm);g.n++;g.snap=g.snap||{};g.snap[g.n]=Object.fromEntries(plist(g).map(p=>[p.name,p.score]));
 if(g.n>=Q.length){const b=board(g);plist(g).forEach(p=>p.me={score:p.score,rank:b.findIndex(x=>x.name===p.name)+1});return bcast(g,{s:'end',board:b.slice(0,10)})}
 const q=Q[g.n];if(q.t==='info')return bcast(g,{s:'info',text:q.q,img:q.i,e:q.e,bg:q.bg});
 const lim=q.t==='map'?TM:TL;g.q=q;g.lim=lim;g.dl=Date.now()+lim*1000;
 g.order=q.t==='mc'?q.o.map((_,i)=>i).sort(()=>Math.random()-.5):null;
 plist(g).forEach(p=>{p.ans=null;p.gain=0});
 bcast(g,{s:'q',type:q.t,text:q.q,img:q.i,e:q.e,bg:q.bg,x:q.x||1,blur:q.b,opts:g.order&&g.order.map(i=>q.o[i]),num:Q.slice(0,g.n+1).filter(x=>x.t!=='info').length,total:TOTAL,dl:g.dl,lim:lim*1000,answered:0,n:live(g).length});
 g.tm=setTimeout(()=>reveal(g),lim*1000+400)}
function reveal(g){if(g.cur.s!=='q')return;clearTimeout(g.tm);const q=g.q;
 plist(g).forEach(p=>{p.gain=p.ans?p.ans.pts:0;p.score+=p.gain});
 const b=board(g),counts=g.order&&g.order.map(()=>0);
 if(counts)plist(g).forEach(p=>{if(p.ans)counts[p.ans.v]++});
 plist(g).forEach(p=>{const a=p.ans;p.me={answered:!!a,ok:!!a&&a.ok,pts:p.gain,score:p.score,rank:b.findIndex(x=>x.name===p.name)+1,km:a&&a.km,pin:a&&q.t==='map'?a.v:null,v:a?a.v:null}});
 bcast(g,{s:'reveal',type:q.t,text:q.q,img:q.i,e:q.e,bg:q.bg,x:q.x||1,place:q.place,opts:g.order&&g.order.map(i=>q.o[i]),correct:g.order?g.order.indexOf(0):null,ll:q.ll||null,fact:q.f,pct:q.p,tag:q.tag,counts,board:b.slice(0,5),pins:q.t==='map'?plist(g).filter(p=>p.ans).map(p=>p.ans.v):null,last:g.n>=Q.length-1})}
function answer(g,p,v){if(g.cur.s!=='q'||p.ans)return;const q=g.q,f=Math.max(0,(g.dl-Date.now())/(g.lim*1000));
 if(q.t==='mc'){if(!Number.isInteger(v)||v<0||v>=g.order.length)return;const ok=g.order[v]===0;p.ans={v,ok,pts:ok?Math.round(500+500*f):0}}
 else{if(!Array.isArray(v)||v.length!==2||!v.every(Number.isFinite)||Math.abs(v[0])>180||Math.abs(v[1])>90)return;
  const km=Math.round(hav(v,q.ll)),sc=1500;p.ans={v,km,ok:km<50,pts:Math.round((q.x||1)*1000*Math.exp(-km/sc)*(.7+.3*f))}}
 g.cur.answered=plist(g).filter(x=>x.ans).length;send(g.host,{s:'prog',answered:g.cur.answered,n:live(g).length});send(p.ws,{s:'locked'});
 if(live(g).every(x=>x.ans))reveal(g)}
function back(g){const s=g.cur.s;if(s==='lobby')return;const t=s==='reveal'?g.n:g.n-1;if(t<0)return;const sn=(g.snap&&g.snap[t])||{};
 plist(g).forEach(p=>{p.score=sn[p.name]||0;p.gain=0;p.ans=null});g.n=t-1;next(g)}
wss.on('connection',ws=>{ws.alive=1;ws.on('pong',()=>ws.alive=1);
 ws.on('message',raw=>{let m;try{m=JSON.parse(raw)}catch{return}
  if(m.t==='host'){let g=games[m.pin];
   if(!g){let pin;do pin=String(100000+Math.floor(Math.random()*900000));while(games[pin]);g=games[pin]={pin,players:new Map(),n:-1,cur:{s:'lobby',pin},t:Date.now()}}
   g.host=ws;ws.g=g;ws.role='host';return send(ws,cur(g))}
  if(m.t==='join'){const g=games[String(m.pin).trim()],name=String(m.name||'').trim().slice(0,16);
   if(!g)return send(ws,{s:'err',msg:'Game not found. Check the PIN.'});if(!name)return send(ws,{s:'err',msg:'Enter a name.'});
   const k=name.toLowerCase();let p=g.players.get(k);
   if(p&&p.ws&&p.ws.readyState===1&&p.ws!==ws&&!m.re)return send(ws,{s:'err',msg:'That name is already taken.'});
   if(!p){p={name,score:0,gain:0,ans:null,me:null};g.players.set(k,p)}
   p.ws=ws;ws.g=g;ws.p=p;send(ws,cur(g,p));if(g.cur.s==='lobby')send(g.host,cur(g));return}
  const g=ws.g;if(!g)return;
  if(ws.role==='host'){
   if(m.t==='start'&&g.cur.s==='lobby'&&g.players.size)next(g);
   else if(m.t==='next'&&['info','reveal'].includes(g.cur.s))next(g);
   else if(m.t==='reveal')reveal(g);else if(m.t==='back')back(g)}
  else if(m.t==='ans'&&ws.p)answer(g,ws.p,m.v)});
 ws.on('close',()=>{const g=ws.g,p=ws.p;if(!g||!p||p.ws!==ws)return;p.ws=null;
  if(g.cur.s==='lobby'){g.players.delete(p.name.toLowerCase());send(g.host,cur(g))}
  else if(g.cur.s==='q'&&live(g).length&&live(g).every(x=>x.ans))reveal(g)})});
setInterval(()=>{wss.clients.forEach(c=>{if(!c.alive)return c.terminate();c.alive=0;c.ping()});
 for(const k in games)if(Date.now()-games[k].t>8*3600e3)delete games[k]},25000);
srv.listen(process.env.PORT||3000,()=>console.log('Quiz server on port '+(process.env.PORT||3000)));
