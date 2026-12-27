import axios from 'axios';
import i18n from '../i18n';
import toast from '../toast';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
    withCredentials: true,
    timeout: 15000
});

// Errors users commonly meet have a code and are translated, the others show the server's message
export const getErrorMessage = (error) => {
    const { code, message, error: authError } = error.response?.data ?? {};
    if (code && i18n.exists(`errors.${code}`)) return i18n.t(`errors.${code}`);
    return message || authError || i18n.t('errors.NETWORK');
};

// Sends a request, tells the user how it went and returns whether it succeeded
export const runAction = async (request, successMessage) => {
    try {
        await request;
        toast.success(successMessage);
        return true;
    } catch (error) {
        toast.error(getErrorMessage(error));
        return false;
    }
};

export default api;
