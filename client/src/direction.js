import ltrStyles from 'bootstrap/dist/css/bootstrap.min.css?url';
import rtlStyles from 'bootstrap/dist/css/bootstrap.rtl.min.css?url';

const link = document.createElement('link');
link.rel = 'stylesheet';
document.head.prepend(link); // Before the theme, which overrides Bootstrap

// Bootstrap has a separate stylesheet for languages written right to left, such as Arabic.
// Resolves once the styles are loaded.
export const setPageDirection = (direction) => {
    document.documentElement.dir = direction;
    return new Promise((resolve) => {
        link.onload = resolve;
        link.onerror = resolve;
        link.href = direction === 'rtl' ? rtlStyles : ltrStyles;
    });
};
