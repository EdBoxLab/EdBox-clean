type Row = Record<string, any>;
type Result = { data: any; error: { message: string; code?: string } | null; count?: number };
type Procedure = (args: any) => any;

export interface FakeUser {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
}

export const createFakeDb = () => {
  const tables: Record<string, Row[]> = {};
  const failures = new Map<string, string>();
  const procedures: Record<string, Procedure> = {};
  let nextId = 1;
  let user: FakeUser | null = null;

  const from = (table: string) => {
    const tests: ((row: Row) => boolean)[] = [];
    let action: 'select' | 'insert' | 'update' | 'delete' | 'upsert' = 'select';
    let payload: Row[] = [];
    let conflict: string[] = ['id'];
    let one: 'single' | 'maybe' | null = null;
    let order: { column: string; ascending: boolean } | null = null;
    let limit = Infinity;

    const run = (): Result => {
      const failure = failures.get(`${action} ${table}`);
      if (failure) return { data: null, error: { message: failure } };
      if (!tables[table]) return { data: null, error: { message: `relation "${table}" does not exist`, code: '42P01' } };

      const matches = (row: Row) => tests.every((test) => test(row));
      let rows: Row[] = [];
      if (action === 'select') rows = tables[table].filter(matches);
      if (action === 'insert') {
        rows = payload.map((row) => ({ id: nextId++, ...row }));
        tables[table].push(...rows);
      }
      if (action === 'upsert') {
        rows = payload.map((row) => {
          const existing = tables[table].find((other) => conflict.every((key) => other[key] === row[key]));
          if (existing) return Object.assign(existing, row);
          const added = { id: nextId++, ...row };
          tables[table].push(added);
          return added;
        });
      }
      if (action === 'update') {
        rows = tables[table].filter(matches);
        rows.forEach((row) => Object.assign(row, payload[0]));
      }
      if (action === 'delete') {
        rows = tables[table].filter(matches);
        tables[table] = tables[table].filter((row) => !matches(row));
      }

      const sorted = order ? [...rows].sort((a, b) => (a[order!.column] < b[order!.column] ? -1 : 1) * (order!.ascending ? 1 : -1)) : rows;
      const data = structuredClone(sorted.slice(0, limit));
      if (!one) return { data, error: null, count: rows.length };
      if (data.length === 1 || (one === 'maybe' && !data.length)) return { data: data[0] ?? null, error: null };
      return { data: null, error: { message: 'Expected one row', code: 'PGRST116' } };
    };

    const where = (test: (row: Row) => boolean) => { tests.push(test); return query; };
    const change = (kind: typeof action) => (rows: Row | Row[]) => {
      action = kind;
      payload = [rows].flat();
      return query;
    };
    const query: any = {
      select: () => query,
      insert: change('insert'),
      update: change('update'),
      upsert: (rows: Row | Row[], options?: { onConflict?: string }) => {
        conflict = options?.onConflict?.split(',') ?? conflict;
        return change('upsert')(rows);
      },
      delete: () => { action = 'delete'; return query; },
      eq: (key: string, value: unknown) => where((row) => row[key] === value),
      neq: (key: string, value: unknown) => where((row) => row[key] !== value),
      in: (key: string, values: unknown[]) => where((row) => values.includes(row[key])),
      is: (key: string, value: unknown) => where((row) => (row[key] ?? null) === value),
      order: (column: string, { ascending = true } = {}) => { order = { column, ascending }; return query; },
      limit: (count: number) => { limit = count; return query; },
      single: () => { one = 'single'; return query; },
      maybeSingle: () => { one = 'maybe'; return query; },
      then: (resolve: (result: Result) => unknown, reject?: (reason: unknown) => unknown) => Promise.resolve().then(run).then(resolve, reject),
    };
    return query;
  };

  return {
    tables,
    client: {
      from,
      auth: { getUser: async () => ({ data: { user }, error: null }) },
      rpc: async (name: string, args: unknown): Promise<Result> => {
        try {
          return { data: await procedures[name](args), error: null };
        } catch (error) {
          return { data: null, error: { message: (error as Error).message } };
        }
      },
    },
    signIn: (next: FakeUser | null) => { user = next; },
    fail: (action: string, table: string, message = 'The database is down') => failures.set(`${action} ${table}`, message),
    procedures,
    reset: (seed: Record<string, Row[]> = {}) => {
      Object.keys(tables).forEach((name) => delete tables[name]);
      Object.assign(tables, structuredClone(seed));
      failures.clear();
      nextId = 1000;
      user = null;
    },
  };
};
