declare module 'pg' {
  export type QueryResultRow = Record<string, any>;
  export interface QueryResult<R extends QueryResultRow = any> { rows: R[]; rowCount: number; }
  export class Pool {
    constructor(config?: any);
    query<T extends QueryResultRow = any>(text: string, params?: any[]): Promise<QueryResult<T>>;
    end(): Promise<void>;
  }
}
