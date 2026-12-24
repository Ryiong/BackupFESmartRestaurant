import * as L from '../../vendor/leaflet/leaflet-src.esm.js';
import { BaseComponent } from './BaseComponent.js';
import { authorized } from '../services/HttpClient.js';
import { button } from '../pages/ui.js';
import { ASSETS } from '../utils/format.js';

const VIETNAM = { center: [16, 107], zoom: 5 };
const STREET_ZOOM = 17;
const DEFAULT_RADIUS = 100;

const PIN = L.icon({ iconUrl: `${ASSETS}/map-pin.svg`, iconSize: [36, 46], iconAnchor: [18, 45] });

class LocationPicker extends BaseComponent {
    render() {
        this.classList.add('flex', 'flex-col', 'gap-3', 'rounded-4xl', 'bg-app-white', 'p-5', 'shadow-md');
        this.innerHTML = `
        <div>
            <h3>Vị trí chấm công</h3>
            <p class="text-primary-on-tint!">Bấm vào bản đồ hoặc kéo ghim đến đúng vị trí cửa hàng.</p>
        </div>
        <div data-part="map" class="isolate z-0 h-72 w-full overflow-hidden rounded-2xl border border-app-control"></div>
        <form novalidate class="flex flex-col gap-3">
            <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <label class="flex flex-col gap-1 text-sm">Vĩ độ<input name="latitude" type="number" step="any" min="-90" max="90"></label>
                <label class="flex flex-col gap-1 text-sm">Kinh độ<input name="longitude" type="number" step="any" min="-180" max="180"></label>
                <label class="col-span-2 flex flex-col gap-1 text-sm sm:col-span-1">Bán kính (mét)<input name="attendanceRadius" type="number" min="1" step="1"></label>
            </div>
            <p data-part="message" class="empty:hidden" aria-live="polite"></p>
            <div class="flex flex-wrap justify-end gap-2">
                ${button('Lấy vị trí hiện tại', 'here')}
                <button type="submit" class="rounded-xl bg-primary-surface2 px-4 py-1.5 text-sm font-bold! text-primary-accent cursor-pointer hover:brightness-95 disabled:opacity-40 disabled:pointer-events-none">Lưu vị trí</button>
            </div>
        </form>`;
    }

    afterRender() {
        this.form = this.querySelector('form');
        const container = this.querySelector('[data-part="map"]');
        this.map = L.map(container, { scrollWheelZoom: false }).setView(VIETNAM.center, VIETNAM.zoom);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            referrerPolicy: 'strict-origin-when-cross-origin',
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
        }).addTo(this.map);

        // chỉ cuộn để zoom sau khi đã bấm vào bản đồ, tránh cản cuộn trang
        this.map.on('focus', () => this.map.scrollWheelZoom.enable());
        this.map.on('blur', () => this.map.scrollWheelZoom.disable());
        this.map.on('click', e => {
            const point = e.latlng.wrap();
            // đang xem cả vùng rộng thì phóng gần lại để chỉnh ghim cho chính xác
            this.pick(point, this.map.getZoom() < 13 ? 13 : undefined);
        });
        // trang/tab đang ẩn thì bản đồ có kích thước 0, cần đo lại khi hiện ra
        new ResizeObserver(() => this.map.invalidateSize()).observe(container);

        this.form.addEventListener('input', () => this.syncFromInputs());
        this.form.addEventListener('submit', e => {
            e.preventDefault();
            this.save();
        });
        this.querySelector('[data-act="here"]').addEventListener('click', () => this.locate());
    }

    load(shop) {
        const changed = this.shopId !== shop.id;
        this.shopId = shop.id;
        // cùng cửa hàng thì giữ nguyên những gì đang chọn
        if (!changed) return;
        const saved = shop.latitude != null && shop.longitude != null;

        this.clearPin();
        this.form.reset();
        this.form.elements.attendanceRadius.value = shop.attendanceRadius ?? DEFAULT_RADIUS;
        this.notify('');
        if (saved) this.pick(L.latLng(shop.latitude, shop.longitude), STREET_ZOOM);
        else this.map.setView(VIETNAM.center, VIETNAM.zoom, { animate: false });
    }

    get radius() {
        return Number(this.form.elements.attendanceRadius.value);
    }

    /** Đặt ghim tại vị trí mới và điền toạ độ vào ô nhập */
    pick(latlng, zoom) {
        this.form.elements.latitude.value = latlng.lat.toFixed(6);
        this.form.elements.longitude.value = latlng.lng.toFixed(6);
        this.place(latlng);
        if (zoom) this.map.setView(latlng, zoom, { animate: false });
        this.notify('');
    }

    place(latlng) {
        if (!this.marker) {
            this.circle = L.circle(latlng, { radius: 0, color: getComputedStyle(document.documentElement).getPropertyValue('--color-primary-surface2').trim(), weight: 2, fillOpacity: 0.2, interactive: false }).addTo(this.map);
            this.marker = L.marker(latlng, { icon: PIN, draggable: true, autoPan: true, title: 'Vị trí cửa hàng' }).addTo(this.map);
            this.marker.on('drag', () => this.circle.setLatLng(this.marker.getLatLng()));
            this.marker.on('dragend', () => this.pick(this.marker.getLatLng().wrap()));
        }
        this.marker.setLatLng(latlng);
        this.circle.setLatLng(latlng).setRadius(Math.max(this.radius, 0));
    }

    clearPin() {
        this.marker?.remove();
        this.circle?.remove();
        this.marker = this.circle = null;
    }

    /** Toạ độ đang nhập, null nếu còn thiếu hoặc sai */
    get point() {
        const { latitude, longitude } = this.form.elements;
        if (!latitude.value || !longitude.value || !latitude.validity.valid || !longitude.validity.valid) return null;
        return L.latLng(Number(latitude.value), Number(longitude.value));
    }

    syncFromInputs() {
        this.notify('');
        const point = this.point;
        if (!point) return this.clearPin();
        this.place(point);
        this.map.setView(point, Math.max(this.map.getZoom(), STREET_ZOOM), { animate: false });
    }

    locate() {
        const shopId = this.shopId;
        const failed = () => this.notify('Không lấy được vị trí, hãy cho phép quyền truy cập vị trí', true);
        if (!navigator.geolocation) return failed();
        navigator.geolocation.getCurrentPosition(({ coords }) => {
            if (shopId === this.shopId) this.pick(L.latLng(coords.latitude, coords.longitude), STREET_ZOOM);
        }, failed, { enableHighAccuracy: true, timeout: 10000 });
    }

    async save() {
        const point = this.point;
        if (!point) return this.notify('Hãy chọn vị trí trên bản đồ', true);
        if (!Number.isInteger(this.radius) || this.radius < 1) return this.notify('Bán kính phải là số nguyên từ 1 mét', true);

        const shopId = this.shopId;
        const submit = this.form.querySelector('[type="submit"]');
        submit.disabled = true;
        this.notify('');
        try {
            await authorized('PUT', `/shop/${shopId}/location`, {
                body: { latitude: point.lat, longitude: point.lng, attendanceRadius: this.radius },
            });
            this.dispatchEvent(new CustomEvent('location-saved', {
                detail: { id: shopId, latitude: point.lat, longitude: point.lng, attendanceRadius: this.radius },
                bubbles: true,
            }));
            if (shopId === this.shopId) this.notify('Đã lưu vị trí');
        } catch (error) {
            if (shopId === this.shopId) this.notify(error.message, true);
        } finally {
            submit.disabled = false;
        }
    }

    notify(text, isError = false) {
        const element = this.querySelector('[data-part="message"]');
        element.textContent = text;
        element.classList.toggle('text-app-danger!', isError);
    }
}

customElements.define('location-picker', LocationPicker);
