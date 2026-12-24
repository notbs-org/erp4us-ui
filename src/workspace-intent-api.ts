import { readEventStream } from './event-stream';
import { readBoundedJson } from './bounded-json';
import type { Message } from './messages';

const path = '/v1/workspace/goals';
// Registry answers an assistant question within 60 s (core#819).
export const assistantDeadlineMs = 75_000;
export type WorkspaceIntentScope = {
  tenant_id: string;
  organization_id: string;
};

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Exact article numbers carry both scope IDs, other answers need not repeat
// them. A contradicting scope is always refused.
export function matchesScope(
  value: unknown,
  scope: WorkspaceIntentScope,
  required = false,
): boolean {
  return (
    record(value) &&
    (value['tenant_id'] === scope.tenant_id ||
      (!required && !('tenant_id' in value))) &&
    (value['organization_id'] === scope.organization_id ||
      (!required && !('organization_id' in value)))
  );
}

export async function requestWorkspaceGoal(
  body: object,
  headers: Record<string, string>,
  abort: AbortSignal,
  isCurrent: () => boolean,
  // Steps a running goal reports while it works (core#735); without a
  // listener, or when Registry answers with JSON, the answer comes at once.
  onStep?: (step: unknown) => void,
): Promise<{ value: unknown } | { message: Message } | { status: number }> {
  // A timer rather than AbortSignal.timeout, so the deadline follows the
  // page clock.
  const expiry = new AbortController();
  const deadline = expiry.signal;
  const timer = setTimeout(
    () => expiry.abort(new DOMException('Deadline', 'TimeoutError')),
    assistantDeadlineMs,
  );
  try {
    return await sendWorkspaceGoal(
      body,
      headers,
      AbortSignal.any([abort, deadline]),
      deadline,
      isCurrent,
      onStep,
    );
  } finally {
    clearTimeout(timer);
  }
}

async function sendWorkspaceGoal(
  body: object,
  headers: Record<string, string>,
  signal: AbortSignal,
  deadline: AbortSignal,
  isCurrent: () => boolean,
  onStep?: (step: unknown) => void,
): Promise<{ value: unknown } | { message: Message } | { status: number }> {
  const options = {
    cache: 'no-store',
    credentials: 'omit',
    mode: 'same-origin',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal,
  } as const;
  const endpoint = new URL(path, location.origin);
  let probe: Response;
  try {
    // The web server in front answers HEAD; Registry only takes POST.
    probe = await fetch(endpoint, { ...options, method: 'HEAD' });
  } catch {
    return {
      message: deadline.aborted ? 'assistantTimeout' : 'assistantUnavailable',
    };
  }
  if (
    probe.status !== 204 ||
    probe.headers.get('X-Nabs-Workspace-Assistant-Contract') !==
      'assistant-v1' ||
    signal.aborted ||
    !isCurrent()
  )
    return { message: 'assistantMissing' };

  try {
    const response = await fetch(endpoint, {
      ...options,
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
        ...(onStep ? { Accept: 'text/event-stream, application/json' } : {}),
      },
      body: JSON.stringify(body),
    });
    if (response.status !== 200) return { status: response.status };
    const type = response.headers
      .get('Content-Type')
      ?.split(';', 1)[0]
      .trim()
      .toLowerCase();
    if (onStep && type === 'text/event-stream')
      return await readSteps(response, onStep, isCurrent).catch(() => ({
        message: deadline.aborted ? 'assistantTimeout' : 'streamInterrupted',
      }));
    if (type !== 'application/json') return { message: 'assistantInvalid' };
    try {
      return { value: await readBoundedJson(response) };
    } catch {
      return {
        message: deadline.aborted ? 'assistantTimeout' : 'assistantInvalid',
      };
    }
  } catch {
    return {
      message: deadline.aborted ? 'assistantTimeout' : 'assistantUnavailable',
    };
  }
}

// The answer arrives as the last event; an error event carries a problem.
async function readSteps(
  response: Response,
  onStep: (step: unknown) => void,
  isCurrent: () => boolean,
): Promise<{ value: unknown } | { message: Message } | { status: number }> {
  let outcome:
    { value: unknown } | { message: Message } | { status: number } | null =
    null;
  await readEventStream(response, 512 * 1024, ({ event, data }) => {
    if (outcome) return;
    const value = JSON.parse(data) as unknown;
    if (event === 'step') {
      if (isCurrent()) onStep(value);
    } else if (event === 'result') outcome = { value };
    else if (event === 'error') {
      const status =
        value !== null &&
        typeof value === 'object' &&
        'status' in value &&
        typeof value.status === 'number'
          ? value.status
          : 502;
      outcome = { status };
    }
  });
  // A stream that ends without a result was cut off on the way.
  return outcome ?? { message: 'streamInterrupted' };
}
