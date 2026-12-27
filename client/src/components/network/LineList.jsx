import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import ConfirmButton from '../ConfirmButton';
import api, { runAction } from '../../services/api';

function FareInput({ value, onChange }) {
    const { t } = useTranslation();
    return (
        <input
            type="number"
            className="form-control"
            style={{ maxWidth: 110 }}
            aria-label={t('fare')}
            placeholder={t('fare')}
            min="0.001"
            step="0.001"
            required
            value={value}
            onChange={(e) => onChange(e.target.value)}
        />
    );
}

function LineRow({ line, onChange }) {
    const { t } = useTranslation();
    const [fare, setFare] = useState(line.fare);

    const save = async (event) => {
        event.preventDefault();
        await runAction(api.put(`/lines/${line._id}`, { fare }), t('fare_saved'));
        onChange();
    };
    const remove = async () => {
        await runAction(api.delete(`/lines/${line._id}`), t('line_deleted'));
        onChange();
    };

    return (
        <li className="list-group-item d-flex flex-wrap align-items-center gap-2">
            <span className="me-auto">
                {line.stationA} – {line.stationB}
            </span>
            <form className="d-flex align-items-center gap-2" onSubmit={save}>
                <FareInput value={fare} onChange={setFare} />
                <span>{t('tnd')}</span>
                <button
                    type="submit"
                    className="btn btn-outline-primary btn-sm"
                    disabled={Number(fare) === line.fare}
                >
                    {t('save')}
                </button>
            </form>
            <ConfirmButton className="btn btn-outline-danger btn-sm" onConfirm={remove}>
                {t('delete')}
            </ConfirmButton>
        </li>
    );
}

function LineList({ lines, stations, onChange }) {
    const { t } = useTranslation();
    const [stationA, setStationA] = useState('');
    const [stationB, setStationB] = useState('');
    const [fare, setFare] = useState('');

    const addLine = async (event) => {
        event.preventDefault();
        const added = await runAction(
            api.post('/lines', { stationA, stationB, fare }),
            t('line_added')
        );
        if (added) {
            setStationB('');
            setFare('');
        }
        onChange();
    };

    const stationSelect = (label, value, onSelect, excluded) => (
        <select
            className="form-select"
            aria-label={label}
            required
            value={value}
            onChange={(e) => onSelect(e.target.value)}
        >
            <option value="">{label}</option>
            {stations
                .filter(({ name }) => name !== excluded)
                .map(({ _id, name }) => (
                    <option key={_id}>{name}</option>
                ))}
        </select>
    );

    return (
        <>
            <form className="input-group mb-2" onSubmit={addLine}>
                {stationSelect(t('first_station'), stationA, setStationA, stationB)}
                {stationSelect(t('second_station'), stationB, setStationB, stationA)}
                <FareInput value={fare} onChange={setFare} />
                <button type="submit" className="btn btn-primary">
                    {t('add_line')}
                </button>
            </form>
            <p className="text-body-secondary small">{t('lines_note')}</p>
            <ul className="list-group">
                {lines.map((line) => (
                    <LineRow key={line._id} line={line} onChange={onChange} />
                ))}
            </ul>
        </>
    );
}

export default LineList;
