import {
  ownerRead,
  ownerRequest,
  ownerWrite,
  writeOutcome,
  type OwnerRead,
  type OwnerWrite,
} from './owner-client';

/** Own AI programs (registry-v1, tag "AI programs (MCP)"). */
export const mcpManageGrant = 'registry.mcp.manage';
export const aiProgramsRoute = '/ai-programs';

const switchPath = '/v1/admin/mcp-access';
const connectionsPath = '/v1/workspace/mcp';

export interface McpProgram {
  id: string;
  name: string;
  connectedAt?: string;
}

/** What a company allows its people's programs: read, and prepare changes
 * that the person confirms here. */
export interface McpAccess {
  enabled: boolean;
  proposals: boolean;
}

export interface McpConnections extends McpAccess {
  address: string;
  programs: readonly McpProgram[];
}

const record = (body: unknown): Record<string, unknown> | null =>
  body !== null && typeof body === 'object' && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : null;

function decodeAccess(body: unknown): McpAccess | null {
  const fields = record(body);
  const enabled = fields?.['enabled'];
  const proposals = fields?.['proposals'];
  return typeof enabled === 'boolean' && typeof proposals === 'boolean'
    ? { enabled, proposals }
    : null;
}

function decodeProgram(body: unknown): McpProgram | null {
  const fields = record(body);
  const id = fields?.['id'];
  const name = fields?.['name'];
  const at = fields?.['connected_at'];
  if (typeof id !== 'string' || typeof name !== 'string') return null;
  return typeof at === 'string' && !Number.isNaN(Date.parse(at))
    ? { id, name, connectedAt: at }
    : { id, name };
}

function decodeConnections(body: unknown): McpConnections | null {
  const fields = record(body);
  const access = decodeAccess(body);
  const address = fields?.['address'];
  const programs = fields?.['programs'];
  if (
    !access ||
    typeof address !== 'string' ||
    !address.startsWith('https://') ||
    !Array.isArray(programs)
  )
    return null;
  const decoded = programs.map(decodeProgram);
  return decoded.every((program) => program !== null)
    ? { ...access, address, programs: decoded }
    : null;
}

type Headers = Record<string, string>;

export function readMcpSwitch(
  headers: Headers,
  signal: AbortSignal,
): Promise<OwnerRead<McpAccess>> {
  return ownerRead(switchPath, { headers, signal }, decodeAccess);
}

export function writeMcpSwitch(
  access: McpAccess,
  headers: Headers,
  signal: AbortSignal,
): Promise<OwnerWrite<McpAccess>> {
  return ownerWrite(
    switchPath,
    access,
    { headers, signal, method: 'PUT' },
    decodeAccess,
  );
}

export function readMcpConnections(
  headers: Headers,
  signal: AbortSignal,
): Promise<OwnerRead<McpConnections>> {
  return ownerRead(connectionsPath, { headers, signal }, decodeConnections);
}

/** Whether the program is disconnected now; one already gone is, too. */
export async function disconnectMcpProgram(
  id: string,
  headers: Headers,
  signal: AbortSignal,
): Promise<boolean> {
  try {
    const response = await ownerRequest(
      `${connectionsPath}/programs/${encodeURIComponent(id)}`,
      { headers, signal, method: 'DELETE' },
    );
    if (response.status === 204) return true;
    return (await writeOutcome(response, {}, () => null)).kind === 'missing';
  } catch {
    return false;
  }
}
