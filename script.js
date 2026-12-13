document.documentElement.classList.add('js');

const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#navigation');
const mobileViewport = window.matchMedia('(max-width: 700px)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function closeMenu({ restoreFocus = false } = {}) {
  navigation.classList.remove('is-open');
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.querySelector('.menu-toggle__label').textContent = 'Меню';
  if (restoreFocus) menuButton.focus();
}

menuButton.hidden = false;
menuButton.addEventListener('click', () => {
  const isOpen = menuButton.getAttribute('aria-expanded') === 'true';
  if (isOpen) {
    closeMenu();
  } else {
    navigation.classList.add('is-open');
    menuButton.setAttribute('aria-expanded', 'true');
    menuButton.querySelector('.menu-toggle__label').textContent = 'Закрыть';
  }
});

navigation.addEventListener('click', (event) => {
  if (!event.target.closest('a')) return;
  if (mobileViewport.matches) closeMenu();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
    closeMenu({ restoreFocus: true });
  }
});

document.addEventListener('click', (event) => {
  if (!event.target.closest('.header')) closeMenu();
});

mobileViewport.addEventListener('change', () => closeMenu());

if ('IntersectionObserver' in window) {
  if (!reducedMotion.matches) document.documentElement.classList.add('motion-enabled');

  const revealObserver = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    }
  }, { threshold: 0.15 });
  document.querySelectorAll('.reveal').forEach((element) => revealObserver.observe(element));

  const sectionObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      document.querySelectorAll('.navigation__link').forEach((link) => {
        if (link.hash === `#${entry.target.id}`) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }
  }, { threshold: 0.5 });
  document.querySelectorAll('main > section').forEach((section) => sectionObserver.observe(section));
}

// Load the photographs before enhancing the ordinary, readable page.
let stopCinematicScenes = () => {};
let cinematicVersion = 0;
let firstCinematicSetup = true;

async function configureCinematicScenes() {
  const version = ++cinematicVersion;
  stopCinematicScenes();
  if (reducedMotion.matches) return;

  const sections = [...document.querySelectorAll('main > .scene')];
  const stage = document.createElement('div');
  stage.className = 'cinematic-stage';
  stage.setAttribute('aria-hidden', 'true');
  const shots = [
    { focus: [.845, .30], magnification: 2.05 },
    { focus: [.36, .47], magnification: 1.75 },
    { focus: [.5, .5], magnification: 1 },
  ];

  const slides = sections.map((section) => {
    const slide = document.createElement('div');
    slide.className = `cinematic-slide ${[...section.classList].find((name) => name.startsWith('scene--'))}`;
    const image = section.querySelector('.scene__image').cloneNode();
    image.alt = '';
    image.loading = 'eager';
    slide.append(image, section.querySelector('.scene__shade').cloneNode());
    stage.append(slide);
    return { element: slide, image, focus: [0, 0] };
  });

  try {
    await Promise.all(slides.map(({ image }) => image.decode()));
  } catch {
    return;
  }
  if (version !== cinematicVersion || reducedMotion.matches) return;

  // Preserve a direct link or a restored scroll position when chapters grow.
  const oldOffsets = sections.map((section) => section.getBoundingClientRect().top + window.scrollY);
  let initialSection = 0;
  oldOffsets.forEach((offset, index) => { if (window.scrollY >= offset - 1) initialSection = index; });
  const oldLocalScroll = Math.max(0, window.scrollY - oldOffsets[initialSection]);
  const oldFraction = initialSection < sections.length - 1
    ? oldLocalScroll / (oldOffsets[initialSection + 1] - oldOffsets[initialSection])
    : 0;

  const panels = sections.map((section) => {
    const panel = document.createElement('div');
    panel.className = 'scene__panel';
    panel.append(...section.childNodes);
    section.append(panel);
    return panel;
  });

  let offsets = [];
  let viewportWidth = window.innerWidth;
  let viewportHeight = window.innerHeight;
  let visualScroll = window.scrollY;
  let frame = 0;
  let lastTime = 0;
  let previousScene = -1;
  let currentScene = 0;
  const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
  const ease = (value) => {
    const t = clamp(value);
    return t * t * t * (t * (t * 6 - 15) + 10);
  };

  function paint() {
    currentScene = 0;
    for (let index = 1; index < offsets.length; index++) {
      if (visualScroll >= offsets[index]) currentScene = index;
      else break;
    }
    const hasNext = currentScene < slides.length - 1;
    const progress = hasNext
      ? clamp((visualScroll - offsets[currentScene]) / (offsets[currentScene + 1] - offsets[currentScene]))
      : 0;
    // Finish the close-up before beginning the dissolve.
    const zoom = ease(progress / .78);
    const dissolve = hasNext ? ease((progress - .8) / .2) : 0;

    slides.forEach(({ element, image, focus }, index) => {
      const active = index === currentScene;
      const incoming = index === currentScene + 1;
      const opacity = active ? 1 : incoming ? dissolve : 0;
      const amount = active ? zoom : 0;
      const scale = Math.exp(Math.log(slides[index].magnification) * amount);
      const [focusX, focusY] = focus;
      const aimX = focusX + (viewportWidth / 2 - focusX) * amount;
      const aimY = focusY + (viewportHeight / 2 - focusY) * amount;
      // Clamp the camera to the photograph so no empty edge can enter the shot.
      const x = clamp(aimX - scale * focusX, viewportWidth * (1 - scale), 0);
      const y = clamp(aimY - scale * focusY, viewportHeight * (1 - scale), 0);
      element.style.opacity = String(opacity);
      element.classList.toggle('is-active', opacity > 0);
      image.style.transform = `matrix(${scale}, 0, 0, ${scale}, ${x}, ${y})`;
    });

    sections.forEach((section, index) => {
      const opacity = index === currentScene && hasNext
        ? 1 - ease((progress - .1) / .3)
        : index < currentScene ? 0 : 1;
      section.style.setProperty('--copy-opacity', String(opacity));
    });
    if (previousScene !== currentScene) {
      previousScene = currentScene;
      document.querySelectorAll('.navigation__link').forEach((link) => {
        if (link.hash === `#${sections[currentScene].id}`) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }
  }

  function render(time) {
    frame = 0;
    const elapsed = lastTime ? Math.min(time - lastTime, 64) : 16;
    lastTime = time;
    const distance = window.scrollY - visualScroll;
    // Time-based damping softens wheel steps without taking over native scroll.
    visualScroll = Math.abs(distance) < .04
      ? window.scrollY
      : visualScroll + distance * (1 - Math.exp(-elapsed / 180));
    paint();
    if (Math.abs(window.scrollY - visualScroll) >= .04) scheduleRender();
    else lastTime = 0;
  }

  function scheduleRender() {
    if (!frame) frame = window.requestAnimationFrame(render);
  }

  function measure() {
    viewportWidth = stage.clientWidth;
    viewportHeight = stage.clientHeight;
    offsets = sections.map((section) => section.getBoundingClientRect().top + window.scrollY);
    // Retain the collector and combs on narrow screens instead of magnifying
    // past the reference composition just to match a desktop zoom factor.
    const landscape = clamp((viewportWidth / viewportHeight - .9) / .6);
    slides.forEach(({ image }, index) => {
      const focus = [...shots[index].focus];
      let magnification = shots[index].magnification;
      if (index === 0) {
        focus[0] = .63 + (.845 - .63) * landscape;
        magnification = 1.45 + (2.05 - 1.45) * landscape;
      } else if (index === 1) {
        focus[0] = .45 + (.36 - .45) * landscape;
        magnification = 1.3 + (1.75 - 1.3) * landscape;
      }
      slides[index].magnification = magnification;
      const ratio = Math.max(viewportWidth / image.naturalWidth, viewportHeight / image.naturalHeight);
      const [positionX, positionY] = getComputedStyle(image).objectPosition.split(' ').map((value) => parseFloat(value) / 100);
      slides[index].focus = [
        clamp((viewportWidth - image.naturalWidth * ratio) * positionX + focus[0] * image.naturalWidth * ratio, viewportWidth * .12, viewportWidth * .88),
        clamp((viewportHeight - image.naturalHeight * ratio) * positionY + focus[1] * image.naturalHeight * ratio, viewportHeight * .12, viewportHeight * .88),
      ];
    });
    visualScroll = window.scrollY;
    lastTime = 0;
    paint();
  }

  document.body.prepend(stage);
  document.documentElement.classList.add('cinematic-ready');
  const newOffsets = sections.map((section) => section.getBoundingClientRect().top + window.scrollY);
  const anchorSection = firstCinematicSetup
    ? sections.findIndex((section) => `#${section.id}` === window.location.hash)
    : -1;
  const mappedScroll = anchorSection >= 0 ? newOffsets[anchorSection] : newOffsets[initialSection] + (initialSection < sections.length - 1
    ? oldFraction * (newOffsets[initialSection + 1] - newOffsets[initialSection])
    : oldLocalScroll);
  firstCinematicSetup = false;
  window.scrollTo({ top: mappedScroll, behavior: 'instant' });
  measure();

  window.addEventListener('scroll', scheduleRender, { passive: true });
  window.addEventListener('resize', measure, { passive: true });
  window.addEventListener('pageshow', measure);

  stopCinematicScenes = () => {
    window.cancelAnimationFrame(frame);
    window.removeEventListener('scroll', scheduleRender);
    window.removeEventListener('resize', measure);
    window.removeEventListener('pageshow', measure);
    stage.remove();
    panels.forEach((panel, index) => {
      sections[index].append(...panel.childNodes);
      panel.remove();
      sections[index].style.removeProperty('--copy-opacity');
    });
    document.documentElement.classList.remove('cinematic-ready');
    if (reducedMotion.matches) {
      window.scrollTo({ top: sections[currentScene].getBoundingClientRect().top + window.scrollY, behavior: 'instant' });
    }
    stopCinematicScenes = () => {};
  };
}

reducedMotion.addEventListener('change', configureCinematicScenes);
configureCinematicScenes();
