import express from 'express';
import cors from 'cors';
import healthRoutes from './routes/healthRoutes.js';
import cookieParser from 'cookie-parser';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import tripRoutes from './routes/tripRoutes.js';
import stationRoutes from './routes/stationRoutes.js';
import lineRoutes from './routes/lineRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import errorHandler from './middleware/errorHandler.js';

// Create Express app
const app = express();

// Number of reverse proxies in front of the server. Without it, every client behind
// the proxy shares one IP address, and therefore one login rate limit.
if (process.env.TRUST_PROXY) {
    app.set('trust proxy', Number(process.env.TRUST_PROXY));
}

app.use(
    cors({
        origin: function (origin, callback) {
            // Allow requests with no origin (like mobile apps or curl requests)
            if (!origin) return callback(null, true);

            const allowedOrigins = (process.env.CORS_ORIGIN || '').split(',');
            if (allowedOrigins.indexOf(origin) === -1) {
                return callback(
                    new Error(
                        'The CORS policy for this site does not allow access from the specified Origin.'
                    ),
                    false
                );
            }
            return callback(null, true);
        },
        credentials: true
    })
);

// Middleware
app.use(express.json());
app.use(cookieParser());

// Mount the health check routes at /api/health.
// This allows external services or monitoring tools to check if the API is running and healthy.
app.use('/api/health', healthRoutes);

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/trips', tripRoutes);
app.use('/api/stations', stationRoutes);
app.use('/api/lines', lineRoutes);
app.use('/api/bookings', bookingRoutes);

// Basic route
app.get('/', (req, res) => {
    res.send('Digital Louage System API is running!');
});

// Global error handler (should be after all routes)
app.use(errorHandler);

export default app;
