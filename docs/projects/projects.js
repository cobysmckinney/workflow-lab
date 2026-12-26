'use strict';

// Preserve ordinary demo links for script-free visits. Switch to shareable
// fragment links once the preview controls are ready.
const projects = [...document.querySelectorAll('nav a')];
const artwork = document.querySelector('#preview img');
const pointer = document.querySelector('.pointer');
const originalUrls = new Map(projects.map(link => [link, link.href]));
const linkFor = hash => projects.find(link => link.hash === hash) || projects[0];

function selectProject(link) {
  const { key, caption, description } = link.dataset;
  const title = link.querySelector('strong').textContent;
  const url = originalUrls.get(link);
  for (const item of projects) item.removeAttribute('aria-current');
  link.setAttribute('aria-current', 'true');
  link.append(pointer);

  artwork.alt = description;
  artwork.src = link.dataset.image || key + '.png';
  document.querySelector('figcaption p').textContent = caption;
  const preview = document.querySelector('#preview');
  preview.href = url;
  const isReplay = key === 'workflow-lab';
  preview.setAttribute('aria-label', (isReplay ? 'Watch ' : 'Try ') + title);
  const live = document.querySelector('#live');
  live.href = url;
  live.querySelector('span').textContent = isReplay ? 'Watch 29s replay' : 'Open demo';
  document.querySelector('#source').href = 'https://github.com/cobysmckinney/' + key;
  document.title = title + ' · Selected projects · Coby McKinney';
}

for (const [index, link] of projects.entries()) {
  link.href = '#' + link.dataset.key;
  link.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const next = {
      ArrowDown: index + 1, ArrowRight: index + 1,
      ArrowUp: index - 1, ArrowLeft: index - 1,
      Home: 0, End: projects.length - 1,
    }[event.key];
    if (typeof next !== 'number') return;
    event.preventDefault();
    const other = projects[(next + projects.length) % projects.length];
    other.focus();
    history.replaceState(null, '', other.hash);
    selectProject(other);
  });
}

window.addEventListener('hashchange', () => selectProject(linkFor(location.hash)));
selectProject(linkFor(location.hash));
