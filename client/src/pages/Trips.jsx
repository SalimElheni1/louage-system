import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Spinner from '../components/Spinner';
import SeatsBadge from '../components/trips/SeatsBadge';
import useApiData from '../hooks/useApiData';
import api, { runAction } from '../services/api';

const REFRESH_MS = 10000;

function Trips() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const user = useSelector((state) => state.auth.user);
    // Kept in the URL so that a search can be shared, and survives logging in
    const [search, setSearch] = useSearchParams();
    const from = search.get('from') ?? '';
    const to = search.get('to') ?? '';
    const [seats, setSeats] = useState(1);
    const [booking, setBooking] = useState(false);

    const lines = useApiData('/lines');
    const line = lines.data?.find(
        ({ stationA, stationB }) =>
            (stationA === from && stationB === to) || (stationA === to && stationB === from)
    );
    const query = new URLSearchParams({
        departureStation: from,
        arrivalStation: to
    });
    const queue = useApiData(line ? `/trips?${query}` : null, REFRESH_MS);

    if (lines.loading) return <Spinner />;
    if (lines.error) return <div className="alert alert-danger">{lines.error}</div>;

    const stations = [...new Set(lines.data.flatMap((l) => [l.stationA, l.stationB]))].sort();
    const destinations = lines.data
        .filter((l) => l.stationA === from || l.stationB === from)
        .map((l) => (l.stationA === from ? l.stationB : l.stationA))
        .sort();
    const mostSeats = Math.max(0, ...(queue.data ?? []).map((trip) => trip.availableSeats));

    const handleBook = async (event) => {
        event.preventDefault();
        setBooking(true);
        const booked = await runAction(
            api.post('/bookings', {
                departureStation: from,
                arrivalStation: to,
                seats
            }),
            t('booking_confirmed')
        );
        setBooking(false);
        if (booked) navigate('/my-bookings');
        else queue.reload();
    };

    return (
        <div className="mx-auto" style={{ maxWidth: 720 }}>
            <h2 className="text-primary mb-2">{t('find_louage')}</h2>
            <p className="text-body-secondary">{t('find_louage_desc')}</p>

            <div className="row g-3 mb-4">
                <div className="col-sm-6">
                    <label htmlFor="from" className="form-label">
                        {t('departure_station')}
                    </label>
                    <select
                        id="from"
                        className="form-select"
                        value={from}
                        onChange={(e) => setSearch({ from: e.target.value }, { replace: true })}
                    >
                        <option value="">{t('choose_station')}</option>
                        {stations.map((name) => (
                            <option key={name}>{name}</option>
                        ))}
                    </select>
                </div>
                <div className="col-sm-6">
                    <label htmlFor="to" className="form-label">
                        {t('arrival_station')}
                    </label>
                    <select
                        id="to"
                        className="form-select"
                        value={to}
                        onChange={(e) => setSearch({ from, to: e.target.value }, { replace: true })}
                        disabled={!from}
                    >
                        <option value="">{t('choose_station')}</option>
                        {destinations.map((name) => (
                            <option key={name}>{name}</option>
                        ))}
                    </select>
                </div>
            </div>

            {queue.loading && <Spinner />}
            {queue.error && <div className="alert alert-danger">{queue.error}</div>}
            {queue.data?.length === 0 && <div className="alert alert-info">{t('queue_empty')}</div>}

            {queue.data?.length > 0 && (
                <>
                    <ol className="list-group list-group-numbered mb-4">
                        {queue.data.map((trip) => (
                            <li
                                key={trip._id}
                                className="list-group-item d-flex align-items-center gap-2"
                            >
                                <span className="me-auto">
                                    {trip.driver?.firstName} {trip.driver?.lastName}
                                </span>
                                <span>
                                    {trip.price} {t('tnd')}
                                </span>
                                <SeatsBadge trip={trip} />
                            </li>
                        ))}
                    </ol>

                    {!user && (
                        <Link
                            to="/login"
                            state={{ from: location }}
                            className="btn btn-primary w-100"
                        >
                            {t('login_to_book')}
                        </Link>
                    )}
                    {user?.role === 'passenger' && mostSeats > 0 && (
                        <form className="card" onSubmit={handleBook}>
                            <div className="card-body d-flex flex-wrap align-items-end gap-3">
                                <div>
                                    <label htmlFor="seats" className="form-label">
                                        {t('seats')}
                                    </label>
                                    <input
                                        type="number"
                                        id="seats"
                                        className="form-control"
                                        min={1}
                                        max={mostSeats}
                                        required
                                        value={seats}
                                        onChange={(e) => setSeats(e.target.value)}
                                    />
                                </div>
                                <button
                                    type="submit"
                                    className="btn btn-primary flex-grow-1"
                                    disabled={booking}
                                >
                                    {t('book_seats')}
                                </button>
                                <small className="text-body-secondary w-100">
                                    {t('booking_note')}
                                </small>
                            </div>
                        </form>
                    )}
                </>
            )}
        </div>
    );
}

export default Trips;
