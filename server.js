const http=require('http'),fs=require('fs'),crypto=require('crypto'),path=require('path'),modes=require('./modes'),cfg=require('./config');
const rooms=new Map(),random=a=>a[Math.floor(Math.random()*a.length)],shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const isMini=kind=>cfg.specials.includes(kind);
const living=r=>r.players.filter(p=>!p.left&&p.hp>0);
const inRoom=r=>r.players.filter(p=>!p.left);
const participants=r=>isMini(r.kind)?inRoom(r):living(r);
function ctx(r){return {random,shuffle,phase(name,sec){r.phase=name;r.deadline=sec==null?0:Date.now()+sec*1000;r.serial++},finish(delta,result){let changes={},events=[];for(let p of inRoom(r)){let old=p.hp,raw=delta[p.id]||0;if(old<=0&&raw<0)raw=0;let next=Math.max(0,Math.min(cfg.maxHp,old+raw));if(old<=0&&next>0)p.revivesUsed=(p.revivesUsed||0)+1;p.hp=next;changes[p.name]=next-old;let status=next>old?'heal':next<old?'damage':'safe';if(old<=0&&next>0)status='revive';if(old>0&&next<=0)status='eliminated';events.push({name:p.name,before:old,after:next,diff:next-old,status,ghostBefore:old<=0,ghostAfter:next<=0,revivesUsed:p.revivesUsed||0})}r.result={...result,changes,events};this.phase('result',cfg.resultSeconds)}}}
function beginMode(r){r.ready=null;modes[r.kind].start(r,ctx(r))}
function next(r){
  if(r.round&&(living(r).length<=1||r.round>=cfg.maxRounds)){r.phase='end';r.deadline=0;r.serial++;return}
  r.round++;
  let special=r.selected==='mixed'&&r.round%4===0;
  r.result=null;
  if(special){
    if(!r.bag.length)r.bag=shuffle(cfg.specials);
    let i=r.bag.findIndex(k=>k!=='undercover'||inRoom(r).length>=3);
    if(i<0){r.bag=shuffle(cfg.specials);i=r.bag.findIndex(k=>k!=='undercover'||inRoom(r).length>=3)}
    r.kind=r.bag.splice(i,1)[0];
    r.m=null;r.ready=new Set();r.phase='intro';r.deadline=0;r.serial++;return
  }
  let bonus=!r.lastBonus&&Math.random()<cfg.bonusChance;
  r.lastBonus=bonus;
  r.kind=bonus?random(['minority','owner']):'normal';
  beginMode(r)
}
function tick(r){if(r.deadline&&Date.now()>=r.deadline){if(r.phase==='result')next(r);else modes[r.kind].timeout(r,ctx(r))}}
function state(r,p){
  let canView=!['lobby','result','end','intro'].includes(r.phase)&&(p.hp>0||isMini(r.kind));
  return {
    effects:(r.effects||[]).filter(e=>Date.now()-e.at<2500),
    code:r.code,host:r.host===p.id,me:p.name,alive:p.hp>0,revivesLeft:cfg.maxRevives-(p.revivesUsed||0),
    players:r.players.map(x=>({name:x.name,hp:x.hp,left:!!x.left,revivesLeft:cfg.maxRevives-(x.revivesUsed||0),avatar:x.avatarKey?`/avatar/${r.code}/${x.avatarKey}`:null})),
    phase:r.phase,round:r.round,kind:r.kind,selected:r.selected,serial:r.serial,deadline:r.deadline,serverNow:Date.now(),result:r.phase==='result'?r.result:null,
    ready:r.phase==='intro'?participants(r).map(x=>({name:x.name,ready:r.ready.has(x.id)})):null,
    ... (canView?modes[r.kind].view(r,p):{})
  }
}
function reset(r){Object.assign(r,{round:0,phase:'lobby',deadline:0,kind:null,used:new Set(),bag:[],result:null,m:null,ready:null,lastBonus:false});r.serial++;r.players=r.players.filter(p=>!p.left);r.players.forEach(p=>{p.hp=cfg.maxHp;p.revivesUsed=0})}
const assets={'/':'index.html','/public/app.js':'public/app.js','/public/avatar.js':'public/avatar.js','/public/table.js':'public/table.js','/public/modes.js':'public/modes.js','/public/style.css':'public/style.css'};
http.createServer(async(req,res)=>{const send=(status,obj)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj))};try{let u=new URL(req.url,'http://localhost');if(u.pathname.startsWith('/avatar/')){let [, ,code,key]=u.pathname.split('/'),a=rooms.get(code)?.players.find(x=>x.avatarKey===key);if(!a?.avatar)return send(404,{error:'Not found'});res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'});return res.end(Buffer.from(a.avatar.split(',')[1],'base64'))}if(assets[u.pathname]){let f=assets[u.pathname];res.writeHead(200,{'Content-Type':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.js')?'application/javascript; charset=utf-8':'text/html; charset=utf-8','Cache-Control':'no-store'});return res.end(fs.readFileSync(path.join(__dirname,f)))}if(u.pathname!='/api'||req.method!=='POST')return send(404,{error:'Not found'});let raw='';for await(const c of req){raw+=c;if(raw.length>1800000)throw Error('请求过大')}let b=JSON.parse(raw||'{}'),r=rooms.get(String(b.code||'').toUpperCase());if(['create','join'].includes(b.action)){let name=String(b.name||'').trim();if(!name||name.length>20)throw Error('请输入1–20字 ID');if(b.action==='create'){let code;do{code=crypto.randomBytes(3).toString('hex').toUpperCase()}while(rooms.has(code));r={code,players:[],serial:0,selected:b.mode==='normal'?'normal':'mixed'};reset(r);rooms.set(code,r)}if(!r||r.phase!=='lobby'||r.players.length>=8||r.players.some(p=>p.name.toLowerCase()===name.toLowerCase()))throw Error('无法加入：房间不存在、已开始、已满或 ID 重复');let avatar=String(b.avatar||'');if(avatar&&(!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(avatar)||avatar.length>250000))throw Error('角色图片格式错误或过大');let p={avatar,avatarKey:avatar?crypto.randomBytes(12).toString('hex'):null,id:crypto.randomBytes(18).toString('hex'),name,hp:cfg.maxHp,revivesUsed:0};r.players.push(p);r.active=()=>living(r);r.updated=Date.now();r.host??=p.id;return send(200,{id:p.id,code:r.code,state:state(r,p)})}let p=r?.players.find(p=>p.id===b.id);if(!p||p.left)throw Error('房间或身份无效');if(b.action==='leave'){p.left=true;p.hp=0;if(r.phase==='lobby'||r.phase==='end')r.players=r.players.filter(x=>x!==p);let remain=r.players.filter(x=>!x.left);if(!remain.length)rooms.delete(r.code);else{if(r.host===p.id)r.host=remain[0].id;if(r.phase==='intro'){if(living(r).length<=1){r.phase='end';r.deadline=0}else if(participants(r).every(x=>r.ready.has(x.id)))beginMode(r)}else if(!['lobby','result','end'].includes(r.phase)){ctx(r).finish({}, {headline:'玩家退出，本轮取消'})}r.serial++;r.updated=Date.now()}return send(200,{ok:true})}tick(r);if(b.action==='throw'){let target=r.players.find(x=>!x.left&&x.name===b.target&&x!==p);if(!target||!['egg','flower','tomato','slipper','poop','ice','bomb'].includes(b.item))throw Error('无效道具或目标');let now=Date.now();if(now-(p.lastThrow||0)<850)throw Error('道具冷却中');p.lastThrow=now;r.effects=(r.effects||[]).filter(e=>now-e.at<2500).slice(-31);r.effects.push({id:crypto.randomBytes(8).toString('hex'),from:p.name,target:target.name,item:b.item,at:now})}else if(b.action==='start'||b.action==='next'||b.action==='restart'){if(p.id!==r.host)throw Error('仅房主可操作');if(b.action==='start'&&r.phase==='lobby'&&r.players.length>=2)next(r);else if(b.action==='next'&&r.phase==='result'&&b.serial===r.serial)next(r);else if(b.action==='restart'&&r.phase==='end')reset(r);else throw Error('当前不能操作')}else if(b.action==='ready'){if(r.phase!=='intro'||b.serial!==r.serial)throw Error('当前不能准备');if(!participants(r).some(x=>x.id===p.id))throw Error('当前不需要准备');r.ready.add(p.id);if(participants(r).every(x=>r.ready.has(x.id)))beginMode(r)}else if(b.action!=='state'){let playable=(p.hp>0)||isMini(r.kind);if(r.phase==='intro'||!playable||b.serial!==r.serial||['lobby','result','end'].includes(r.phase))throw Error('当前阶段不能操作');modes[r.kind].action(r,p,b,ctx(r))}r.updated=Date.now();send(200,b.action==='strokeBatch'?{ok:true}:{state:state(r,p)})}catch(e){send(400,{error:e.message})}}).listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('SYNC 1.1.8 ready'));
setInterval(()=>{for(let [k,r] of rooms){if(Date.now()-r.updated>86400000)rooms.delete(k);else try{tick(r)}catch(e){console.error(e);r.phase='end';r.deadline=0;r.serial++}}},100).unref();
