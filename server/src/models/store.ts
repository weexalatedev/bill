/**
 * D1-backed document store.
 *
 * The API was written against Mongoose. On Cloudflare Workers the database is
 * Cloudflare D1, so this module provides the small subset of the Mongoose model
 * API the server uses (find / findOne / countDocuments / exists / create /
 * insertMany / updateOne / findOneAndUpdate / findOneAndDelete / deleteOne /
 * deleteMany / bulkWrite / aggregate) on top of a single D1 `documents` table.
 *
 * Each row is `(collection, owner_id, doc_key, data)` where `data` is the JSON
 * document. With no D1 binding (local scripts and tests) the same API runs on an
 * in-memory backend, so nothing in the app needs MongoDB.
 */

export type PlainDoc = Record<string, any>;
export type Filter = Record<string, any>;
export type UpdateDoc = Record<string, any>;
export type Projection = Record<string, number | boolean>;
export type SortSpec = Record<string, 1 | -1>;
export interface QueryState {
  lean: boolean;
  sort: SortSpec | null;
  limit: number | null;
  select: Projection | null;
}

export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  all<T = Record<string, unknown>>(): Promise<{ results?: T[]; success?: boolean }>;
  run(): Promise<{ success?: boolean; meta?: { changes?: number } }>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
  batch<T = Record<string, unknown>>(
    statements: D1PreparedStatementLike[],
  ): Promise<Array<{ results?: T[]; success?: boolean; meta?: { changes?: number } }>>;
}

interface Row {
  seq: number;
  collection: string;
  owner_id: string;
  doc_key: string;
  data: string;
}

interface RowInput {
  collection: string;
  owner_id: string;
  doc_key: string;
  data: string;
}

interface Backend {
  list(collection: string, ownerId?: string): Promise<Row[]>;
  upsertMany(rows: RowInput[]): Promise<void>;
  deleteSeqs(seqs: number[]): Promise<void>;
}

// ── Backends ──────────────────────────────────────────────────────────────────

const CHUNK = 50;

class D1Backend implements Backend {
  constructor(private readonly db: D1DatabaseLike) {}

  async list(collection: string, ownerId?: string): Promise<Row[]> {
    const sql =
      ownerId === undefined
        ? 'SELECT seq, owner_id, doc_key, data FROM documents WHERE collection = ? ORDER BY seq'
        : 'SELECT seq, owner_id, doc_key, data FROM documents WHERE collection = ? AND owner_id = ? ORDER BY seq';
    const statement = this.db.prepare(sql).bind(...(ownerId === undefined ? [collection] : [collection, ownerId]));
    const result = await statement.all<Row>();
    return result.results ?? [];
  }

  async upsertMany(rows: RowInput[]): Promise<void> {
    for (let i = 0; i < rows.length; i += CHUNK) {
      const chunk = rows.slice(i, i + CHUNK);
      const statements = chunk.map((row) =>
        this.db
          .prepare(
            'INSERT INTO documents (collection, owner_id, doc_key, data) VALUES (?, ?, ?, ?) ' +
              'ON CONFLICT(collection, owner_id, doc_key) DO UPDATE SET data = excluded.data',
          )
          .bind(row.collection, row.owner_id, row.doc_key, row.data),
      );
      await this.db.batch(statements);
    }
  }

  async deleteSeqs(seqs: number[]): Promise<void> {
    for (let i = 0; i < seqs.length; i += CHUNK) {
      const chunk = seqs.slice(i, i + CHUNK);
      await this.db.batch(
        chunk.map((seq) => this.db.prepare('DELETE FROM documents WHERE seq = ?').bind(seq)),
      );
    }
  }
}

class MemoryBackend implements Backend {
  private rows: Row[] = [];
  private nextSeq = 1;

  async list(collection: string, ownerId?: string): Promise<Row[]> {
    return this.rows
      .filter((row) => row.collection === collection && (ownerId === undefined || row.owner_id === ownerId))
      .sort((a, b) => a.seq - b.seq)
      .map((row) => ({ ...row }));
  }

  async upsertMany(rows: RowInput[]): Promise<void> {
    for (const input of rows) {
      const existing = this.rows.find(
        (row) =>
          row.collection === input.collection &&
          row.owner_id === input.owner_id &&
          row.doc_key === input.doc_key,
      );
      if (existing) {
        existing.data = input.data;
      } else {
        this.rows.push({ ...input, seq: this.nextSeq++ });
      }
    }
  }

  async deleteSeqs(seqs: number[]): Promise<void> {
    const remove = new Set(seqs);
    this.rows = this.rows.filter((row) => !remove.has(row.seq));
  }
}

let backend: Backend | null = null;

/** Bind the Cloudflare D1 database. Pass null to use the in-memory backend. */
export function setD1Database(db: D1DatabaseLike | null): void {
  backend = db ? new D1Backend(db) : null;
}

function getBackend(): Backend {
  if (!backend) backend = new MemoryBackend();
  return backend;
}

// ── Value helpers ─────────────────────────────────────────────────────────────

const iso = (value: unknown): string => {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string') return value;
  if (value === undefined || value === null) return '';
  return String(value);
};

function normalize(value: unknown): unknown {
  return value instanceof Date ? value.toISOString() : value;
}

function getPath(doc: PlainDoc, path: string): unknown {
  if (!path) return undefined;
  let current: any = doc;
  for (const part of path.split('.')) {
    if (current === null || current === undefined) return undefined;
    current = current[part];
  }
  return current;
}

function isOperatorObject(value: unknown): value is Record<string, unknown> {
  return (
    Boolean(value) &&
    typeof value === 'object' &&
    !(value instanceof Date) &&
    !Array.isArray(value) &&
    Object.keys(value as Record<string, unknown>).some((key) => key.startsWith('$'))
  );
}

function compareValues(a: unknown, b: unknown, op: string): boolean {
  const left = normalize(a);
  const right = normalize(b);
  if (op === '$eq') return left === right;
  if (op === '$ne') return left !== right;
  if (left === undefined || left === null || right === undefined || right === null) return false;
  const l = left as any;
  const r = right as any;
  if (op === '$lt') return l < r;
  if (op === '$lte') return l <= r;
  if (op === '$gt') return l > r;
  if (op === '$gte') return l >= r;
  return false;
}

function matchCondition(value: unknown, condition: unknown): boolean {
  if (isOperatorObject(condition)) {
    for (const [op, expected] of Object.entries(condition)) {
      if (op === '$exists') {
        if ((value !== undefined) !== Boolean(expected)) return false;
      } else if (op === '$in') {
        if (!Array.isArray(expected) || !expected.some((item) => normalize(item) === normalize(value))) {
          return false;
        }
      } else if (op === '$nin') {
        if (Array.isArray(expected) && expected.some((item) => normalize(item) === normalize(value))) {
          return false;
        }
      } else if (op === '$regex') {
        const pattern = expected instanceof RegExp ? expected : new RegExp(String(expected));
        if (!pattern.test(String(value ?? ''))) return false;
      } else if (op === '$options') {
        // handled together with $regex
      } else if (op === '$eq' || op === '$ne' || op === '$lt' || op === '$lte' || op === '$gt' || op === '$gte') {
        if (!compareValues(value, expected, op)) return false;
      }
    }
    return true;
  }

  if (Array.isArray(value) && !Array.isArray(condition)) {
    return value.some((item) => normalize(item) === normalize(condition));
  }
  return normalize(value) === normalize(condition);
}

function evalExpr(expr: unknown, doc: PlainDoc): unknown {
  if (typeof expr === 'string' && expr.startsWith('$')) return getPath(doc, expr.slice(1));
  if (expr && typeof expr === 'object' && !Array.isArray(expr)) {
    const record = expr as Record<string, unknown>;
    const keys = Object.keys(record);
    if (keys.length === 1 && keys[0].startsWith('$')) {
      const op = keys[0];
      const arg = record[op];
      if (op === '$ifNull' && Array.isArray(arg)) {
        const value = evalExpr(arg[0], doc);
        return value === null || value === undefined ? evalExpr(arg[1], doc) : value;
      }
      if (['$lt', '$lte', '$gt', '$gte', '$eq', '$ne'].includes(op) && Array.isArray(arg)) {
        return compareValues(evalExpr(arg[0], doc), evalExpr(arg[1], doc), op);
      }
      if (op === '$literal') return arg;
    }
  }
  return expr;
}

function matches(doc: PlainDoc, filter: Filter | undefined): boolean {
  if (!filter || Object.keys(filter).length === 0) return true;
  for (const [key, condition] of Object.entries(filter)) {
    if (key === '$or') {
      if (!Array.isArray(condition) || !condition.some((part) => matches(doc, part as Filter))) return false;
      continue;
    }
    if (key === '$and') {
      if (!Array.isArray(condition) || !condition.every((part) => matches(doc, part as Filter))) return false;
      continue;
    }
    if (key === '$expr') {
      if (!evalExpr(condition, doc)) return false;
      continue;
    }
    if (key.startsWith('$')) continue;
    const value = key === '_id' ? doc._id : getPath(doc, key);
    if (!matchCondition(value, condition)) return false;
  }
  return true;
}

function parseRow(row: Row): PlainDoc {
  let data: PlainDoc = {};
  try {
    data = row.data ? (JSON.parse(row.data) as PlainDoc) : {};
  } catch {
    data = {};
  }
  const doc: PlainDoc = { ...data };
  doc._id = row.seq;
  if (row.owner_id) doc.ownerId = row.owner_id;
  return doc;
}

function makeDoc(doc: PlainDoc, row: Row | null, lean: boolean): any {
  const plain: PlainDoc = { ...doc };
  if (row) {
    plain._id = row.seq;
    if (row.owner_id) plain.ownerId = row.owner_id;
  }
  if (lean) return plain;
  const hydrated = plain as PlainDoc;
  hydrated.toObject = () => ({ ...plain });
  hydrated.toJSON = () => {
    const copy = { ...plain };
    delete copy._id;
    delete copy.ownerId;
    return copy;
  };
  return hydrated;
}

function project(doc: PlainDoc, projection: Projection | null | undefined): PlainDoc {
  if (!projection) return doc;
  const keys = Object.keys(projection);
  if (keys.length === 0) return doc;
  const includes = keys.filter((key) => projection[key]);
  if (includes.length > 0) {
    const out: PlainDoc = {};
    for (const key of includes) if (key in doc) out[key] = doc[key];
    if ('_id' in doc) out._id = doc._id;
    return out;
  }
  const out = { ...doc };
  for (const key of keys) if (!projection[key]) delete out[key];
  return out;
}

function sortDocs<T extends { doc: PlainDoc }>(items: T[], sort: SortSpec | null): T[] {
  if (!sort || Object.keys(sort).length === 0) return items;
  const entries = Object.entries(sort);
  return [...items].sort((a, b) => {
    for (const [field, direction] of entries) {
      const av = field === '_id' ? a.doc._id : getPath(a.doc, field);
      const bv = field === '_id' ? b.doc._id : getPath(b.doc, field);
      const left = normalize(av);
      const right = normalize(bv);
      if (left === right) continue;
      if (left === undefined || left === null) return direction === 1 ? -1 : 1;
      if (right === undefined || right === null) return direction === 1 ? 1 : -1;
      const result = (left as any) < (right as any) ? -1 : 1;
      return result * direction;
    }
    return 0;
  });
}

// ── Document shapes ───────────────────────────────────────────────────────────

function docKeyFor(collection: string, doc: PlainDoc): string {
  switch (collection) {
    case 'accounts':
      return '';
    case 'monthly':
      return String(doc.month ?? '');
    case 'asset_mix':
      return String(doc.asset ?? '');
    case 'budgets':
      return `${doc.scope ?? ''}|${doc.year ?? ''}`;
    case 'alert_acks':
      return String(doc.alertId ?? '');
    case 'consumption':
      return `${doc.siteId ?? ''}|${iso(doc.from)}`;
    case 'webhook_events':
      return String(doc.eventId ?? '');
    case 'dev_users':
      return String(doc.email ?? '').toLowerCase();
    default:
      return String(doc.id ?? '');
  }
}

function defaultsFor(collection: string): PlainDoc {
  switch (collection) {
    case 'accounts':
      return {
        controlMode: 'Approve',
        onboarded: false,
        insightsSeeded: false,
        subscriptionStatus: 'none',
        billingPeriod: 'monthly',
        cancelAtPeriodEnd: false,
      };
    case 'payments':
      return {
        billingPeriod: 'monthly',
        currency: 'GBP',
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
    case 'uploads':
      return { createdAt: new Date().toISOString() };
    case 'budgets':
      return { alertThresholdPct: 5, updatedAt: new Date().toISOString() };
    case 'contracts':
      return {
        fuel: 'Electricity',
        tariffType: 'fixed',
        noticeDays: 30,
        createdAt: new Date().toISOString(),
      };
    case 'alert_acks':
      return { ackedAt: new Date().toISOString() };
    case 'dev_users':
      return { createdAt: new Date().toISOString() };
    case 'webhook_events':
      return { receivedAt: new Date().toISOString() };
    case 'sites':
      return { dataQuality: { consumption: 'none', coveragePct: 0 } };
    default:
      return {};
  }
}

function toRowInput(collection: string, doc: PlainDoc): RowInput {
  const ownerId = typeof doc.ownerId === 'string' ? doc.ownerId : '';
  const copy: PlainDoc = {};
  for (const [key, value] of Object.entries(doc)) {
    if (key === '_id' || key === 'ownerId' || typeof value === 'function') continue;
    if (value !== undefined) copy[key] = value;
  }
  return {
    collection,
    owner_id: ownerId,
    doc_key: docKeyFor(collection, copy),
    data: JSON.stringify(copy),
  };
}

function simpleFieldsFromFilter(filter: Filter | undefined): PlainDoc {
  const out: PlainDoc = {};
  if (!filter) return out;
  for (const [key, value] of Object.entries(filter)) {
    if (key.startsWith('$')) continue;
    if (value instanceof Date) out[key] = value.toISOString();
    else if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) out[key] = value;
    else if (!isOperatorObject(value) && !Array.isArray(value)) out[key] = value;
  }
  return out;
}

function applyUpdate(base: PlainDoc, update: UpdateDoc | undefined, isInsert: boolean): PlainDoc {
  const result: PlainDoc = { ...base };
  if (!update || typeof update !== 'object') return result;
  const keys = Object.keys(update);
  const hasOperators = keys.some((key) => key.startsWith('$'));
  if (!hasOperators) {
    for (const [key, value] of Object.entries(update)) {
      if (key === '_id' || key === 'ownerId') continue;
      if (value !== undefined) result[key] = value;
    }
    return result;
  }
  if (isInsert && update.$setOnInsert && typeof update.$setOnInsert === 'object') {
    for (const [key, value] of Object.entries(update.$setOnInsert as UpdateDoc)) {
      if (value !== undefined) result[key] = value;
    }
  }
  if (update.$set && typeof update.$set === 'object') {
    for (const [key, value] of Object.entries(update.$set as UpdateDoc)) {
      if (key === '_id' || key === 'ownerId') continue;
      if (value !== undefined) result[key] = value;
    }
  }
  if (update.$inc && typeof update.$inc === 'object') {
    for (const [key, value] of Object.entries(update.$inc as UpdateDoc)) {
      const current = typeof result[key] === 'number' ? (result[key] as number) : 0;
      result[key] = current + Number(value);
    }
  }
  if (update.$unset && typeof update.$unset === 'object') {
    for (const key of Object.keys(update.$unset as UpdateDoc)) delete result[key];
  }
  return result;
}

// ── Query thenable ────────────────────────────────────────────────────────────

class Query<T> implements PromiseLike<T> {
  private _lean = false;
  private _sort: SortSpec | null = null;
  private _limit: number | null = null;
  private _select: Projection | null = null;

  constructor(private readonly runner: (state: QueryState) => Promise<T>) {}

  lean(lean = true): this {
    this._lean = lean;
    return this;
  }

  sort(spec: SortSpec): this {
    this._sort = spec;
    return this;
  }

  limit(n: number): this {
    this._limit = n;
    return this;
  }

  select(spec: Projection): this {
    this._select = spec;
    return this;
  }

  exec(): Promise<T> {
    return this.runner({
      lean: this._lean,
      sort: this._sort,
      limit: this._limit,
      select: this._select,
    });
  }

  then<R1 = T, R2 = never>(
    onfulfilled?: ((value: T) => R1 | PromiseLike<R1>) | null,
    onrejected?: ((reason: unknown) => R2 | PromiseLike<R2>) | null,
  ): Promise<R1 | R2> {
    return this.exec().then(onfulfilled, onrejected);
  }

  catch<R = never>(onrejected?: ((reason: unknown) => R | PromiseLike<R>) | null): Promise<T | R> {
    return this.exec().catch(onrejected);
  }

  finally(onfinally?: (() => void) | null): Promise<T> {
    return this.exec().finally(onfinally);
  }
}

// ── Model implementation ──────────────────────────────────────────────────────

export interface BulkWriteOperation {
  updateOne?: { filter?: Filter; update?: UpdateDoc; upsert?: boolean };
}

export type PipelineStage = Record<string, any>;

export interface Model<T = any> {
  find(filter?: Filter, projection?: Projection): Query<T[]>;
  findOne(filter?: Filter): Query<T | null>;
  countDocuments(filter?: Filter): Query<number>;
  exists(filter?: Filter): Query<{ _id: number } | null>;
  create(doc: PlainDoc): Promise<T>;
  insertMany(docs: PlainDoc[], options?: unknown): Promise<T[]>;
  updateOne(filter: Filter, update: UpdateDoc, options?: Record<string, any>): Query<PlainDoc>;
  findOneAndUpdate(
    filter: Filter,
    update: UpdateDoc,
    options?: Record<string, any>,
  ): Query<T | null>;
  findOneAndDelete(filter: Filter): Query<T | null>;
  deleteOne(filter: Filter): Query<{ deletedCount: number }>;
  deleteMany(filter: Filter): Query<{ deletedCount: number }>;
  bulkWrite(ops: BulkWriteOperation[], options?: unknown): Promise<PlainDoc>;
  aggregate<R = PlainDoc>(pipeline: PipelineStage[]): Query<R[]>;
}

function ownerFromFilter(filter: Filter | undefined): string | undefined {
  if (filter && typeof filter.ownerId === 'string') return filter.ownerId;
  return undefined;
}

function createModel<T = any>(collection: string): Model<T> {
  async function loadMatching(filter: Filter | undefined): Promise<Array<{ row: Row; doc: PlainDoc }>> {
    const rows = await getBackend().list(collection, ownerFromFilter(filter));
    const items = rows.map((row) => ({ row, doc: parseRow(row) }));
    return items.filter((item) => matches(item.doc, filter));
  }

  async function runFind(
    filter: Filter | undefined,
    projection: Projection | undefined,
    state: QueryState,
    single: boolean,
  ): Promise<any> {
    let items = await loadMatching(filter);
    items = sortDocs(items, state.sort);
    const limit = state.limit ?? (single ? 1 : null);
    if (limit !== null) items = items.slice(0, limit);
    const docs = items.map((item) =>
      makeDoc(project(item.doc, state.select ?? projection), item.row, state.lean),
    );
    return single ? (docs[0] ?? null) : docs;
  }

  async function runUpdate(
    filter: Filter,
    update: UpdateDoc,
    options: Record<string, any>,
  ): Promise<{ oldDoc: PlainDoc | null; newDoc: PlainDoc | null; matched: number; upserted: number }> {
    const items = await loadMatching(filter);
    const target = items[0];
    if (target) {
      const newDoc = applyUpdate(target.doc, update, false);
      await getBackend().upsertMany([toRowInput(collection, newDoc)]);
      return { oldDoc: target.doc, newDoc, matched: 1, upserted: 0 };
    }
    if (options.upsert) {
      const base: PlainDoc = {
        ...defaultsFor(collection),
        ...simpleFieldsFromFilter(filter),
      };
      const newDoc = applyUpdate(base, update, true);
      await getBackend().upsertMany([toRowInput(collection, newDoc)]);
      return { oldDoc: null, newDoc, matched: 0, upserted: 1 };
    }
    return { oldDoc: null, newDoc: null, matched: 0, upserted: 0 };
  }

  function wrapDoc(doc: PlainDoc | null, lean: boolean): any {
    if (!doc) return null;
    return makeDoc(doc, null, lean);
  }

  return {
    find(filter = {}, projection) {
      return new Query<T[]>((state) => runFind(filter, projection, state, false));
    },

    findOne(filter = {}) {
      return new Query<T | null>((state) => runFind(filter, undefined, state, true));
    },

    countDocuments(filter = {}) {
      return new Query<number>(async () => (await loadMatching(filter)).length);
    },

    exists(filter = {}) {
      return new Query<{ _id: number } | null>(async () => {
        const items = await loadMatching(filter);
        return items[0] ? { _id: items[0].row.seq } : null;
      });
    },

    async create(input: PlainDoc): Promise<T> {
      const ownerId = typeof input.ownerId === 'string' ? input.ownerId : '';
      const doc: PlainDoc = { ...defaultsFor(collection), ...input };
      const key = docKeyFor(collection, doc);
      const existing = await getBackend().list(collection, ownerId);
      if (existing.some((row) => row.doc_key === key)) {
        throw Object.assign(new Error('E11000 duplicate key error'), { code: 11000 });
      }
      await getBackend().upsertMany([toRowInput(collection, doc)]);
      return wrapDoc({ ...doc, ownerId }, false) as T;
    },

    async insertMany(inputs: PlainDoc[]): Promise<T[]> {
      const docs = inputs.map((input) => ({ ...defaultsFor(collection), ...input }));
      await getBackend().upsertMany(docs.map((doc) => toRowInput(collection, doc)));
      return docs.map((doc) => wrapDoc(doc, false) as T);
    },

    updateOne(filter, update, options = {}) {
      return new Query<PlainDoc>(async () => {
        const result = await runUpdate(filter, update, options);
        return {
          acknowledged: true,
          matchedCount: result.matched,
          modifiedCount: result.matched,
          upsertedCount: result.upserted,
        };
      });
    },

    findOneAndUpdate(filter, update, options = {}) {
      return new Query<T | null>(async (state) => {
        const result = await runUpdate(filter, update, options);
        const doc = options.new ? result.newDoc ?? result.oldDoc : result.oldDoc ?? result.newDoc;
        return wrapDoc(doc, state.lean);
      });
    },

    findOneAndDelete(filter = {}) {
      return new Query<T | null>(async (state) => {
        const items = await loadMatching(filter);
        const target = sortDocs(items, state.sort)[0];
        if (!target) return null;
        await getBackend().deleteSeqs([target.row.seq]);
        return makeDoc(target.doc, target.row, state.lean);
      });
    },

    deleteOne(filter = {}) {
      return new Query<{ deletedCount: number }>(async () => {
        const items = await loadMatching(filter);
        const target = items[0];
        if (!target) return { deletedCount: 0 };
        await getBackend().deleteSeqs([target.row.seq]);
        return { deletedCount: 1 };
      });
    },

    deleteMany(filter = {}) {
      return new Query<{ deletedCount: number }>(async () => {
        const items = await loadMatching(filter);
        if (items.length === 0) return { deletedCount: 0 };
        await getBackend().deleteSeqs(items.map((item) => item.row.seq));
        return { deletedCount: items.length };
      });
    },

    async bulkWrite(ops: BulkWriteOperation[]): Promise<PlainDoc> {
      const ownerFilter = ops.find((op) => op.updateOne?.filter)?.updateOne?.filter;
      const ownerId = ownerFromFilter(ownerFilter);
      const rows = await getBackend().list(collection, ownerId);
      const byKey = new Map<string, PlainDoc>();
      for (const row of rows) {
        byKey.set(`${row.owner_id}\u0000${row.doc_key}`, parseRow(row));
      }
      const dirty = new Set<string>();
      let matched = 0;
      let upserted = 0;

      for (const op of ops) {
        const spec = op.updateOne;
        if (!spec) continue;
        const filter = spec.filter ?? {};
        const update = spec.update ?? {};
        const owner = typeof filter.ownerId === 'string' ? filter.ownerId : '';
        const entity =
          Object.keys(filter).find((key) => ['id', 'alertId', 'month', 'asset'].includes(key)) ?? '';
        const candidate: PlainDoc = {
          ...defaultsFor(collection),
          ...simpleFieldsFromFilter(filter),
        };
        if (entity) candidate[entity] = (filter as PlainDoc)[entity];
        const mergedCandidate = applyUpdate(candidate, update, true);
        const key = `${owner}\u0000${docKeyFor(collection, mergedCandidate)}`;
        const existing = byKey.get(key);
        if (existing && matches(existing, filter)) {
          byKey.set(key, applyUpdate(existing, update, false));
          dirty.add(key);
          matched += 1;
        } else if (!existing && spec.upsert) {
          byKey.set(key, mergedCandidate);
          dirty.add(key);
          upserted += 1;
        }
      }

      const writes: RowInput[] = [];
      for (const key of dirty) {
        const doc = byKey.get(key);
        if (doc) writes.push(toRowInput(collection, doc));
      }
      if (writes.length) await getBackend().upsertMany(writes);
      return { ok: 1, matchedCount: matched, modifiedCount: matched, upsertedCount: upserted };
    },

    aggregate<R = PlainDoc>(pipeline: PipelineStage[]) {
      return new Query<R[]>(async () => {
        let items: PlainDoc[] | null = null;
        const first = pipeline[0];
        const matchStage = first && first.$match ? (first.$match as Filter) : null;
        const rows = await getBackend().list(
          collection,
          matchStage ? ownerFromFilter(matchStage) : undefined,
        );
        items = rows.map((row) => parseRow(row));

        for (let stageIndex = 0; stageIndex < pipeline.length; stageIndex += 1) {
          const stage = pipeline[stageIndex];
          if (stage.$match) {
            if (stageIndex === 0 && matchStage) {
              // Rows were already narrowed by owner; apply the full match below.
            }
            items = items.filter((doc) => matches(doc, stage.$match as Filter));
          } else if (stage.$group) {
            const group = stage.$group as PlainDoc;
            const keySpec = group._id;
            const groups = new Map<unknown, PlainDoc>();
            for (const doc of items) {
              const groupKey = evalExpr(keySpec, doc);
              let bucket = groups.get(groupKey);
              if (!bucket) {
                bucket = { _id: groupKey };
                for (const [field, accumulator] of Object.entries(group)) {
                  if (field === '_id') continue;
                  if (accumulator && typeof accumulator === 'object' && '$sum' in (accumulator as PlainDoc)) {
                    bucket[field] = 0;
                  } else if (accumulator && typeof accumulator === 'object') {
                    bucket[field] = undefined;
                  }
                }
                groups.set(groupKey, bucket);
              }
              for (const [field, accumulator] of Object.entries(group)) {
                if (field === '_id' || !accumulator || typeof accumulator !== 'object') continue;
                if ('$sum' in (accumulator as PlainDoc)) {
                  const value = evalExpr((accumulator as PlainDoc).$sum, doc);
                  bucket[field] = Number(bucket[field] ?? 0) + (typeof value === 'number' ? value : Number(value) || 0);
                } else if ('$min' in (accumulator as PlainDoc)) {
                  const value = evalExpr((accumulator as PlainDoc).$min, doc);
                  if (value !== null && value !== undefined) {
                    const current = bucket[field];
                    if (current === undefined || (normalize(value) as any) < (normalize(current) as any)) bucket[field] = value;
                  }
                } else if ('$max' in (accumulator as PlainDoc)) {
                  const value = evalExpr((accumulator as PlainDoc).$max, doc);
                  if (value !== null && value !== undefined) {
                    const current = bucket[field];
                    if (current === undefined || (normalize(value) as any) > (normalize(current) as any)) bucket[field] = value;
                  }
                }
              }
            }
            items = Array.from(groups.values());
          }
        }
        return items as R[];
      });
    },
  };
}

export { createModel, iso as toIsoString };
