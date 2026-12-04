import { useCallback, useEffect, useRef } from 'react';
import axios from 'axios';

interface UseSmartPollingOptions {
	/** Delay (ms) after each successful response before scheduling the next request */
	intervalMs: number;
	/** Max delay (ms) when backing off after consecutive errors */
	maxBackoffMs?: number;
	/** Pause polling when browser tab is hidden and resume immediately when visible */
	pauseWhenHidden?: boolean;
	/** Enable/disable polling */
	enabled?: boolean;
}

/**
 * Sequential HTTP polling hook:
 * - Waits for the previous request to finish before scheduling the next one (no request piling)
 * - Uses AbortController to cancel in-flight requests on unmount or manual refresh
 * - Applies exponential backoff on errors and resets immediately on recovery
 * - Pauses when browser tab is hidden and refreshes immediately when visible again
 * - Returns `trigger()` to immediately run a fresh request (e.g., after mutations)
 */
export function useSmartPolling(
	fetcher: (signal: AbortSignal) => Promise<void>,
	{
		intervalMs,
		maxBackoffMs = 15000,
		pauseWhenHidden = true,
		enabled = true,
	}: UseSmartPollingOptions,
) {
	const fetcherRef = useRef(fetcher);
	fetcherRef.current = fetcher;

	const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const abortControllerRef = useRef<AbortController | null>(null);
	const isMountedRef = useRef(false);
	const requestSeqRef = useRef(0);
	const consecutiveErrorsRef = useRef(0);

	const clearScheduledTimer = useCallback(() => {
		if (timerRef.current !== null) {
			clearTimeout(timerRef.current);
			timerRef.current = null;
		}
	}, []);

	const execute = useCallback(
		async (forceAbortInFlight = false) => {
			if (!isMountedRef.current || !enabled) return;

			if (pauseWhenHidden && typeof document !== 'undefined' && document.hidden) {
				return;
			}

			clearScheduledTimer();

			if (abortControllerRef.current) {
				if (!forceAbortInFlight) {
					return;
				}
				abortControllerRef.current.abort();
			}

			const controller = new AbortController();
			abortControllerRef.current = controller;
			const currentSeq = ++requestSeqRef.current;

			let nextDelay = intervalMs;

			try {
				await fetcherRef.current(controller.signal);
				if (currentSeq === requestSeqRef.current) {
					consecutiveErrorsRef.current = 0;
					nextDelay = intervalMs;
				}
			} catch (error: any) {
				if (
					axios.isCancel(error) ||
					error?.code === 'ERR_CANCELED' ||
					controller.signal.aborted
				) {
					return;
				}
				if (currentSeq === requestSeqRef.current) {
					consecutiveErrorsRef.current += 1;
					nextDelay = Math.min(
						Math.max(intervalMs, 1000) * Math.pow(2, consecutiveErrorsRef.current),
						maxBackoffMs,
					);
				}
			} finally {
				if (abortControllerRef.current === controller) {
					abortControllerRef.current = null;
				}

				if (
					isMountedRef.current &&
					enabled &&
					currentSeq === requestSeqRef.current &&
					!(pauseWhenHidden && typeof document !== 'undefined' && document.hidden)
				) {
					clearScheduledTimer();
					timerRef.current = setTimeout(() => {
						execute(false);
					}, nextDelay);
				}
			}
		},
		[clearScheduledTimer, enabled, intervalMs, maxBackoffMs, pauseWhenHidden],
	);

	useEffect(() => {
		isMountedRef.current = true;

		if (!enabled) {
			clearScheduledTimer();
			abortControllerRef.current?.abort();
			abortControllerRef.current = null;
			return () => {
				isMountedRef.current = false;
			};
		}

		execute(false);

		const handleVisibilityChange = () => {
			if (!pauseWhenHidden || typeof document === 'undefined') return;
			if (document.hidden) {
				clearScheduledTimer();
			} else {
				execute(false);
			}
		};

		if (pauseWhenHidden && typeof document !== 'undefined') {
			document.addEventListener('visibilitychange', handleVisibilityChange);
		}

		return () => {
			isMountedRef.current = false;
			clearScheduledTimer();
			abortControllerRef.current?.abort();
			abortControllerRef.current = null;
			if (pauseWhenHidden && typeof document !== 'undefined') {
				document.removeEventListener('visibilitychange', handleVisibilityChange);
			}
		};
	}, [clearScheduledTimer, enabled, execute, pauseWhenHidden]);

	const trigger = useCallback(() => {
		return execute(true);
	}, [execute]);

	return { trigger };
}
