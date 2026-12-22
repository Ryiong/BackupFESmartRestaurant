import { BaseForm } from "../components/BaseForm.js";

class LoginForm extends BaseForm {
    formTitle = 'Đăng nhập';
    fields = [
        {
            name: 'email', label: 'Email', mode: 'email',
            check: v => /^\S+@\S+\.\S+$/.test(v.trim()) ? '' : 'Email không hợp lệ'
        },
        {
            name: 'password', label: 'Mật khẩu', mode: 'password',
            check: v => v ? '' : 'Mật khẩu không được để trống'
        },
    ];
    support = {
        text: 'Chưa có tài khoản?', linkText: 'Đăng ký', subText: 'ngay', action: 'register'
    };
    buttons = [
        {
            text: 'ĐĂNG NHẬP', type: 'submit', full: true
        }
    ];
}

customElements.define('login-form', LoginForm);