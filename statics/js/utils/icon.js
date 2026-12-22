import { ASSETS } from "./format.js";

const cache = new Map();

export function loadIcon(name) {
    const safe = String(name).replace(/[^\w-]/g, '');
    if (!cache.has(safe)) {
        cache.set(safe, fetch(`${ASSETS}/${safe}.svg`)
            .then(res => (res.ok ? res.text() : ''))
            .catch(() => ''));
    }
    return cache.get(safe);
}

/** Gắn SVG trong assets vào mọi phần tử [data-icon="tên-file"] */
export function fillIcons(root) {
    root.querySelectorAll('[data-icon]').forEach(async element => {
        element.innerHTML = await loadIcon(element.dataset.icon);
        const svg = element.querySelector('svg');
        svg?.setAttribute('width', '100%');
        svg?.setAttribute('height', '100%');
    });
}
