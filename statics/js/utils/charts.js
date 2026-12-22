import { escapeHTML } from './format.js';

export function donutChart(parts, caption) {
    const total = parts.reduce((sum, p) => sum + p.value, 0);
    let start = 0;
    const rings = parts.filter(p => p.value).map(({ color, value }) => {
        const size = value / (total || 1) * 100;
        const ring = `<circle cx="80" cy="80" r="70" fill="none" stroke="${color}" stroke-width="11" pathLength="100" stroke-dasharray="${size} ${100 - size}" stroke-dashoffset="${-start}" transform="rotate(-90 80 80)"/>`;
        start += size;
        return ring;
    }).join('');
    return `<svg viewBox="0 0 160 160" class="size-40 shrink-0" role="img" aria-label="${total} ${escapeHTML(caption)}">${rings}
        <text x="80" y="80" text-anchor="middle" font-size="30" font-weight="700">${total}</text>
        <text x="80" y="100" text-anchor="middle" font-size="12">${escapeHTML(caption)}</text></svg>`;
}
