const app=document.querySelector('#app'),error=document.querySelector('#error');
let draftName="",draftRoom="",draftMode="normal";
let editing=false,overview=false,leaving=false,epoch=0;
let code=new URLSearchParams(location.search).get('room')||'',id=sessionStorage.getItem('sync:'+code)||'',s=null,key='',offset=0,busy=false;
const labels={normal:'普通默契',minority:'小众哥',owner:'主人关',story:'胡说八道',art:'灵魂画师',sound:'声音表演',draw:'你画我猜',undercover:'谁是卧底',nunchi:'眼神游戏'};
const specialKinds=['story','art','sound','draw','undercover','nunchi'];
let modeRoot=null;
function add(tag,txt,cls='',root=modeRoot||app){let e=document.createElement(tag);if(txt!=null)e.textContent=txt;e.className=cls;root.append(e);return e}
function button(txt,fn,cls='',root=modeRoot||app){let e=add('button',txt,cls,root);e.onclick=fn;return e}
async function api(action,extra={}){let r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,code,id,serial:s?.serial,...extra})});let d=await r.json();if(!r.ok)throw Error(d.error);return d}
async function act(action,extra={}){try{let generation=epoch;let d=await api(action,['create','join'].includes(action)?{...extra,avatar:avatarData}:extra);if(generation!==epoch)return;if(d.id){id=d.id;code=d.code;sessionStorage.setItem('sync:'+code,id);history.replaceState(null,'','?room='+code)}update(d.state);error.textContent=''}catch(e){error.textContent=e.message}}
function update(n){if(s&&(n.serial<s.serial||(n.serial===s.serial&&n.serverNow<s.serverNow)))return;offset=n.serverNow-Date.now();s=n;let k=[s.serial,s.phase,s.done,s.current?.name,s.ready?.map(p=>p.name+':'+p.ready).join(','),s.players.map(p=>p.name+':'+p.hp+':'+p.left+':'+p.revivesLeft).join(',')].join('|');if(k!==key){key=k;render()}else refreshMode();syncEffects();clock()}
function clock(){let e=document.querySelector('#timer');if(e&&s)e.textContent=s.deadline?Math.max(0,Math.ceil((s.deadline-Date.now()-offset)/1000)):'—'}
function copy(t){navigator.clipboard?.writeText(t).catch(()=>prompt('复制',t));if(!navigator.clipboard)prompt('复制',t)}
async function leaveRoom(preserve=false){if(leaving||!confirm('确定退出游戏？'))return;leaving=true;try{await api('leave');epoch++;sessionStorage.removeItem('sync:'+code);id='';code='';s=null;key='';overview=false;if(!preserve){resetAvatar();draftName='';draftRoom='';}resetTable();history.replaceState(null,'',location.pathname);render();error.textContent=''}catch(e){error.textContent=e.message}finally{leaving=false}}
function isGhostPlayable(){return !s.alive&&specialKinds.includes(s.kind)&&!['intro','result','end','lobby'].includes(s.phase)}
function render(){
  modeRoot=null;cleanupMode();app.replaceChildren();
  if(!s){
    if(editing){avatarEditor(app,()=>{editing=false;render()},()=>{editing=false;render()});return}
    add('h1','默契生存战');add('p','每人3条命 · 小游戏中可复活','muted');
    let preview=add('div',null,'avatar-preview');
    if(avatarData){let im=add('img',null,'doll',preview);im.src=avatarData;im.alt='我的角色'}
    else{let cv=add('canvas',null,'doll',preview);cv.width=240;cv.height=280;baseDoll(cv.getContext('2d'))}
    button('手绘我的角色',()=>{draftName=name.value;draftRoom=room.value;draftMode=sel.value;editing=true;render()},'',preview);
    let name=add('input');name.placeholder='玩家 ID';name.value=draftName;
    let room=add('input');room.placeholder='房间码';room.value=draftRoom||code;
    let sel=add('select');for(let [v,t] of [['normal','普通版 · 纯默契'],['mixed','特别版 · 三题一小游戏']]){let o=add('option',t,'',sel);o.value=v}sel.value=draftMode;
    function saveDraft(){draftName=name.value;draftRoom=room.value;draftMode=sel.value}
    name.oninput=room.oninput=sel.onchange=saveDraft;
    button('创建房间',()=>{saveDraft();act('create',{name:draftName,mode:draftMode})},'primary');
    button('加入房间',()=>{saveDraft();code=room.value.trim().toUpperCase();act('join',{name:draftName})});
    return
  }
  let nav=add('nav',null,'game-nav');
  button(overview?'返回当前关卡':'上一页',()=>{if(s.phase==='lobby')return leaveRoom(true);if(questionCard?.isConnected){toggleQuestion();return}overview=!overview;render()},'',nav);
  button('退出游戏',()=>leaveRoom(false),'exit',nav);
  let bar=add('div',null,'roomcode');add('strong',s.code,'',bar);button('复制房间码',()=>copy(s.code),'',bar);

  if(s.phase==='lobby'){
    add('h1','等待玩家');add('p',s.selected==='normal'?'普通版':'特别版');button('复制邀请链接',()=>copy(location.origin+'/?room='+s.code));tableView(app);tableTools(app);if(s.host){let b=button('开始游戏',()=>act('start'),'primary');b.disabled=s.players.length<2}return
  }

  let arena=tableView(app);tableTools(app);
  if(overview){add('h2','房间总览');add('p','游戏仍在进行，倒计时不会暂停。','muted');button('返回当前关卡',()=>{overview=false;render()},'primary');return}
  if(s.phase==='end'){add('h1','GAME OVER','big');let max=Math.max(...s.players.filter(p=>!p.left).map(p=>p.hp));add('h2',max?'胜出：'+s.players.filter(p=>p.hp===max).map(p=>p.name).join(' / '):'全员淘汰');if(s.host)button('再来一局',()=>act('restart'),'primary');return}

  add('p',`ROUND ${s.round} / ${labels[s.kind]}`,'tag');if(!(s.kind==='undercover'&&['clue','suspect'].includes(s.phase)))add('div','—','timer').id='timer';
  if(s.phase==='result'){resultView();return}
  if(s.phase==='intro'){introView();return}
  if(!s.alive&&!isGhostPlayable()){add('h1','幽灵观战中');add('p',`你已淘汰。等待下一个小游戏复活机会（剩余 ${s.revivesLeft} 次）。`,'muted');return}

  let card=add('section',null,'question-card',arena);let toggle=button('− 缩小题目',()=>toggleQuestion(),'question-toggle',card);
  if(isGhostPlayable()) card.classList.add('ghost-play-card');
  modeRoot=card;try{renderMode()}finally{modeRoot=null}
  if(['minority','owner'].includes(s.kind)){card.classList.add('bonus-card');let badge=document.createElement('p');badge.className='bonus-label';badge.textContent='BONUS ROUND · 回血机会';card.insertBefore(badge,toggle.nextSibling)}
  if(isGhostPlayable()){let hint=document.createElement('p');hint.className='ghost-hint';hint.textContent=`👻 幽灵复活机会 · 赢得本小游戏即可复活（剩余 ${s.revivesLeft} 次）`;card.insertBefore(hint,toggle.nextSibling)}
  setupQuestion(card,toggle);clock()
}
const introRules={story:'秘密写下搞笑答案，逐个展示并评分。冠军与随机称号获奖者回血，其余存活玩家扣1血；幽灵获胜可直接复活。',art:'所有人秘密绘画，逐个展示并评分。冠军与随机称号获奖者回血，其余存活玩家扣1血；幽灵获胜可复活。',sound:'秘密录音最多5秒，逐个播放并评分。冠军与随机称号获奖者回血，其余存活玩家扣1血；幽灵获胜可复活。',draw:'画师从三个词中选一个绘画，其他人实时竞猜。猜中者回血，至少一人猜中时画师也回血；幽灵猜中可复活。',undercover:'一人的词不同。秘密描述自己的词，再投票找出卧底。平民找出卧底则平民回血，否则卧底回血；幽灵获胜也能复活。',nunchi:'每人按一次按钮，避免与别人同时按下。撞车、超时或最后按下的存活玩家扣1血，成功者回血；幽灵成功可复活。'};
function introView(){let panel=add('section',null,'intro-panel',app);add('small','SPECIAL ROUND','tag',panel);add('h1',labels[s.kind],'',panel);add('p',introRules[s.kind],'',panel);let rows=s.ready||[],count=rows.filter(p=>p.ready).length;add('h2',`准备进度 ${count} / ${rows.length}`,'',panel);let progress=add('progress',null,'',panel);progress.max=rows.length||1;progress.value=count;for(let p of rows){let row=add('div',null,'player',panel);add('span',p.name,'',row);add('span',p.ready?'✓ 已准备':'阅读中',p.ready?'good':'muted',row)}add('p',`还有 ${rows.length-count} 人未准备`,'muted',panel);let ready=rows.find(p=>p.name===s.me)?.ready;if(rows.some(p=>p.name===s.me)){let b=button(ready?'已准备 · 等待其他玩家':'跳过介绍 / 准备完毕',()=>act('ready'),'primary',panel);b.disabled=!!ready}else add('p','本关无需你准备','muted',panel)}
render();setInterval(clock,100);setInterval(async()=>{if(!id||busy||leaving)return;busy=true;let generation=epoch;try{let d=await api('state');if(generation===epoch&&!leaving)update(d.state)}catch(e){error.textContent=e.message;if(!s){id='';sessionStorage.removeItem('sync:'+code)}}finally{busy=false}},350);
