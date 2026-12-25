import { useState } from 'react';
import { useTranslation } from 'react-i18next';

// Asks for a second click before running an action that cannot be undone
function ConfirmButton({ onConfirm, className, children }) {
    const { t } = useTranslation();
    const [asking, setAsking] = useState(false);
    const [busy, setBusy] = useState(false);

    const handleClick = async () => {
        if (!asking) {
            setAsking(true);
            return;
        }
        setBusy(true);
        await onConfirm();
        setBusy(false);
        setAsking(false);
    };

    return (
        <button
            type="button"
            className={asking ? 'btn btn-danger btn-sm' : className}
            onClick={handleClick}
            onBlur={() => setAsking(false)}
            disabled={busy}
        >
            {asking ? t('click_to_confirm') : children}
        </button>
    );
}

export default ConfirmButton;
