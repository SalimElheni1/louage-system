import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import ConfirmButton from '../ConfirmButton';
import StationSettings from './StationSettings';
import api, { runAction } from '../../services/api';

function StationCard({ station, onChange }) {
    const { t } = useTranslation();
    const [email, setEmail] = useState('');
    const url = `/stations/${station._id}`;

    const act = async (request, message) => {
        const succeeded = await runAction(request, message);
        onChange();
        return succeeded;
    };
    const addAdmin = async (event) => {
        event.preventDefault();
        if (await act(api.post(`${url}/admins`, { email }), t('admin_added'))) setEmail('');
    };

    return (
        <div className="card h-100" data-testid="station">
            <div className="card-body">
                <div className="d-flex justify-content-between align-items-start mb-2">
                    <h5 className="card-title">{station.name}</h5>
                    <ConfirmButton
                        className="btn btn-outline-danger btn-sm"
                        onConfirm={() => act(api.delete(url), t('station_deleted'))}
                    >
                        {t('delete')}
                    </ConfirmButton>
                </div>

                <StationSettings station={station} onChange={onChange} />

                <h6 className="mt-4">{t('station_admins')}</h6>
                {station.admins.length === 0 && (
                    <p className="text-body-secondary small">{t('no_station_admin')}</p>
                )}
                <ul className="list-group mb-2">
                    {station.admins.map((admin) => (
                        <li
                            key={admin._id}
                            className="list-group-item d-flex justify-content-between"
                        >
                            {admin.firstName} {admin.lastName}
                            <ConfirmButton
                                className="btn btn-outline-danger btn-sm"
                                onConfirm={() =>
                                    act(
                                        api.delete(`${url}/admins/${admin._id}`),
                                        t('admin_removed')
                                    )
                                }
                            >
                                {t('remove')}
                            </ConfirmButton>
                        </li>
                    ))}
                </ul>
                <form className="input-group" onSubmit={addAdmin}>
                    <input
                        type="email"
                        className="form-control"
                        placeholder={t('passenger_email')}
                        aria-label={t('passenger_email')}
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                    />
                    <button type="submit" className="btn btn-outline-primary">
                        {t('add_admin')}
                    </button>
                </form>
            </div>
        </div>
    );
}

export default StationCard;
