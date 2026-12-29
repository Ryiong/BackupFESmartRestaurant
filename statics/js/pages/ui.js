import { BaseComponent } from '../components/BaseComponent.js';
import '../components/AppModal.js';
import '../components/CustomButton.js';
import { ASSETS, escapeHTML as esc } from '../utils/format.js';
import { setArt } from '../utils/appearance.js';

export { esc };
export const money = value => `${Number(value ?? 0).toLocaleString('vi-VN')} đ`;
export const num = value => Number(value ?? 0).toLocaleString('vi-VN', { maximumFractionDigits: 3 });
export const dateTime = value => value ? new Date(value).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : '—';

const TONES = {
    success: 'bg-app-success text-app-on-success',
    warning: 'bg-app-warning text-app-on-warning',
    danger: 'bg-app-danger text-app-on-danger',
    muted: 'bg-app-cancel text-primary-on-tint',
};
export const badge = (text, tone = 'muted') =>
    `<span class="inline-block rounded-md px-2 py-0.5 font-semibold ${TONES[tone]} text-inherit!">${esc(text)}</span>`;

const BUTTONS = {
    primary: 'bg-primary-surface2 text-primary-accent font-bold! hover:brightness-95',
    plain: 'border border-app-control bg-app-white text-primary-accent hover:bg-primary-tint',
    danger: 'border border-app-danger bg-app-white text-app-on-danger hover:bg-app-danger/10',
};
export const button = (text, act, { id = '', tone = 'plain' } = {}) =>
    `<button type="button" data-act="${act}" data-id="${id}" class="rounded-xl px-3 py-1.5 text-sm cursor-pointer disabled:opacity-40 disabled:pointer-events-none ${BUTTONS[tone]}">${esc(text)}</button>`;

export const chips = (items, active, act) => `<div class="flex flex-wrap gap-1 rounded-2xl bg-primary-tint p-1">${items.map(({ id, text }) =>
    `<button type="button" data-act="${act}" data-id="${id}" aria-pressed="${id === active}" class="rounded-xl px-4 py-1.5 cursor-pointer text-primary-on-tint aria-pressed:bg-app-white aria-pressed:font-bold! aria-pressed:text-primary-accent aria-pressed:shadow-sm">${esc(text)}</button>`).join('')}</div>`;

export const section = (title, text, actions = '') => `
    <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="min-w-0">
            <h3>${esc(title)}</h3>
            <p class="text-primary-on-tint!">${esc(text)}</p>
        </div>
        <div class="flex flex-wrap gap-2">${actions}</div>
    </div>`;

export const notice = (text, actions = '') => `
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-app-warning bg-app-warning/20 px-4 py-3 text-sm">
        <p class="min-w-0 flex-1">${esc(text)}</p>
        <div class="flex flex-wrap gap-2">${actions}</div>
    </div>`;

export const table = (heads, rows, empty = 'Không có dữ liệu') => `
    <div class="overflow-x-auto rounded-2xl border border-primary-tint bg-app-white">
        <table class="w-full min-w-140 text-left text-sm">
            <thead class="bg-primary-tint text-primary-on-tint"><tr>${heads.map(h => `<th scope="col" class="px-4 py-3 font-semibold">${esc(h)}</th>`).join('')}</tr></thead>
            <tbody class="divide-y divide-primary-tint">${rows.length
                ? rows.map(cells => `<tr>${cells.map(c => `<td class="px-4 py-3 align-middle">${c}</td>`).join('')}</tr>`).join('')
                : `<tr><td colspan="${heads.length}" class="px-4 py-10 text-center text-primary-on-tint">${esc(empty)}</td></tr>`}</tbody>
        </table>
    </div>`;

export function empty(element, { title, before = '', link = '', after = '', go }) {
    element.innerHTML = `
    <div class="flex flex-1 flex-col items-center justify-center gap-3 py-10 text-center">
        <img alt="" class="h-[min(13rem,30dvh)] max-w-full">
        <h2>${esc(title)}</h2>
        <p class="max-w-3xl text-lg! text-primary-on-tint!">${esc(before)}<br>${link
            ? `<button type="button" data-act="go" data-id="${go}" class="font-bold text-lg! underline underline-offset-4 cursor-pointer text-primary-on-tint">${esc(link)}</button>` : ''} ${esc(after)}</p>
    </div>`;
    setArt(element.querySelector('img'), `${ASSETS}/state-none.svg`);
}

export function modal(html, { wide = false } = {}) {
    const element = document.createElement('app-modal');
    element.innerHTML = `<div class="flex flex-col gap-3 rounded-4xl bg-app-white p-5">${html}</div>`;
    document.body.append(element);
    if (wide) element.dialog.classList.replace('w-[min(28rem,calc(100vw-2rem))]', wide === 'xl' ? 'w-[min(60rem,calc(100vw-2rem))]' : 'w-[min(44rem,calc(100vw-2rem))]');
    element.addEventListener('modal-close', () => element.remove());
    element.addEventListener('click', e => {
        if (e.target.closest('[data-act="close"]')) element.close();
    });
    element.open();
    return element;
}

function control({ name, label, type = 'text', value = '', options = [], required, step, min, max, current, full }) {
    const attrs = `name="${name}" ${required ? 'required' : ''}`;
    if (type === 'switch') {
        return `<label data-field="${name}" class="flex items-center justify-between gap-3 text-sm">${esc(label)}<input type="checkbox" ${attrs} ${value ? 'checked' : ''}></label>`;
    }
    const field = type === 'select'
        ? `<select ${attrs}>${options.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`
        : type === 'textarea'
            ? `<textarea ${attrs} rows="3" maxlength="500">${esc(value ?? '')}</textarea>`
            : `<input ${attrs} type="${type}" value="${type === 'file' ? '' : esc(value ?? '')}" ${type === 'file' ? 'accept="image/*"' : ''} ${step ? `step="${step}"` : ''} ${min != null ? `min="${min}"` : ''} ${max != null ? `max="${max}"` : ''}>`
                + (type === 'file' ? `<img data-preview alt="Ảnh xem trước" ${current ? `src="${esc(current)}" data-current="${esc(current)}"` : 'hidden'} class="aspect-4/3 w-full max-w-60 rounded-xl border border-app-control bg-primary-tint object-cover">` : '');
    return `<label data-field="${name}" class="flex flex-col gap-1 text-sm ${type === 'textarea' || full ? 'col-span-full' : ''}">${esc(label)}${required ? ' *' : ''}${field}</label>`;
}

export function formModal({ title, fields = [], body = '', ok = 'Lưu', wide, submit }) {
    const inputs = fields.filter(f => f.type !== 'textarea').length;
    wide ??= inputs >= 4 ? 'xl' : inputs >= 3;
    const element = modal(`
        <h2 class="text-xl!">${esc(title)}</h2>
        <form class="grid grid-cols-[repeat(auto-fit,minmax(15rem,1fr))] gap-3">
            ${fields.map(control).join('')}${body ? `<div class="col-span-full flex flex-col gap-3">${body}</div>` : ''}
            <p data-part="error" role="alert" class="col-span-full text-app-danger! empty:hidden"></p>
            <div class="col-span-full flex justify-end gap-2">
                ${button('Huỷ', 'close')}
                <button type="submit" class="rounded-xl px-4 py-1.5 text-sm cursor-pointer disabled:opacity-40 ${BUTTONS.primary}">${esc(ok)}</button>
            </div>
        </form>`, { wide });
    const form = element.querySelector('form');
    // chọn ảnh thì hiện ngay ảnh xem trước, bỏ chọn thì quay về ảnh hiện tại
    let blobUrl = '';
    const dropBlob = () => blobUrl && URL.revokeObjectURL(blobUrl);
    form.addEventListener('change', e => {
        const input = e.target;
        const preview = input.type === 'file' && input.closest('label')?.querySelector('[data-preview]');
        if (!preview) return;
        dropBlob();
        const file = input.files[0];
        const isImage = file?.type.startsWith('image/');
        if (file && !isImage) {
            input.value = '';
            form.querySelector('[data-part="error"]').textContent = 'Vui lòng chọn một tệp ảnh';
        } else form.querySelector('[data-part="error"]').textContent = '';
        blobUrl = isImage ? URL.createObjectURL(file) : '';
        const src = blobUrl || preview.dataset.current || '';
        src ? preview.src = src : preview.removeAttribute('src');
        preview.hidden = !src;
    });
    element.addEventListener('modal-close', dropBlob);
    form.addEventListener('submit', async e => {
        e.preventDefault();
        const error = form.querySelector('[data-part="error"]');
        const send = form.querySelector('[type="submit"]');
        const values = Object.fromEntries(fields.map(({ name, type }) => {
            const input = form.elements[name];
            if (type === 'switch') return [name, input.checked];
            if (type === 'file') return [name, input.files[0]];
            return [name, input.value.trim()];
        }));
        error.textContent = '';
        send.disabled = true;
        try {
            await submit(values, form);
            element.close();
        } catch (failure) {
            error.textContent = failure.message;
            send.disabled = false;
        }
    });
    return element;
}

export const confirmModal = (title, text, submit, ok = 'Đồng ý') =>
    formModal({ title, body: `<p>${esc(text)}</p>`, ok, submit });


export class ShopPage extends BaseComponent {
    actions = {};

    render() {
        this.classList.add('flex', 'flex-1', 'flex-col', 'gap-4');
    }

    afterRender() {
        this.addEventListener('click', e => {
            const target = e.target.closest('[data-act]');
            if (!target || !this.contains(target)) return;
            const { act, id } = target.dataset;
            if (act === 'go') {
                this.dispatchEvent(new CustomEvent('page-go', { detail: id, bubbles: true }));
            } else {
                this.actions[act]?.(/^\d+$/.test(id) ? Number(id) : id);
            }
        });
    }

    load(shop) {
        if (this.shop?.id !== shop.id) {
            this.shop = shop;
            this.data = null;
            this.reset?.();
            this.innerHTML = '<p class="py-10 text-center">Đang tải...</p>';
        }
        return this.reload();
    }

    async reload() {
        const request = this.request = (this.request ?? 0) + 1;
        try {
            const data = await this.fetch();
            if (request !== this.request) return;
            this.data = data;
            this.draw(data);
        } catch (error) {
            console.error(error);
            if (request !== this.request) return;
            const message = error.status === 403 ? 'Bạn không có quyền xem mục này.' : error.message;

            this.innerHTML = `${this.tabBar()}<div class="flex flex-col items-center gap-3 py-10"><p class="text-center text-app-danger!">${esc(message)}</p>${button('Thử lại', 'retry')}</div>`;
            this.actions.retry = () => this.reload();
        }
    }

    tabBar() {
        return '';
    }

    async run(task) {
        try {
            await task();
        } catch (error) {
            modal(`<h2 class="text-xl!">Không thực hiện được</h2><p>${esc(error.message)}</p><div class="flex justify-end">${button('Đóng', 'close')}</div>`);
        }
        await this.reload();
    }

    form(options) {
        const { submit } = options;
        return formModal({ ...options, submit: async (...args) => { await submit(...args); this.reload(); } });
    }
}
