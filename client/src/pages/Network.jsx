import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import LineList from '../components/network/LineList';
import StationCard from '../components/network/StationCard';
import Spinner from '../components/Spinner';
import useApiData from '../hooks/useApiData';
import api, { runAction } from '../services/api';

// Superadmin page for the stations, their admins, and the lines between them
function Network() {
    const { t } = useTranslation();
    const stations = useApiData('/stations');
    const lines = useApiData('/lines');
    const [name, setName] = useState('');

    if (stations.loading || lines.loading) return <Spinner />;
    const error = stations.error || lines.error;
    if (!stations.data || !lines.data) return <div className="alert alert-danger">{error}</div>;

    const addStation = async (event) => {
        event.preventDefault();
        if (await runAction(api.post('/stations', { name }), t('station_added'))) setName('');
        stations.reload();
    };

    return (
        <>
            <h2 className="text-primary mb-4">{t('network')}</h2>
            {error && <div className="alert alert-danger">{error}</div>}

            <h4>{t('lines')}</h4>
            <LineList lines={lines.data} stations={stations.data} onChange={lines.reload} />

            <h4 className="mt-5">{t('stations')}</h4>
            <form className="input-group mb-3" style={{ maxWidth: 480 }} onSubmit={addStation}>
                <input
                    className="form-control"
                    placeholder={t('station_name')}
                    aria-label={t('station_name')}
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                />
                <button type="submit" className="btn btn-primary">
                    {t('add_station')}
                </button>
            </form>
            <div className="row g-3">
                {stations.data.map((station) => (
                    <div className="col-lg-6" key={station._id}>
                        <StationCard station={station} onChange={stations.reload} />
                    </div>
                ))}
            </div>
        </>
    );
}

export default Network;
