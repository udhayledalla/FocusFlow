/* Bounded derived-data caches. No user records or DOM nodes are retained here. */
FF.performance={indexBuilds:0,cacheHits:0,cacheMisses:0};
FF.memo=(function(){const groups=new Map();return (name,key,stamp,create,limit=32)=>{let group=groups.get(name);if(!group||group.stamp.length!==stamp.length||stamp.some((v,i)=>v!==group.stamp[i])){group={stamp:[...stamp],values:new Map()};groups.set(name,group)}if(group.values.has(key)){FF.performance.cacheHits++;return group.values.get(key)}FF.performance.cacheMisses++;const value=create();group.values.set(key,value);while(group.values.size>limit)group.values.delete(group.values.keys().next().value);return value}})();
FF.index=()=>FF.memo('index','current',[v5Tasks,v5FocusLog,FF.revisions?.tasks,FF.revisions?.focus],()=>{
 FF.performance.indexBuilds++;const tasksByDate=new Map(),tasksById=new Map(),focusByDate=new Map(),focusMinutes=new Map(),deadlinesByDate=new Map();
 for(const task of v5Tasks){tasksById.set(task.id,task);if(task.date){if(!tasksByDate.has(task.date))tasksByDate.set(task.date,[]);tasksByDate.get(task.date).push(task)}if(task.academicKind==='assignment'&&task.dueDate){if(!deadlinesByDate.has(task.dueDate))deadlinesByDate.set(task.dueDate,[]);deadlinesByDate.get(task.dueDate).push(task)}}
 for(const log of v5FocusLog){if(!focusByDate.has(log.date))focusByDate.set(log.date,[]);focusByDate.get(log.date).push(log);focusMinutes.set(log.date,(focusMinutes.get(log.date)||0)+log.minutes)}
 return {tasksByDate,tasksById,focusByDate,focusMinutes,deadlinesByDate};
},1);
FF.tasksOn=day=>FF.index().tasksByDate.get(day)||[];
FF.focusOn=day=>FF.index().focusByDate.get(day)||[];
FF.taskLimit=100;FF.habitLimit=50;FF.checklistLimit=50;FF.matrixLimit=50;FF.agendaLimit=100;FF.dashboardTaskLimit=20;

FF.recordMemo=(name,record,key,stamp,create)=>{const values=FF.memo(name,record,stamp,()=>new Map(),128);if(values.has(key))return values.get(key);const result=create();values.set(key,result);while(values.size>32)values.delete(values.keys().next().value);return result};

FF.localZone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone+'@'+new Date().getTimezoneOffset();
