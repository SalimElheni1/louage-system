import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import api from '../services/api';
import useApiData from './useApiData';

beforeEach(() => vi.restoreAllMocks());

test('ignores an old answer that arrives after a newer one', async () => {
    const answers = {};
    vi.spyOn(api, 'get').mockImplementation(
        (url) => new Promise((resolve) => (answers[url] = (data) => resolve({ data: { data } })))
    );
    const { result, rerender } = renderHook(({ url }) => useApiData(url), {
        initialProps: { url: '/old' }
    });
    rerender({ url: '/new' });
    await act(async () => answers['/new']('new data'));
    await act(async () => answers['/old']('old data'));
    expect(result.current.data).toBe('new data');
});

test('keeps the last data when a refresh fails', async () => {
    vi.spyOn(api, 'get')
        .mockResolvedValueOnce({ data: { data: ['trip'] } })
        .mockRejectedValueOnce(new Error('offline'));
    const { result } = renderHook(() => useApiData('/trips'));
    await waitFor(() => expect(result.current.data).toEqual(['trip']));
    await act(() => result.current.reload());
    expect(result.current.error).toBeTruthy();
    expect(result.current.data).toEqual(['trip']);
});
