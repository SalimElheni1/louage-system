import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ConfirmButton from '../components/ConfirmButton';
import Spinner from '../components/Spinner';
import useApiData from '../hooks/useApiData';
import api, { runAction } from '../services/api';

const REFRESH_MS = 10000;
const STATUS_COLORS = {
    reserved: 'success',
    departed: 'secondary',
    cancelled: 'danger'
};

function MyBookings() {
    const { t, i18n } = useTranslation();
    const { data, error, loading, reload } = useApiData('/bookings/mine', {
        refreshMs: REFRESH_MS,
        offlineKey: 'tickets'
    });

    const cancel = async (id) => {
        await runAction(api.post(`/bookings/${id}/cancel`), t('booking_cancelled'));
        await reload();
    };

    if (loading) return <Spinner />;

    return (
        <div className="mx-auto" style={{ maxWidth: 720 }}>
            <h2 className="text-primary mb-4">{t('my_bookings')}</h2>
            {error && <div className="alert alert-danger">{error}</div>}
            {data?.length === 0 && (
                <div className="text-center p-5 border rounded bg-body-tertiary">
                    <p className="lead">{t('no_tickets')}</p>
                    <Link to="/trips" className="btn btn-primary">
                        {t('find_louage')}
                    </Link>
                </div>
            )}
            {data?.map((ticket) => (
                <div key={ticket._id} className="card mb-3" data-testid="ticket">
                    <div className="card-body">
                        <div className="d-flex justify-content-between align-items-start gap-2">
                            <h5 className="card-title">
                                {t('route', {
                                    from: ticket.departureStation,
                                    to: ticket.arrivalStation
                                })}
                            </h5>
                            <span className={`badge text-bg-${STATUS_COLORS[ticket.status]}`}>
                                {t(ticket.status)}
                            </span>
                        </div>
                        <p className="display-6 font-monospace mb-2">{ticket.code}</p>
                        <p className="mb-1">
                            {t('seats')}: {ticket.seats} · {ticket.total} {t('tnd')}
                        </p>
                        <p className="mb-1">
                            {t('driver')}: {ticket.driver?.firstName} {ticket.driver?.lastName} ·{' '}
                            <bdi>{ticket.driver?.driverDetails?.licensePlate}</bdi>
                        </p>
                        {ticket.pickup && (
                            <p className="mb-1">
                                {t(`pickup_${ticket.pickup.status}`)}: {ticket.pickup.address}
                                {ticket.pickup.status === 'declined' && (
                                    <>
                                        <br />
                                        <strong>{t('come_to_station')}</strong>
                                    </>
                                )}
                            </p>
                        )}
                        <p className="text-body-secondary small mb-0">
                            {new Date(ticket.createdAt).toLocaleString(i18n.language)}
                        </p>
                        {ticket.status === 'reserved' && (
                            <div className="d-flex justify-content-between align-items-center mt-3">
                                <span>
                                    {ticket.availableSeats === 0
                                        ? t('leaving_now')
                                        : t('leaves_when_full', { left: ticket.availableSeats })}
                                </span>
                                <ConfirmButton
                                    className="btn btn-outline-danger btn-sm"
                                    onConfirm={() => cancel(ticket._id)}
                                >
                                    {t('cancel_booking')}
                                </ConfirmButton>
                            </div>
                        )}
                    </div>
                </div>
            ))}
        </div>
    );
}

export default MyBookings;
