import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Ajv2020, type ValidateFunction } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { parse } from 'yaml';

// The services' published contracts (copied by scripts/sync-contracts.mjs):
// a successful JSON answer of the mock sandbox for a contracted route must
// match the response schema the owning service publishes.

const root = join(process.cwd(), 'tests', 'contracts');
const base = 'https://contracts.invalid/';
type Json = Record<string, unknown>;

interface Operation {
  readonly file: string;
  readonly method: string;
  readonly template: string;
  readonly pattern: RegExp;
  readonly params: number;
  readonly responses: Json;
}

function pointer(document: Json, ref: string): Json {
  return ref
    .replace(/^#\//, '')
    .split('/')
    .map((part) => part.replaceAll('~1', '/').replaceAll('~0', '~'))
    .reduce<Json>((node, part) => node[part] as Json, document);
}

export class Contracts {
  private readonly ajv = new Ajv2020({
    strict: false,
    allErrors: true,
    validateFormats: true,
  });
  private readonly operations: Operation[] = [];
  private readonly documents = new Map<string, Json>();
  private readonly compiled = new Map<string, ValidateFunction>();

  constructor() {
    addFormats.default(this.ajv);
    for (const name of readdirSync(join(root, 'schemas'))) {
      if (!name.endsWith('.json')) continue;
      const schema = JSON.parse(
        readFileSync(join(root, 'schemas', name), 'utf8'),
      ) as Json;
      delete schema['$schema'];
      // An own ID keeps the schema's inner references in the schema.
      this.ajv.addSchema({ ...schema, $id: `${base}schemas/${name}` });
    }
    for (const file of readdirSync(join(root, 'openapi'))) {
      const document = parse(
        readFileSync(join(root, 'openapi', file), 'utf8'),
      ) as Json;
      this.documents.set(file, document);
      this.ajv.addSchema(
        { components: document['components'] ?? {}, paths: document['paths'] },
        `${base}openapi/${file}`,
      );
      for (const [template, item] of Object.entries(
        document['paths'] as Record<string, Json>,
      )) {
        for (const [method, operation] of Object.entries(item)) {
          if (!['get', 'post', 'put', 'patch', 'delete'].includes(method))
            continue;
          const pattern = new RegExp(
            '^' +
              template
                .split(/\{[^}]+\}/)
                .map((part) => part.replace(/[.*+?^$()|[\]\\]/g, '\\$&'))
                .join('[^/]+') +
              '$',
          );
          this.operations.push({
            file,
            method: method.toUpperCase(),
            template,
            pattern,
            params: (template.match(/\{/g) ?? []).length,
            responses: (operation as Json)['responses'] as Json,
          });
        }
      }
    }
  }

  /** The contracted operation for a request, the most specific template first. */
  operation(method: string, path: string): Operation | undefined {
    return this.operations
      .filter((op) => op.method === method && op.pattern.test(path))
      .sort((a, b) => a.params - b.params)[0];
  }

  /**
   * Problems of a JSON answer against its contract: an empty list when it
   * matches or the route has no contract; one line per problem otherwise.
   */
  check(method: string, path: string, status: number, body: unknown) {
    const operation = this.operation(method, path);
    if (!operation) return { contracted: false, problems: [] as string[] };
    const document = this.documents.get(operation.file) as Json;
    const key = String(status);
    let response = (operation.responses[key] ??
      operation.responses[`${key[0]}XX`]) as Json | undefined;
    const where = `${method} ${operation.template} ${status} (${operation.file})`;
    if (!response)
      return {
        contracted: true,
        problems: [`${where}: the contract has no such status`],
      };
    if (typeof response['$ref'] === 'string')
      response = pointer(document, response['$ref']);
    const content = response['content'] as Json | undefined;
    const media = content?.['application/json'] as Json | undefined;
    if (!media?.['schema']) return { contracted: true, problems: [] };
    const id = `${operation.file}#${operation.template}#${operation.method}#${key}`;
    let validate = this.compiled.get(id);
    if (!validate) {
      const responses = `${base}openapi/${operation.file}#/paths/${operation.template
        .replaceAll('~', '~0')
        .replaceAll('/', '~1')}/${operation.method.toLowerCase()}/responses/${
        operation.responses[key] ? key : `${key[0]}XX`
      }`;
      const ref =
        typeof (operation.responses[key] as Json | undefined)?.['$ref'] ===
        'string'
          ? `${base}openapi/${operation.file}${(operation.responses[key] as Json)['$ref'] as string}`
          : responses;
      validate = this.ajv.compile({
        $ref: `${ref}/content/application~1json/schema`,
      });
      this.compiled.set(id, validate);
    }
    if (validate(body)) return { contracted: true, problems: [] };
    return {
      contracted: true,
      problems: (validate.errors ?? []).map(
        (error) =>
          `${where}: ${error.instancePath || '/'} ${error.message ?? ''} ${JSON.stringify(error.params)}`,
      ),
    };
  }
}
