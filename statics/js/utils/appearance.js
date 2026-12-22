/** Cài đặt hiển thị: lưu trên trình duyệt, tự áp dụng khi trang tải (import là chạy) */
const KEY = 'sr:appearance';

export const DEFAULTS = { theme: 'light', color: 'brown', font: 'inter', size: 'medium', motion: true };

export const THEMES = { light: 'Sáng', dark: 'Tối', system: 'Theo thiết bị' };
export const SIZES = { small: ['Nhỏ', '87.5%'], medium: ['Vừa', '100%'], large: ['Lớn', '112.5%'], xlarge: ['Rất lớn', '125%'] };
export const FONTS = {
    inter: ['Inter', ''],
    system: ['Font hệ thống', 'system-ui, -apple-system, "Segoe UI", sans-serif'],
    serif: ['Có chân', 'Georgia, "Times New Roman", serif'],
    rounded: ['Bo tròn', 'ui-rounded, Nunito, "Segoe UI", sans-serif'],
};
export const COLORS = {
    brown: ['Nâu', '#302116', '#483325', '#F4B641', '#FCE8BA'],
    blue: ['Xanh dương', '#14243D', '#24405F', '#6CB8FF', '#D6EAFF'],
    green: ['Xanh lá', '#132A20', '#234536', '#6FD195', '#D3F2DF'],
    plum: ['Tím', '#2A1A33', '#432B50', '#D7A1EE', '#F1DDFA'],
    red: ['Đỏ mận', '#35171B', '#54272E', '#FF9D8A', '#FFDDD6'],
};
const COLOR_VARS = ['--color-primary-accent', '--color-primary-surface', '--color-primary-surface2', '--color-primary-control'];

const dark = matchMedia('(prefers-color-scheme: dark)');

export function getAppearance() {
    try {
        return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) };
    } catch {
        return { ...DEFAULTS };
    }
}

export function saveAppearance(changes) {
    const next = { ...getAppearance(), ...changes };
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* bỏ qua */ }
    apply(next);
}

export const motionEnabled = () => getAppearance().motion && !matchMedia('(prefers-reduced-motion: reduce)').matches;

export async function setArt(image, src) {
    image.dataset.art = src;
    if (getAppearance().motion) {
        image.src = src;
        return;
    }
    try {
        const res = await fetch(src);
        const text = await res.text();
        if (!res.ok || !text.includes('</svg>')) throw new Error('không phải svg');
        const still = text.replace(/<\/svg>\s*$/, '<style>*{animation:none!important}</style></svg>');
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(still)}`;
    } catch {
        image.src = src; 
    }
}

function apply({ theme, color, font, size, motion }) {
    const root = document.documentElement;
    root.dataset.theme = theme === 'system' ? (dark.matches ? 'dark' : 'light') : theme;
    root.dataset.motion = motion ? 'on' : 'off';
    root.style.fontSize = (SIZES[size] ?? SIZES.medium)[1];

    const family = FONTS[font]?.[1];
    if (family) root.style.setProperty('--font-sans', family);
    else root.style.removeProperty('--font-sans');

    const values = color !== DEFAULTS.color && COLORS[color]?.slice(1);
    COLOR_VARS.forEach((name, i) => values ? root.style.setProperty(name, values[i]) : root.style.removeProperty(name));

    document.querySelectorAll('img[data-art]').forEach(image => setArt(image, image.dataset.art));
}

apply(getAppearance());
dark.addEventListener('change', () => apply(getAppearance()));
addEventListener('storage', e => { if (e.key === KEY) apply(getAppearance()); });
