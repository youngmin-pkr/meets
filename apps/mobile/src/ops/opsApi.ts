import { IS_DEMO } from '../api';
import { createDemoOpsBackend } from './opsDemo';
import { createOpsHttpBackend } from './opsHttp';
import type { OpsBackend } from './opsTypes';

export const opsApi: OpsBackend = IS_DEMO
  ? createDemoOpsBackend()
  : createOpsHttpBackend(process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000');
