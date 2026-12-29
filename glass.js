// Refract the backdrop only. Each element keeps its text and controls on top.
(() => {
    const reduced = matchMedia('(prefers-reduced-transparency: reduce), (forced-colors: active)');
    if (!CSS.supports('backdrop-filter', 'url("#lens") blur(1px)') || !window.ResizeObserver) return;

    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'absolute';
    document.body.prepend(svg);

    // The closest point on the inner rectangle gives the rounded edge normal.
    // Red and green move the sample towards the centre. Mid-grey leaves it in place.
    function makeMap(width, height, radius, rim) {
        const canvas = document.createElement('canvas');
        const w = canvas.width = Math.ceil(width / 2);
        const h = canvas.height = Math.ceil(height / 2);
        const ctx = canvas.getContext('2d');
        const pixels = ctx.createImageData(w, h);
        const dx = width / 2 - radius;
        const dy = height / 2 - radius;
        for (let y = 0; y < h; y++) {
            const py = (y + .5) * height / h - height / 2;
            const ny = py - Math.max(-dy, Math.min(dy, py));
            for (let x = 0; x < w; x++) {
                const px = (x + .5) * width / w - width / 2;
                const nx = px - Math.max(-dx, Math.min(dx, px));
                const distance = Math.sqrt(nx * nx + ny * ny);
                const t = Math.max(0, Math.min(1, (distance - radius + rim) / rim));
                const offset = distance ? 127 * t * t / distance : 0;
                const i = (y * w + x) * 4;
                pixels.data[i] = 128 - nx * offset;
                pixels.data[i + 1] = 128 - ny * offset;
                pixels.data[i + 3] = 255;
            }
        }
        ctx.putImageData(pixels, 0, 0);
        return canvas.toDataURL();
    }

    const lenses = [...document.querySelectorAll('.nav-inner, .desk-window, .project-dock, .contact-card')];
    for (const el of lenses) {
        const filter = document.createElementNS(ns, 'filter');
        filter.id = 'lens-' + el.classList[0];
        filter.setAttribute('color-interpolation-filters', 'sRGB');
        filter.setAttribute('x', '0');
        filter.setAttribute('y', '0');
        filter.setAttribute('width', '100%');
        filter.setAttribute('height', '100%');
        const map = document.createElementNS(ns, 'feImage');
        map.setAttribute('preserveAspectRatio', 'none');
        map.setAttribute('result', 'normal');
        const lens = document.createElementNS(ns, 'feDisplacementMap');
        lens.setAttribute('in', 'SourceGraphic');
        lens.setAttribute('in2', 'normal');
        lens.setAttribute('xChannelSelector', 'R');
        lens.setAttribute('yChannelSelector', 'G');
        filter.append(map, lens);
        svg.append(filter);

        // No animation loop or map regeneration while scrolling.
        const observer = new ResizeObserver(() => {
            const w = el.offsetWidth, h = el.offsetHeight;
            if (!w || !h || reduced.matches) return;
            const radius = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius), w / 2, h / 2);
            const rim = Math.min(18, radius * .7);
            map.setAttribute('href', makeMap(w, h, radius, rim));
            lens.setAttribute('scale', rim * 2.4);
            el.style.setProperty('--lens', 'url("#' + filter.id + '")');
        });
        function sync() {
            if (reduced.matches) {
                observer.disconnect();
                el.style.removeProperty('--lens');
            } else {
                observer.observe(el);
            }
        }
        reduced.addEventListener('change', sync);
        sync();
    }
})();
