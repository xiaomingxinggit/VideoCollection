/*!
 * Rounded-edge displacement adapted from Xenit's Apple Liquid Glass
 * assets/refraction.js. Native backdrop mode only; no DOM/content copies.
 *
 * MIT License
 * Copyright (c) 2026 Xenit (Mehmet)
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

const svgNamespace = 'http://www.w3.org/2000/svg';
let nextFilterId = 0;

interface GlassState {
  filter: SVGFilterElement;
  geometry: string;
  previousValue: string;
  previousPriority: string;
  hadClass: boolean;
}

// Signed distance and outward normal of a rounded rectangle, centred at 0,0.
function roundedRectField(x: number, y: number, halfWidth: number, halfHeight: number, radius: number) {
  const qx = Math.abs(x) - (halfWidth - radius);
  const qy = Math.abs(y) - (halfHeight - radius);
  const sx = x < 0 ? -1 : 1;
  const sy = y < 0 ? -1 : 1;
  if (qx > 0 && qy > 0) {
    const length = Math.hypot(qx, qy) || 1;
    return { distance: length - radius, nx: qx / length * sx, ny: qy / length * sy };
  }
  return qx > qy
    ? { distance: qx - radius, nx: sx, ny: 0 }
    : { distance: qy - radius, nx: 0, ny: sy };
}

function buildMap(doc: Document, width: number, height: number, radius: number, bezel: number): string | null {
  // Map resolution is capped; displacement still uses the element's CSS pixels.
  const resolution = Math.min(1, 1200 / Math.max(width, height));
  const canvas = doc.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * resolution));
  canvas.height = Math.max(1, Math.round(height * resolution));
  const context = canvas.getContext('2d');
  if (!context) return null;
  const map = context.createImageData(canvas.width, canvas.height);
  for (let py = 0; py < canvas.height; py += 1) {
    for (let px = 0; px < canvas.width; px += 1) {
      const x = (px + 0.5) * width / canvas.width - width / 2;
      const y = (py + 0.5) * height / canvas.height - height / 2;
      const field = roundedRectField(x, y, width / 2, height / 2, radius);
      const inside = -field.distance;
      const fraction = inside < bezel && inside > -1 ? 1 - Math.max(0, inside) / bezel : 0;
      const bend = Math.pow(fraction * fraction * (3 - 2 * fraction), 1.6);
      const index = (py * canvas.width + px) * 4;
      map.data[index] = Math.round(128 - field.nx * bend * 127);
      map.data[index + 1] = Math.round(128 - field.ny * bend * 127);
      map.data[index + 2] = 128;
      map.data[index + 3] = 255;
    }
  }
  context.putImageData(map, 0, 0);
  return canvas.toDataURL('image/png');
}

/** Use --glass-filter in CSS, with a normal blur fallback. Returns full cleanup. */
export function mountGlass(root: Document | HTMLElement = document): () => void {
  const doc = root.nodeType === 9 ? root as Document : root.ownerDocument!;
  const view = doc.defaultView;
  if (!view) return () => {};
  const navigatorWithBrands = view.navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } };
  const chromium = navigatorWithBrands.userAgentData?.brands.some(({ brand }) => brand === 'Chromium')
    || (/Chrome\/\d+/.test(view.navigator.userAgent) && !/Firefox|FxiOS|EdgiOS|CriOS/.test(view.navigator.userAgent));
  if (!chromium || !view.CSS?.supports('backdrop-filter', 'url(#glass-support-check)')) return () => {};

  const preferences = [
    view.matchMedia('(prefers-reduced-transparency: reduce)'),
    view.matchMedia('(prefers-contrast: more)'),
    view.matchMedia('(forced-colors: active)'),
  ];
  const states = new Map<HTMLElement, GlassState>();
  const observed = new Set<HTMLElement>();
  let svg: SVGSVGElement | null = null;
  let frame = 0;
  let disposed = false;

  function remove(element: HTMLElement) {
    const state = states.get(element);
    if (!state) return;
    state.filter.remove();
    if (state.previousValue) element.style.setProperty('--glass-filter', state.previousValue, state.previousPriority);
    else element.style.removeProperty('--glass-filter');
    if (!state.hadClass) element.classList.remove('is-refracting');
    states.delete(element);
  }

  function apply(element: HTMLElement) {
    // Use the layout box: a dialog's entrance transform must not resize its map.
    const width = element.offsetWidth;
    const height = element.offsetHeight;
    if (width < 8 || height < 8) {
      remove(element);
      return;
    }
    const radiusText = view!.getComputedStyle(element).borderTopLeftRadius;
    const radiusValue = parseFloat(radiusText) || 0;
    const radius = Math.min(radiusText.endsWith('%') ? width * radiusValue / 100 : radiusValue, width / 2, height / 2);
    const numberAttribute = (name: string, fallback: number) => {
      const value = parseFloat(element.getAttribute(name) ?? '');
      return Number.isFinite(value) ? value : fallback;
    };
    const strength = Math.max(0, Math.min(2, numberAttribute('data-refract', 0.9)));
    const bezel = Math.max(1, Math.min(numberAttribute('data-refract-bezel', Math.max(8, Math.min(20, radius / 2 || 12))), Math.min(width, height) * 0.32));
    const blur = Math.max(0, Math.min(40, numberAttribute('data-refract-blur', 10)));
    const scale = bezel * 1.2 * strength;
    const geometry = [width, height, radius, bezel, scale, blur].join('|');
    const previous = states.get(element);
    if (previous?.geometry === geometry) return;
    const map = buildMap(doc, width, height, radius, bezel);
    if (!map) return;

    if (!svg) {
      svg = doc.createElementNS(svgNamespace, 'svg');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('width', '0');
      svg.setAttribute('height', '0');
      svg.style.cssText = 'position:fixed;width:0;height:0;overflow:hidden;pointer-events:none';
      doc.body.appendChild(svg);
    }
    const filter = doc.createElementNS(svgNamespace, 'filter');
    const id = previous?.filter.id ?? `video-glass-${++nextFilterId}`;
    filter.id = id;
    for (const [name, value] of Object.entries({ x: 0, y: 0, width, height, filterUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' })) {
      filter.setAttribute(name, String(value));
    }
    function add(tag: string, attributes: Record<string, string | number>) {
      const node = doc.createElementNS(svgNamespace, tag);
      for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
      filter.appendChild(node);
    }
    add('feImage', { href: map, x: 0, y: 0, width, height, preserveAspectRatio: 'none', result: 'raw' });
    add('feGaussianBlur', { in: 'raw', stdDeviation: Math.max(1.5, bezel * 0.25).toFixed(1), result: 'map' });
    add('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale, xChannelSelector: 'R', yChannelSelector: 'G' });
    if (previous) previous.filter.replaceWith(filter);
    else svg.appendChild(filter);
    states.set(element, {
      filter, geometry,
      previousValue: previous?.previousValue ?? element.style.getPropertyValue('--glass-filter'),
      previousPriority: previous?.previousPriority ?? element.style.getPropertyPriority('--glass-filter'),
      hadClass: previous?.hadClass ?? element.classList.contains('is-refracting'),
    });
    element.style.setProperty('--glass-filter', `url(#${id}) blur(${blur}px) saturate(170%)`);
    element.classList.add('is-refracting');
  }

  function update() {
    frame = 0;
    if (disposed) return;
    const elements = new Set(root.querySelectorAll<HTMLElement>('[data-refract]'));
    if (root.nodeType === 1 && (root as HTMLElement).matches('[data-refract]')) elements.add(root as HTMLElement);
    for (const element of observed) {
      if (!elements.has(element) || !element.isConnected) {
        resizeObserver.unobserve(element);
        observed.delete(element);
        remove(element);
      }
    }
    const disabled = preferences.some((preference) => preference.matches) || doc.documentElement.hasAttribute('data-rt');
    for (const element of elements) {
      if (!observed.has(element)) {
        resizeObserver.observe(element);
        observed.add(element);
      }
      if (disabled || element.parentElement?.closest('[data-refract]')) remove(element);
      else apply(element);
    }
    if (!states.size) {
      svg?.remove();
      svg = null;
    }
  }

  // Only geometry changes schedule a single frame; the optical map never animates,
  // including with prefers-reduced-motion. Scrolling uses the native live backdrop.
  function schedule() {
    if (!disposed && !frame) frame = view!.requestAnimationFrame(update);
  }
  const resizeObserver = new ResizeObserver(schedule);
  const mutations = new MutationObserver((records) => {
    if (records.some((record) => !svg?.contains(record.target))) schedule();
  });
  mutations.observe(root, {
    subtree: true, childList: true, attributes: true,
    attributeFilter: ['open', 'data-refract', 'data-refract-bezel', 'data-refract-blur', 'data-rt'],
  });
  for (const preference of preferences) preference.addEventListener('change', schedule);
  view.addEventListener('resize', schedule);
  schedule();

  return () => {
    disposed = true;
    if (frame) view.cancelAnimationFrame(frame);
    resizeObserver.disconnect();
    mutations.disconnect();
    view.removeEventListener('resize', schedule);
    for (const preference of preferences) preference.removeEventListener('change', schedule);
    for (const element of states.keys()) remove(element);
    observed.clear();
    svg?.remove();
    svg = null;
  };
}
