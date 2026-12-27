import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { runAction } from '../../services/api';

// Settings that a station's own admin can also change: online booking and location
function StationSettings({ station, onChange }) {
    const { t } = useTranslation();
    const [latitude, setLatitude] = useState(station.location?.latitude ?? '');
    const [longitude, setLongitude] = useState(station.location?.longitude ?? '');

    const update = async (changes, message) => {
        await runAction(api.put(`/stations/${station._id}`, changes), message);
        onChange();
    };
    const saveLocation = (event) => {
        event.preventDefault();
        const isEmpty = latitude === '' && longitude === '';
        update({ location: isEmpty ? null : { latitude, longitude } }, t('location_saved'));
    };

    const coordinate = (label, value, setValue, limit) => (
        <input
            type="number"
            className="form-control"
            aria-label={label}
            placeholder={label}
            min={-limit}
            max={limit}
            step="any"
            required={latitude !== '' || longitude !== ''}
            value={value}
            onChange={(e) => setValue(e.target.value)}
        />
    );

    return (
        <>
            <div className="form-check form-switch mb-3">
                <input
                    type="checkbox"
                    role="switch"
                    className="form-check-input"
                    id={`online-${station._id}`}
                    checked={station.online}
                    onChange={() =>
                        update(
                            { online: !station.online },
                            t(station.online ? 'station_now_offline' : 'station_now_online')
                        )
                    }
                />
                <label className="form-check-label" htmlFor={`online-${station._id}`}>
                    {t('online_booking')}
                </label>
            </div>
            <form className="input-group" onSubmit={saveLocation}>
                {coordinate(t('latitude'), latitude, setLatitude, 90)}
                {coordinate(t('longitude'), longitude, setLongitude, 180)}
                <button type="submit" className="btn btn-outline-primary">
                    {t('save')}
                </button>
            </form>
            <small className="text-body-secondary">{t('location_note')}</small>
        </>
    );
}

export default StationSettings;
