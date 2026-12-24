// Turns errors caused by the request into 4xx answers instead of a server error
const describeError = (err) => {
    if (err.name === 'ValidationError' || err.name === 'CastError') {
        return { status: 400, message: 'Invalid data' };
    }
    if (err.code === 11000) {
        return { status: 409, message: `This ${Object.keys(err.keyPattern)[0]} is already in use` };
    }
    const status = err.statusCode || err.status || 500;
    // Unexpected errors may reveal internal details, so production only shows a general message
    const isInternal = status >= 500 && process.env.NODE_ENV === 'production';
    return { status, message: isInternal ? 'Internal Server Error' : err.message };
};

// Global error handler. Express recognises it by its four parameters.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
    const { status, message } = describeError(err);
    if (status >= 500) console.error(err);
    res.status(status).json({ success: false, data: null, message });
};

export default errorHandler;
