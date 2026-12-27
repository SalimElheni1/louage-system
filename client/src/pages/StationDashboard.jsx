import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import Spinner from '../components/Spinner';
import StationSettings from '../components/network/StationSettings';
import DriverCard from '../components/trips/DriverCard';
import QueuedTripCard from '../components/trips/QueuedTripCard';
import useApiData from '../hooks/useApiData';
import api, { runAction } from '../services/api';

const REFRESH_MS = 10000;

function StationDashboard() {
    const { t } = useTranslation();
    const user = useSelector((state) => state.auth.user);
    const lines = useApiData('/lines');
    const drivers = useApiData('/users/drivers', { refreshMs: REFRESH_MS });
    const queue = useApiData('/trips/station', { refreshMs: REFRESH_MS });
    const stations = useApiData('/stations');
    const [direction, setDirection] = useState('');
    const [driverId, setDriverId] = useState('');

    if (lines.loading || drivers.loading || queue.loading || stations.loading) return <Spinner />;
    const error = lines.error || drivers.error || queue.error || stations.error;
    if (!lines.data || !drivers.data || !queue.data || !stations.data) {
        return <div className="alert alert-danger">{error}</div>;
    }

    // Station admins only work with their own station, superadmins with all of them
    const isMine = (station) => user.role === 'superadmin' || station === user.station;
    const myLines = lines.data.filter((l) => isMine(l.stationA) || isMine(l.stationB));
    const directions = myLines
        .flatMap(({ _id, stationA, stationB }) => [
            { key: `${_id}-A`, line: _id, from: stationA, to: stationB },
            { key: `${_id}-B`, line: _id, from: stationB, to: stationA }
        ])
        .filter(({ from }) => isMine(from));

    const selected = directions.find(({ key }) => key === direction);
    const busyDrivers = queue.data.map((trip) => trip.driver?._id);
    const pending = drivers.data.filter((d) => d.approvalStatus === 'pending');
    // Drivers who also serve other stations can only be changed by a superadmin
    const known = drivers.data.filter(
        (d) =>
            d.approvalStatus !== 'pending' &&
            (d.driverDetails.lines ?? []).every((id) => myLines.some(({ _id }) => _id === id))
    );
    const myStation = stations.data.find(({ name }) => name === user.station);
    const available = drivers.data.filter(
        (d) =>
            d.approvalStatus === 'approved' &&
            d.driverDetails.lines?.includes(selected?.line) &&
            !busyDrivers.includes(d._id)
    );

    const addToQueue = async (event) => {
        event.preventDefault();
        await runAction(
            api.post('/trips', {
                line: selected.line,
                departureStation: selected.from,
                driver: driverId
            }),
            t('louage_added')
        );
        setDriverId('');
        queue.reload();
    };

    const driverCards = (list) => (
        <div className="row g-3">
            {list.map((driver) => (
                <div className="col-lg-6" key={driver._id}>
                    <DriverCard driver={driver} lines={myLines} onChange={drivers.reload} />
                </div>
            ))}
        </div>
    );

    return (
        <>
            <h2 className="text-primary mb-4">
                {t('station_dashboard')}
                {user.station && ` · ${user.station}`}
            </h2>
            {error && <div className="alert alert-danger">{error}</div>}

            <h4>{t('queue')}</h4>
            <form className="row g-2 mb-4" onSubmit={addToQueue}>
                <div className="col-sm-5">
                    <select
                        className="form-select"
                        aria-label={t('choose_line')}
                        required
                        value={direction}
                        onChange={(e) => {
                            setDirection(e.target.value);
                            setDriverId('');
                        }}
                    >
                        <option value="">{t('select_line')}</option>
                        {directions.map(({ key, from, to }) => (
                            <option key={key} value={key}>
                                {t('route', { from, to })}
                            </option>
                        ))}
                    </select>
                </div>
                <div className="col-sm-4">
                    <select
                        className="form-select"
                        aria-label={t('driver')}
                        required
                        disabled={!selected}
                        value={driverId}
                        onChange={(e) => setDriverId(e.target.value)}
                    >
                        <option value="">
                            {t(
                                selected && !available.length
                                    ? 'no_driver_available'
                                    : 'select_driver'
                            )}
                        </option>
                        {available.map((d) => (
                            <option key={d._id} value={d._id}>
                                {d.firstName} {d.lastName} ({d.driverDetails.licensePlate})
                            </option>
                        ))}
                    </select>
                </div>
                <div className="col-sm-3">
                    <button type="submit" className="btn btn-primary w-100">
                        {t('add_to_queue')}
                    </button>
                </div>
            </form>
            {queue.data.length === 0 && (
                <p className="text-body-secondary">{t('queue_empty_admin')}</p>
            )}
            <div className="row g-3">
                {queue.data.map((trip) => (
                    <div className="col-lg-6" key={trip._id}>
                        <QueuedTripCard trip={trip} onChange={queue.reload} />
                    </div>
                ))}
            </div>

            <h4 className="mt-5">{t('drivers_to_approve')}</h4>
            {pending.length === 0 && (
                <p className="text-body-secondary">{t('no_pending_drivers')}</p>
            )}
            {driverCards(pending)}

            {known.length > 0 && (
                <details className="mt-4">
                    <summary className="h4">{t('other_drivers', { total: known.length })}</summary>
                    <div className="mt-3">{driverCards(known)}</div>
                </details>
            )}

            {myStation && (
                <>
                    <h4 className="mt-5">{t('station_settings')}</h4>
                    <div style={{ maxWidth: 480 }}>
                        <StationSettings station={myStation} onChange={stations.reload} />
                    </div>
                </>
            )}
        </>
    );
}

export default StationDashboard;
