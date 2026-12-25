const slides = {
  dashboard: ['Pick three priorities and start with the first one.',
    'A dark dashboard shows the field report as the next priority and a button to start a focus session.'],
  tasks: ['Break an assignment into steps, set its priority and reschedule it when plans change.',
    'Three biology, maths and literature tasks with dates, priorities and editing controls.'],
  habits: ['Check off a habit and see which days you practised this week.',
    'Weekly check-ins and consistency for journaling and walking.'],
  assistant: ['Split study time into recall, checking and practice with rules that run on your device.',
    'The local planning assistant suggests a 25-minute ecology study block without using saved records.'],
  calendar: ['See timed work, events and deadlines together on the month calendar.',
    'The April calendar shows study tasks alongside rehearsal dates and assignment deadlines.'],
  pomodoro: ['Choose a focus interval, add ambient sound and take a timed break.',
    'The Pomodoro workspace shows a 25-minute countdown, duration presets and optional focus sounds.'],
  study: ['Compare time spent on each subject with a weekly goal.',
    'The study workspace displays weekly progress for Biology, Literature and Mathematics.'],
};
const screenImage = document.querySelector('#screen');
const enlarge = document.querySelector('#enlarge');
const viewer = document.querySelector('#viewer');
const buttons = document.querySelectorAll('[data-screen]');

function selectSlide(name) {
  const [caption, alt] = slides[name];
  screenImage.src = './images/' + name + '.png';
  screenImage.alt = alt;
  enlarge.setAttribute('aria-label', 'Enlarge ' + name + ' screenshot');
  document.querySelector('.caption').textContent = caption;
  for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.screen === name));
}

for (const button of buttons) button.onclick = () => selectSlide(button.dataset.screen);
for (const jump of document.querySelectorAll('[data-jump]')) {
  jump.onclick = () => {
    selectSlide(jump.dataset.jump);
    enlarge.focus({preventScroll:true});
    document.querySelector('#tour').scrollIntoView();
  };
}
enlarge.onclick = () => {
  const image = viewer.querySelector('img');
  image.src = screenImage.src;
  image.alt = screenImage.alt;
  viewer.showModal();
  viewer.querySelector('.full').scrollTo(0, 0);
};
viewer.onclick = event => {
  if (event.target === viewer) viewer.close();
};
