import { request, authorized, refresh, session, ApiError } from './HttpClient.js';

export { ApiError };

export const AuthServices = {
    isLoggedIn() {
        return session.isLoggedIn();
    },
    clearSeason() {
        session.clear();
    },

    register({ name, email, phoneNumber, password }) {
        return request('POST', '/auth/register', {
            body: { name, email, phoneNumber, password }
        });
    },

    activateAccount({ email, code }) {
        return request('POST', '/auth/activate-account', {
            body: { email, code }
        });
    },

    resendOtp(email) {
        return request('POST', '/auth/resend-otp', { rawBody: email });
    },

    async login({ email, password }) {
        const data = await request('POST', '/auth/login', {
            body: { email, password }
        });
        session.save(data);
        return data;
    },

    refresh,

    me() {
        return authorized('GET', '/auth/me');
    },

    async logout() {
        const refreshToken = session.refreshToken;
        try {
            if (refreshToken) {
                await authorized('POST', '/auth/logout',{
                    query: { refreshToken }
                });
            }
        }
        finally {
            session.clear();
        }
    },
};