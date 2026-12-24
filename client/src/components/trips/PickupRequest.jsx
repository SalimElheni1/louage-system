import { useTranslation } from 'react-i18next';

const STATUS_COLORS = { requested: 'warning', accepted: 'success', declined: 'secondary' };

// A passenger's home pickup, as shown to the driver and the station admin
function PickupRequest({ booking, onAnswer }) {
    const { t } = useTranslation();
    const { address, latitude, longitude, status } = booking.pickup;
    const map = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`;

    return (
        <div className="w-100 small">
            <span className={`badge text-bg-${STATUS_COLORS[status]}`}>
                {t(`pickup_${status}`)}
            </span>{' '}
            {address} ·{' '}
            <a href={map} target="_blank" rel="noreferrer">
                {t('map')}
            </a>
            {status === 'requested' && (
                <div className="d-flex gap-2 mt-2">
                    <button
                        type="button"
                        className="btn btn-success btn-sm"
                        onClick={() => onAnswer(true)}
                    >
                        {t('accept')}
                    </button>
                    <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={() => onAnswer(false)}
                    >
                        {t('decline')}
                    </button>
                </div>
            )}
        </div>
    );
}

export default PickupRequest;
