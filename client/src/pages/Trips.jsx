import { useSelector } from 'react-redux';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Spinner from '../components/Spinner';
import BookingForm from '../components/trips/BookingForm';
import SeatsBadge from '../components/trips/SeatsBadge';
import useApiData from '../hooks/useApiData';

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

    const lines = useApiData('/lines');
    const stations = useApiData('/stations', { refreshMs: REFRESH_MS });
    const station = stations.data?.find(({ name }) => name === from);
    const line = lines.data?.find(
        ({ stationA, stationB }) =>
            (stationA === from && stationB === to) || (stationA === to && stationB === from)
    );
    const query = new URLSearchParams({
        departureStation: from,
        arrivalStation: to
    });
    const queue = useApiData(line ? `/trips?${query}` : null, { refreshMs: REFRESH_MS });

    if (lines.loading) return <Spinner />;
    if (lines.error) return <div className="alert alert-danger">{lines.error}</div>;

    const departures = [...new Set(lines.data.flatMap((l) => [l.stationA, l.stationB]))].sort();
    const destinations = lines.data
        .filter((l) => l.stationA === from || l.stationB === from)
        .map((l) => (l.stationA === from ? l.stationB : l.stationA))
        .sort();
    const mostSeats = Math.max(0, ...(queue.data ?? []).map((trip) => trip.availableSeats));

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
                        {departures.map((name) => (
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

            {station?.online === false && (
                <div className="alert alert-warning">{t('errors.STATION_OFFLINE')}</div>
            )}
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
                    {user?.role === 'passenger' && station?.online && mostSeats > 0 && (
                        <BookingForm
                            key={`${from}-${to}`}
                            from={from}
                            to={to}
                            maxSeats={mostSeats}
                            pickupAvailable={Boolean(station.location)}
                            onBooked={() => navigate('/my-bookings')}
                            onFailed={queue.reload}
                        />
                    )}
                </>
            )}
        </div>
    );
}

export default Trips;
