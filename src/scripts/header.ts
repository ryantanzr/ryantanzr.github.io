// The header follows the reader. Once the page has moved it gets its own ground, and on the home page
// the Journey link is underlined while that section is being read.
const header = document.querySelector<HTMLElement>('.site-header');
if (header) {
  const update = () => header.toggleAttribute('data-stuck', scrollY > 8);
  addEventListener('scroll', update, { passive: true });
  update();
}

const journey = document.getElementById('journey');
const link = document.querySelector<HTMLAnchorElement>('.nav a[href="/#journey"]');
if (journey && link && 'IntersectionObserver' in window) {
  // "being read" = the section crosses a thin band a little above the middle of the screen
  new IntersectionObserver((entries) => {
    // several changes can arrive together after a fast jump: only the latest one is true
    if (entries[entries.length - 1].isIntersecting) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }, { rootMargin: '-40% 0px -55% 0px' }).observe(journey);
}
