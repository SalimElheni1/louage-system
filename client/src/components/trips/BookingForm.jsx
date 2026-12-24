import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { runAction } from '../../services/api';
import toast from '../../toast';

function BookingForm({ from, to, maxSeats, pickupAvailable, onBooked, onFailed }) {
    const { t } = useTranslation();
    const [seats, setSeats] = useState(1);
    const [wantsPickup, setWantsPickup] = useState(false);
    const [address, setAddress] = useState('');
    const [position, setPosition] = useState(null);
    const [busy, setBusy] = useState(false);
    const usesPickup = pickupAvailable && wantsPickup;

    const locate = () => {
        const onError = () => toast.error(t('location_failed'));
        if (!navigator.geolocation) {
            onError();
            return;
        }
        navigator.geolocation.getCurrentPosition(
            ({ coords }) => setPosition({ latitude: coords.latitude, longitude: coords.longitude }),
            onError,
            { enableHighAccuracy: true, timeout: 15000 }
        );
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setBusy(true);
        const booked = await runAction(
            api.post('/bookings', {
                departureStation: from,
                arrivalStation: to,
                seats,
                pickup: usesPickup ? { address, ...position } : undefined
            }),
            t('booking_confirmed')
        );
        setBusy(false);
        if (booked) onBooked();
        else onFailed();
    };

    return (
        <form className="card" onSubmit={handleSubmit}>
            <div className="card-body">
                <label htmlFor="seats" className="form-label">
                    {t('seats')}
                </label>
                <input
                    type="number"
                    id="seats"
                    className="form-control mb-3"
                    min={1}
                    max={maxSeats}
                    required
                    value={seats}
                    onChange={(e) => setSeats(e.target.value)}
                />

                {pickupAvailable && (
                    <div className="form-check mb-3">
                        <input
                            type="checkbox"
                            className="form-check-input"
                            id="pickup"
                            checked={wantsPickup}
                            onChange={(e) => setWantsPickup(e.target.checked)}
                        />
                        <label className="form-check-label" htmlFor="pickup">
                            {t('pickup_wanted')}
                        </label>
                    </div>
                )}
                {usesPickup && (
                    <div className="mb-3">
                        <label htmlFor="address" className="form-label">
                            {t('pickup_address')}
                        </label>
                        <input
                            id="address"
                            className="form-control mb-2"
                            maxLength={200}
                            required
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                        />
                        <button
                            type="button"
                            className="btn btn-outline-primary btn-sm"
                            onClick={locate}
                        >
                            {t(position ? 'location_found' : 'use_my_location')}
                        </button>
                        <div className="form-text">{t('pickup_note')}</div>
                    </div>
                )}

                <button
                    type="submit"
                    className="btn btn-primary w-100 mb-2"
                    disabled={busy || (usesPickup && !position)}
                >
                    {t('book_seats')}
                </button>
                <small className="text-body-secondary">{t('booking_note')}</small>
            </div>
        </form>
    );
}

export default BookingForm;
