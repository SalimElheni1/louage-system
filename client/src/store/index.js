import { configureStore } from '@reduxjs/toolkit';
import authReducer, { sessionExpired } from '../features/auth/authSlice.js';
import api from '../services/api';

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
