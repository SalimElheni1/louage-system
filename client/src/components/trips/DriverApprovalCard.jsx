import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import ConfirmButton from '../ConfirmButton';
import api, { runAction } from '../../services/api';

const MAX_LINES = 3; // Legal limit per driver

function DriverApprovalCard({ driver, lines, onChange }) {
    const { t } = useTranslation();
    const [seats, setSeats] = useState(8);
    const [selected, setSelected] = useState([]);
    const { licensePlate, licenseNumber, vehicleType } = driver.driverDetails;

    const decide = async (body, message) => {
        await runAction(api.put(`/users/${driver._id}/approval`, body), message);
        onChange();
    };

    const toggle = (id) =>
        setSelected((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));

    return (
        <form
            className="card h-100"
            data-testid="pending-driver"
            onSubmit={(event) => {
                event.preventDefault();
                decide({ status: 'approved', seats, lines: selected }, t('driver_approved'));
            }}
        >
            <div className="card-body">
                <h5 className="card-title">
                    {driver.firstName} {driver.lastName}
                </h5>
                <p className="text-body-secondary">
                    <bdi>{driver.phone}</bdi> · {t(vehicleType)} · <bdi>{licensePlate}</bdi>
                    <br />
                    {t('license_number')}: <bdi>{licenseNumber}</bdi>
                </p>
                <label className="form-label" htmlFor={`seats-${driver._id}`}>
                    {t('passenger_seats')}
                </label>
                <input
                    id={`seats-${driver._id}`}
                    type="number"
                    className="form-control mb-3"
                    min={1}
                    max={29}
                    required
                    value={seats}
                    onChange={(e) => setSeats(e.target.value)}
                />
                <fieldset className="mb-3">
                    <legend className="fs-6">{t('authorised_lines', { max: MAX_LINES })}</legend>
                    {lines.map((line) => (
                        <div className="form-check" key={line._id}>
                            <input
                                type="checkbox"
                                className="form-check-input"
                                id={`${driver._id}-${line._id}`}
                                checked={selected.includes(line._id)}
                                disabled={
                                    !selected.includes(line._id) && selected.length >= MAX_LINES
                                }
                                onChange={() => toggle(line._id)}
                            />
                            <label
                                className="form-check-label"
                                htmlFor={`${driver._id}-${line._id}`}
                            >
                                {line.stationA} – {line.stationB}
                            </label>
                        </div>
                    ))}
                </fieldset>
                <div className="d-flex gap-2">
                    <button
                        type="submit"
                        className="btn btn-primary btn-sm"
                        disabled={selected.length === 0}
                    >
                        {t('approve')}
                    </button>
                    <ConfirmButton
                        className="btn btn-outline-danger btn-sm"
                        onConfirm={() => decide({ status: 'rejected' }, t('driver_was_rejected'))}
                    >
                        {t('reject')}
                    </ConfirmButton>
                </div>
            </div>
        </form>
    );
}

export default DriverApprovalCard;
