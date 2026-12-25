import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import ConfirmButton from '../ConfirmButton';
import PickupRequest from './PickupRequest';
import SeatsBadge from './SeatsBadge';
import api, { runAction } from '../../services/api';

// A louage waiting in the queue, with its passengers and the actions of whoever manages it
function QueuedTripCard({ trip, onChange }) {
    const { t } = useTranslation();
    const [seats, setSeats] = useState(1);
    const [passengerName, setPassengerName] = useState('');
    const bookings = trip.bookings.filter((booking) => booking.status === 'reserved');

    const act = async (path, message, body) => {
        const succeeded = await runAction(api.post(path, body), message);
        onChange();
        return succeeded;
    };

    const addBooking = async (event) => {
        event.preventDefault();
        const added = await act(`/trips/${trip._id}/bookings`, t('booking_added'), {
            seats,
            passengerName
        });
        if (added) {
            setSeats(1);
            setPassengerName('');
        }
    };

    const nameOf = ({ passenger, passengerName: name }) =>
        passenger ? `${passenger.firstName} ${passenger.lastName}` : name || t('station_booking');

    return (
        <div className="card h-100" data-testid="queued-trip">
            <div className="card-body">
                <div className="d-flex justify-content-between align-items-start gap-2">
                    <h5 className="card-title mb-1">
                        {t('route', {
                            from: trip.departureStation,
                            to: trip.arrivalStation
                        })}
                    </h5>
                    <SeatsBadge trip={trip} />
                </div>
                <p className="text-body-secondary mb-3">
                    {trip.driver?.firstName} {trip.driver?.lastName}{' '}
                    <bdi>{trip.driver?.driverDetails?.licensePlate}</bdi> · {trip.price} {t('tnd')}
                </p>

                {bookings.length === 0 ? (
                    <p className="text-body-secondary">{t('no_bookings')}</p>
                ) : (
                    <ul className="list-group mb-3">
                        {bookings.map((booking) => (
                            <li
                                key={booking._id}
                                className="list-group-item d-flex flex-wrap align-items-center gap-2"
                            >
                                <code>{booking.code}</code>
                                <span className="me-auto">
                                    {nameOf(booking)} × {booking.seats}
                                    {booking.passenger?.phone && (
                                        <a
                                            className="d-block small"
                                            href={`tel:${booking.passenger.phone}`}
                                        >
                                            <bdi>{booking.passenger.phone}</bdi>
                                        </a>
                                    )}
                                </span>
                                {trip.canManage && (
                                    <ConfirmButton
                                        className="btn btn-outline-danger btn-sm"
                                        onConfirm={() =>
                                            act(
                                                `/bookings/${booking._id}/cancel`,
                                                t('booking_cancelled')
                                            )
                                        }
                                    >
                                        {t('cancel')}
                                    </ConfirmButton>
                                )}
                                {booking.pickup && (
                                    <PickupRequest
                                        booking={booking}
                                        onAnswer={(accept) =>
                                            act(
                                                `/bookings/${booking._id}/pickup`,
                                                t('pickup_answered'),
                                                { accept }
                                            )
                                        }
                                    />
                                )}
                            </li>
                        ))}
                    </ul>
                )}

                {trip.canManage && (
                    <>
                        {trip.availableSeats > 0 && (
                            <form className="input-group mb-3" onSubmit={addBooking}>
                                <input
                                    className="form-control"
                                    placeholder={t('passenger_name')}
                                    aria-label={t('passenger_name')}
                                    maxLength={80}
                                    value={passengerName}
                                    onChange={(e) => setPassengerName(e.target.value)}
                                />
                                <input
                                    type="number"
                                    className="form-control"
                                    style={{ maxWidth: 80 }}
                                    aria-label={t('seats')}
                                    min={1}
                                    max={trip.availableSeats}
                                    required
                                    value={seats}
                                    onChange={(e) => setSeats(e.target.value)}
                                />
                                <button type="submit" className="btn btn-outline-primary">
                                    {t('add_passenger')}
                                </button>
                            </form>
                        )}
                        <div className="d-flex gap-2">
                            <ConfirmButton
                                className="btn btn-primary btn-sm"
                                onConfirm={() => act(`/trips/${trip._id}/depart`, t('louage_left'))}
                            >
                                {t('depart_now')}
                            </ConfirmButton>
                            <ConfirmButton
                                className="btn btn-outline-secondary btn-sm"
                                onConfirm={() =>
                                    act(`/trips/${trip._id}/cancel`, t('left_the_queue'))
                                }
                            >
                                {t('leave_queue')}
                            </ConfirmButton>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}

export default QueuedTripCard;
