SYNC 1.1 / 默契生存战
更新：150 道题目模板（60 人物选择、60 四选一、30 是非）。同局不重复模板，连续个人题避免重复目标。房间码可见并复制。最高相同答案比例>=50%回血1，最多5；否则扣1。双人及是非题不会扣血，这是规则的自然结果。
部署：将 index.html、server.js、package.json、README.txt 覆盖 GitHub 仓库根目录的同名文件。Render 使用原 Web Service，npm install / npm start，无新增依赖。自动部署开启时提交即触发更新。
本地：Node.js 18+，npm start，打开 http://localhost:3000。
限制：2–8人；房间存内存，重启或部署会清空；离线玩家可能阻塞投票；无计时或踢人。题库耗尽结束游戏。
