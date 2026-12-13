import { API_BASE } from '../../../../packages/service-autopilot-contracts/src/index';

// Keep structured transaction recovery information independent of presentation.
export class OperationError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;
  constructor(status: number, code: string, message: string, details: unknown) {
    super(message); this.status = status; this.code = code; this.details = details;
  }
}

export async function requestJson(path: string, body?: unknown, signal?: AbortSignal, timeoutMs = 15000, allowDegraded = false): Promise<unknown> {
  const timeout = AbortSignal.timeout(timeoutMs);
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Accept: 'application/json', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout, cache: 'no-store',
    });
    const accepted = response.ok || (allowDegraded && response.status === 503);
    if (!accepted && [502, 503, 504].includes(response.status)) {
      throw new OperationError(response.status, 'UNAVAILABLE', 'Service Autopilot is temporarily unavailable. Check the service connection and retry.', null);
    }
    const text = await response.text();
    let data: unknown;
    try { data = JSON.parse(text); }
    catch { throw new OperationError(response.status, 'INVALID_RESPONSE', 'The service returned an unreadable or empty response. Retry; if this continues, check Settings & Integration.', null); }
    if (!accepted) {
      const value = data && typeof data === 'object' && 'error' in data && data.error && typeof data.error === 'object' ? data.error as Record<string, unknown> : {};
      const message = response.status === 409 && String(value.code).startsWith('AI_PROPOSAL_')
        ? 'This AI proposal is no longer current. Regenerate and review it before applying.'
        : response.status === 409
        ? 'These records changed or the selected capacity is no longer available. Refresh availability and review your retained draft before confirming again.'
        : response.status === 400 || response.status === 422
          ? 'The changes could not be accepted. Check the required fields and evidence, then review again.'
          : `Service Autopilot could not complete the request (HTTP ${response.status}). Retry or check Settings & Integration.`;
      throw new OperationError(response.status, String(value.code ?? 'REQUEST_FAILED'), message, value.conflict ?? value.issues);
    }
    return data;
  } catch (error) {
    if (error instanceof OperationError || signal?.aborted) throw error;
    if (timeout.aborted) throw new Error('The service took too long to respond. Retry when the connection is available.');
    throw new Error('Cannot connect to Service Autopilot. Check the service connection and retry.');
  }
}
