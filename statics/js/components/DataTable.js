import { BaseComponent } from './BaseComponent.js';
import { escapeHTML } from '../utils/format.js';

const PAGE_SIZE = 10;
const BUTTON = 'rounded-lg border border-app-control px-3 py-1 text-xs! cursor-pointer hover:bg-primary-tint disabled:opacity-40 disabled:pointer-events-none';

class DataTable extends BaseComponent {
    columns = [];
    rows = [];
    page = 1;

    render() {
        this.classList.add('block');
        this.innerHTML = `
        <div class="overflow-x-auto rounded-xl border border-primary-tint bg-app-white">
            <table class="w-full min-w-160 text-left text-sm">
                <thead class="bg-primary-tint text-primary-on-tint"><tr></tr></thead>
                <tbody class="divide-y divide-primary-tint"></tbody>
            </table>
        </div>
        <div class="mt-3 flex items-center justify-between gap-3">
            <span data-part="info"></span>
            <div class="flex gap-2">
                <button type="button" data-step="-1" class="${BUTTON}">Trước</button>
                <button type="button" data-step="1" class="${BUTTON}">Sau</button>
            </div>
        </div>`;
    }

    afterRender() {
        this.addEventListener('click', e => {
            const step = e.target.closest('[data-step]');
            if (!step) {
                return;
            }
            this.page += Number(step.dataset.step);
            this.update();
        });
        this.update();
    }

    setRows(rows, reset = false) {
        this.rows = rows;
        if (reset) {
            this.page = 1;
        }
        if (this._rendered){
            this.update();
        }
    }

    update() {
        const pages = Math.max(1, Math.ceil(this.rows.length / PAGE_SIZE));
        this.page = Math.min(Math.max(1, this.page), pages);
        const visible = this.rows.slice((this.page - 1) * PAGE_SIZE, this.page * PAGE_SIZE);

        this.querySelector('thead tr').innerHTML = this.columns.map(c => `<th scope="col" class="px-4 py-3 font-semibold">${escapeHTML(c.label)}</th>`).join('');
        this.querySelector('tbody').innerHTML = visible.length
            ? visible.map(row => `<tr>${this.columns.map(c => `<td class="px-4 py-3 align-middle">${c.cell(row)}</td>`).join('')}</tr>`).join('')
            : `<tr><td colspan="${this.columns.length}" class="px-4 py-10 text-center text-primary-on-tint">Không có dữ liệu</td></tr>`;
        this.querySelector('[data-part="info"]').textContent = `${this.rows.length} kết quả · Trang ${this.page}/${pages}`;
        this.querySelector('[data-step="-1"]').disabled = this.page === 1;
        this.querySelector('[data-step="1"]').disabled = this.page === pages;
    }
}

customElements.define('data-table', DataTable);
