import { useCallback, useEffect, useRef, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import { readOffline, saveOffline } from '../services/offlineStore';

/**
 * Loads data from the API and optionally refreshes it.
 * @param {string|null} url - Path to load, or null to load nothing
 * @param {object} [options]
 * @param {number} [options.refreshMs] - Refresh interval, for data that changes while open
 * @param {string} [options.offlineKey] - Keeps the data on the device, to show without internet
 */
function useApiData(url, { refreshMs, offlineKey } = {}) {
    const [state, setState] = useState({ url: null, data: null, error: null });
    const latestRequest = useRef(0);

    const reload = useCallback(async () => {
        const request = ++latestRequest.current;
        if (!url) return;
        let result;
        try {
            const response = await api.get(url);
            result = { data: response.data.data, error: null };
        } catch (error) {
            result = { error: getErrorMessage(error) };
        }
        // Ignore answers that arrive after a newer request, or after the page was closed.
        // If a refresh fails, keep showing the last data along with the error.
        if (request === latestRequest.current) {
            if (offlineKey && result.data) saveOffline(offlineKey, result.data);
            const savedData = offlineKey ? readOffline(offlineKey) : null;
            setState((prev) => ({
                data: prev.url === url ? prev.data : savedData,
                ...result,
                url
            }));
        }
    }, [url, offlineKey]);

    useEffect(() => {
        reload();
        const timer = refreshMs && setInterval(reload, refreshMs);
        return () => {
            clearInterval(timer);
            // eslint-disable-next-line react-hooks/exhaustive-deps -- a counter, not a DOM node
            latestRequest.current++;
        };
    }, [reload, refreshMs]);

    const isCurrent = state.url === url;
    return {
        data: isCurrent ? state.data : null,
        error: isCurrent ? state.error : null,
        loading: Boolean(url) && !isCurrent,
        reload
    };
}

export default useApiData;
