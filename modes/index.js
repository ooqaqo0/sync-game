// Register a new mode here. Each mode owns start/action/view/done.
const modes=[require('./choice'),require('./story')];
module.exports=Object.fromEntries(modes.map(m=>[m.id,m]));
