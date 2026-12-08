// The marker sits on the raised lane beside the southeast culvert in painting C.
const map = document.querySelector('#district-map');
const mapImage = document.querySelector('#east-bank');
const openButton = document.querySelector('#map-open');
const returnButton = document.querySelector('#map-return');
const marker = document.querySelector('#bend-pin');

function announceMap(open) {
  document.dispatchEvent(new CustomEvent('blackwater-map', { detail: { open } }));
}

openButton.addEventListener('click', () => {
  if (map.open) return;
  if (!mapImage.hasAttribute('src')) mapImage.src = './art/east-bank.svg';
  map.showModal();
  announceMap(true);
});

returnButton.addEventListener('click', () => map.close());
marker.addEventListener('click', () => map.close());
map.addEventListener('close', () => {
  announceMap(false);
  openButton.focus({ preventScroll: true });
});
