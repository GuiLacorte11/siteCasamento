const $ = selector => document.querySelector(selector);

// Reveal each detail once, keeping the page readable without JavaScript or motion.
function setupEntranceMotion() {
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (preference.matches || !('IntersectionObserver' in window)) return;

  const selectors = [
    '.masthead h1', '.masthead-bottom p',
    '.story-copy > .script-title', '.story-portrait', '.story-prose > p',
    '.photo-spread img',
    '.meaning-section .script-title', '.meaning-copy > p',
    '.day-section .script-title', '.day-content > .eyebrow', '.date-editorial', '.venue',
    '.rsvp-monogram', '.rsvp-card > .eyebrow', '.rsvp-intro', '.rsvp-action',
    '.dress-code-card', '.details-photo > div', '.details-monogram', '.faq > div',
    '.footer-logo', '.footer-bottom'
  ].join(',');
  const items = [...document.querySelectorAll(selectors)];
  const show = (item, step = 0) => {
    item.style.setProperty('--entrance-delay', `${Math.min(step * 95, 665)}ms`);
    item.classList.add('is-visible');
  };
  // Long phone sections reveal each item as it is reached.
  const observer = new IntersectionObserver(entries => {
    entries.filter(entry => entry.isIntersecting).forEach((entry, step) => {
      show(entry.target, step);
      observer.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -20px 0px', threshold: 0 });
  // Full-screen pages play one sequence when they are settling into view.
  const pages = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.querySelectorAll('.reveal-item:not(.is-visible)').forEach(show);
      pages.unobserve(entry.target);
    });
  }, { threshold: 0.4 });

  document.querySelectorAll('.canva-page').forEach(section => {
    const long = section.offsetHeight > window.innerHeight * 1.1;
    section.querySelectorAll(selectors).forEach(item => {
      item.classList.add('reveal-item');
      if (item.matches('.photo-spread img')) item.classList.add('reveal-photo');
      if (long) observer.observe(item);
    });
    if (!long) pages.observe(section);
  });
  document.documentElement.classList.add('motion-ready');

  // Keyboard navigation and a changed system preference always reveal content.
  document.addEventListener('focusin', event => {
    const item = event.target.closest('.reveal-item');
    if (item) { item.classList.add('is-visible'); observer.unobserve(item); }
  });
  preference.addEventListener('change', event => {
    if (!event.matches) return;
    observer.disconnect();
    pages.disconnect();
    document.documentElement.classList.remove('motion-ready');
    items.forEach(item => item.classList.add('is-visible'));
  });
}
setupEntranceMotion();

const staticDeployment = document.querySelector('meta[name="site-mode"]')?.content === 'static';
if (staticDeployment) {
  $('#find-guest').hidden = true;
  $('#form-confirmacao > .eyebrow').textContent = 'CONFIRME COM OS NOIVOS';
  const contact = document.createElement('a');
  contact.className = 'button cream';
  contact.href = 'https://wa.me/5531991470557?text=' + encodeURIComponent('Olá! Quero confirmar minha presença no casamento de Evelin e Guilherme.');
  contact.target = '_blank'; contact.rel = 'noopener noreferrer';
  contact.textContent = 'Confirmar pelo WhatsApp ↗';
  $('#find-guest').before(contact);
}
async function api(url, data) {
  if (staticDeployment) throw new Error('Para confirmar sua presença, fale com os noivos pelo WhatsApp.');
  const response = await fetch(url, data === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Esta opção ainda não está disponível. Fale com os noivos pelo WhatsApp.');
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Não foi possível concluir. Tente novamente.');
  return result;
}
function feedback(selector, message, isError = false) { const node = $(selector); node.textContent = message; node.classList.toggle('error', isError); }
async function busy(button, fn) { button.disabled = true; try { await fn(); } finally { button.disabled = false; } }

function closeMenu() {
  $('#menu').classList.remove('open');
  $('.menu-button').setAttribute('aria-expanded', 'false');
  $('.menu-button').setAttribute('aria-label', 'Abrir menu');
}
$('.menu-button').addEventListener('click', event => {
  const open = $('#menu').classList.toggle('open');
  event.currentTarget.setAttribute('aria-expanded', String(open));
  event.currentTarget.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
});
$('#menu').addEventListener('click', event => { if (event.target.closest('a')) closeMenu(); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && $('#menu').classList.contains('open')) {
    closeMenu(); $('.menu-button').focus();
  }
});
document.addEventListener('click', event => {
  if ($('#menu').classList.contains('open') && !event.target.closest('.header')) closeMenu();
});

const rsvpDialog = $('#rsvp-dialog');
document.querySelectorAll('[data-open-rsvp]').forEach(button => button.addEventListener('click', () => {
  rsvpDialog.showModal();
  ($('#find-guest').hidden ? $('#found-name') : $('#guest-name')).focus();
}));
$('.dialog-close').addEventListener('click', () => rsvpDialog.close());
rsvpDialog.addEventListener('click', event => {
  if (event.target !== rsvpDialog) return;
  const box = rsvpDialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) rsvpDialog.close();
});

let invitation = null;
$('#find-guest').addEventListener('submit', async event => {
  event.preventDefault(); feedback('#rsvp-feedback', 'Procurando seu convite…');
  await busy(event.submitter, async () => {
    try {
      invitation = await api('/api/rsvp/find', { name: $('#guest-name').value });
      $('#found-name').textContent = `Olá, ${invitation.name.split(' ')[0]}!`;
      $('#respond-guest').reset();
      $('#companions').innerHTML = Array.from({ length: invitation.maxCompanions + 1 }, (_,i) => `<option value="${i}">${i === 0 ? 'Somente eu' : `${i} acompanhante${i > 1 ? 's' : ''}`}</option>`).join('');
      $('#companions').value = invitation.companions;
      const previous = $(`input[name="attendance"][value="${invitation.status}"]`); if (previous) previous.checked = true;
      $('#companion-field').hidden = invitation.status === 'declined' || invitation.maxCompanions === 0;
      $('#find-guest').hidden = true; $('#respond-guest').hidden = false;
      feedback('#rsvp-feedback', invitation.status === 'pending' ? '' : 'Você já respondeu ao convite. Pode atualizar sua resposta abaixo.');
      $('#found-name').setAttribute('tabindex', '-1'); $('#found-name').focus();
    } catch(e) { feedback('#rsvp-feedback', e.message, true); }
  });
});
$('#respond-guest').addEventListener('change', e => { if (e.target.name === 'attendance') $('#companion-field').hidden = e.target.value === 'declined' || invitation.maxCompanions === 0; });
$('.change-guest').addEventListener('click', () => { $('#find-guest').hidden = false; $('#respond-guest').hidden = true; invitation = null; feedback('#rsvp-feedback', ''); $('#guest-name').focus(); });
$('#respond-guest').addEventListener('submit', async event => {
  event.preventDefault();
  await busy(event.submitter, async () => {
    try {
      const result = await api('/api/rsvp/respond', { token: invitation.token, status: $('input[name="attendance"]:checked').value, companions: Number($('#companions').value), message: $('#rsvp-message').value });
      $('#respond-guest').hidden = true; $('#find-guest').hidden = false;
      feedback('#rsvp-feedback', result.status === 'confirmed' ? `Presença confirmada! Estamos felizes em celebrar com você${result.companions ? ` e ${result.companions} acompanhante${result.companions > 1 ? 's' : ''}` : ''}. Até a nossa mesa!` : 'Obrigado por nos avisar. Você faz parte da nossa história, mesmo de longe.');
    } catch(e) { feedback('#rsvp-feedback', e.message, true); }
  });
});
