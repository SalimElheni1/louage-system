import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

const subscribe = (onChange) => {
    window.addEventListener('online', onChange);
    window.addEventListener('offline', onChange);
    return () => {
        window.removeEventListener('online', onChange);
        window.removeEventListener('offline', onChange);
    };
};

function OfflineBanner() {
    const { t } = useTranslation();
    const online = useSyncExternalStore(subscribe, () => navigator.onLine);
    if (online) return null;
    return (
        <div className="alert alert-warning rounded-0 text-center mb-0" role="status">
            {t('offline')}
        </div>
    );
}

export default OfflineBanner;
