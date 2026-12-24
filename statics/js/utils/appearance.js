/** Cài đặt hiển thị: lưu trên trình duyệt, tự áp dụng khi trang tải (import là chạy) */
const KEY = 'sr:appearance';

export const DEFAULTS = { theme: 'light', color: 'brown', font: 'inter', size: 'medium', motion: true,
    startPage: 'overview', chartDays: '14', sound: true, awake: false };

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

// nền và chữ phụ đi theo màu chủ đạo, riêng cho giao diện sáng và tối; Nâu dùng giá trị gốc trong input.css
const LIGHT_VARS = ['--color-primary-bg', '--color-primary-tint', '--color-primary-on-tint'];
const DARK_VARS = [...LIGHT_VARS, '--theme-card', '--theme-heading', '--theme-chip', '--theme-chip-text',
    '--color-app-control', '--color-app-cancel', '--color-app-black'];
const LIGHT = {
    blue: ['#F5F9FE', '#E8F1FC', '#4E6485'],
    green: ['#F5FAF6', '#E6F4EB', '#4C6B5A'],
    plum: ['#FBF7FD', '#F4EAF8', '#6C5379'],
    red: ['#FEF7F6', '#FCEBE8', '#7C555A'],
};
const DARK = {
    blue: ['#0F141C', '#202A38', '#A9B9CF', '#171E29', '#CFE4FF', '#22395A', '#D6EAFF', '#37445A', '#2A3446', '#E8EEF6'],
    green: ['#0F1512', '#1F2C25', '#A7C2B2', '#161F1A', '#CDEFDB', '#23412F', '#D3F2DF', '#35473D', '#29382F', '#E8F2EC'],
    plum: ['#15101A', '#2B2233', '#C2B0CB', '#1E1825', '#EBD6F7', '#43304F', '#F1DDFA', '#473A52', '#382D41', '#F1EAF4'],
    red: ['#181011', '#312224', '#CDB1B4', '#221819', '#FFDCD5', '#54302F', '#FFDDD6', '#4D3A3C', '#3D2E30', '#F5EAEA'],
};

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

    // xoá hết trước để đổi sáng/tối không còn sót giá trị của bên kia
    DARK_VARS.forEach(name => root.style.removeProperty(name));
    const isDark = root.dataset.theme === 'dark';
    const tones = (isDark ? DARK : LIGHT)[color];
    if (tones) (isDark ? DARK_VARS : LIGHT_VARS).forEach((name, i) => root.style.setProperty(name, tones[i]));

    document.querySelectorAll('img[data-art]').forEach(image => setArt(image, image.dataset.art));
}

apply(getAppearance());
dark.addEventListener('change', () => apply(getAppearance()));
addEventListener('storage', e => { if (e.key === KEY) apply(getAppearance()); });
