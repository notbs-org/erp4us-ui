// Own AI programs (registry-v1, tag "AI programs (MCP)"): the company's switch
// and the programs the person connected. No program can connect to the mock.
export function mcpAccess() {
  let enabled = true;
  let programs = [
    {
      id: 'mcp-5d1f0c3a9b7e4826a1c0d9e8f7b6a504',
      name: 'Notebook assistant',
      connected_at: new Date(Date.now() - 6 * 86400000).toISOString(),
    },
  ];
  return {
    /** The answer to one request, or null when it is not ours. */
    handle(method, path, body, grant) {
      if (path === '/v1/admin/mcp-access') {
        if (!grant.permissions.includes('registry.mcp.manage'))
          return { status: 403 };
        if (method === 'PUT') {
          if (typeof body?.enabled !== 'boolean') return { status: 400 };
          enabled = body.enabled;
        } else if (method !== 'GET') return { status: 405 };
        return { status: 200, json: { enabled } };
      }
      if (path === '/v1/workspace/mcp' && method === 'GET')
        return {
          status: 200,
          json: {
            enabled,
            address: `https://nabs.example.test/mcp/${grant.tenant_id}/${grant.organization_id}`,
            programs,
          },
        };
      const program = /^\/v1\/workspace\/mcp\/programs\/([^/]+)$/.exec(path);
      if (!program || method !== 'DELETE') return null;
      const kept = programs.filter(
        (row) => row.id !== decodeURIComponent(program[1]),
      );
      if (kept.length === programs.length) return { status: 404 };
      programs = kept;
      return { status: 204 };
    },
  };
}
