SYNC 1.2 — modular framework
启动：npm start（Node >=18，无外部依赖）；Render 的原部署配置不变。
上传所有文件和子目录到原 GitHub 仓库根目录。
server.js：房间、认证、HTTP、轮次切换；modes/index.js：注册模式；modes/choice.js：默契规则；modes/story.js：文字创作、逐个展示、互动、投票；data/*.json：题库；public/app.js：共享界面、房间、轮询；public/modes.js：模式界面；public/style.css：样式。
新增模式：实现 id,label,start(room) => boolean,action(room,playerId,request,fail),view(room,playerId),done(room,player)；在 modes/index.js 注册，并在 server.js 的 next 与 create 允许列表中加入；前端 modeViews 注册对应界面。view 不应泄漏尚未公开的提交或身份令牌。新状态在 start 初始化，跨回合状态在 create/restart 初始化。所有操作验证当前阶段与回合。
混合模式默认每4轮插入文字创作。文字模式不改变生命值；每局8道不重复文字题，耗尽后结束（混合模式也会在抽完时结束）。房主手动推进展示，无倒计时。投票暂允许投自己，平票共同获胜。报纸使用本地模板，不调用 AI。
未来录音、绘画、淘汰、Boss：尚未实现；可以在模式注册表上扩展。房间数据仍在内存，重启丢失；不提供公网服务或数据库。
