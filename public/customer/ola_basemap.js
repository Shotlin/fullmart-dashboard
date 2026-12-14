(() => {
  const sdkUrl = 'https://cdn.jsdelivr.net/npm/olamaps-web-sdk@1.4.0/dist/olamaps-web-sdk.umd.js';
  const style = 'https://api.olamaps.io/tiles/vector/v1/styles/default-light-standard/style.json';
  let sdkPromise;

  function loadSdk() {
    sdkPromise ??= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = sdkUrl;
      script.onload = () => {
        const Constructor = window.OlaMapsSDK?.OlaMaps ?? window.OlaMaps;
        if (typeof Constructor === 'function') resolve(Constructor);
        else reject(new Error('Ola Maps SDK unavailable'));
      };
      script.onerror = () => reject(new Error('Ola Maps SDK unavailable'));
      document.head.appendChild(script);
    }).catch(error => {
      sdkPromise = undefined;
      throw error;
    });
    return sdkPromise;
  }

  function attached(element) {
    return new Promise((resolve, reject) => {
      const deadline = performance.now() + 4000;
      function check() {
        if (element.isConnected && element.clientWidth && element.clientHeight) {
          resolve();
        } else if (performance.now() >= deadline) {
          reject(new Error('Map view is closed'));
        } else {
          requestAnimationFrame(check);
        }
      }
      check();
    });
  }

  window.fullmartOla = {
    async create(element, apiKey, longitude, latitude, zoom) {
      element.style.cssText = 'width:100%;height:100%;pointer-events:none';
      const [OlaMaps] = await Promise.all([loadSdk(), attached(element)]);
      if (!element.isConnected) throw new Error('Map view is closed');
      const sdk = new OlaMaps({ apiKey });
      const map = await sdk.init({
        container: element, style, center: [longitude, latitude], zoom,
        interactive: false, attributionControl: true,
      });
      try {
        if (!map.isStyleLoaded()) {
          await new Promise((resolve, reject) => {
            const timer = setTimeout(() => { map.off('load', loaded); reject(new Error('Map style unavailable')); }, 10000);
            const loaded = () => { clearTimeout(timer); resolve(); };
            map.once('load', loaded);
          });
        }
        return map;
      } catch (error) {
        map.remove();
        throw error;
      }
    },
    camera(map, longitude, latitude, zoom) {
      map.jumpTo({center: [longitude, latitude], zoom});
    },
    remove(map) { map.remove(); },
  };
})();
