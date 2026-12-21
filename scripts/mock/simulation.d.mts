import type { IncomingMessage, ServerResponse } from 'node:http';

export function createSimulation(
  origin?: string,
): (request: IncomingMessage, response: ServerResponse) => Promise<void>;
