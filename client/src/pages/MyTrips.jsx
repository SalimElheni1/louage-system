import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Spinner from '../components/Spinner';
import QueuedTripCard from '../components/trips/QueuedTripCard';
import useApiData from '../hooks/useApiData';
import api, { runAction } from '../services/api';

const REFRESH_MS = 10000;

function MyTrips() {
    const { t, i18n } = useTranslation();
    const profile = useApiData('/auth/profile');
    const lines = useApiData('/lines');
    const trips = useApiData('/trips/my-trips', { refreshMs: REFRESH_MS });
    const [direction, setDirection] = useState('');

    if (profile.loading || lines.loading || trips.loading) return <Spinner />;
    const error = profile.error || lines.error || trips.error;
    if (!profile.data || !lines.data || !trips.data) {
        return <div className="alert alert-danger">{error}</div>;
    }

    const { approvalStatus, driverDetails } = profile.data;
    if (approvalStatus !== 'approved') {
        return (
            <div className={`alert alert-${approvalStatus === 'rejected' ? 'danger' : 'warning'}`}>
                {t(approvalStatus === 'rejected' ? 'driver_rejected' : 'driver_pending')}
            </div>
        );
    }

    const queued = trips.data.find((trip) => trip.status === 'queued');
    const past = trips.data.filter((trip) => trip.status !== 'queued');
    const directions = lines.data
        .filter((line) => driverDetails.lines?.includes(line._id))
        .flatMap(({ _id, stationA, stationB }) => [
            { key: `${_id}-A`, line: _id, from: stationA, to: stationB },
            { key: `${_id}-B`, line: _id, from: stationB, to: stationA }
        ]);

    const joinQueue = async (event) => {
        event.preventDefault();
        const { line, from } = directions.find(({ key }) => key === direction);
        await runAction(api.post('/trips', { line, departureStation: from }), t('joined_queue'));
        trips.reload();
    };

    return (
        <div className="mx-auto" style={{ maxWidth: 720 }}>
            <h2 className="text-primary mb-4">{t('my_trips')}</h2>
            {error && <div className="alert alert-danger">{error}</div>}

            {queued ? (
                <>
                    <QueuedTripCard trip={queued} onChange={trips.reload} />
                    {!queued.canManage && (
                        <p className="text-body-secondary mt-2">{t('admin_manages_queue')}</p>
                    )}
                </>
            ) : (
                <form className="card" onSubmit={joinQueue}>
                    <div className="card-body">
                        <label htmlFor="direction" className="form-label">
                            {t('choose_line')}
                        </label>
                        <div className="input-group">
                            <select
                                id="direction"
                                className="form-select"
                                required
                                value={direction}
                                onChange={(e) => setDirection(e.target.value)}
                            >
                                <option value="">{t('select_line')}</option>
                                {directions.map(({ key, from, to }) => (
                                    <option key={key} value={key}>
                                        {t('route', { from, to })}
                                    </option>
                                ))}
                            </select>
                            <button type="submit" className="btn btn-primary">
                                {t('join_queue')}
                            </button>
                        </div>
                        <small className="text-body-secondary">{t('join_queue_note')}</small>
                    </div>
                </form>
            )}

            {past.length > 0 && (
                <>
                    <h5 className="mt-5">{t('past_trips')}</h5>
                    <ul className="list-group">
                        {past.map((trip) => (
                            <li key={trip._id} className="list-group-item d-flex gap-2">
                                <span className="me-auto">
                                    {t('route', {
                                        from: trip.departureStation,
                                        to: trip.arrivalStation
                                    })}
                                </span>
                                <span className="text-body-secondary">
                                    {new Date(trip.departedAt ?? trip.queuedAt).toLocaleString(
                                        i18n.language
                                    )}
                                </span>
                                <span
                                    className={`badge align-self-center text-bg-${
                                        trip.status === 'departed' ? 'secondary' : 'danger'
                                    }`}
                                >
                                    {t(trip.status)}
                                </span>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </div>
    );
}

export default MyTrips;
