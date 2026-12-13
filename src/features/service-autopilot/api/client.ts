import {
  isApplicationMetadata, isHealthResponse,
  type ApplicationMetadata, type HealthResponse,
} from '../../../../packages/service-autopilot-contracts/src/index';

import { requestJson } from './transport';
const readJson = (path: string, signal?: AbortSignal, allowDegraded = false) => requestJson(path, undefined, signal, 8000, allowDegraded);

export async function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const data = await readJson('/health', signal, true);
  if (!isHealthResponse(data)) throw new Error('The backend returned an invalid health response.');
  return data;
}

export async function getMetadata(signal?: AbortSignal): Promise<ApplicationMetadata> {
  const data = await readJson('/metadata', signal);
  if (!isApplicationMetadata(data)) throw new Error('The backend returned invalid application metadata.');
  return data;
}
