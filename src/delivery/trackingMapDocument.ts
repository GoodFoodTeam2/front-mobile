export const trackingMapDocument = `<!doctype html>
<html lang="fr">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src https:">
<style>
  body { margin: 0; background: #e8f1e9; overflow: hidden; font-family: system-ui, sans-serif; }
  #map { position: absolute; inset: 0; overflow: hidden; }
  #tiles { position: absolute; inset: 0; }
  #tiles img { position: absolute; width: 256px; height: 256px; }
  .marker { position: absolute; transform: translate(-50%, -50%); border: 2px solid white;
    border-radius: 16px; padding: 5px 8px; background: #276749; color: white; font-size: 13px;
    font-weight: 700; white-space: nowrap; box-shadow: 0 1px 5px #0005; }
  #destination { background: #244568; }
</style>
<body>
  <div id="map" role="img" aria-label="Carte de la livraison">
    <div id="tiles"></div>
    <div id="courier" class="marker" hidden>Livreur</div>
    <div id="destination" class="marker" hidden>Destination</div>
  </div>
<script>
  const size = 256;
  const tiles = document.getElementById('tiles');
  const markers = {
    courier: document.getElementById('courier'),
    destination: document.getElementById('destination')
  };
  const rendered = new Map();
  let scene;

  function project(point, zoom) {
    const latitude = Math.max(-85.051129, Math.min(85.051129, point.latitude));
    const sine = Math.sin(latitude * Math.PI / 180);
    const width = size * 2 ** zoom;
    return {
      x: (point.longitude + 180) / 360 * width,
      y: (0.5 - Math.log((1 + sine) / (1 - sine)) / (4 * Math.PI)) * width
    };
  }

  function draw() {
    if (!scene) return;
    const points = [scene.courier, scene.destination].filter(Boolean);
    if (!points.length) return;
    const width = window.innerWidth;
    const height = window.innerHeight;
    let zoom = 16;
    let projected;
    for (; zoom >= 1; zoom--) {
      projected = points.map(point => project(point, zoom));
      const [a, b = a] = projected;
      if (zoom === 1 || (Math.abs(a.x - b.x) < width - 100 && Math.abs(a.y - b.y) < height - 90)) break;
    }
    const [a, b = a] = projected;
    const left = (a.x + b.x - width) / 2;
    const top = (a.y + b.y - height) / 2;
    const needed = new Set();
    const world = 2 ** zoom;
    for (let x = Math.floor(left / size); x < Math.ceil((left + width) / size); x++) {
      for (let y = Math.floor(top / size); y < Math.ceil((top + height) / size); y++) {
        if (y < 0 || y >= world) continue;
        const key = zoom + '/' + x + '/' + y;
        const url = scene.tiles.replace('{z}', zoom).replace('{x}', (x + world) % world).replace('{y}', y);
        needed.add(key);
        let tile = rendered.get(key);
        if (!tile) {
          tile = document.createElement('img');
          tile.alt = '';
          tile.src = url;
          tile.onerror = () => {
            tile.remove();
            rendered.delete(key);
            window.ReactNativeWebView?.postMessage('tile-error');
          };
          rendered.set(key, tile);
          tiles.appendChild(tile);
        }
        tile.style.left = (x * size - left) + 'px';
        tile.style.top = (y * size - top) + 'px';
      }
    }
    for (const [key, tile] of rendered) {
      if (!needed.has(key)) {
        tile.remove();
        rendered.delete(key);
      }
    }
    for (const name of Object.keys(markers)) {
      const marker = markers[name];
      marker.hidden = !scene[name];
      if (!scene[name]) continue;
      const point = project(scene[name], zoom);
      marker.style.left = (point.x - left) + 'px';
      marker.style.top = (point.y - top) + 'px';
    }
  }

  window.showTracking = (next) => {
    scene = next;
    draw();
  };
  window.addEventListener('resize', draw);
</script>
</body>
</html>`;
