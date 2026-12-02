document.documentElement.classList.add('js');

// Runs once the page's HTML is ready, including when the script is added
// after that moment.
const whenReady = (start) => {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
};

whenReady(() => {
  // Keep the compact mobile navigation accessible and predictable.
  const toggle = document.querySelector('.menu-toggle');
  const menu = document.querySelector('.mobile-nav');
  if (toggle && menu) {
    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!open));
      toggle.setAttribute('aria-label', open ? 'Open menu' : 'Close menu');
      menu.classList.toggle('open', !open);
    });
    menu.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Open menu');
      menu.classList.remove('open');
    }));
  }

  // Reveal sections once as they enter the viewport.
  const revealElements = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add('visible'); observer.unobserve(entry.target); }
    }), { threshold: 0.12 });
    revealElements.forEach((element) => observer.observe(element));
  } else {
    revealElements.forEach((element) => element.classList.add('visible'));
  }

  // Enquiry posts to the configured form endpoint when one is present.
  // Until that URL is set, keep the existing mailto hand-off so the live site
  // still sends the enquiry to lesleysacks1@gmail.com.
  const contactForm = document.querySelector('#contact-form');
  const mailtoFallback = (form) => {
    const data = new FormData(form);
    const subject = `New ${data.get('service')} enquiry from ${data.get('name')}`;
    const body = [
      `Name: ${data.get('name')}`,
      `Email: ${data.get('email')}`,
      `Business: ${data.get('business') || 'Not provided'}`,
      `Phone: ${data.get('phone') || 'Not provided'}`,
      `Service: ${data.get('service')}`,
      '',
      'Project details:',
      data.get('message')
    ].join('\n');
    window.location.href = `mailto:lesleysacks1@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };
  if (contactForm && typeof window.createEnquiryController === 'function') {
    window.createEnquiryController({ form: contactForm, mailtoFallback });
  } else if (contactForm) {
    contactForm.addEventListener('submit', (event) => {
      event.preventDefault();
      mailtoFallback(contactForm);
    });
  }

  const year = document.querySelector('#year');
  if (year) year.textContent = new Date().getFullYear();

  // Page transitions are handled in CSS (@view-transition), so links are never
  // delayed. To make the next page feel instant, fetch it in the background the
  // first time the visitor points at or touches a link to one of the site's
  // own pages.
  const prefetched = new Set();
  const prefetch = (event) => {
    const link = event.target.closest && event.target.closest('a[href]');
    if (!link || link.hasAttribute('download')) return;
    let destination;
    try { destination = new URL(link.href, window.location.href); } catch { return; }
    if (destination.origin !== window.location.origin || !/\.html$|\/$/.test(destination.pathname)) return;
    if (destination.pathname === window.location.pathname || prefetched.has(destination.pathname)) return;
    prefetched.add(destination.pathname);
    const hint = document.createElement('link');
    hint.rel = 'prefetch';
    hint.href = destination.pathname;
    document.head.appendChild(hint);
  };
  document.addEventListener('pointerover', prefetch, { passive: true });
  document.addEventListener('touchstart', prefetch, { passive: true });
});
