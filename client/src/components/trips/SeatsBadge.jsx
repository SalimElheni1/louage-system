import { useTranslation } from 'react-i18next';

function SeatsBadge({ trip }) {
  const { t } = useTranslation();
  const isFull = trip.availableSeats === 0;
  return (
    <span
      className={`badge ${isFull ? 'text-bg-secondary' : 'text-bg-success'}`}
    >
      {isFull
        ? t('full')
        : t('seats_left', { left: trip.availableSeats, total: trip.seats })}
    </span>
  );
}

export default SeatsBadge;
