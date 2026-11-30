module.exports={
start(r,c){r.m={clicks:{}};c.phase('push',12)},
action(r,p,b,c){if(b.action!=='push'||r.phase!=='push'||Object.hasOwn(r.m.clicks,p.id))throw Error('已经行动');r.m.clicks[p.id]=Date.now();if(Object.keys(r.m.clicks).length===r.players.filter(x=>!x.left).length)this.timeout(r,c)},
timeout(r,c){let a=r.players.filter(x=>!x.left),v=r.m.clicks,last=Math.max(...Object.values(v),0),d={},answers=[];for(let p of a){let t=v[p.id],collision=t!==undefined&&a.some(x=>x.id!==p.id&&v[x.id]!==undefined&&Math.abs(v[x.id]-t)<=300),bad=t===undefined||collision||(Object.keys(v).length===a.length&&t===last);if(!bad&&!(p.hp===0&&(p.revivesUsed||0)>=2))d[p.id]=1;else if(bad&&p.hp>0)d[p.id]=-1;answers.push({name:p.name,text:collision?'撞车':bad?'最后 / 未按':'安全通过'})}c.finish(d,{headline:'眼神游戏结束',answers})},
view(r,p){return {count:Object.keys(r.m.clicks).length,done:Object.hasOwn(r.m.clicks,p.id)}}
};
