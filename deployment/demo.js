// Only appended to the hosted demo. The standalone and private server use the full client.
(() => {
  const message = 'Live AI is off in this demo. Use Local assistant above to plan on this device.';
  FF.ai.endpoint = () => { throw new Error(message); };
  FF.ai.pending = null;
  const byId = id => document.getElementById(id);
  for (const id of ['a13Check', 'a13Send', 'a13Prompt', 'a13ConsentSend']) byId(id).disabled = true;
  for (const id of ['a13Prompts', 'a13Check', 'a13Composer', 'a13SettingsForm']) byId(id).style.display = 'none';
  document.querySelector('.a13-connection').textContent = 'Local planning only';
  byId('a13Welcome').querySelector('h2').textContent = 'Plan on this device';
  byId('a13Welcome').querySelector('p').textContent = message;
  byId('a13Welcome').querySelector('p.product-muted').textContent =
    'Workspace access is optional. Local guidance never edits your records.';
  byId('a13Settings').querySelector('p').textContent =
    'This demo runs locally in your browser. Live AI and the sharing controls are off.';
  byId('a13Settings').querySelector('details').style.display = 'none';
  byId('a13Settings').tabIndex = -1;
  byId('a13OpenSettings').onclick = () => { showPage('settings'); byId('a13Settings').focus(); };
  // The static service cannot send or export a live conversation.
  const page=byId('assistantPage');
  page.classList.add('local-only');
  page.querySelector('.a13-head h1').textContent='Planning assistant';
  page.querySelector('.p13-kicker').textContent='ON THIS DEVICE';
  page.querySelector('.a13-head p:last-child').textContent='Live AI is off in this demo. Suggestions never change your records.';
  page.querySelector('.a13-chat').hidden=true;
  byId('a13OpenSettings').textContent='Assistant privacy';
  const assistantLink=document.querySelector('.nav button[data-page="assistant"]');
  assistantLink.querySelector('.ff-nav-text').textContent='Assistant';
  assistantLink.title='Local planning assistant';
  assistantLink.setAttribute('aria-label',assistantLink.title);
  ffNavItems.assistant[1]='Assistant';
  const about = document.querySelector('.logo');
  const link = document.createElement('a');
  link.href = '../';
  link.className = about.className;
  link.setAttribute('aria-label', 'Back to the FocusFlow portfolio');
  link.style.cssText = 'color:inherit;text-decoration:none';
  link.append(...about.childNodes);
  about.replaceWith(link);
})();
