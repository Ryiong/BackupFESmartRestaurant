import { motionEnabled } from '../utils/appearance.js';
import '../forms/LoginForm.js';
import '../forms/RegisterForm.js';
import '../forms/OTPForm.js';
import { AuthServices } from '../services/AuthServices.js';
import { SHOP_URL, ADMIN_URL } from '../config.js';
import { BOUNCY } from '../utils/format.js';
import { fillIcons } from '../utils/icon.js';

let otpEmail = '';

const card = document.querySelector('#auth-card');
const message = document.querySelector('#auth-message');
const views = card.querySelectorAll('[data-view]');

function notify(text, isError = false) {
    message.textContent = text;
    message.classList.toggle('text-app-danger', isError);
}

async function run(form, task) {
    notify('');
    form.loading = true;
    try {
        await task();
    }
    catch (error) {
        notify(error.message, true);
    }
    finally {
        form.loading = false
    }
}

function showView(name) {
    views.forEach(view => view.hidden = view.dataset.view !== name);
    notify('');
    if (motionEnabled()) {
        card.animate([{ scale: 0.9, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 800, easing: BOUNCY });
    }
}

function showOtp(email) {
    otpEmail = email;
    const form = document.createElement('otp-form');
    form.setAttribute('email', email);
    card.querySelector('[data-view="otp"]').replaceChildren(form);
    showView('otp');
}

async function login(email, password) {
    try {
        await AuthServices.login({ email, password });
    } catch (error) {
        if (error.status !== 409) throw error;
        try {
            await AuthServices.resendOtp(email);
        } catch (resendError) {
            if (resendError.status !== 429) throw error;
            showOtp(email);
            notify(resendError.message, true);
            return;
        }
        showOtp(email);
        notify('Tài khoản chưa kích hoạt, mã OTP mới đã được gửi');
        return;
    }
    
    const user = await AuthServices.me();
    location.href = user.type === 'ADMIN' ? ADMIN_URL : SHOP_URL;
}

card.addEventListener('form-action', e => {
    if (e.detail === 'login' || e.detail === 'register') showView(e.detail);
    if (e.detail === 'resend') {
        run(e.target, async () => {
            await AuthServices.resendOtp(otpEmail);
            notify('Đã gửi lại mã OTP');
        });
    }
});

card.addEventListener('form-submit', e => {
    const form = e.target;
    const data = e.detail;

    run(form, async () => {
        if (form.localName === 'login-form') {
            await login(data.email.trim(), data.password);
        }
        if (form.localName === 'register-form') {
            const email = data.email.trim();
            await AuthServices.register({
                name: data.name.trim(),
                email,
                phoneNumber: data.phoneNumber.trim(),
                password: data.password,
            });
            showOtp(email);
        }
        if (form.localName === 'otp-form') {
            await AuthServices.activateAccount({ email: otpEmail, code: data.code });
            showView('login');
            notify('Kích hoạt thành công, mời đăng nhập');
        }
    });
});

fillIcons(document);
