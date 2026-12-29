import { Areas, Tables, Categories, all } from '../services/ResourceServices.js';
import { authorized } from '../services/HttpClient.js';
import { ShopPage, badge, button, chips, section, table, esc } from './ui.js';
import '../components/LocationPicker.js';
import { permissionPicker, picked } from './perms.js';

const TABS = [{ id: 'info', text: 'Thông tin' }, { id: 'roles', text: 'Vai trò' }, { id: 'areas', text: 'Khu vực bàn' }, { id: 'categories', text: 'Danh mục món' }];

const Roles = {
    list: shopId => all(`/role/roles/${shopId}`, { status: 'ACTIVE' }),
    remove: id => authorized('DELETE', `/role/${id}`),
};

const stateBadge = item => item.status === 'ACTIVE' ? badge('Đang dùng', 'success') : badge('Đã tắt');
const rowActions = (item, extra = '') => `<div class="flex flex-wrap justify-end gap-2">${extra}${button('Sửa', 'edit', { id: item.id })}${item.status === 'ACTIVE'
    ? button('Tắt', 'remove', { id: item.id, tone: 'danger' })
    : button('Bật lại', 'activate', { id: item.id })}</div>`;

const named = item => [
    { name: 'name', label: 'Tên', value: item.name, required: true },
    { name: 'description', label: 'Mô tả', type: 'textarea', value: item.description },
];

class ShopSettings extends ShopPage {
    tab = 'info';
    area = null;

    render() {
        this.infoForm = this.firstElementChild;
        const message = this.infoForm?.nextElementSibling;
        super.render();
        this.innerHTML = `
        <div data-part="tabs"></div>
        <section data-part="info" class="grid items-start gap-4 border-t border-primary-tint pt-4 xl:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
            <div class="flex flex-col gap-3">
                <div><h3>Thông tin cửa hàng</h3><p class="text-primary-on-tint!">Tên, địa chỉ, số điện thoại và giờ hoạt động của cửa hàng.</p></div>
                <div data-part="form" class="flex flex-col gap-2"></div>
            </div>
            <location-picker data-part="location" class="min-w-0"></location-picker>
        </section>
        <section data-part="list" class="flex flex-col gap-4"></section>`;
        this.part('form').append(this.infoForm, message);
    }

    afterRender() {
        super.afterRender();
        this.addEventListener('location-saved', ({ detail: { id, ...location } }) => {
            if (this.shop?.id === id) Object.assign(this.shop, location);
        });
        Object.assign(this.actions, {
            tab: id => { this.tab = id; this.area = null; this.reload(); },
            back: () => { this.area = null; this.reload(); },
            open: id => { this.area = this.data.items.find(a => a.id === id); this.reload(); },
            add: () => this.tab === 'roles' ? this.editRole({}) : this.edit({}),
            edit: id => this.tab === 'roles' ? this.editRole(this.data.items.find(i => i.id === id)) : this.edit(this.data.items.find(i => i.id === id)),
            remove: id => this.run(() => this.api.remove(id)),
            activate: id => this.run(() => this.api.activate(id)),
        });
    }

    part(name) {
        return this.querySelector(`[data-part="${name}"]`);
    }

    get api() {
        if (this.tab === 'roles') return Roles;
        if (this.tab === 'categories') return Categories;
        return this.area ? Tables : Areas;
    }

    reset() {
        this.area = null;
    }

    load(shop) {
        if (this.shop?.id !== shop.id) this.reset();
        this.shop = shop;
        if (shop.status !== 'ACTIVE') this.tab = 'info';
        return this.reload();
    }

    async reload() {
        if (!this._rendered) return;
        const request = this.request = (this.request ?? 0) + 1;
        this.part('tabs').innerHTML = chips(this.shop.status === 'ACTIVE' ? TABS : TABS.slice(0, 1), this.tab, 'tab');
        this.part('info').hidden = this.tab !== 'info';
        this.part('list').hidden = this.tab === 'info';
        const picker = this.part('location');
        picker.hidden = this.shop.status !== 'ACTIVE';
        if (!picker.hidden) picker.load(this.shop);
        if (this.tab === 'info') return;
        try {
            const items = await this.api.list(this.tab === 'areas' && this.area ? this.area.id : this.shop.id);
            if (request !== this.request) return;
            this.data = { items };
            this.draw(this.data);
        } catch (error) {
            if (request === this.request) this.part('list').innerHTML = `<p class="text-app-danger!">${esc(error.message)}</p>`;
        }
    }

    draw({ items }) {
        const list = this.part('list');
        if (this.tab === 'roles') {
            list.innerHTML = section('Vai trò', 'Mỗi vai trò gồm một nhóm quyền. Tạo vai trò trước, rồi gán cho nhân viên ở trang Nhân viên.', button('+ Thêm vai trò', 'add', { tone: 'primary' }))
                + table(['Vai trò', 'Quyền', ''], items.map(r => [
                    esc(r.name), `${r.permissions?.length ?? 0} quyền`,
                    `<div class="flex flex-wrap justify-end gap-2">${button('Sửa', 'edit', { id: r.id })}${button('Tạm ngưng', 'remove', { id: r.id, tone: 'danger' })}</div>`,
                ]), 'Chưa có vai trò');
        } else if (this.tab === 'categories') {
            list.innerHTML = section('Danh mục món ăn', 'Tạo danh mục trước, sau đó thêm món ở trang Thực đơn.', button('+ Thêm danh mục', 'add', { tone: 'primary' }))
                + table(['Danh mục', 'Mô tả', 'Trạng thái', ''],
                    items.map(i => [esc(i.name), esc(i.description ?? ''), stateBadge(i), rowActions(i)]), 'Chưa có danh mục');
        } else if (this.area) {
            list.innerHTML = section(`Cài đặt bàn · ${this.area.name}`, 'Bàn đang dùng sẽ xuất hiện ở trang Điều phối bàn.',
                button('← Khu vực', 'back') + button('+ Thêm bàn', 'add', { tone: 'primary' }))
                + table(['Bàn', 'Gọi món bằng QR', 'Trạng thái', ''],
                    items.map(i => [esc(i.name), i.qrEnabled ? 'Bật' : 'Tắt', stateBadge(i), rowActions(i)]), 'Khu vực này chưa có bàn');
        } else {
            list.innerHTML = section('Khu vực bàn', 'Tạo khu vực, rồi vào Cài đặt bàn để thêm bàn cho khu vực đó.', button('+ Thêm khu vực', 'add', { tone: 'primary' }))
                + table(['Khu vực', 'Mô tả', 'Trạng thái', ''],
                    items.map(i => [esc(i.name), esc(i.description ?? ''), stateBadge(i),
                        rowActions(i, button('Cài đặt bàn', 'open', { id: i.id }))]), 'Chưa có khu vực');
        }
    }

    editRole(role) {
        return this.run(async () => {
            const data = await authorized('GET', '/permissions');
            const permissions = Array.isArray(data) ? data : data?.content ?? [];
            this.form({
                title: role.id ? 'Sửa vai trò' : 'Thêm vai trò',
                fields: [{ name: 'name', label: 'Tên vai trò', value: role.name, required: true, full: true }],
                body: permissionPicker(permissions, (role.permissions ?? []).map(p => p.id)),
                wide: 'xl',
                submit: ({ name }, form) => authorized(role.id ? 'PUT' : 'POST', `/role/${role.id ?? this.shop.id}`,
                    // nhân viên cần PERM_SHOP_VIEW để đăng nhập vào quán
                    { body: { name, permissionIds: [...new Set([...picked(form), ...permissions.filter(p => p.name === 'PERM_SHOP_VIEW').map(p => p.id)])] } }),
            });
        });
    }

    edit(item) {
        const isTable = this.tab === 'areas' && this.area;
        const what = this.tab === 'categories' ? 'danh mục' : isTable ? 'bàn' : 'khu vực';
        const api = this.api;
        const parent = isTable ? this.area.id : this.shop.id;
        this.form({
            title: `${item.id ? 'Sửa' : 'Thêm'} ${what}`,
            fields: isTable ? [
                { name: 'name', label: 'Tên bàn', value: item.name, required: true },
                { name: 'qrEnabled', label: 'Cho khách gọi món bằng QR', type: 'switch', value: item.qrEnabled },
            ] : named(item),
            submit: values => item.id ? api.update(item.id, values) : api.create(parent, values),
        });
    }
}

customElements.define('shop-settings', ShopSettings);
