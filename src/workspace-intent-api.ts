import { readEventStream } from './event-stream';
import type { ArticleQuery } from './article-query';
import { readBoundedJson } from './bounded-json';
import type { Message } from './messages';
import { missingWorkspaceField, parseWorkspaceGoal } from './workspace-goal';

const path = '/v1/workspace/goals';
// Registry answers an assistant question within 60 s (core#819).
export const assistantDeadlineMs = 75_000;
export type PilotMode = 'fixture' | 'gateway';
type Source = 'deterministic' | 'model';
type ArticleRead = { kind: 'article'; filter: ArticleQuery };
export type PilotRead = ArticleRead & { source: Source };
export type WorkspaceIntentScope = {
  tenant_id: string;
  organization_id: string;
};
function boundedQuestion(text: string): boolean {
  return (
    Boolean(text.trim()) &&
    !/\p{Cc}/u.test(text) &&
    new TextEncoder().encode(text).length <= 320
  );
}

export function pilotQuote(text: string): boolean {
  return (
    boundedQuestion(text) &&
    /^(?:review supplier quote|lieferantenangebot prüfen):\s*\S/iu.test(
      text.trim(),
    )
  );
}

// Keep this pilot slice to explicit, complete read questions. The gateway
// still interprets the question and the owner still authorizes the operation.
export function pilotRead(text: string): PilotRead | null {
  if (!boundedQuestion(text) || missingWorkspaceField(text)) return null;
  const classic = parseWorkspaceGoal(text);
  if (classic?.kind === 'article')
    return classic.filter.kind === 'name' || usableSku(classic.filter.value)
      ? { ...classic, source: 'deterministic' }
      : null;
  if (classic) return null;

  const question = text.trim();
  const literalSku =
    /^Could you pull up SKU ([A-Za-z0-9-]{1,32})(?: for me)?\??$/iu.exec(
      question,
    )?.[1] ??
    /^Welcher Artikel gehört zur SKU ([A-Za-z0-9-]{1,32})\??$/iu.exec(
      question,
    )?.[1];
  if (literalSku && usableSku(literalSku))
    return {
      kind: 'article',
      filter: { kind: 'sku', value: literalSku.toUpperCase() },
      source: 'model',
    };

  return null;
}

function usableSku(value: string): boolean {
  return /[a-z0-9]/i.test(value) && !/^(?:sku|please|bitte)$/i.test(value);
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// SKU answers include both verified owner scope IDs. The name projection and
// stock representation omit them; those are scoped by the request and owner.
// Reject contradictory scope annotations wherever the pilot reads evidence.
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
  mode: PilotMode | 'assistant',
  body: object,
  headers: Record<string, string>,
  abort: AbortSignal,
  isCurrent: () => boolean,
  // Steps a running goal reports while it works (core#735); without a
  // listener, or when Registry answers with JSON, the answer comes at once.
  onStep?: (step: unknown) => void,
): Promise<{ value: unknown } | { message: Message } | { status: number }> {
  // A timer rather than AbortSignal.timeout, so the deadline follows the
  // page clock. The assistant waits past Registry's own 60 s deadline.
  const expiry = new AbortController();
  const deadline = expiry.signal;
  const timer = setTimeout(
    () => expiry.abort(new DOMException('Deadline', 'TimeoutError')),
    mode === 'assistant' ? assistantDeadlineMs : 10_000,
  );
  try {
    return await sendWorkspaceGoal(
      mode,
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
  mode: PilotMode | 'assistant',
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
  const [marker, version] = {
    fixture: ['X-Nabs-Workspace-Intent-Fixture', '1'],
    assistant: ['X-Nabs-Workspace-Assistant-Contract', 'assistant-v1'],
    gateway: ['X-Nabs-Workspace-Intent-Contract', 'read-v1'],
  }[mode];
  const routeUnavailable = {
    message:
      mode === 'fixture'
        ? 'pilotFixtureRouteUnavailable'
        : 'pilotRouteUnavailable',
  } as const;
  let probe: Response;
  try {
    // Platform supplies the live marker at the trusted same-origin ingress;
    // Registry itself has a POST-only route. Fixture markers are independent.
    probe = await fetch(endpoint, { ...options, method: 'HEAD' });
  } catch {
    return deadline.aborted ? { message: 'pilotTimeout' } : routeUnavailable;
  }
  if (
    probe.status !== 204 ||
    probe.headers.get(marker) !== version ||
    signal.aborted ||
    !isCurrent()
  )
    return routeUnavailable;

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
        message: deadline.aborted ? 'pilotTimeout' : 'streamInterrupted',
      }));
    if (type !== 'application/json') return { message: 'pilotInvalidEvidence' };
    try {
      return { value: await readBoundedJson(response) };
    } catch {
      return {
        message: deadline.aborted ? 'pilotTimeout' : 'pilotInvalidEvidence',
      };
    }
  } catch {
    return { message: deadline.aborted ? 'pilotTimeout' : 'pilotUnavailable' };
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
