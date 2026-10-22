import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';
import { getConfig } from '../config';

let _pool: Pool | null = null;

function createMockPool(): Pool {
  // MOCK_INFRA=1 — no real PostgreSQL connection for task-level testing
  const mock = {
    query: async <R extends QueryResultRow = QueryResultRow>(
      _queryText: string,
      _values?: unknown[]
    ): Promise<QueryResult<R>> => ({ rows: [] as R[], rowCount: 0, command: '', oid: 0, fields: [] }),
    connect: async (): Promise<PoolClient> => {
      throw new Error('MOCK_INFRA: connect not supported in mock pool');
    },
    end: async (): Promise<void> => {},
    on: () => mock,
  } as unknown as Pool;
  return mock;
}

export function getPool(): Pool {
  if (!_pool) {
    const config = getConfig();
    if (config.MOCK_INFRA === '1') {
      _pool = createMockPool();
    } else {
      // DO managed DB — private CA, cert verification disabled
      _pool = new Pool({
        connectionString: config.DATABASE_URL,
        ssl: { rejectUnauthorized: false },
      });
    }
  }
  return _pool;
}

export async function query<R extends QueryResultRow = QueryResultRow>(
  sql: string,
  params?: unknown[]
): Promise<QueryResult<R>> {
  return getPool().query<R>(sql, params);
}

export async function closePool(): Promise<void> {
  if (_pool) {
    await _pool.end();
    _pool = null;
  }
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
