let habits = (()=>{try{const v=JSON.parse(FFStorage.getItem("focusflowHabits"));return Array.isArray(v)?v:null}catch{return null}})() || [];

let focusSessions =
    Number(FFStorage.getItem("focusSessions")) || 0;




/* DATE */

const dateElement = document.getElementById("date");

dateElement.textContent =
    new Date().toLocaleDateString("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric"
    });


/* HABITS */













/* MODAL */










/* TIMER */










/* SECURITY */

function escapeHtml(text) {

    const div = document.createElement("div");

    div.textContent = text;

    return div.innerHTML;
}


/* START */





/* FOCUSFLOW POMODORO */
let pomDuration = 25 * 60;
let pomRemaining = pomDuration;

let pomRunning = false;
let pomFocusedSeconds = Number(FFStorage.getItem("pomFocusedSeconds")) || 0;
let pomSessions = Number(FFStorage.getItem("pomSessions")) || 0;
let pomBreakDuration = Number(FFStorage.getItem("pomBreakDuration")) || 10 * 60;
let pomMode = "study";
let pomNoticeTimeout = null;
function updatePomodoroStats() {
    document.getElementById("pomodoroSessions").textContent = String(pomSessions);
    document.getElementById("pomodoroMinutes").textContent = String(Math.floor(pomFocusedSeconds / 60));
}

function showPomodoroNotice(message) {
    const notice = document.getElementById("pomodoroNotice");
    if (!notice) return;
    notice.textContent = message;
    notice.style.display = "block";
    if (pomNoticeTimeout) clearTimeout(pomNoticeTimeout);
    pomNoticeTimeout = setTimeout(function () {
        notice.style.display = "none";
    }, 5000);
}

function updatePomodoroDisplay() {
    const time = document.getElementById("pomodoroTime");
    const status = document.getElementById("pomodoroStatus");
    const ring = document.getElementById("pomodoroRing");
    if (!time) return;

    const minutes = Math.floor(pomRemaining / 60);
    const seconds = pomRemaining % 60;
    time.textContent = String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");

    if (status) {
        status.textContent = pomRunning
            ? (pomMode === "study" ? "You're in the zone. Keep going!" : "Take a breath. You've earned it.")
            : (pomRemaining === 0 ? "Session complete" : pomRemaining < pomDuration ? "Paused · time remaining" : "Ready when you are");
    }

    if (ring) {
        const progress = pomDuration > 0 ? (pomDuration - pomRemaining) / pomDuration * 100 : 0;
        ring.style.setProperty("--progress", progress + "%");
    }

    updateTimerDisplay();FF.timerUI?.sync();ffDashboardTimerLabel();FF.renderTimerContext?.();
    const startButton = document.getElementById("pomodoroStartBtn");
    if (startButton) {
        const next = pomRunning ? "Pause timer" : pomRemaining === 0 ? "Start next session" : pomRemaining < pomDuration ? "Resume timer" : "Start timer";
        if (startButton.textContent !== next) startButton.textContent = next;
        ring.dataset.running = String(pomRunning);
    }
}









function renderPomodoroPresets(){const container=document.getElementById('pomodoroPresets');if(!container)return;const key=document.activeElement?.dataset.ffFocusKey;container.replaceChildren();for(const minutes of FF.pomPresets[pomMode]){const b=ffButton(minutes+' min',()=>setPomodoroPreset(minutes));b.className='pom-preset'+(minutes===Math.round(pomDuration/60)?' active':'');b.dataset.ffFocusKey='preset:'+pomMode+':'+minutes;b.setAttribute('aria-pressed',String(minutes===Math.round(pomDuration/60)));container.append(b)}const custom=ffButton('Custom',()=>togglePomodoroCustom(custom));custom.className='pom-preset pom-custom-toggle';custom.dataset.ffFocusKey='preset:custom';container.append(custom);if(key?.startsWith('preset:'))[...container.children].find(b=>b.dataset.ffFocusKey===key)?.focus({preventScroll:true})}



function togglePomodoroCustom(button) {
    const panel = document.getElementById("pomodoroCustomPanel");
    const isOpen = panel.style.display !== "none";
    panel.style.display = isOpen ? "none" : "block";

    document.querySelectorAll("#pomodoroPresets .pom-preset").forEach(function (item) {
        item.classList.toggle("active", item === button && !isOpen);
    });

    const title = document.getElementById("pomodoroCustomTitle");
    const label = document.getElementById("pomodoroCustomLabel");
    const input = document.getElementById("customPomodoroMinutes");

    if (pomMode === "study") {
        title.textContent = "Custom focus duration";
        label.firstChild.textContent = "Focus duration (minutes)";
        input.min = "1";
        input.max = "180";
        input.value = String(Math.round(pomDuration / 60));
    } else if (pomMode === "short") {
        title.textContent = "Custom short break";
        label.firstChild.textContent = "Short break duration (minutes)";
        input.min = "1";
        input.max = "60";
        input.value = String(Math.round(pomDuration / 60));
    } else {
        title.textContent = "Custom long break";
        label.firstChild.textContent = "Long break duration (minutes)";
        input.min = "1";
        input.max = "90";
        input.value = String(Math.round(pomDuration / 60));
    }
}




/* ===== FOCUS SOUND ENGINE ===== */
let focusSoundContext = null;
let focusSoundSource = null;
let focusSoundGain = null;
let focusSoundFilter = null;
let focusSoundPlaying = false;
let focusSoundType = "rain";

function setFocusSound(type, button) {
    focusSoundType = type;
    document.querySelectorAll(".pom-sound-option").forEach(function (item) {
        const selected = item === button;
        item.classList.toggle("active", selected);
        const state = item.querySelector(".pom-sound-state");
        if (state) state.textContent = selected ? "Selected" : "Select";
        item.setAttribute("aria-pressed", selected ? "true" : "false");
    });
    const labels = { rain: "Rain ambience", noise: "Soft white noise", forest: "Forest ambience", cafe: "Quiet café hum" };
    const status = document.getElementById("focusSoundStatus");
    if (status) status.textContent = (focusSoundPlaying ? "Playing · " : "Ready · ") + labels[type] + " selected";
    if (focusSoundPlaying) {
        stopFocusSound();
        startFocusSound();
    }
}

function startFocusSound() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
        const status = document.getElementById("focusSoundStatus");
        if (status) status.textContent = "Your browser does not support ambient audio.";
        return;
    }
    try {
        focusSoundContext = focusSoundContext || new AudioCtx();
        if (focusSoundContext.state === "suspended") focusSoundContext.resume();

        const bufferSize = 2 * focusSoundContext.sampleRate;
        const buffer = focusSoundContext.createBuffer(1, bufferSize, focusSoundContext.sampleRate);
        const data = buffer.getChannelData(0);
        let last = 0;
        for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            if (focusSoundType === "rain") {
                data[i] = (white * 0.62 + last * 0.38) * 0.7;
                last = data[i];
            } else if (focusSoundType === "forest") {
                data[i] = (white * 0.18 + last * 0.82) * 1.5;
                last = data[i];
            } else if (focusSoundType === "cafe") {
                data[i] = (white * 0.32 + last * 0.68) * 1.1;
                last = data[i];
            } else {
                data[i] = white * 0.65;
            }
        }
        focusSoundSource = focusSoundContext.createBufferSource();
        focusSoundSource.buffer = buffer;
        focusSoundSource.loop = true;
        focusSoundFilter = focusSoundContext.createBiquadFilter();
        focusSoundFilter.type = focusSoundType === "noise" ? "highpass" : "lowpass";
        focusSoundFilter.frequency.value = focusSoundType === "rain" ? 2600 : focusSoundType === "forest" ? 900 : focusSoundType === "cafe" ? 1400 : 4500;
        focusSoundGain = focusSoundContext.createGain();
        focusSoundGain.gain.value = Number(document.getElementById("focusSoundVolume").value) / 100 * 0.22;
        focusSoundSource.connect(focusSoundFilter);
        focusSoundFilter.connect(focusSoundGain);
        focusSoundGain.connect(focusSoundContext.destination);
        focusSoundSource.start();
        focusSoundPlaying = true;
        const toggle = document.getElementById("focusSoundToggle");
        if (toggle) toggle.textContent = "Stop focus sound";
        const status = document.getElementById("focusSoundStatus");
        if (status) status.textContent = "Playing · " + ({rain:"Rain ambience",noise:"Soft white noise",forest:"Forest ambience",cafe:"Quiet café hum"}[focusSoundType]);
    } catch (e) {
        const status = document.getElementById("focusSoundStatus");
        if (status) status.textContent = "Could not start audio. Try pressing Play again.";
    }
}

function stopFocusSound() {
    try {
        if (focusSoundSource) {
            focusSoundSource.stop();
            focusSoundSource.disconnect();
        }
        if (focusSoundFilter) focusSoundFilter.disconnect();
        if (focusSoundGain) focusSoundGain.disconnect();
    } catch (e) {}
    focusSoundSource = null;
    focusSoundFilter = null;
    focusSoundGain = null;
    focusSoundPlaying = false;
    const toggle = document.getElementById("focusSoundToggle");
    if (toggle) toggle.textContent = "Play focus sound";
}

function toggleFocusSound() {
    if (focusSoundPlaying) {
        stopFocusSound();
        const status = document.getElementById("focusSoundStatus");
        if (status) status.textContent = "Paused · Focus sound stopped";
    } else {
        startFocusSound();
    }
}

function setFocusSoundVolume(value) {
    if (focusSoundGain && focusSoundContext) {
        focusSoundGain.gain.setTargetAtTime((Number(value) / 100) * 0.22, focusSoundContext.currentTime, 0.04);
    }
}

function updatePomodoroMusicPanel() {
    const focusPanel = document.getElementById("focusSoundsPanel");
    const breakPanel = document.getElementById("breakMusicPanel");
    if (!focusPanel || !breakPanel) return;
    const isFocus = pomMode === "study";
    focusPanel.classList.toggle("pom-music-hidden", !isFocus);
    breakPanel.classList.toggle("pom-music-hidden", isFocus);
    if (!isFocus && focusSoundPlaying) {
        stopFocusSound();
        const status = document.getElementById("focusSoundStatus");
        if (status) status.textContent = "Stopped · Focus sounds pause during breaks";
    }
}

function toggleGlobalTheme() {
    const isLight = !document.documentElement.classList.contains("global-light");
    applyGlobalTheme(isLight ? "light" : "dark");
    FFStorage.setItem("focusflowGlobalTheme", isLight ? "light" : "dark");
}

function applyGlobalTheme(theme) {
    const isLight = theme === "light";
    document.documentElement.classList.toggle("global-light", isLight);
    document.documentElement.classList.toggle("global-dark", !isLight);
    const label = isLight ? "🌙 Dark mode" : "☀️ Light mode";
    ["sidebarGlobalThemeBtn"].forEach(function (id) {
        const button = document.getElementById(id);
        if (button) button.textContent = label;
    });
    if(FF.presentationReady)ffThemeLabel();
}

(function restorePomodoroSettings() {
    const savedTheme = FFStorage.getItem("focusflowGlobalTheme") || "dark";
    applyGlobalTheme(savedTheme);

    const savedStudy = Number(FFStorage.getItem("pomStudyDuration")) || 0;
    const studyInput = document.getElementById("customStudyMinutes");
    const breakInput = document.getElementById("customBreakMinutes");
    if (savedStudy && studyInput) studyInput.value = String(Math.round(savedStudy / 60));
    if (breakInput) breakInput.value = String(Math.round(pomBreakDuration / 60));

    if (savedStudy) {
        pomDuration = savedStudy;
        pomRemaining = savedStudy;
        document.querySelectorAll(".pom-preset").forEach(function (item) {
            item.classList.remove("active");
        });
    }
})();

updatePomodoroDisplay();
updatePomodoroStats();

function stopPomodoro(){FF.flushNotes?.();FF.timer?.pause()}
function togglePomodoro(){FF.flushNotes?.();FF.timer?.toggle()}
function resetPomodoro(){FF.flushNotes?.();FF.timer?.reset()}
function setPomodoroMode(mode){FF.flushNotes?.();FF.timer?.switchMode(mode)}
function setPomodoroPreset(minutes){FF.flushNotes?.();return FF.timer?.preset(minutes)}
function applyCustomPomodoro(){return setPomodoroPreset(Number(document.getElementById('customPomodoroMinutes').value))}
function startTimer(){togglePomodoro()}
function resetTimer(){resetPomodoro()}
function updateTimerDisplay(){const e=document.getElementById('timer');if(e)e.textContent=String(Math.floor(pomRemaining/60)).padStart(2,'0')+':'+String(pomRemaining%60).padStart(2,'0');const b=document.getElementById('startBtn');if(b)b.textContent=pomRunning?'Pause':'Start'}



/* V4.6: safe official music embeds and product-page rendering */
let breakMusicProvider = FFStorage.getItem("focusflowBreakProvider") || "spotify";
function selectBreakProvider(provider) {
    breakMusicProvider = provider === "apple" ? "apple" : "spotify";
    FFStorage.setItem("focusflowBreakProvider", breakMusicProvider);
    document.getElementById("breakSpotifyTab").classList.toggle("active", breakMusicProvider === "spotify");
    document.getElementById("breakAppleTab").classList.toggle("active", breakMusicProvider === "apple");
    const input = document.getElementById("breakMusicUrl");
    const help = document.getElementById("breakMusicHelp");
    input.placeholder = breakMusicProvider === "spotify"
      ? "https://open.spotify.com/playlist/…" : "https://music.apple.com/us/album/…";
    help.textContent = breakMusicProvider === "spotify"
      ? "Paste a Spotify share link. Spotify may ask you to sign in to play full tracks."
      : "Paste an Apple Music link. Availability and playback depend on your region and subscription.";
    document.getElementById("breakMusicEmbed").hidden = true;
    document.getElementById("breakMusicEmbed").replaceChildren();
    document.getElementById("breakMusicStatus").textContent = "Paste a link and load your player.";
}
function loadBreakMusicEmbed() {
    const input = document.getElementById("breakMusicUrl");
    const status = document.getElementById("breakMusicStatus");
    const holder = document.getElementById("breakMusicEmbed");
    let url;
    try { url = new URL(input.value.trim());if(url.protocol!=='https:'||url.username||url.password||url.port)throw Error('Unsupported URL'); } catch (_) {
      status.textContent = "Please paste a valid Spotify or Apple Music link."; return;
    }
    let embedUrl = "";
    let height = 352;
    if (breakMusicProvider === "spotify") {
      const validHost = url.hostname === "open.spotify.com";
      const match = url.pathname.match(/^\/(playlist|album|track|artist|show|episode)\/([A-Za-z0-9]+)\/?$/);
      if (!validHost || !match) {
        status.textContent = "That doesn't look like a supported Spotify song, album, or playlist link."; return;
      }
      embedUrl = "https://open.spotify.com/embed/" + match[1] + "/" + match[2];
      if (match[1] === "track" || match[1] === "episode") height = 152;
    } else {
      const validHost = url.hostname === "music.apple.com";
      const match = url.pathname.match(/^\/([a-z]{2})\/(album|playlist|song|music-video)\/.+$/i);
      if (!validHost || !match) {
        status.textContent = "That doesn't look like a supported Apple Music album, playlist, or song link."; return;
      }
      embedUrl = "https://embed.music.apple.com" + url.pathname + url.search;
      height = 450;
    }
    const frame = document.createElement("iframe");
    frame.src = embedUrl;
    frame.title = breakMusicProvider === "spotify" ? "Spotify music player" : "Apple Music player";
    frame.height = String(height);
    frame.loading = "lazy";
    frame.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
    frame.referrerPolicy = "no-referrer";
    holder.replaceChildren(frame);
    holder.hidden = false;
    FFStorage.setItem("focusflowBreakMusicUrl", input.value.trim());
    FFStorage.setItem("focusflowBreakProvider", breakMusicProvider);
    status.textContent = "Player loaded. Press Play inside the player to start your break music.";
}
(function restoreBreakMusic() {
  const provider = FFStorage.getItem("focusflowBreakProvider") || "spotify";
  selectBreakProvider(provider);
  const saved = FFStorage.getItem("focusflowBreakMusicUrl");
  if (saved) document.getElementById("breakMusicUrl").value = saved;
})();
function renderProductPages(){if(FF.ready)FF.productStats()}

/* PAGE NAVIGATION */


function showPage(page){const pages=['dashboard','habits','focus','progress','pomodoro','calendar','tasks','settings','study','assistant','about'];if(page==='study'&&!FF.student.enabled)page='settings';if(!pages.includes(page))page='dashboard';const changed=FF.page!==page;FF.dialogs.closeAll();FF.flushNotes?.();ffCheckDay();if(page!=='pomodoro'&&FF.page==='pomodoro')stopBreakMusic('Left Pomodoro: music stopped.');FF.page=page;document.documentElement.dataset.ffPage=page;for(const name of pages)document.getElementById(name+'Page').style.display=name===page?'block':'none';document.querySelectorAll('.nav button').forEach(b=>{const active=b.dataset.page===page;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});if(page==='pomodoro'){renderPomodoroPresets();updatePomodoroMusicPanel();updatePomodoroDisplay()}FF.flushRender(changed);if(changed){FF.beta?.visit(page);window.scrollTo(0,0);const title=document.querySelector('#'+page+'Page h1');if(title){title.tabIndex=-1;title.focus({preventScroll:true})}const live=document.getElementById('sPageAnnouncement');if(live)live.textContent=(ffNavItems[page]?.[1]||page)+' page'} }



/* V5 upgrade: retains legacy storage keys and original UI. */
const v5Date = d => {const x=new Date(d);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
const v5Today=()=>v5Date(new Date());
const v5Parse=d=>new Date(d+'T12:00:00');
const v5Load=(key,fallback)=>{try{const x=JSON.parse(FFStorage.getItem(key));return x===null?fallback:x}catch{return fallback}};
let v5Tasks=v5Load('focusflowV5Tasks',[]);v5Tasks=Array.isArray(v5Tasks)?v5Tasks.filter(t=>t&&typeof t==='object'&&typeof t.title==='string'&&(t.date===''||FF.valid.date(t.date))&&typeof t.id==='string').map(t=>({...t,done:!!t.done,priority:['low','normal','high'].includes(t.priority)?t.priority:'normal',time:typeof t.time==='string'?t.time:''})):[];
let v5FocusLog=v5Load('focusflowV5FocusLog',[]);v5FocusLog=Array.isArray(v5FocusLog)?v5FocusLog.filter(x=>x&&typeof x==='object'&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&Number.isFinite(x.minutes)&&x.minutes>=0):[];
let v5Selected=v5Today(),v5Month=new Date().getMonth(),v5Year=new Date().getFullYear(),v5EditingTask=null,v5EditingHabit=null;




function v5Rate(h,days){const p=FF.habitProgress(h,FF.shift(v5Today(),-(days-1)),v5Today());return p.rate??0}

function renderHabits(){if(FF.ready)FF.renderChecklist()}






function v5Cell(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function renderV5Planner(){if(FF.ready){FF.refresh(['calendar']);FF.flushRender()}}
function changeMonth(n){const d=new Date(v5Year,v5Month+n,1);v5Year=d.getFullYear();v5Month=d.getMonth();renderV5Planner()}
function goToday(){v5Selected=v5Today();const d=new Date();v5Year=d.getFullYear();v5Month=d.getMonth();renderV5Planner()}



function stopBreakMusic(message){const holder=document.getElementById('breakMusicEmbed');if(holder){holder.replaceChildren();holder.hidden=true}const status=document.getElementById('breakMusicStatus');if(status)status.textContent=message||'Music stopped. Player unloaded.'}
const v5OriginalLoadBreakMusic=loadBreakMusicEmbed;loadBreakMusicEmbed=function(){stopBreakMusic('Loading player…');v5OriginalLoadBreakMusic()};
/* Restore original persisted data and bring legacy done flags into date history. */
v5Normalize();
const v5HabitsPage=document.getElementById('habitsPage');const v5HabitAnalytics=document.createElement('div');v5HabitAnalytics.className='product-card';v5HabitAnalytics.innerHTML='<h2>Habit activity · last 14 weeks</h2><p class="product-muted">Each square represents one day with at least one completed habit.</p><div class="v5-heatmap" id="v5Heatmap"></div>';v5HabitsPage.append(v5HabitAnalytics);
function renderV5Heatmap(){const map=document.getElementById('v5Heatmap');if(!map)return;map.replaceChildren();for(let i=97;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const k=v5Date(d);const done=habits.some(h=>h.history&&h.history[k]);const tile=v5Cell('span',done?'done':'');tile.title=k+(done?' · completed':' · no completion');map.append(tile)}}
const v5OriginalRenderProducts=renderProductPages;



function v502RenderWeek(){
 const el=document.getElementById('v502Week');if(!el)return;
 const base=v5Parse(v5Selected);base.setDate(base.getDate()-((base.getDay()+6)%7));
 const days=Array.from({length:7},(_,i)=>{const d=new Date(base);d.setDate(base.getDate()+i);return v5Date(d)});
 const tasks=days.flatMap(FF.tasksOn);
 el.replaceChildren();const head=v5Cell('strong','',`Week of ${base.toLocaleDateString(undefined,{month:'short',day:'numeric'})} · ${tasks.filter(t=>t.done).length}/${tasks.length} tasks completed`);el.append(head);
 const row=v5Cell('div','v502-week-days');days.forEach(day=>{const d=v5Parse(day),count=FF.tasksOn(day).filter(t=>!t.done).length;const b=v5Cell('button','v5-small-btn'+(day===v5Selected?' v502-selected':''),d.toLocaleDateString(undefined,{weekday:'short'})+' '+d.getDate()+' · '+count);b.type='button';b.setAttribute('aria-label','Select '+day+', '+count+' pending tasks');b.onclick=()=>{v5Selected=day;v5Year=d.getFullYear();v5Month=d.getMonth();renderV5Planner()};row.append(b)});el.append(row);
}
function v502DashboardTasks(){const el=document.getElementById('v502TodayTasks');if(!el)return;const tasks=FF.tasksOn(v5Today());el.replaceChildren(v5Cell('h2','','Today’s tasks ('+tasks.filter(t=>t.done).length+'/'+tasks.length+')'));if(!tasks.length)el.append(v5Cell('p','product-muted','Nothing planned yet. Capture an idea or choose your Top 3.'));for(const t of tasks.slice(0,FF.dashboardTaskLimit))el.append(FF.renderTaskRow(t));if(tasks.length>FF.dashboardTaskLimit)el.append(ffButton('Show more today’s tasks',()=>{FF.dashboardTaskLimit+=20;v502DashboardTasks()}));el.append(ffButton('Open planner',()=>showPage('calendar')))} 
const v502RenderPlanner=renderV5Planner;

const v502RenderProducts=renderProductPages;




/* Screenshot-inspired analytics and planning; all values use existing app data. */
let ffMonth=new Date(new Date().getFullYear(),new Date().getMonth(),1);
function ffButton(text,fn){const b=v5Cell('button','v5-small-btn',text);b.type='button';b.onclick=fn;return b}
function ffPanel(parent,id,title){const s=v5Cell('section','ff-section');s.id=id;const h=v5Cell('div','ff-head');h.append(v5Cell('h2','',title));s.append(h);document.getElementById(parent).append(s);return s}
function ffMetric(label,value,detail){const d=v5Cell('div','ff-metric');d.append(v5Cell('span','',label),v5Cell('b','',value),v5Cell('span','',detail));return d}
function ffDates(base,count){return Array.from({length:count},(_,i)=>{const d=new Date(base);d.setDate(d.getDate()+i);return v5Date(d)})}
function ffRefresh(){FF.refresh()}
function ffOverview(){
 const box=document.getElementById('ffOverview');if(!box)return;box.replaceChildren();const h=v5Cell('div','ff-head');h.append(v5Cell('h2','','Your week, at a glance'),ffButton('+ Plan a task',()=>{v5Selected=v5Today();openTaskEditor()}));box.append(h);
 const start=v5Parse(v5Today());start.setDate(start.getDate()-6);const dates=ffDates(start,7),tasks=dates.flatMap(FF.tasksOn);const minutes=dates.map(d=>(FF.index().focusMinutes.get(d)||0));let due=0,done=0;habits.forEach(h=>{const p=FF.habitProgress(h,dates[0],dates.at(-1));due+=p.due;done+=p.done});const rate=due?Math.round(done/due*100):0;
 const m=v5Cell('div','ff-metrics');m.append(ffMetric('Focus time',(minutes.reduce((a,b)=>a+b,0)/60).toFixed(1)+'h','Completed sessions · last 7 days'),ffMetric('Tasks complete',tasks.filter(t=>t.done).length+'/'+tasks.length,'Tasks scheduled in last 7 days'),ffMetric('Habit consistency',rate+'%',done+' of '+due+' scheduled check-ins'),ffMetric('Active days',dates.filter((d,i)=>minutes[i]>0||habits.some(h=>h.history[d])||tasks.some(t=>t.date===d&&t.done)).length+'/7','Habits, tasks or focus recorded'));box.append(m);
 const two=v5Cell('div','ff-two'),trend=v5Cell('div');trend.append(v5Cell('h3','','Daily focus minutes'));const bars=v5Cell('div','ff-bars'),max=Math.max(30,...minutes);dates.forEach((d,i)=>{const bar=v5Cell('div','ff-bar');bar.append(v5Cell('span','',minutes[i]+'m'));if(d===v5Today())bar.classList.add('current');
 const col=v5Cell('i');col.style.height=(minutes[i]/max*120)+'px';bar.append(col,v5Cell('span','',v5Parse(d).toLocaleDateString(undefined,{weekday:'short'})));bars.append(bar)});trend.append(bars);const aside=v5Cell('div');aside.append(v5Cell('h3','','Habit balance'));const ring=v5Cell('div','ff-ring');ring.style.setProperty('--fill',rate+'%');ring.append(v5Cell('b','',rate+'%'));aside.append(ring);two.append(trend,aside);box.append(two);
 const overdue=v5Tasks.filter(t=>!t.done&&t.date&&t.date<v5Today());const insight=v5Cell('div','ff-insight',overdue.length?overdue.length+' overdue tasks. Review one and choose a realistic new date.':'No overdue tasks. Leave room in your plan for breaks.');if(overdue.length)insight.append(ffButton('Review oldest',()=>openTaskEditor(overdue.sort((a,b)=>a.date.localeCompare(b.date))[0].id)));box.append(insight);
 const upcoming=v5Tasks.filter(t=>!t.done&&t.date>=v5Today()).sort((a,b)=>(a.date+(a.time||'99')).localeCompare(b.date+(b.time||'99'))).slice(0,3);upcoming.forEach(t=>box.append(ffButton(t.date+' · '+(t.time||'Any time')+' · '+t.title,()=>openTaskEditor(t.id))));
FF.experience?.renderWeek(box);
}
function ffHabits(){
 const box=document.getElementById('ffMatrix');if(!box)return;box.replaceChildren();const title=ffMonth.toLocaleDateString(undefined,{month:'long',year:'numeric'}),head=v5Cell('div','ff-head');head.append(v5Cell('h2','','Monthly habit tracker · '+title));const nav=v5Cell('div');[-1,0,1].forEach(n=>nav.append(ffButton(n===-1?'← Previous':n===1?'Next →':'This month',()=>{ffMonth=n?new Date(ffMonth.getFullYear(),ffMonth.getMonth()+n,1):new Date(new Date().getFullYear(),new Date().getMonth(),1);ffHabits()})));head.append(nav);box.append(head,v5Cell('p','ff-sub','Check off past or current scheduled days. Future and unscheduled dates are disabled. Progress counts scheduled days through today.'));
 const count=new Date(ffMonth.getFullYear(),ffMonth.getMonth()+1,0).getDate(),dates=ffDates(ffMonth,count),scroll=v5Cell('div','ff-scroll'),table=v5Cell('table','ff-grid'),tr=v5Cell('tr');tr.append(v5Cell('th','','Habit'));dates.forEach(d=>tr.append(v5Cell('th','',v5Parse(d).getDate())));tr.append(v5Cell('th','','Progress'));table.append(tr);let all=0,completed=0;const matrixHabits=habits.filter(FF.habitMatches);matrixHabits.slice(0,FF.matrixLimit).forEach(h=>{const row=v5Cell('tr');row.append(v5Cell('th','',h.name));let eligible=0,done=0;dates.forEach(d=>{const scheduled=v5Scheduled(h,d),past=d<=v5Today();if(scheduled&&past){eligible++;if(h.history[d])done++}const td=v5Cell('td'),b=v5Cell('button','ff-tick',h.skipped?.[d]?'–':h.history[d]?'✓':'');b.type='button';b.dataset.ffFocusKey='habit-day:'+h.id+':'+d;b.tabIndex=FF.matrixFocus?.habitId===h.id&&FF.matrixFocus?.day===d?0:-1;b.onfocus=()=>FF.matrixFocus={habitId:h.id,day:d};b.onkeydown=e=>FF.habitGridKey(e,b);b.disabled=!scheduled||!past;b.setAttribute('aria-label',h.name+' on '+d+(h.skipped?.[d]?' · skipped':''));b.setAttribute('aria-pressed',!!h.history[d]);b.onclick=()=>FF.setHabitDay(h.id,d,h.history[d]?'open':'done');td.append(b);row.append(td)});const metric=FF.habitProgress(h,dates[0],dates.at(-1)<v5Today()?dates.at(-1):v5Today());eligible=metric.due;done=metric.done;all+=eligible;completed+=done;row.append(v5Cell('td','',eligible?Math.round(done/eligible*100)+'%':'—'));table.append(row)});for(const h of matrixHabits.slice(FF.matrixLimit)){const metric=FF.habitProgress(h,dates[0],dates.at(-1)<v5Today()?dates.at(-1):v5Today());all+=metric.due;completed+=metric.done}if(!table.querySelector('button[tabindex="0"]'))table.querySelector('button:not(:disabled)')?.setAttribute('tabindex','0');scroll.append(table);box.append(scroll,v5Cell('p','ff-sub',completed+' / '+all+' scheduled check-ins completed this month to date.'));
 if(matrixHabits.length>FF.matrixLimit)box.append(ffButton('Show more habits in the monthly tracker',()=>{FF.matrixLimit+=50;ffHabits()}));
 const label=v5Cell('label','ff-sub','Monthly reflection — what worked, and what will you change?'),note=v5Cell('textarea','ff-note');const key='focusflowReflection_'+v5Date(ffMonth).slice(0,7);note.value=FFStorage.getItem(key)||'';note.placeholder='Small wins, obstacles, and your next step…';note.setAttribute('aria-label','Monthly reflection');note.onchange=()=>FFStorage.setItem(key,note.value);label.append(note);box.append(label);
}
function ffWeek(){const box=document.getElementById('ffTimeWeek');if(!box)return;box.replaceChildren();const base=v5Parse(v5Selected);base.setDate(base.getDate()-(base.getDay()+6)%7);const dates=ffDates(base,7),head=v5Cell('div','ff-head');head.append(v5Cell('h2','','Weekly time blocks'));const nav=v5Cell('div');[-7,7].forEach(n=>nav.append(ffButton(n<0?'← Previous week':'Next week →',()=>{const d=v5Parse(v5Selected);d.setDate(d.getDate()+n);v5Selected=v5Date(d);v5Year=d.getFullYear();v5Month=d.getMonth();renderV5Planner()})));head.append(nav);box.append(head,v5Cell('p','ff-sub','Click a task to edit its date, time or duration. Pink = high priority; purple = normal; green = low.'));
 const scroll=v5Cell('div','ff-scroll'),week=v5Cell('div','ff-week');dates.forEach(d=>{const col=v5Cell('div','ff-day');col.append(v5Cell('h3','',v5Parse(d).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})));const tasks=v5Tasks.filter(t=>t.date===d).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'));const total=tasks.filter(t=>!t.done).reduce((a,t)=>a+(Number(t.duration)||30),0);col.append(v5Cell('p','ff-sub',total+' min planned'+(total>360?' · Heavy day':'')));let end=0;tasks.forEach(t=>{const b=v5Cell('button','ff-block '+t.priority+(t.done?' done':''),t.title);b.type='button';const duration=Number(t.duration)||30;const start=t.time?t.time.split(':').reduce((h,m)=>Number(h)*60+Number(m)):null;const conflict=start!==null&&start<end&&!t.done;if(start!==null&&!t.done)end=Math.max(end,start+duration);b.append(v5Cell('small','',(t.time||'Unscheduled time')+' · '+duration+'m'+(conflict?' · Overlaps':'')));b.onclick=()=>openTaskEditor(t.id);col.append(b)});col.append(ffButton('+ Add',()=>{v5Selected=d;openTaskEditor()}));week.append(col)});scroll.append(week);box.append(scroll)}
ffPanel('dashboardPage','ffOverview','Your week, at a glance');
document.getElementById('dashboardPage').prepend(document.getElementById('ffOverview'));
ffPanel('habitsPage','ffMatrix','Monthly habit tracker');
ffPanel('calendarPage','ffTimeWeek','Weekly time blocks');
const ffSearch=v5Cell('input','ff-search');ffSearch.type='search';ffSearch.placeholder='Search tasks & habits…';ffSearch.setAttribute('aria-label','Search tasks and habits');const ffResults=v5Cell('div');document.querySelector('.header').append(ffSearch);document.getElementById('dashboardPage').prepend(ffResults);window.ffReady=true;


/* FocusFlow presentation layer. Existing page, timer, habit and planner handlers remain in place. */
/* Embedded Lucide icons v0.468.0; ISC license.
ISC License

Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

*/
const ffIconPaths = {"grid": "<rect width=\"7\" height=\"9\" x=\"3\" y=\"3\" rx=\"1\" /> <rect width=\"7\" height=\"5\" x=\"14\" y=\"3\" rx=\"1\" /> <rect width=\"7\" height=\"9\" x=\"14\" y=\"12\" rx=\"1\" /> <rect width=\"7\" height=\"5\" x=\"3\" y=\"16\" rx=\"1\" />", "habits": "<path d=\"m3 17 2 2 4-4\" /> <path d=\"m3 7 2 2 4-4\" /> <path d=\"M13 6h8\" /> <path d=\"M13 12h8\" /> <path d=\"M13 18h8\" />", "target": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <circle cx=\"12\" cy=\"12\" r=\"6\" /> <circle cx=\"12\" cy=\"12\" r=\"2\" />", "chart": "<path d=\"M12 16v5\" /> <path d=\"M16 14v7\" /> <path d=\"M20 10v11\" /> <path d=\"m22 3-8.646 8.646a.5.5 0 0 1-.708 0L9.354 8.354a.5.5 0 0 0-.707 0L2 15\" /> <path d=\"M4 18v3\" /> <path d=\"M8 14v7\" />", "timer": "<line x1=\"10\" x2=\"14\" y1=\"2\" y2=\"2\" /> <line x1=\"12\" x2=\"15\" y1=\"14\" y2=\"11\" /> <circle cx=\"12\" cy=\"14\" r=\"8\" />", "calendar": "<path d=\"M8 2v4\" /> <path d=\"M16 2v4\" /> <rect width=\"18\" height=\"18\" x=\"3\" y=\"4\" rx=\"2\" /> <path d=\"M3 10h18\" /> <path d=\"M8 14h.01\" /> <path d=\"M12 14h.01\" /> <path d=\"M16 14h.01\" /> <path d=\"M8 18h.01\" /> <path d=\"M12 18h.01\" /> <path d=\"M16 18h.01\" />", "sun": "<circle cx=\"12\" cy=\"12\" r=\"4\" /> <path d=\"M12 2v2\" /> <path d=\"M12 20v2\" /> <path d=\"m4.93 4.93 1.41 1.41\" /> <path d=\"m17.66 17.66 1.41 1.41\" /> <path d=\"M2 12h2\" /> <path d=\"M20 12h2\" /> <path d=\"m6.34 17.66-1.41 1.41\" /> <path d=\"m19.07 4.93-1.41 1.41\" />", "moon": "<path d=\"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z\" />", "laptop": "<path d=\"M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16\" />", "search": "<circle cx=\"11\" cy=\"11\" r=\"8\" /> <path d=\"m21 21-4.3-4.3\" />", "arrow": "<path d=\"M5 12h14\" /> <path d=\"m12 5 7 7-7 7\" />", "up": "<path d=\"m5 12 7-7 7 7\" /> <path d=\"M12 19V5\" />", "down": "<path d=\"M12 5v14\" /> <path d=\"m19 12-7 7-7-7\" />", "edit": "<path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\" /> <path d=\"m15 5 4 4\" />", "trash": "<path d=\"M3 6h18\" /> <path d=\"M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6\" /> <path d=\"M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2\" /> <line x1=\"10\" x2=\"10\" y1=\"11\" y2=\"17\" /> <line x1=\"14\" x2=\"14\" y1=\"11\" y2=\"17\" />", "check": "<path d=\"M20 6 9 17l-5-5\" />", "flame": "<path d=\"M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z\" />", "cloud": "<path d=\"M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242\" /> <path d=\"M16 14v6\" /> <path d=\"M8 14v6\" /> <path d=\"M12 16v6\" />", "waves": "<path d=\"M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1\" /> <path d=\"M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1\" /> <path d=\"M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1\" />", "tree": "<path d=\"M10 10v.2A3 3 0 0 1 8.9 16H5a3 3 0 0 1-1-5.8V10a3 3 0 0 1 6 0Z\" /> <path d=\"M7 16v6\" /> <path d=\"M13 19v3\" /> <path d=\"M12 19h8.3a1 1 0 0 0 .7-1.7L18 14h.3a1 1 0 0 0 .7-1.7L16 9h.2a1 1 0 0 0 .8-1.7L13 3l-1.4 1.5\" />", "coffee": "<path d=\"M10 2v2\" /> <path d=\"M14 2v2\" /> <path d=\"M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1\" /> <path d=\"M6 2v2\" />", "headphones": "<path d=\"M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3\" />", "external": "<path d=\"M15 3h6v6\" /> <path d=\"M10 14 21 3\" /> <path d=\"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\" />", "inbox": "<polyline points=\"22 12 16 12 14 15 10 15 8 12 2 12\" /> <path d=\"M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z\" />", "plus": "<path d=\"M5 12h14\" /> <path d=\"M12 5v14\" />", "play": "<polygon points=\"6 3 20 12 6 21 6 3\" />", "download": "<path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\" /> <polyline points=\"7 10 12 15 17 10\" /> <line x1=\"12\" x2=\"12\" y1=\"15\" y2=\"3\" />", "upload": "<path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\" /> <polyline points=\"17 8 12 3 7 8\" /> <line x1=\"12\" x2=\"12\" y1=\"3\" y2=\"15\" />"};
function ffIcon(name) { return '<svg class="ff-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ffIconPaths[name]||ffIconPaths.target)+'</svg>'; }
function ffAddIcon(button,name,label) { if(!button)return; button.innerHTML=ffIcon(name)+'<span>'+label+'</span>'; }

// Navigation keeps the original six page IDs and click handlers.
const ffNavItems={dashboard:['grid','Dashboard'],habits:['habits','Habits'],focus:['target','Focus'],progress:['chart','Progress'],pomodoro:['timer','Pomodoro'],calendar:['calendar','Planner'],tasks:['inbox','Tasks'],settings:['laptop','Settings']};
document.querySelectorAll('.nav button').forEach(b=>{const [icon,label]=ffNavItems[b.dataset.page];b.innerHTML=ffIcon(icon)+'<span class="ff-nav-text">'+label+'</span>';b.setAttribute('aria-label',label);b.title=label;});
const ffLogo=document.querySelector('.logo');ffLogo.innerHTML='<i class="ff-brand-mark">'+ffIcon('habits')+'</i>Focus<span>Flow</span>';
const ffNavLabel=document.createElement('div');ffNavLabel.className='ff-nav-label';ffNavLabel.textContent='Workspace';document.querySelector('.nav').before(ffNavLabel);
const ffSideBottom=document.createElement('div');ffSideBottom.className='ff-sidebar-bottom';ffSideBottom.innerHTML='<div class="ff-local-badge">'+ffIcon('laptop')+'<div><strong>Your workspace</strong>Saved on this device</div></div>';
document.querySelector('.sidebar').append(ffSideBottom);ffSideBottom.append(document.getElementById('sidebarGlobalThemeBtn'));
function ffThemeLabel(){const light=document.documentElement.classList.contains('global-light');const b=document.getElementById('sidebarGlobalThemeBtn');b.innerHTML=ffIcon(light?'moon':'sun')+'<span class="ff-theme-label">'+(light?'Dark appearance':'Light appearance')+'</span>';b.setAttribute('aria-label',light?'Switch to dark theme':'Switch to light theme');b.title=light?'Switch to dark theme':'Switch to light theme';}
const ffApplyTheme=applyGlobalTheme;FF.presentationReady=true;ffThemeLabel();
const ffSearchWrap=document.createElement('div');ffSearchWrap.className='ff-search-wrap';ffSearch.before(ffSearchWrap);ffSearchWrap.innerHTML=ffIcon('search');ffSearchWrap.append(ffSearch);ffSearch.placeholder='Search your workspace';ffResults.className='ff-search-results';
function ffGreeting(){const h=new Date().getHours();document.querySelector('main > .header h1').textContent=h<12?'Good morning.':h<17?'Good afternoon.':'Good evening.';document.querySelector('main > .header p').textContent='Small steps. Meaningful progress.';document.getElementById('date').innerHTML=ffIcon('calendar')+'<span>'+new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})+'</span>';}
ffGreeting();
// One calm, data-driven daily focus panel; tasks and habits use the existing local records.
const ffDailyHero=document.createElement('section');ffDailyHero.className='ff-daily-hero';ffDailyHero.setAttribute('aria-labelledby','ffDailyTitle');ffDailyHero.innerHTML='<div class="ff-hero-copy"><div class="ff-hero-heading">'+ffIcon('target')+'<span class="ff-eyebrow" id="ffDailyEyebrow">Your daily focus</span></div><h2 id="ffDailyTitle"></h2><p id="ffDailyDescription"></p><div class="ff-hero-actions"><button type="button" class="add-btn" data-ff-route="pomodoro">'+ffIcon('play')+'Start a focus session</button><button type="button" class="v5-small-btn" data-ff-route="calendar">Plan your day'+ffIcon('arrow')+'</button></div></div><div class="ff-hero-ring" id="ffDailyRing" role="progressbar" aria-label="Today’s habits and tasks completed" aria-valuemin="0" aria-valuemax="100"><div><strong id="ffDailyPercent">0%</strong><span>Daily progress</span><small id="ffDailyItems"></small></div></div>';
const ffDashboard=document.getElementById('dashboardPage');ffDashboard.querySelector('.stats').before(ffDailyHero);ffDashboard.append(document.getElementById('ffOverview'));
const ffStatIcons=['chart','flame','habits','timer'];document.querySelectorAll('.stat').forEach((s,i)=>{const e=document.createElement('span');e.className='ff-stat-icon';e.innerHTML=ffIcon(ffStatIcons[i]);s.prepend(e)});
const ffStreakValue=document.getElementById('streakValue');ffStreakValue.parentElement.replaceChildren(ffStreakValue);ffStreakValue.closest('.stat').querySelector('.stat-label').textContent='Habit streak';ffStreakValue.closest('.stat').querySelector('.stat-small').textContent='days · best active streak';
const ffGoal=[...document.querySelectorAll('.card')].find(c=>c.querySelector('h2')?.textContent==='Weekly goal');ffGoal.classList.add('ff-goal');ffGoal.querySelector('div[style]').className='ff-goal-value';ffGoal.querySelector('div[style]').removeAttribute('style');ffGoal.insertAdjacentHTML('beforeend','<div class="progress" role="progressbar" aria-label="Weekly focus day goal" aria-valuemin="0" aria-valuemax="5"><div class="progress-bar"></div></div>');
const ffTip=[...document.querySelectorAll('.card')].find(c=>c.querySelector('h2')?.textContent==="Today's focus");ffTip.classList.add('ff-tip');
document.querySelector('#pomodoroPage h1').textContent='Make time for deep work.';
document.querySelector('#pomodoroPage .greeting p').textContent='One session. One thing. A little more progress.';
document.querySelector('.focus-launch-icon').innerHTML=ffIcon('target');
document.querySelector('.focus-launch-card').insertAdjacentHTML('beforeend','<div class="ff-focus-steps"><span>'+ffIcon('timer')+'Choose your duration</span><span>'+ffIcon('headphones')+'Set the mood</span><span>'+ffIcon('check')+'Find your flow</span></div>');
document.querySelector('#focusSoundsPanel .pom-music-icon').innerHTML=ffIcon('waves');document.querySelector('#breakMusicPanel .pom-music-icon').innerHTML=ffIcon('headphones');
const ffSoundNames=[['cloud','Rain ambience'],['waves','Soft white noise'],['tree','Forest ambience'],['coffee','Quiet café hum']];document.querySelectorAll('.pom-sound-option').forEach((b,i)=>{b.firstElementChild.innerHTML=ffIcon(ffSoundNames[i][0])+ffSoundNames[i][1];b.setAttribute('aria-pressed',b.classList.contains('active')?'true':'false')});
ffAddIcon(document.getElementById('ffExport'),'download','Export backup');ffAddIcon(document.getElementById('ffImport'),'upload','Restore backup');
document.querySelectorAll('.break-browse-links a').forEach(a=>{a.innerHTML='<span>'+a.textContent.replace(' ↗','')+'</span>'+ffIcon('external')});
// Keep completion percentages consistent with the checklist's scheduled habits.
function updateStats(){if(!FF.ready)return;const due=habits.filter(h=>FF.isHabitDue(h,v5Today())),done=due.filter(h=>h.history?.[v5Today()]).length,percent=due.length?Math.round(done/due.length*100):0;document.getElementById('completedValue').textContent=done;document.getElementById('progressText').textContent=percent+'%';document.getElementById('progressPercent').textContent=percent+'%';document.getElementById('progressBar').style.width=percent+'%';const best=habits.map(h=>v5Streak(h)).sort((a,b)=>b.current*(b.unit==='weeks'?7:1)-a.current*(a.unit==='weeks'?7:1))[0];document.getElementById('streakValue').textContent=best?.current||0;document.getElementById('streakValue').closest('.stat').querySelector('.stat-small').textContent=(best?.unit||'days')+' · best active streak';document.getElementById('focusValue').textContent=focusSessions}
function ffDesignRefresh(){if(!FF.ready)return;
 const today=v5Today(),due=habits.filter(h=>v5Scheduled(h,today)),tasks=FF.tasksOn(today),done=due.filter(h=>h.done).length+tasks.filter(t=>t.done).length,total=due.length+tasks.length,percent=total?Math.round(done/total*100):0;
 if(!due.length&&habits.length)document.getElementById('progressPageMessage').textContent='No habits are scheduled for today. Your next check-in will appear on its scheduled day.';
 const priority={high:0,normal:1,low:2};const next=tasks.filter(t=>!t.done).sort((a,b)=>priority[a.priority]-priority[b.priority]||(a.time||'99').localeCompare(b.time||'99'))[0];
 document.getElementById('ffDailyTitle').textContent=next?next.title:total&&done===total?'A day well spent.':'Choose one thing. Give it your focus.';
 document.getElementById('ffDailyEyebrow').textContent=next?'Today’s priority':'Your daily focus';
 document.getElementById('ffDailyDescription').textContent=next?(next.time?'Planned for '+next.time+'. ':'')+'Make room for what matters. Your next focused session starts here.':total&&done===total?'You’ve completed today’s habits and tasks. Take a moment to enjoy the progress.':'A small, intentional step can change the shape of your day. Let’s make a little progress.';
 document.getElementById('ffDailyPercent').textContent=percent+'%';document.getElementById('ffDailyItems').textContent=done+' of '+total+' check-ins';const ring=document.getElementById('ffDailyRing');ring.style.setProperty('--daily-fill',percent+'%');ring.setAttribute('aria-valuenow',percent);ring.setAttribute('aria-valuetext',done+' of '+total+' habits and tasks completed');
 const base=v5Parse(today);base.setDate(base.getDate()-(base.getDay()+6)%7);const end=new Date(base);end.setDate(end.getDate()+6);const days=new Set(v5FocusLog.filter(s=>s.date>=v5Date(base)&&s.date<=v5Date(end)).map(s=>s.date)).size;ffGoal.querySelector('.ff-goal-value').textContent=Math.min(days,5)+' / 5';ffGoal.querySelector('.progress-bar').style.width=Math.min(100,days/5*100)+'%';ffGoal.querySelector('[role=progressbar]').setAttribute('aria-valuenow',Math.min(5,days));
 document.querySelectorAll('.progress').forEach(e=>{if(e.closest('.ff-goal'))return;e.setAttribute('role','progressbar');e.setAttribute('aria-label',e.closest('#progressPage')?'Today’s habit completion':'Daily habit completion');e.setAttribute('aria-valuemin','0');e.setAttribute('aria-valuemax','100');e.setAttribute('aria-valuenow',parseFloat(e.firstElementChild?.style.width)||0)});
 document.querySelectorAll('.nav button').forEach(b=>{if(b.classList.contains('active'))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 document.querySelectorAll('.pom-mode,.pom-preset,.break-provider').forEach(b=>b.getAttribute('aria-pressed')!==String(b.classList.contains('active'))&&b.setAttribute('aria-pressed',String(b.classList.contains('active'))));
 document.querySelectorAll('.habit .check').forEach(b=>b.setAttribute('aria-pressed',String(b.classList.contains('done'))));
 document.querySelectorAll('.habit .streak').forEach(s=>{const n=s.textContent.replace(/[^0-9]/g,'');s.innerHTML=ffIcon('flame')+'<span>'+n+'</span>'});
 document.querySelectorAll('.v5-habit-actions button').forEach(b=>{const txt=b.textContent.trim();if(txt==='↑'||txt==='↓'){b.innerHTML=ffIcon(txt==='↑'?'up':'down');b.setAttribute('aria-label',txt==='↑'?'Move habit up':'Move habit down');b.title=b.getAttribute('aria-label')}});
 document.querySelectorAll('.v5-empty').forEach(e=>{if(!e.querySelector('svg'))e.insertAdjacentHTML('afterbegin',ffIcon(e.closest('#v5DayFocus')?'timer':'inbox'))});
 const list=document.getElementById('habitList');if(!list.children.length)list.innerHTML='<div class="ff-empty">'+ffIcon('habits')+'<strong>'+(!habits.length?'Your next routine starts here.':'You have room to breathe.')+'</strong><span>'+(!habits.length?'Add one habit and choose the days you want to check in.':'No habits are scheduled for today.')+'</span><button type="button" class="v5-small-btn" data-ff-control="openHabit">Add a habit</button></div>';
 const clone=document.getElementById('habitsPageList');if(!clone.querySelector('.habit')&&!clone.querySelector('.ff-empty'))clone.innerHTML=list.innerHTML;
 if(!habits.length&&!document.querySelector('#ffMatrix .ff-empty')){const e=document.createElement('div');e.className='ff-empty';e.innerHTML=ffIcon('habits')+'<strong>A fresh page for better habits.</strong><span>Your daily check-ins will appear here.</span>';document.querySelector('#ffMatrix .ff-scroll')?.before(e)}
 document.querySelectorAll('#ffOverview .ff-ring').forEach(r=>{r.setAttribute('role','img');r.setAttribute('aria-label','Habit consistency: '+r.textContent)});
 const bars=document.querySelector('#ffOverview .ff-bars');if(bars){bars.style.position='relative';if([...bars.querySelectorAll('.ff-bar > span:first-child')].every(e=>e.textContent==='0m')&&!bars.querySelector('.ff-chart-empty')){const empty=document.createElement('div');empty.className='ff-chart-empty';empty.innerHTML=ffIcon('chart')+'<strong>Your focus story starts here.</strong><span>Completed sessions will shape this view.</span>';bars.append(empty)}}
 ffDashboardTimerLabel();
 if(typeof ffBatch2Refresh==='function')ffBatch2Refresh();
}
function ffSyncSelections(){document.querySelectorAll('.pom-mode,.pom-preset,.break-provider').forEach(b=>b.setAttribute('aria-pressed',String(b.classList.contains('active'))))}
document.addEventListener('click',e=>{if(e.target.closest('.pom-mode,.pom-preset,.break-provider'))ffSyncSelections()});
function ffDashboardTimerLabel(){ffSyncSelections();const label=document.querySelector('.timer-label');if(label)label.textContent=pomMode==='study'?'FOCUS SESSION':pomMode==='short'?'SHORT BREAK':'LONG BREAK';if(typeof ffBatch2TimerStatus==='function')ffBatch2TimerStatus();}
const ffRenderProducts=renderProductPages;
const ffRefreshPresentation=ffRefresh;
const ffUpdateDisplay=updatePomodoroDisplay;
// Dialogs keep their existing forms and validation, with focus containment and restoration.
let ffReturnFocus=null;
function ffOpenDialog(id,previous){FF.dialogs.openDialog(id,id==='v5TaskModal'?'#v5TaskName':id==='modal'?'#habitInput':null,previous)}
function ffCloseDialog(){if(FF.dialogs.top)FF.dialogs.close(FF.dialogs.top.id)}

// Refresh date-dependent presentation after an overnight session or returning to the app.
let ffDisplayedDay=v5Today();function ffCheckDay(){if(ffDisplayedDay!==v5Today()){ffDisplayedDay=v5Today();ffGreeting();v5Normalize();FF.refresh();FF.checkReminders?.()}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)ffCheckDay()});window.addEventListener('focus',ffCheckDay);
/* Batch 2 — presentation additions use the existing records and action handlers. */
function ffBatch2Refresh() {
 const crumb=document.getElementById('ffB2Page');if(!crumb)return;
 const active=document.querySelector('.nav button.active');crumb.textContent=ffNavItems[FF.page]?.[1]||(active?ffNavItems[active.dataset.page][1]:'Dashboard');
 const today=v5Today(),scheduled=habits.filter(h=>FF.isHabitDue(h,today)),tasks=FF.tasksOn(today),pending=tasks.filter(t=>!t.done);
 const completedMinutes=v5FocusLog.filter(s=>s.date===today).reduce((n,s)=>n+s.minutes,0);
 const meta=document.getElementById('ffDayMeta');
 const metrics=[
  ['Tasks',tasks.filter(t=>t.done).length,tasks.length],
  ['Habits',scheduled.filter(h=>h.history?.[today]).length,scheduled.length],
  ['Focus',Math.round(completedMinutes),FF.preferences?.focusGoal||60]
 ];
 const signature=JSON.stringify(metrics);
 if(meta.dataset.signature!==signature){
  meta.dataset.signature=signature;
  meta.replaceChildren();
  for(const [label,value,total] of metrics){
   const item=v5Cell('div','snapshot-item');
   item.append(v5Cell('small','',label),v5Cell('strong','',total?value+' / '+total+(label==='Focus'?' min':''):'None due'));
   if(total){
    const meter=v5Cell('progress');
    meter.max=total;meter.value=Math.min(total,value);
    meter.setAttribute('aria-label',label+' today');
    item.append(meter);
   }
   meta.append(item);
  }
 }
 document.getElementById('ffMeterCaption').textContent=Number(document.getElementById('ffDailyPercent').textContent.replace('%',''))===100?'A little progress, well earned.':'One small step at a time.';
 if(!pending.length&&!(scheduled.length+tasks.length&&scheduled.filter(h=>h.done).length+tasks.filter(t=>t.done).length===scheduled.length+tasks.length)){
  document.getElementById('ffDailyTitle').textContent='What will you work on?';
  document.getElementById('ffDailyDescription').textContent='Add a task for today or start a focus session.';
 }
 document.querySelectorAll('.nav button').forEach(b=>{const count=b.dataset.page==='habits'?scheduled.filter(h=>!h.done).length:b.dataset.page==='calendar'?pending.length:0;let badge=b.querySelector('.ff-nav-count');if(count){if(!badge){badge=document.createElement('span');badge.className='ff-nav-count';badge.setAttribute('aria-hidden','true');b.append(badge)}badge.textContent=count;b.title=ffNavItems[b.dataset.page][1]+' · '+count+' remaining today'}else{badge?.remove();b.title=ffNavItems[b.dataset.page][1]}});
 ffBatch2TimerStatus();
}
function ffBatch2TimerStatus() {
 const state=document.getElementById('ffTimerState');if(!state)return;
 const isBreak=pomMode!=='study';
 state.dataset.state=pomRemaining===0?'complete':isBreak?'break':pomRunning?'running':'ready';
 state.textContent=pomRemaining===0?(isBreak?'Break complete':'Session complete'):isBreak?(pomRunning?'Break in progress':'Time to recharge'):pomRunning?'Focus in progress':pomRemaining<pomDuration?'Paused · pick up anytime':'Ready when you are';
}
const ffB2Header=document.createElement('div');ffB2Header.id='ffB2Header';ffB2Header.className='ff-b2-header';ffB2Header.innerHTML='<div class="ff-breadcrumb">'+ffIcon('grid')+'<span>Workspace</span><span class="ff-breadcrumb-separator" aria-hidden="true">/</span><strong id="ffB2Page">Dashboard</strong></div>';
document.querySelector('main > .header').before(ffB2Header);ffB2Header.append(document.getElementById('date'));
const ffB2Quick=document.createElement('button');ffB2Quick.type='button';ffB2Quick.className='add-btn ff-b2-quick';ffB2Quick.innerHTML=ffIcon('play')+'<span>Find your focus</span>';ffB2Quick.onclick=()=>showPage('pomodoro');document.querySelector('.logo').after(ffB2Quick);
const ffB2Shortcut=document.createElement('kbd');ffB2Shortcut.className='ff-search-shortcut';ffB2Shortcut.textContent=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘ K':'Ctrl K';ffB2Shortcut.setAttribute('aria-hidden','true');ffSearchWrap.append(ffB2Shortcut);
ffSearch.setAttribute('aria-keyshortcuts','Control+k Meta+k /');
const ffB2Meter=document.createElement('div');ffB2Meter.className='ff-hero-meter';ffB2Meter.innerHTML='<span class="ff-meter-title">Your daily momentum</span>';document.getElementById('ffDailyRing').before(ffB2Meter);ffB2Meter.append(document.getElementById('ffDailyRing'));ffB2Meter.insertAdjacentHTML('beforeend','<div class="ff-meter-caption"><i class="ff-meter-dot" aria-hidden="true"></i><span id="ffMeterCaption">One small step at a time.</span></div>');
const ffB2Meta=document.createElement('div');ffB2Meta.id='ffDayMeta';ffB2Meta.className='ff-day-meta';document.querySelector('.ff-hero-copy').append(ffB2Meta);
const ffB2TimerBadge=document.createElement('span');ffB2TimerBadge.id='ffTimerState';ffB2TimerBadge.className='ff-timer-state';ffB2TimerBadge.dataset.state='ready';document.querySelector('.timer-label').before(ffB2TimerBadge);
for(const [card,icon] of [[document.querySelector('#dashboardPage #habitList').closest('.card'),'habits'],[document.querySelector('.dashboard-focus-card'),'timer'],[ffGoal,'target']]){const h=card.querySelector('.card-header h2');const span=document.createElement('span');span.className='ff-panel-mark';span.innerHTML=ffIcon(icon);span.setAttribute('aria-hidden','true');h.prepend(span)}
ffBatch2Refresh();

ffDesignRefresh();updateStats();renderProductPages();updatePomodoroStats();


renderHabits();renderV5Planner();


/* Batch 3 — calendar presentation shares the existing task, habit, and focus records. */
(function enhanceFocusFlowCalendar(){
'use strict';
const page=document.getElementById('calendarPage');
let view=['month','week','day'].includes(FFStorage.getItem('focusflowCalendarView'))?FFStorage.getItem('focusflowCalendarView'):'month';
const scrollMemory=new Map();
const el=(tag,cls,text)=>v5Cell(tag,cls,text);
const iconButton=(icon,label,fn,cls='v5-small-btn')=>{const b=el('button',cls);b.type='button';b.innerHTML=ffIcon(icon);b.setAttribute('aria-label',label);b.title=label;b.onclick=fn;return b};
const dateLabel=(day,options)=>v5Parse(day).toLocaleDateString(undefined,options);
const shiftDate=(day,n)=>{const d=v5Parse(day);d.setDate(d.getDate()+n);return v5Date(d)};
const weekStart=day=>{const d=v5Parse(day),start=FF.engagement?.config().weekStart??1;d.setDate(d.getDate()-(d.getDay()-start+7)%7);return v5Date(d)};
const dayTasks=day=>FF.tasksOn(day).filter(t=>FF.student.calendarVisible(t)).sort((a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99')||a.title.localeCompare(b.title));
const timeMinutes=t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t.time||'')?Number(t.time.slice(0,2))*60+Number(t.time.slice(3,5)):null;
const duration=t=>Math.max(5,Math.min(720,Number(t.duration)||30));
const clock=m=>String(Math.floor((m%1440)/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')+(m>=1440?' +1d':'');
function rememberScroll(){const s=document.getElementById('ff3TimeScroll');if(s){scrollMemory.set(s.dataset.period,{top:s.scrollTop,left:s.scrollLeft});while(scrollMemory.size>24)scrollMemory.delete(scrollMemory.keys().next().value)}}
function setView(next){rememberScroll();view=next;FFStorage.setItem('focusflowCalendarView',view);renderV5Planner()}
function selectDate(day,nextView){if(!FF.valid.date(day)){FF.error?.('Choose a date between 1900 and 2199.');return}rememberScroll();v5Selected=day;const d=v5Parse(day);v5Year=d.getFullYear();v5Month=d.getMonth();if(nextView){view=nextView;FFStorage.setItem('focusflowCalendarView',view)}renderV5Planner()}
function changePeriod(n){
 if(view==='month'){const d=new Date(v5Year,v5Month+n,1);const old=v5Parse(v5Selected).getDate();d.setDate(Math.min(old,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));selectDate(v5Date(d))}
 else selectDate(shiftDate(v5Selected,n*(view==='week'?7:1)));
}
function addTask(day,time){if(FF.student.enabled){FF.student.newAcademicTask('study',{date:day,time:time||''});return}if(v5Selected!==day){selectDate(day);document.querySelector('.ff3-day-track[data-date="'+day+'"]')?.closest('.ff3-time-inner')?.querySelector('.ff3-time-add[aria-label="Add task on '+day+'"]')?.focus()}openTaskEditor();if(time)document.getElementById('v5TaskTime').value=time}
function taskButton(t,cls){const b=el('button',cls+' '+t.priority+(t.done?' done':''));b.type='button';b.dataset.taskId=t.id;b.dataset.ffFocusKey='calendar-task:'+t.id;b.title=t.title+' · '+(t.time||'Any time')+' · '+duration(t)+' min · '+t.priority+' priority'+(t.done?' · completed':'');b.setAttribute('aria-label','Edit '+b.title);b.onclick=()=>openTaskEditor(t.id);FF.student.bindCalendarTask(b,t);return b}
function progressRing(value,label,cls=''){const ring=el('div','ff3-ring '+cls);ring.style.setProperty('--ring-fill',(value===null?0:value)+'%');ring.setAttribute('role','img');ring.setAttribute('aria-label',label+': '+(value===null?'No scheduled check-ins yet':value+'%'));ring.append(el('strong','',value===null?'—':value+'%'));return ring}
function renderMetrics(){
 const monthKey=String(v5Year)+'-'+String(v5Month+1).padStart(2,'0');const tasks=v5Tasks.filter(t=>t.date.startsWith(monthKey+'-'));const done=tasks.filter(t=>t.done).length;
 let eligible=0,checked=0;const from=monthKey+'-01',last=v5Date(new Date(v5Year,v5Month+1,0)),to=last<v5Today()?last:v5Today();for(const h of habits){const p=FF.habitProgress(h,from,to);eligible+=p.due;checked+=p.done}
 const sessions=v5FocusLog.filter(s=>s.date.startsWith(monthKey+'-'));const minutes=sessions.reduce((n,s)=>n+s.minutes,0);
 const box=document.getElementById('ff3Metrics');box.replaceChildren();
 const make=(label,value,detail,visual)=>{const c=el('div','ff3-metric');const copy=el('div','ff3-metric-copy');copy.append(el('span','ff3-metric-label',label),el('strong','',value),el('small','',detail));c.append(visual,copy);box.append(c)};
 make('Monthly tasks',done+' / '+tasks.length,'Completed this month',progressRing(tasks.length?Math.round(done/tasks.length*100):0,'Monthly task completion','sage'));
 make('Habit consistency',eligible?Math.round(checked/eligible*100)+'%':'—',checked+' of '+eligible+' check-ins to date',progressRing(eligible?Math.round(checked/eligible*100):null,'Monthly habit consistency','lavender'));
 const focus=el('span','ff3-focus-mark');focus.innerHTML=ffIcon('timer');make('Time well spent',minutes>=60?Math.floor(minutes/60)+'h '+minutes%60+'m':minutes+'m',sessions.length+' completed focus '+(sessions.length===1?'session':'sessions'),focus);
}
function renderMonth(){
 const grid=document.getElementById('v5Calendar');grid.className='v5-calendar ff3-month-grid';grid.replaceChildren();
 Array.from({length:7},(_,i)=>['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][(i+(FF.engagement?.config().weekStart??1))%7]).forEach(x=>grid.append(el('div','ff3-weekday',x)));
 const first=new Date(v5Year,v5Month,1),offset=(first.getDay()-(FF.engagement?.config().weekStart??1)+7)%7;first.setDate(1-offset);
 for(let i=0;i<42;i++){
  const d=new Date(first);d.setDate(first.getDate()+i);const key=v5Date(d);const tasks=dayTasks(key),items=[...FF.events.on(key).map(event=>({kind:'event',event,time:event.time})),...FF.student.calendarItems(tasks,key)];const outside=d.getMonth()!==v5Month;
  const types=new Map();
  for(const item of items){
   if(!types.has(item.kind))types.set(item.kind,{first:item,count:0});
   types.get(item.kind).count++;
  }
  const summary=[...types].map(([kind,{count}])=>count+' '+(kind==='deadline'?'due marker':kind)+(count===1?'':'s')).join(', ');
  // Reserve one preview per kind, then fill the remaining slots in agenda order.
  const previews=new Set([...types.values()].map(type=>type.first));
  for(const item of items){if(previews.size>=3)break;previews.add(item)}
  const visible=[...previews].sort((a,b)=>(a.time||(a.kind==='event'?'':'99:99')).localeCompare(b.time||(b.kind==='event'?'':'99:99')));
  const cell=el('div','ff3-day-cell'+(outside?' outside':'')+(key===v5Selected?' selected':'')+(key===v5Today()?' today':'')+([0,6].includes(d.getDay())?' weekend':''));cell.dataset.date=key;
  const date=el('button','ff3-date',String(d.getDate()));date.type='button';date.setAttribute('aria-label',key);if(key===v5Today())date.setAttribute('aria-current','date');date.setAttribute('aria-pressed',String(key===v5Selected));date.dataset.ffFocusKey='calendar-date:'+key;date.tabIndex=key===v5Selected?0:-1;date.onkeydown=e=>{const steps={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7};if(!(e.key in steps))return;e.preventDefault();const target=shiftDate(key,steps[e.key]);selectDate(target);document.querySelector('#v5Calendar .ff3-date[aria-label="'+target+'"]')?.focus({preventScroll:true});if(FF.ready)FF.renderExtras()};date.title=dateLabel(key,{weekday:'long',month:'long',day:'numeric',year:'numeric'})+' · '+items.length+' scheduled items and due markers';date.onclick=()=>selectDate(key);cell.append(date);
  const events=el('div','ff3-day-events');for(const item of visible){if(item.kind==='event'){events.append(FF.events.button(item.event));continue}const t=item.task;if(item.kind==='deadline'){events.append(FF.student.deadlineButton(t));continue}const b=taskButton(t,'ff3-month-event');const mark=el('span','ff3-event-mark');if(t.done)mark.innerHTML=ffIcon('check');else mark.textContent='';b.append(mark);if(t.time)b.append(el('span','ff3-event-time',t.time));b.append(el('span','ff3-event-title',t.title));events.append(b)}
  cell.append(events);
  if(items.length){
   const hidden=items.length-visible.length;
   const more=el('button','ff3-more'+(hidden?'':' ff3-more-mobile'));more.type='button';
   more.setAttribute('aria-label','Open day '+key+' · '+summary);more.title=summary;
   if(hidden)more.append(el('span','ff3-more-text','+'+hidden+' more'));
   const compact=el('span','ff3-more-compact');compact.setAttribute('aria-hidden','true');
   for(const kind of types.keys()){const mark=el('i','ff3-kind');mark.dataset.kind=kind;compact.append(mark)}
   compact.append(el('span','',items.length>99?'99+':String(items.length)));more.append(compact);
   more.onclick=()=>{selectDate(key,'day');document.querySelector('.ff3-time-date[aria-pressed=true]')?.focus()};cell.append(more);
  }
  FF.student.bindCalendarDrop(cell,key);cell.onclick=e=>{if(e.target===cell||e.target===events)selectDate(key)};grid.append(cell);
 }
}
function timelineSegments(day){if(FF.student.enabled)return FF.student.timelineSegments(day);
 const previous=shiftDate(day,-1);const segments=[];
 for(const t of v5Tasks){const start=timeMinutes(t);if(start===null)continue;const end=start+duration(t);if(t.date===day)segments.push({task:t,start,end:Math.min(1440,end),carry:false,continues:end>1440});else if(t.date===previous&&end>1440)segments.push({task:t,start:0,end:end-1440,carry:true,continues:false})}
 return segments.sort((a,b)=>a.start-b.start||b.end-a.end);
}
function placeSegments(segments){
 // Minimum visible heights participate in lane allocation, keeping short events apart.
 const groups=[];let group=[],until=-1;
 for(const item of segments){item.visualEnd=Math.max(item.end,item.start+28);if(group.length&&item.start>=until){groups.push(group);group=[];until=-1}group.push(item);until=Math.max(until,item.visualEnd)}if(group.length)groups.push(group);
 for(const items of groups){const ends=[];for(const item of items){let lane=ends.findIndex(end=>end<=item.start);if(lane<0)lane=ends.length;ends[lane]=item.visualEnd;item.lane=lane}for(const item of items){item.lanes=ends.length;item.overlap=!item.task.done&&items.some(other=>other!==item&&!other.task.done&&other.start<item.end&&other.end>item.start)}}
 return segments;
}
function renderTimeline(){
 const host=document.getElementById('ff3TimeView');host.replaceChildren();if(view==='month')return;
 const days=view==='week'?ffDates(v5Parse(weekStart(v5Selected)),7):[v5Selected];const period=view+'-'+days[0];
 const scroller=el('div','ff3-time-scroll');scroller.id='ff3TimeScroll';scroller.dataset.period=period;scroller.tabIndex=0;scroller.setAttribute('aria-label',view==='week'?'Weekly schedule, scroll for all days and hours':'Daily schedule, scroll for all hours');
 const inner=el('div','ff3-time-inner '+(view==='week'?'week':'day'));inner.style.setProperty('--day-columns',days.length);
 const head=el('div','ff3-time-head');head.append(el('span','ff3-time-corner','24h'));
 for(const day of days){const c=el('div','ff3-time-dayhead'+(day===v5Selected?' selected':''));const choose=el('button','ff3-time-date');choose.type='button';choose.append(el('small','',dateLabel(day,{weekday:'short'})),el('strong','',String(v5Parse(day).getDate())));choose.setAttribute('aria-label','Select '+day);choose.setAttribute('aria-pressed',String(day===v5Selected));choose.onclick=()=>selectDate(day);c.append(choose,iconButton('plus','Add task on '+day,()=>addTask(day),'ff3-time-add'));head.append(c)}
 const shelf=el('div','ff3-time-shelf');inner.append(head);FF.events.weekRow(shelf,days);
 if(days.some(day=>dayTasks(day).some(t=>timeMinutes(t)===null))){const untimed=el('div','ff3-untimed');untimed.append(el('span','ff3-untimed-label','Any time'));for(const day of days){const c=el('div','ff3-untimed-cell');for(const t of dayTasks(day).filter(t=>timeMinutes(t)===null)){const b=taskButton(t,'ff3-untimed-task');b.textContent=t.title;c.append(b)}untimed.append(c)}shelf.append(untimed)}
 if(shelf.childElementCount)inner.append(shelf);
 const body=el('div','ff3-time-body');const axis=el('div','ff3-hour-axis');for(let hour=0;hour<24;hour++){const label=el('span','ff3-hour-label',clock(hour*60));label.style.top=hour*56+'px';axis.append(label)}body.append(axis);
 for(const day of days){const track=el('div','ff3-day-track'+(day===v5Today()?' is-today':''));track.dataset.date=day;for(let hour=0;hour<24;hour++){const line=el('span','ff3-hour-line');line.style.top=hour*56+'px';track.append(line)}
  for(const item of placeSegments(timelineSegments(day))){const t=item.task,b=taskButton(t,'ff3-time-event');b.dataset.start=item.start;b.dataset.end=item.end;b.dataset.lane=item.lane;b.dataset.lanes=item.lanes;b.style.top=item.start/60*56+'px';b.style.height=Math.max(24,(item.end-item.start)/60*56-3)+'px';b.style.left='calc('+item.lane/item.lanes*100+'% + 3px)';b.style.width='calc('+100/item.lanes+'% - 6px)';if(item.end-item.start<50)b.classList.add('compact');if(item.carry)b.classList.add('carry');
   b.append(el('strong','',t.title),el('small','',(item.carry?'Continues · ':t.time+' · ')+duration(t)+'m'+(item.continues?' · +1 day':'')+(item.overlap?' · overlaps':'')+(item.clockChange?' · clock change':'')));b.title+=' · '+(FF.student.enabled?'Ends '+new Date(item.actualEnd).toLocaleString()+(item.clockChange?' · local clock changes during this block':''):item.carry?'Continued from previous day; ends '+clock(item.end):'Ends '+clock(timeMinutes(t)+duration(t)));b.setAttribute('aria-label','Edit '+b.title+(item.continues?' · continues into the next day':'')+(item.overlap?' · overlaps another task':''));if(item.carry||item.continues){const tag=el('span','ff3-overnight-tag',item.carry?'cont.':'+1d');tag.setAttribute('aria-hidden','true');b.append(tag)}track.append(b)}
  FF.student.bindCalendarDrop(track,day,true);track.ondblclick=e=>{if(e.target.closest('.ff3-time-event'))return;const y=e.clientY-track.getBoundingClientRect().top;const m=Math.max(0,Math.min(1425,Math.round(y/56*60/15)*15));addTask(day,clock(m))};body.append(track)}
 inner.append(body);scroller.append(inner);host.append(scroller);
 const saved=scrollMemory.get(period);scroller.scrollTop=saved?saved.top:7*56;scroller.scrollLeft=saved?saved.left:0;
}
function renderDayDetails(){
 const tasks=dayTasks(v5Selected),done=tasks.filter(t=>t.done).length;const progress=document.getElementById('ff3DayProgress');progress.replaceChildren();progress.append(progressRing(tasks.length?Math.round(done/tasks.length*100):0,'Selected day task completion','sage'));const info=el('div');info.append(el('strong','',done+' of '+tasks.length+' tasks done'),el('small','',tasks.length&&done===tasks.length?'A little progress, well earned.':'One clear next step is enough.'));progress.append(info);
 const rows=[...document.querySelectorAll('#v5Agenda .v5-task')];rows.forEach((row,i)=>{row.dataset.priority=tasks[i]?.priority||'normal'});
 const box=document.getElementById('v5DayHabits');box.replaceChildren();const due=habits.filter(h=>FF.isHabitDue(h,v5Selected));if(!due.length)box.append(el('p','ff3-empty','No habits scheduled for this day.'));
 for(const h of due){const label=el('label','ff3-habit-check');const check=el('input');check.type='checkbox';check.checked=!!h.history[v5Selected];check.disabled=v5Selected>v5Today();check.setAttribute('aria-label','Complete '+h.name+' on '+v5Selected);if(check.disabled)check.title='Future check-ins are disabled';check.onchange=()=>FF.setHabitDay(h.id,v5Selected,check.checked?'done':'open');label.append(check,el('span','',h.name));box.append(label)}
 const note=document.getElementById('ff3DayNote'),noteDay=v5Selected;const loadedNotes=v5Load('focusflowPlannerNotes',{});const notesMap=loadedNotes&&typeof loadedNotes==='object'&&!Array.isArray(loadedNotes)?loadedNotes:{};if(note.dataset.date!==v5Selected){note.value=typeof notesMap[noteDay]==='string'?notesMap[noteDay]:'';note.dataset.date=v5Selected;document.getElementById('ff3NoteStatus').textContent='Saved on this device.'}
 note.oninput=()=>{try{const loaded=v5Load('focusflowPlannerNotes',{});const all=loaded&&typeof loaded==='object'&&!Array.isArray(loaded)?loaded:{};all[noteDay]=note.value;if(!FFStorage.setItem('focusflowPlannerNotes',JSON.stringify(all)))throw Error('Storage unavailable');const status=document.getElementById('ff3NoteStatus');if(status.textContent!=='Saved on this device.')status.textContent='Saved on this device.'}catch{document.getElementById('ff3NoteStatus').textContent='Could not save notes. Browser storage may be full.'}};
}
function renderInsights(){
 const box=document.getElementById('ff3HabitBreakdown');box.replaceChildren();const count=new Date(v5Year,v5Month+1,0).getDate();const ranked=habits.map(h=>{const from=v5Date(new Date(v5Year,v5Month,1)),last=v5Date(new Date(v5Year,v5Month+1,0));return {h,rate:FF.habitProgress(h,from,last<v5Today()?last:v5Today()).rate}}).sort((a,b)=>(b.rate??-1)-(a.rate??-1));
 if(!ranked.length)box.append(el('p','ff3-empty','Your habit rhythm will appear here.'));
 for(const {h,rate} of ranked.slice(0,4)){const row=el('div','ff3-habit-rate');const top=el('div');const name=el('span','',h.name);name.title=h.name;top.append(name,el('b','',rate===null?'—':rate+'%'));const bar=el('div','ff3-mini-progress');bar.setAttribute('role','progressbar');bar.setAttribute('aria-label',h.name+' monthly habit completion');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');bar.setAttribute('aria-valuenow',String(rate??0));const fill=el('i');fill.style.width=(rate??0)+'%';bar.append(fill);row.append(top,bar);box.append(row)}
 const upcoming=document.getElementById('ff3Upcoming');upcoming.replaceChildren();const next=v5Tasks.filter(t=>!t.done&&t.date>v5Selected).sort((a,b)=>(a.date+(a.time||'99')).localeCompare(b.date+(b.time||'99'))).slice(0,3);
 if(!next.length)upcoming.append(el('p','ff3-empty','Nothing else planned. Leave a little room.'));
 for(const t of next){const b=el('button','ff3-upcoming');b.type='button';const date=el('span','ff3-upcoming-date');date.append(el('b','',String(v5Parse(t.date).getDate())),el('small','',dateLabel(t.date,{month:'short'})));const copy=el('span','ff3-upcoming-copy');copy.append(el('strong','',t.title),el('small','',t.time||'Any time'));b.append(date,copy);b.title=t.title;b.setAttribute('aria-label','View '+t.title+' on '+t.date);b.onclick=()=>selectDate(t.date,'day');upcoming.append(b)}
}
function renderCalendar(){
 page.dataset.calendarView=view;document.getElementById('ff3MonthContext').textContent=new Date(v5Year,v5Month,1).toLocaleDateString(undefined,{month:'long',year:'numeric'});
 const label=document.getElementById('v5MonthLabel');if(view==='month')label.textContent=new Date(v5Year,v5Month,1).toLocaleDateString(undefined,{month:'long',year:'numeric'});else if(view==='day')label.textContent=dateLabel(v5Selected,{weekday:'short',month:'short',day:'numeric',year:'numeric'});else{const start=weekStart(v5Selected),end=shiftDate(start,6);label.textContent=dateLabel(start,{month:'short',day:'numeric',...(start.slice(0,4)!==end.slice(0,4)?{year:'numeric'}:{})})+' – '+dateLabel(end,{month:'short',day:'numeric',year:'numeric'})}
 document.querySelectorAll('.ff3-view-button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
 for(const [id,n] of [['ff3Previous',-1],['ff3Next',1]]){const b=document.getElementById(id);b.setAttribute('aria-label',(n<0?'Previous ':'Next ')+view);b.title=b.getAttribute('aria-label')}
 document.getElementById('ff3JumpDate').value=v5Selected;
 document.getElementById('ffPlannerSelection').textContent='Selected: '+dateLabel(v5Selected,{weekday:'short',month:'short',day:'numeric'});document.getElementById('v5Calendar').hidden=view!=='month';document.getElementById('ff3TimeView').hidden=view==='month';document.getElementById('v502Week').hidden=view!=='month';
 renderMetrics();if(view==='month')renderMonth();renderTimeline();renderDayDetails();renderInsights();FF.events.agenda(v5Selected);
 document.getElementById('ff3ViewHint').textContent=view==='month'?'Choose a date for its agenda. Use the item count or “more” to open Day view.':(matchMedia('(pointer: coarse)').matches?'Use + to plan a block. Swipe to see more days and hours.':'Timed tasks use their saved duration. Double-click empty space to plan a block.');
}
// Retain the existing agenda controls and IDs; restructure only their presentation.
page.querySelector('.product-page-head h1').textContent='Calendar & planner';page.querySelector('.product-page-head p').textContent='A little structure. A lot more breathing room.';
const header=page.querySelector('.product-page-head');header.insertAdjacentHTML('beforebegin','<div class="ff3-page-kicker">PLAN WITH INTENTION <span id="ff3MonthContext"></span></div>');
const metrics=el('section','ff3-metrics');metrics.id='ff3Metrics';metrics.setAttribute('aria-label','Monthly progress');header.after(metrics);
const layout=page.querySelector('.v5-planner');layout.classList.add('ff3-layout');const board=layout.children[0];board.classList.add('ff3-board');
const monthHead=board.querySelector('.v5-month-head');const oldLabel=document.getElementById('v5MonthLabel');const today=monthHead.querySelector('button:last-child');
const controls=el('div','ff3-period-controls');const previous=iconButton('arrow','Previous month',()=>changePeriod(-1));previous.id='ff3Previous';previous.classList.add('ff3-previous');const next=iconButton('arrow','Next month',()=>changePeriod(1));next.id='ff3Next';controls.append(previous,next,oldLabel);monthHead.replaceChildren(controls);
const modes=el('div','ff3-view-switch');modes.setAttribute('role','group');modes.setAttribute('aria-label','Calendar view');for(const mode of ['month','week','day']){const b=el('button','ff3-view-button',mode[0].toUpperCase()+mode.slice(1));b.type='button';b.dataset.view=mode;b.onclick=()=>setView(mode);modes.append(b)}
const actions=el('div','ff3-calendar-actions');actions.append(today,modes);monthHead.append(actions);
const tools=el('div','ff3-tools');const legend=el('div','ff3-legend');legend.setAttribute('role','group');legend.setAttribute('aria-label','Calendar key');for(const [cls,text] of [['high','High priority'],['normal','Normal task'],['low','Low priority']]){const item=el('span',cls);item.append(el('i'),document.createTextNode(text));legend.append(item)}
for(const [kind,label] of [['event','Event'],['deadline','Due marker']]){const item=el('span'),mark=el('i','ff3-kind');mark.dataset.kind=kind;item.append(mark,document.createTextNode(label));legend.append(item)}
const jump=el('input');jump.type='date';jump.min='1900-01-01';jump.max='2199-12-31';jump.id='ff3JumpDate';jump.setAttribute('aria-label','Jump to date');jump.onchange=()=>{if(FF.valid.date(jump.value))selectDate(jump.value)};const dateControl=el('label','ff-planner-date','Jump to date');dateControl.append(jump);
 const selection=el('p','product-muted');selection.id='ffPlannerSelection';selection.setAttribute('role','status');
 tools.append(legend,dateControl,selection);monthHead.after(tools);
const timeline=el('div');timeline.id='ff3TimeView';timeline.hidden=true;document.getElementById('v5Calendar').after(timeline);const hint=el('p','ff3-view-hint');hint.id='ff3ViewHint';board.append(hint);
const agendaCard=layout.children[1];agendaCard.classList.add('ff3-agenda-card');const inspector=el('div','ff3-inspector');inspector.setAttribute('role','group');inspector.setAttribute('aria-label','Selected day planner');layout.append(inspector);inspector.append(agendaCard);
const dayProgress=el('div','ff3-day-progress');dayProgress.id='ff3DayProgress';agendaCard.querySelector('.card-header').after(dayProgress);
const rituals=el('section','product-card ff3-rituals');for(const id of ['v5DayHabits','v5DayFocus']){const target=document.getElementById(id);const title=target.previousElementSibling;if(title?.tagName==='H3'){title.removeAttribute('style');rituals.append(title)}rituals.append(target)}inspector.append(rituals);
const notes=el('section','product-card ff3-notes');notes.innerHTML='<label for="ff3DayNote">Day notes</label><p>A thought, a small win, or a little reminder.</p><textarea id="ff3DayNote" maxlength="2000" rows="3" placeholder="Make a little room for your thoughts…"></textarea><span id="ff3NoteStatus" role="status">Saved on this device.</span>';inspector.append(notes);
const insights=el('section','product-card ff3-insights');insights.innerHTML='<div class="ff3-insight-head"><h3>Habit rhythm</h3><span>This month</span></div><div id="ff3HabitBreakdown"></div><h3>Up next</h3><div id="ff3Upcoming"></div>';const habitLink=el('button','v5-small-btn ff3-habit-link','Open habit tracker');habitLink.type='button';habitLink.onclick=()=>{ffMonth=new Date(v5Year,v5Month,1);ffHabits();showPage('habits')};insights.append(habitLink);layout.append(insights);
const weekly=document.getElementById('ffTimeWeek');const details=el('details','ff3-week-details');const summary=el('summary');summary.innerHTML=ffIcon('calendar')+'<span>Weekly task board</span><small>Planned totals, priorities, and overlap checks</small>';details.append(summary);weekly.before(details);details.append(weekly);details.addEventListener('toggle',()=>{if(details.open)ffWeek()});
const legacyRender=renderV5Planner;FF.calendar={render(){rememberScroll();FF.ensureOccurrences();FF.renderAgenda();renderCalendar();v502RenderWeek();if(document.querySelector('.ff3-week-details')?.open)ffWeek();FF.student.renderCalendar(view)},selectDate,setView};
renderV5Planner();
})();



Object.assign(ffIconPaths,{"expand": "<path d=\"m21 21-6-6m6 6v-4.8m0 4.8h-4.8\" /> <path d=\"M3 16.2V21m0 0h4.8M3 21l6-6\" /> <path d=\"M21 7.8V3m0 0h-4.8M21 3l-6 6\" /> <path d=\"M3 7.8V3m0 0h4.8M3 3l6 6\" />", "minimize": "<path d=\"M8 3v3a2 2 0 0 1-2 2H3\" /> <path d=\"M21 8h-3a2 2 0 0 1-2-2V3\" /> <path d=\"M3 16h3a2 2 0 0 1 2 2v3\" /> <path d=\"M16 21v-3a2 2 0 0 1 2-2h3\" />", "bell": "<path d=\"M10.268 21a2 2 0 0 0 3.464 0\" /> <path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\" />", "bell-off": "<path d=\"M10.268 21a2 2 0 0 0 3.464 0\" /> <path d=\"M17 17H4a1 1 0 0 1-.74-1.673C4.59 13.956 6 12.499 6 8a6 6 0 0 1 .258-1.742\" /> <path d=\"m2 2 20 20\" /> <path d=\"M8.668 3.01A6 6 0 0 1 18 8c0 2.687.77 4.653 1.707 6.05\" />", "pause": "<rect x=\"14\" y=\"4\" width=\"4\" height=\"16\" rx=\"1\" /> <rect x=\"6\" y=\"4\" width=\"4\" height=\"16\" rx=\"1\" />", "x": "<path d=\"M18 6 6 18\" /> <path d=\"m6 6 12 12\" />"});
/* Batch 3 — independent paused modes, completion chime, immersive view, and break choices. */
(function enhanceFocusFlowTimer(){
'use strict';
const names={study:'Focus session',short:'Short break',long:'Long break'};
let soundEnabled=FFStorage.getItem('focusflowCompletionSound')!=='off',audio=null,pendingBreak=null,immersiveOpen=false,ownsFullscreen=false,returnFocus=null,oldOverflow='',oldInert=false,oldScroll=0;
const soundNodes=new Set();
const makeButton=(name,label,fn,cls='ff3-timer-icon')=>{const b=document.createElement('button');b.type='button';b.className=cls;b.innerHTML=ffIcon(name);b.setAttribute('aria-label',label);b.title=label;b.onclick=fn;return b};
const text=(node,value)=>{if(node.textContent!==value)node.textContent=value};
function unlockSound(){
 if(!soundEnabled)return;
 try{const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;audio=audio||new Ctx();if(audio.state==='suspended')audio.resume().catch(()=>{})}catch{}
}
function chime(){
 if(!soundEnabled)return;unlockSound();if(!audio||audio.state==='closed')return;
 try{const start=audio.currentTime;[659.25,783.99,987.77].forEach((frequency,i)=>{const oscillator=audio.createOscillator(),gain=audio.createGain(),at=start+i*.23;oscillator.type='sine';oscillator.frequency.value=frequency;gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(.055,at+.015);gain.gain.exponentialRampToValueAtTime(.001,at+.7);oscillator.connect(gain);gain.connect(audio.destination);soundNodes.add(oscillator);oscillator.onended=()=>{soundNodes.delete(oscillator);oscillator.disconnect();gain.disconnect()};oscillator.start(at);oscillator.stop(at+.75)})}catch{}
}
function toggleSound(){soundEnabled=!soundEnabled;FFStorage.setItem('focusflowCompletionSound',soundEnabled?'on':'off');if(soundEnabled)unlockSound();else for(const node of soundNodes){try{node.stop()}catch{}}syncSoundControls()}
function syncSoundControls(){document.querySelectorAll('.ff3-completion-sound').forEach(b=>{b.innerHTML=ffIcon(soundEnabled?'bell':'bell-off');b.setAttribute('aria-pressed',String(soundEnabled));b.setAttribute('aria-label','Completion sound '+(soundEnabled?'on':'off'));b.title='Completion sound '+(soundEnabled?'on':'off')})}
const overlay=document.createElement('section');overlay.id='ff3ImmersiveTimer';overlay.className='ff3-immersive';overlay.hidden=true;overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-labelledby','ff3ImmersiveTitle');
overlay.innerHTML='<header class="ff3-immersive-top"><span class="ff3-immersive-brand">FocusFlow<span>A little space to focus.</span></span><div class="ff3-immersive-tools"></div></header><div class="ff3-immersive-center"><div class="ff3-immersive-modes" role="group" aria-label="Timer mode"></div><h2 id="ff3ImmersiveTitle">Focus session</h2><div id="ff3ImmersiveTime" class="ff3-immersive-time" role="timer" aria-live="off">25:00</div><p id="ff3ImmersiveStatus" aria-live="polite">Ready when you are</p><div class="ff3-immersive-progress" role="progressbar" aria-label="Session progress" aria-valuemin="0" aria-valuemax="100"><i></i></div><div class="ff3-immersive-actions"></div></div><footer class="ff3-immersive-footer"><span>One thing at a time.</span><span><kbd>Esc</kbd> to return</span></footer>';
document.body.append(overlay);
const immersiveSound=makeButton('bell','Completion sound on',toggleSound,'ff3-timer-icon ff3-completion-sound');
const exit=makeButton('minimize','Exit expanded timer',()=>closeImmersive(),'ff3-timer-icon ff3-immersive-exit');overlay.querySelector('.ff3-immersive-tools').append(immersiveSound,exit);
for(const mode of ['study','short','long']){const b=document.createElement('button');b.type='button';b.className='ff3-immersive-mode';b.dataset.mode=mode;b.textContent=mode==='study'?'Focus':names[mode];b.onclick=()=>setPomodoroMode(mode);overlay.querySelector('.ff3-immersive-modes').append(b)}
const immersiveStart=makeButton('play','Start timer',()=>togglePomodoro(),'ff3-immersive-start');immersiveStart.id='ff3ImmersiveStart';
const immersiveReset=makeButton('timer','Reset timer',()=>resetPomodoro(),'ff3-immersive-reset');immersiveReset.innerHTML=ffIcon('timer')+'<span>Reset</span>';overlay.querySelector('.ff3-immersive-actions').append(immersiveStart,immersiveReset);
const toast=document.createElement('section');toast.id='ff3BreakOffer';toast.className='ff3-break-offer';toast.hidden=true;toast.setAttribute('aria-label','Break complete');
toast.innerHTML='<div class="ff3-break-heading">'+ffIcon('headphones')+'<strong>Break complete</strong><span id="ff3BreakCountdown" aria-hidden="true">15s</span></div><p id="ff3BreakMessage" role="status" aria-live="polite"></p><div class="ff3-break-actions"><button type="button" id="ff3StopBreakMusic">Stop music</button><button type="button" id="ff3ExtendBreak">+5 minutes</button></div><small id="ff3BreakHelp"></small>';document.body.append(toast);
function hideBreakOffer(){
 if(!pendingBreak)return;clearTimeout(pendingBreak.timeout);clearInterval(pendingBreak.interval);pendingBreak=null;const focused=toast.contains(document.activeElement);toast.hidden=true;
 if(focused){if(immersiveOpen)immersiveStart.focus();else if(document.getElementById('pomodoroPage').style.display!=='none')document.getElementById('pomodoroStartBtn').focus();else document.querySelector('.nav button.active')?.focus()}
}
function finishBreak(automatic=false){if(!pendingBreak)return;hideBreakOffer();stopBreakMusic(automatic?'Break finished: music stopped after 15 seconds.':'Break finished: music stopped.');showPomodoroNotice(automatic?'Break finished. Music stopped after 15 seconds.':'Break finished. Ready when you are.');syncImmersive();FF.renderTimerContext?.()}
function checkBreakDeadline(){if(!pendingBreak)return;const left=Math.max(0,Math.ceil((pendingBreak.deadline-Date.now())/1000));text(document.getElementById('ff3BreakCountdown'),left+'s');if(left===0)finishBreak(true)}
function offerBreakChoice(){
 hideBreakOffer();const musicLoaded=!!document.querySelector('#breakMusicEmbed iframe');pendingBreak={mode:pomMode,deadline:Date.now()+15000,timeout:null,interval:null};
 text(document.getElementById('ff3BreakMessage'),musicLoaded?'Stop your music now, or enjoy five more minutes?':'Ready to return to focus, or take five more minutes?');
 text(document.getElementById('ff3StopBreakMusic'),musicLoaded?'Stop music':'Finish break');text(document.getElementById('ff3BreakHelp'),musicLoaded?'Music stops automatically if you don’t choose within 15 seconds.':'This reminder closes automatically after 15 seconds.');text(document.getElementById('ff3BreakCountdown'),'15s');
 (immersiveOpen?overlay:document.body).append(toast);toast.hidden=false;pendingBreak.timeout=setTimeout(()=>finishBreak(true),15000);
}
document.getElementById('ff3StopBreakMusic').onclick=()=>finishBreak(false);
document.getElementById('ff3ExtendBreak').onclick=()=>{if(!pendingBreak)return;if(Date.now()>=pendingBreak.deadline){finishBreak(true);return}const mode=pendingBreak.mode;hideBreakOffer();if(pomMode!==mode)setPomodoroMode(mode);FF.timer.extendBreak(mode);showPomodoroNotice('Five more minutes. Your music can keep playing.')};
function syncImmersive(){
 const mins=Math.floor(pomRemaining/60),seconds=pomRemaining%60;text(document.getElementById('ff3ImmersiveTime'),String(mins).padStart(2,'0')+':'+String(seconds).padStart(2,'0'));text(document.getElementById('ff3ImmersiveTitle'),names[pomMode]);
 const state=pomRemaining===0?(pomMode==='study'?'Session complete. A moment well spent.':'Break complete. Choose what comes next.'):pomRunning?(pomMode==='study'?'A little less noise. A little more focus.':'Take a breath. You’ve earned it.'):pomRemaining<pomDuration?'Paused. Your time is right here.':'Ready when you are.';
 text(document.getElementById('ff3ImmersiveStatus'),state);const percent=pomDuration?Math.max(0,Math.min(100,(1-pomRemaining/pomDuration)*100)):0;const progress=overlay.querySelector('.ff3-immersive-progress');progress.setAttribute('aria-valuenow',String(Math.round(percent)));progress.firstElementChild.style.width=percent+'%';
 immersiveStart.innerHTML=ffIcon(pomRunning?'pause':'play')+'<span>'+(pomRunning?'Pause':'Start')+'</span>';immersiveStart.setAttribute('aria-label',pomRunning?'Pause timer':'Start timer');
 overlay.querySelectorAll('.ff3-immersive-mode').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===pomMode)));
 if(!pomRunning&&pomRemaining>0&&pomRemaining<pomDuration)document.getElementById('pomodoroStatus').textContent='Paused. Your remaining time is saved.';
}
async function openImmersive(){if(immersiveOpen)return;oldScroll=window.scrollY;immersiveOpen=true;FF.dialogs.openDialog(overlay.id,immersiveStart);if(pendingBreak)overlay.append(toast);syncImmersive();if(!document.fullscreenElement&&document.documentElement.requestFullscreen){try{await document.documentElement.requestFullscreen();ownsFullscreen=true;if(!immersiveOpen&&document.fullscreenElement){ownsFullscreen=false;await document.exitFullscreen()}}catch{ownsFullscreen=false}}}
function closeImmersive(exitNative=true){if(!immersiveOpen)return;immersiveOpen=false;if(pendingBreak)document.body.append(toast);FF.dialogs.close(overlay.id);if(exitNative&&ownsFullscreen&&document.fullscreenElement){ownsFullscreen=false;document.exitFullscreen().catch(()=>{})}else ownsFullscreen=false;window.scrollTo(0,oldScroll)}
document.addEventListener('fullscreenchange',()=>{if(immersiveOpen&&ownsFullscreen&&!document.fullscreenElement)closeImmersive(false)});

const tools=document.createElement('div');tools.className='ff3-timer-tools';const caption=document.createElement('span');caption.textContent='YOUR FOCUS WORKSPACE';const right=document.createElement('div');right.append(makeButton('bell','Completion sound on',toggleSound,'ff3-timer-icon ff3-completion-sound'),makeButton('expand','Expand timer',openImmersive));tools.append(caption,right);document.querySelector('.pomodoro-modes').before(tools);
const dashExpand=makeButton('expand','Expand dashboard timer',e=>{e.stopPropagation();openImmersive()},'ff3-timer-icon ff3-dashboard-expand');document.querySelector('.dashboard-focus-card .card-header').append(dashExpand);
FF.timerUI={unlockSound,chime,hideBreakOffer,offerBreakChoice,checkBreakDeadline,sync:syncImmersive,openImmersive,closeImmersive};
syncSoundControls();updatePomodoroDisplay();
})();



