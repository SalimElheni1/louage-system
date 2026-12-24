import { useForm } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { loadUser } from '../features/auth/authSlice';
import useApiData from '../hooks/useApiData';
import Spinner from '../components/Spinner';
import api, { runAction } from '../services/api';

const FIELDS = [
    { name: 'firstName', label: 'first_name' },
    { name: 'lastName', label: 'last_name' },
    { name: 'username', label: 'username' },
    { name: 'phone', label: 'phone', type: 'tel' },
    { name: 'email', label: 'email', type: 'email' }
];

function DetailsForm({ user }) {
    const { t } = useTranslation();
    const dispatch = useDispatch();
    const { register, handleSubmit, formState } = useForm({
        defaultValues: Object.fromEntries(FIELDS.map(({ name }) => [name, user[name]]))
    });

    const save = async (values) => {
        if (await runAction(api.put('/users/profile', values), t('profile_saved'))) {
            dispatch(loadUser()); // The header shows the username
        }
    };

    return (
        <form className="card mb-4" onSubmit={handleSubmit(save)}>
            <div className="card-body">
                <h5 className="card-title mb-3">{t('your_details')}</h5>
                {FIELDS.map(({ name, label, type = 'text' }) => (
                    <div className="mb-3" key={name}>
                        <label className="form-label" htmlFor={name}>
                            {t(label)}
                        </label>
                        <input
                            type={type}
                            id={name}
                            className="form-control"
                            required
                            {...register(name)}
                        />
                    </div>
                ))}
                <button type="submit" className="btn btn-primary" disabled={formState.isSubmitting}>
                    {t('save')}
                </button>
            </div>
        </form>
    );
}

function PasswordForm() {
    const { t } = useTranslation();
    const { register, handleSubmit, reset, formState } = useForm();

    const save = async (values) => {
        if (await runAction(api.put('/users/password', values), t('password_changed'))) reset();
    };

    return (
        <form className="card" onSubmit={handleSubmit(save)}>
            <div className="card-body">
                <h5 className="card-title mb-3">{t('change_password')}</h5>
                <div className="mb-3">
                    <label className="form-label" htmlFor="currentPassword">
                        {t('current_password')}
                    </label>
                    <input
                        type="password"
                        id="currentPassword"
                        className="form-control"
                        autoComplete="current-password"
                        required
                        {...register('currentPassword')}
                    />
                </div>
                <div className="mb-3">
                    <label className="form-label" htmlFor="newPassword">
                        {t('new_password')}
                    </label>
                    <input
                        type="password"
                        id="newPassword"
                        className="form-control"
                        autoComplete="new-password"
                        minLength={6}
                        required
                        {...register('newPassword')}
                    />
                    <div className="form-text">{t('password_note')}</div>
                </div>
                <button type="submit" className="btn btn-primary" disabled={formState.isSubmitting}>
                    {t('change_password')}
                </button>
            </div>
        </form>
    );
}

function Profile() {
    const { t } = useTranslation();
    const role = useSelector((state) => state.auth.user?.role);
    const { data: user, error, loading } = useApiData('/auth/profile');

    if (loading) return <Spinner />;
    if (!user) return <div className="alert alert-danger">{error}</div>;

    return (
        <div className="mx-auto" style={{ maxWidth: 560 }}>
            <h2 className="text-primary mb-4">{t('profile')}</h2>
            {role === 'driver' && (
                <p className="text-body-secondary">
                    {t(user.driverDetails.vehicleType)} ·{' '}
                    <bdi>{user.driverDetails.licensePlate}</bdi>
                    {user.driverDetails.seats &&
                        ` · ${t('passenger_seats')}: ${user.driverDetails.seats}`}
                </p>
            )}
            <DetailsForm user={user} />
            <PasswordForm />
        </div>
    );
}

export default Profile;
