// Keeps the little that must be readable without internet: who is logged in, and their tickets.
// It belongs to one user, so everything is erased when they log out.
const PREFIX = 'offline:';

export const readOffline = (key) => {
    try {
        return JSON.parse(localStorage.getItem(PREFIX + key));
    } catch {
        return null;
    }
};

export const saveOffline = (key, value) => {
    try {
        localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
        // Storage is full or blocked: the app still works, only not offline
    }
};

export const clearOffline = () => {
    Object.keys(localStorage)
        .filter((key) => key.startsWith(PREFIX))
        .forEach((key) => localStorage.removeItem(key));
};
