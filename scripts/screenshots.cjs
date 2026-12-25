// Fixed, fictional data in a disposable browser context. No profile or service is accessed.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const html = require('node:child_process').execFileSync('python3',
  ['-c','from build import render; import sys; sys.stdout.buffer.write(render(demo=True))'],
  {cwd:root,maxBuffer:4*1024*1024});
const today = '2026-04-15';
const day = n => '2026-04-' + String(n).padStart(2, '0');
const task = (id, title, date, time, extra = {}) => ({
  id, title, date, time, duration: 30, priority: 'normal', done: false, ...extra,
});
const subject = (id, name, color, weeklyGoalMinutes) => ({
  id, name, color, weeklyGoalMinutes, archived: false,
});
const habit = (id, name, days) => ({
  id, name, category: 'Study', schedule: 'daily', createdDate: day(9),
  history: Object.fromEntries(days.map(d => [day(d), true])), skipped: {}, journal: {},
});
const data = {
  focusflowPreferences: {
    studentMode: true, workspaceMode: 'student', onboardingDismissed: true,
    focusGoal: 75, dailyIntent: 'Finish the field report before rehearsal.',
  },
  focusflowSubjects: [
    subject('bio', 'Biology', 'teal', 120), subject('lit', 'Literature', 'amber', 90),
    subject('math', 'Mathematics', 'violet', 150),
  ],
  focusflowV5Tasks: [
    task('lab', 'Draft the field report', today, '10:30', { priority: 'high', subjectId: 'bio', academicKind: 'assignment', dueDate: day(17), dueTime: '13:00', duration: 45 }),
    task('notes', 'Review calculus notes', today, '13:00', {subjectId: 'math', academicKind: 'study'}),
    task('poem', 'Annotate two poems', today, '08:30', {done: true, completedAt: today+'T08:55:00Z', subjectId: 'lit', academicKind: 'study'}),
    task('exam', 'Ecology exam', day(23), '10:00', {subjectId: 'bio', academicKind: 'exam', duration: 90}),
    task('essay', 'Outline poetry essay', day(20), '15:00', {subjectId: 'lit', academicKind: 'assignment', dueDate: day(24), dueTime: '12:00'}),
    task('class', 'Practice derivatives', day(16), '12:30', {subjectId: 'math', academicKind: 'study'}),
    task('flash', 'Make flashcards', day(13), '12:00', {done: true}),
    task('fiction', 'Pick up library books', day(11), '14:00', {done: true}),
    task('read', 'Read chapter three', day(7), '16:00', {done: true}),
  ],
  focusflowCalendarEvents: [
    {id:'music', title:'Rehearsal', start:day(1), end:day(29), time:'16:30', duration:60, repeat:'weekly', exceptions:{}, lead:null},
    {id:'field', title:'Field trip', start:day(9), end:'', time:'11:00', duration:90, repeat:'none', exceptions:{}, lead:null},
  ],
  focusflowHabits: [habit('journal', 'Write a journal entry', [9, 10, 12, 13, 14, 15]), habit('stretch', 'Take a walk', [11, 12, 13, 14])],
  focusflowTopPriorities: {[today]: ['lab', 'notes', 'poem']},
  focusflowV5FocusLog: [[13, 'math'], [14, 'bio'], [15, 'lit']].map(([d, subjectId]) => {
    const at = day(d) + 'T08:55:00Z', to = Date.parse(at);
    return {id: 'block'+d, subjectId, at, date: day(d), minutes: 25, studySegments: [{from: to-1500000, to}]};
  }),
};
(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH});
  try {
    const page = await browser.newPage({timezoneId: 'UTC', viewport: {width: 1360, height: 880}, reducedMotion:'reduce'});
    await page.route('**/*', r => r.request().isNavigationRequest() ?
      r.fulfill({contentType: 'text/html', body: html}) : r.abort());
    await page.addInitScript(state => {
      for (const [k, v] of Object.entries(state)) localStorage.setItem(k, JSON.stringify(v));
    }, data);
    await page.clock.setFixedTime(new Date(today+'T09:30:00Z'));
    await page.goto('https://focusflow.test/');
    await page.waitForFunction(() => window.FF?.ready);
    for (const screen of ['dashboard', 'tasks', 'calendar', 'habits', 'pomodoro', 'assistant', 'study']) {
      await page.evaluate(async ({screen, today}) => {
        applyGlobalTheme(['dashboard', 'pomodoro', 'assistant'].includes(screen) ? 'dark' : 'light');
        showPage(screen);
        if (screen === 'calendar') FF.calendar.selectDate(today, 'month');
        if (screen==='assistant') {
          document.querySelector('#localTopic').value='study';
          document.querySelector('#localTopic').dispatchEvent(new Event('change'));
          document.querySelector('#localGoal').value='Biology · Ecology';
          document.querySelector('#localGenerate').click();
        }
        document.activeElement?.blur();
        window.scrollTo(0, 0);
        await document.fonts.ready;
        const target={calendar:'#v5Calendar', tasks:'#qTaskList', habits:'#qAllHabits',assistant:'#localOutput'}[screen];
        if(target) document.querySelector(target).scrollIntoView({block:'center'});
      }, {screen, today});
      await page.locator('#'+screen+'Page').waitFor({state:'visible'});
      await page.screenshot({path: path.join(root, 'portfolio/images', screen+'.png'), animations:'disabled'});
      // Direct detail captures for the small walkthrough panels.
      const detail = {tasks:[298,58], habits:[298,280], pomodoro:[388,534]}[screen];
      if (detail) {
        const [x,y] = detail;
        if(screen==='pomodoro') await page.evaluate(()=>window.scrollBy(0,40));
        await page.screenshot({path:path.join(root,'portfolio/images',screen+'-detail.png'),
          clip:{x,y,width:450,height:334},animations:'disabled'});
      }
    }
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
