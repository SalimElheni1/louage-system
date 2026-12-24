import { configureStore } from '@reduxjs/toolkit';
import authReducer, { sessionExpired } from '../features/auth/authSlice.js';
import api from '../services/api';
import { clearOffline, readOffline, saveOffline } from '../services/offlineStore';

export const store = configureStore({
    reducer: {
        auth: authReducer
    }
});

/**
 * Sets up an Axios response interceptor to handle global API errors.
 * If a 401 Unauthorized response is received, it means the user's token is
 * invalid or expired, so we clear the session from the Redux state. This must not
 * call the API: another 401 would trigger this interceptor again in a loop.
 */
const setupAxiosInterceptor = () => {
    api.interceptors.response.use(
        (res) => res,
        (err) => {
            if (
                err.response &&
                err.response.status === 401 &&
                store.getState().auth.isAuthenticated
            ) {
                store.dispatch(sessionExpired());
            }
            return Promise.reject(err);
        }
    );
};

setupAxiosInterceptor();

// Remember who is logged in for when there is no internet, and forget them on logout
let savedAuth;
store.subscribe(() => {
    const { auth } = store.getState();
    if (auth === savedAuth || auth.loading) return;
    savedAuth = auth;
    if (!auth.isAuthenticated || readOffline('user')?._id !== auth.user._id) clearOffline();
    if (auth.isAuthenticated) {
        const { _id, firstName, username, role, station } = auth.user;
        saveOffline('user', { _id, firstName, username, role, station });
    }
});
