// DatabaseService.ts
import {
    eq,
    and,
    desc,
    asc,
    sql,
    not,
    gt,
    gte,
    lt,
    or,
    lte,
    inArray,
    isNotNull,
    isNull,
    ilike,
    like,
    InferModel,
    SQL,
    InferSelectModel,
    arrayContains
} from 'drizzle-orm';
import { PgTable } from "drizzle-orm/pg-core";
import { db } from './client';
import * as schema from '@/db/schema';

export const tableMap = {
    "sessions": "sessions",
    "segments": "segments",
    "files": "files",
    "agent_configs": "agentConfigs",
    "sandboxes": "sandboxes"
}

type TableColumn<T extends PgTable> = keyof InferSelectModel<T> & string;


type WhereType = {
    [x: string]: any | {
        $eq?: any,
        $gt?: any,
        $gte?: any,
        $lt?: any,
        $lte?: any,
        $in?: any,
        $not?: any,
        $ilike?: any,
        $like?: any,
        $or?: any,
        $arrayContains?: any,
        $contains?: any,
        $startsWith?: any,
        $endsWith?: any,
        $path?: any,
        $null?: any
    },
    $or?: WhereType[],
}

export class DatabaseService<T> {
    table: any;
    tableName: string;
    slug: string;
    db: any;

    constructor(table: any) {
        this.table = table;
        const slug = table[Symbol.for('drizzle:BaseName')];
        this.slug = slug;
        this.tableName = tableMap[slug as keyof typeof tableMap];
        this.db = db;
    }

    async findOne(options: {
        where?: WhereType;
    }): Promise<T | null> {
        const results = await this.find({ where: options.where, limit: 1 });
        return results.length > 0 ? results[0] : null;
    }


    async count(options: {
        where?: WhereType | any;
    } = {}): Promise<number> {
        const { count } = await this.db
            .select({ count: sql<number>`count(*)::int` })
            .from(this.table)
            .where(options.where)
            .execute()
            .then((rows: any) => rows[0]);

        return count;
    }


    async findAll(options: {
        where?: WhereType;
        limit?: number;
        offset?: number;
        orderBy?: { column: string; direction: 'asc' | 'desc' };
    } = {}): Promise<T[]> {
        // Start with a base query
        let query = this.db.select().from(this.table);

        // Apply where conditions if specified
        if (options.where && Object.keys(options.where).length > 0) {
            const filters = Object.entries(options.where)
                .filter(([_, value]) => value !== undefined)
                .map(([key, value]) => eq(this.table[key as keyof typeof this.table], value));

            if (filters.length > 0) {
                query = query.where(and(...filters));
            }
        }

        // Apply order by if specified
        if (options.orderBy) {
            const { column, direction } = options.orderBy;
            const columnRef = this.table[column as keyof typeof this.table];
            if (columnRef) {
                query = query.orderBy(direction === 'desc' ? desc(columnRef) : asc(columnRef));
            }
        }

        // Apply pagination
        if (options.limit !== undefined) {
            query = query.limit(options.limit);
        }

        if (options.offset !== undefined) {
            query = query.offset(options.offset);
        }

        // Execute query
        return await query;
    }

    /**
   * Find multiple records with advanced filtering, relations, and field selection
   */
    async find<RelationResult = T>({
        where = {},
        relations = [],
        select = null,
        limit,
        offset,
        orderBy
    }: {
        where?: WhereType;
        relations?: string[];
        select?: string[] | Record<string, boolean> | null;
        limit?: number;
        offset?: number;
        orderBy?: { column: string; direction: 'asc' | 'desc' };
    } = {}): Promise<RelationResult[]> {
        try {
            // Build base query
            let query: any;

            let extraOptions: any = {};



            // Apply ordering
            if (orderBy) {
                const { column, direction } = orderBy;
                const orderDir = direction === 'desc'
                    ? desc(this.table[column])
                    : asc(this.table[column]);

                extraOptions.orderBy = [orderDir];
            }

            // Apply pagination
            if (limit !== undefined) {
                extraOptions.limit = limit;
            }

            if (offset !== undefined) {
                extraOptions.offset = offset;
            }

            query = this.db.query[this.tableName].findMany({
                where: this.generateWhereStatement(where),
                with: this.buildRelationsObject(relations),
                columns: select ? this.buildColumnsObject(select) : undefined,
                ...extraOptions
            });

            // Execute query and return results
            const results = await query;

            return results as RelationResult[];
        } catch (error) {
            console.error('Error in find:', error);
            throw error;
        }
    }

    /**
     * Find a single record with advanced filtering, relations, and field selection
     */
    async findFirst<RelationResult = T>({
        where = {},
        relations = [],
        select = null,
        orderBy
    }: {
        where?: WhereType;
        relations?: string[];
        select?: string[] | Record<string, boolean> | null;
        orderBy?: { column: string; direction: 'asc' | 'desc' };
    } = {}): Promise<RelationResult> {
        try {
            let result;

            let extraOptions: any = {};

            if (orderBy) {
                const { column, direction } = orderBy;
                const orderDir = direction === 'desc'
                    ? desc(this.table[column])
                    : asc(this.table[column]);

                extraOptions.orderBy = [orderDir];
            }


            result = await this.db.query[this.tableName].findFirst({
                where: this.generateWhereStatement(where),
                with: this.buildRelationsObject(relations),
                columns: select ? this.buildColumnsObject(select) : undefined,
                ...extraOptions
            });

            return result as unknown as RelationResult;
        } catch (error) {
            console.log(error)
            console.error('Error in findFirst:', error);
            throw error;
        }
    }

    generateWhereStatement(
        where: WhereType
    ): ((table: any, helpers: { eq: typeof eq; and: typeof and, gt: typeof gt, gte: typeof gte, lt: typeof lt, lte: typeof lte, sql: typeof sql, inArray: typeof inArray, not: typeof not, ilike: typeof ilike, like: typeof like, arrayContains: typeof arrayContains, or: typeof or, isNull: typeof isNull, isNotNull: typeof isNotNull }) => SQL | undefined) {
        return (table, { eq, and, gt, gte, lt, lte, sql, inArray, not, ilike, like, arrayContains, or, isNull, isNotNull }) => {
            const conditions: SQL[] = [];

            for (const key in where) {
                if (where.hasOwnProperty(key)) {
                    // Ensure the key is a valid column of the table
                    const value = where[key];
                    
                    if (key === "$or") {
                        const orConditions: (SQL | undefined)[] = [];
                        value.forEach((v: any) => {
                            const fn = this.generateWhereStatement(v);
                            if (fn) {
                                orConditions.push(
                                    fn(table, { eq, and, gt, gte, lt, lte, sql, inArray, not, ilike, like, arrayContains, or, isNull, isNotNull })
                                );
                            }
                        });

                        let q: SQL | undefined = or(...orConditions.filter((c): c is SQL => c !== undefined));

                        if (q) {
                            conditions.push(q);
                        }
                    } else if(value) {
                        if (typeof value === "object" && value !== null) {
                            if ("$eq" in value) {
                                conditions.push(eq(table[key], value.$eq));
                            } else if ("$gt" in value) {
                                conditions.push(gt(table[key], value.$gt));
                            } else if ("$gte" in value) {
                                conditions.push(gte(table[key], value.$gte));
                            } else if ("$lt" in value) {
                                conditions.push(lt(table[key], value.$lt));
                            } else if ("$lte" in value) {
                                conditions.push(lte(table[key], value.$lte));
                            }
                            else if ("$in" in value) {
                                conditions.push(inArray(table[key], value.$in));
                            }
                            else if ("$not" in value) {
                                console.log("🟣 value", value);
                                console.log("🟣 key", key);

                                if (value.$not === null) {
                                    conditions.push(isNotNull(table[key]));
                                } else {
                                    conditions.push(not(eq(table[key], value.$not)));
                                }
                            }
                            else if ("$null" in value) {
                                if (value.$null === true) {
                                    conditions.push(isNull(table[key]));
                                } else {
                                    conditions.push(isNotNull(table[key]));
                                }
                            }
                            else if ("$ilike" in value) {
                                conditions.push(ilike(table[key], value.$ilike));
                            }
                            else if ("$like" in value) {
                                conditions.push(like(table[key], value.$like));
                            }
                            else if ("$contains" in value) {
                                conditions.push(ilike(table[key], `%${value.$contains}%`));
                            }
                            else if ("$startsWith" in value) {
                                conditions.push(ilike(table[key], `${value.$startsWith}%`));
                            }
                            else if ("$endsWith" in value) {
                                conditions.push(ilike(table[key], `%${value.$endsWith}`));
                            }
                            else if ("$or" in value) {

                                const orConditions: (SQL | undefined)[] = [];

                                value.$or.forEach((v: any) => {
                                    console.log(v);
                                    const fn = this.generateWhereStatement({ [key]: v });
                                    if (fn) {
                                        orConditions.push(
                                            fn(table, { eq, and, gt, gte, lt, lte, sql, inArray, not, ilike, like, arrayContains, or, isNull, isNotNull })
                                        );
                                    }
                                });

                                let q: SQL | undefined = or(...orConditions.filter((c): c is SQL => c !== undefined));

                                if (q) {
                                    conditions.push(q);
                                }
                            }

                            else if ("$arrayContains" in value) {
                                conditions.push(arrayContains(table[key], value.$arrayContains));
                            } else if ("$path" in value) {

                                const pathsObj = value.$path as Record<string, any>;

                                const paths = this.buildPaths(pathsObj);


                                // TODO: Use better way to handle this

                                const jsonConds: SQL[] = paths.map(({ path, val }) =>
                                    this.columnJsonEquals(table[key], path, val)
                                ).filter((c): c is SQL => c !== undefined);   // Filter out undefined values

                                jsonConds.forEach((cond) => {
                                    conditions.push(cond);
                                });
                            }
                        } else {
                            conditions.push(eq(table[key], value));
                        }
                    }
                }
            }

            if (conditions.length > 0) {
                return and(...conditions);
            }

            return undefined;
        };
    }


    columnJsonEquals(
        column: SQL,            // e.g. table["metadata"]
        path: string[],         // ['k1','k2','k3']
        value: unknown          // right-hand value
    ): SQL {
        // Build  #>> '{k1,k2,k3}'  part
        const pgPath = `'{${path.join(",")}}'`;
        return sql`${column} #>> ${sql.raw(pgPath)} = ${value}`;
    }


    buildPaths(
        obj: Record<string, any>,
        acc: string[] = [],
        out: Array<{ path: string[]; val: any }> = []
    ) {
        for (const [k, v] of Object.entries(obj)) {
            const next = [...acc, k];
            if (typeof v === "object" && v !== null) this.buildPaths(v, next, out);
            else out.push({ path: next, val: v });
        }
        return out;
    };


    /**
     * Helper method to convert nested object to PostgreSQL-style path notation
     */
    convertNestedObjectToPaths(obj: Record<string, any>, prefix: string | null = null): string[] {

        let paths = []

        for (const [key, value] of Object.entries(obj)) {
            const current_path = prefix ? `${prefix} ->> '${key}'` : `'${key}'`

            if (typeof value === 'object' && value !== null) {
                // Recursively process nested objects
                paths.push(...this.convertNestedObjectToPaths(value, current_path))
            }
            else {
                // Handle leaf node (actual value)
                const formatted_value = typeof value === 'string' ? `'${value}'` : value
                paths.push(`${current_path} = ${formatted_value}`)
            }
        }

        return paths
    }

    /**
     * Helper method to build where object for the query builder
     */
    protected buildQueryWhereObject(where: Record<string, any>): any {
        const result: Record<string, any> = {};

        for (const [key, value] of Object.entries(where)) {
            if (value === undefined) continue;

            if (typeof value === 'object' && value !== null) {
                // Handle operators
                if ('in' in value) {
                    result[key] = inArray(this.table[key], value.in);
                } else if ('not' in value) {
                    result[key] = not(eq(this.table[key], value.not));
                } else if ('gt' in value) {
                    result[key] = gt(this.table[key], value.gt);
                } else if ('gte' in value) {
                    result[key] = gte(this.table[key], value.gte);
                } else if ('lt' in value) {
                    result[key] = lt(this.table[key], value.lt);
                } else if ('lte' in value) {
                    result[key] = lte(this.table[key], value.lte);
                } else if ('contains' in value) {
                    result[key] = sql`ILIKE ${`%${value.contains}%`}`;
                } else if ('startsWith' in value) {
                    result[key] = sql`ILIKE ${`${value.startsWith}%`}`;
                } else if ('endsWith' in value) {
                    result[key] = sql`ILIKE ${`%${value.endsWith}`}`;
                } else {
                    result[key] = eq(this.table[key], value);
                }
            } else {
                // Simple equals
                result[key] = eq(this.table[key], value);
            }
        }

        return result;
    }

    /**
     * Helper method to build columns object for select
     * Supports both string array and object notation
     */
    protected buildColumnsObject(
        columns: string[] | Record<string, boolean>
    ): Record<string, boolean> {
        if (Array.isArray(columns)) {
            // Convert string array to object
            return columns.reduce((acc, column) => {
                acc[column] = true;
                return acc;
            }, {} as Record<string, boolean>);
        } else {
            // Already an object with boolean values
            return columns;
        }
    }

    /**
     * Helper method to build relations object for query builder
     */
    protected buildRelationsObject(relations: string[]): Record<string, any> {
        const relationsObject: Record<string, boolean | any> = {};

        for (const relation of relations) {
            // Handle nested relations with dot notation (e.g., "posts.comments")
            if (relation.includes('.')) {
                const [parentRelation, ...nestedParts] = relation.split('.');
                const nestedRelation = nestedParts.join('.');

                if (!relationsObject[parentRelation]) {
                    relationsObject[parentRelation] = { with: {} };
                } else if (relationsObject[parentRelation] === true) {
                    relationsObject[parentRelation] = { with: {} };
                }

                // Add nested relation recursively
                let current = relationsObject[parentRelation].with;
                let parts = nestedRelation.split('.');

                for (let i = 0; i < parts.length; i++) {
                    const part = parts[i];

                    if (i === parts.length - 1) {
                        // Last part of the path, set it to true
                        current[part] = true;
                    } else {
                        // Not the last part, create a nested 'with' object
                        if (!current[part]) {
                            current[part] = { with: {} };
                        } else if (current[part] === true) {
                            current[part] = { with: {} };
                        }

                        current = current[part].with;
                    }
                }
            } else {
                // Simple first-level relation
                relationsObject[relation] = true;
            }
        }

        return relationsObject;
    }

    async findById(id: number | string): Promise<T | null> {
        const results = await this.db.select()
            .from(this.table)
            .where(eq(this.table.id, id))
            .limit(1);

        return results.length > 0 ? results[0] : null;
    }

    async findByCondition(condition: Record<string, any>): Promise<T[]> {
        const filters = Object.entries(condition).map(([key, value]) =>
            eq(this.table[key], value)
        );

        return this.db.select()
            .from(this.table)
            .where(and(...filters));
    }

    async create(data: any): Promise<T> {
        const results = await this.db.insert(this.table)
            .values(data)
            .returning();

        return results[0];
    }

    async createMany(data: any[]): Promise<T[]> {
        const results = await this.db.insert(this.table)
            .values(data)
            .returning();

        return results;
    }

    async update(id: number | string, data: Partial<T>): Promise<T | null> {
        const results = await this.db.update(this.table)
            .set(data)
            .where(eq(this.table.id, id))
            .returning();

        return results.length > 0 ? results[0] : null;
    }

    async delete(id: number | string, condition?: Record<string, any>): Promise<boolean> {
        const results = await this.db.delete(this.table)
            .where(and(eq(this.table.id, id), condition ? and(...Object.entries(condition).map(([key, value]) => eq(this.table[key], value))) : undefined))
            .returning();

        return results.length > 0;
    }

    async transaction<R>(callback: (tx: any) => Promise<R>): Promise<R> {
        return this.db.transaction(async (tx: any) => {
            return callback(tx);
        });
    }

    async executeRaw(query: string, params?: any[]): Promise<any[]> {
        // TODO: Work on parameters
        // If no params, just execute the raw query
        return this.db.execute(sql.raw(query));
    }

    async query(queryString: string, params?: any[]): Promise<any[]> {
        // Execute SQL queries with parameter substitution
        // This is a simple implementation for advisory locks and basic queries
        if (params && params.length > 0) {
            // Simple parameter substitution for basic queries like advisory locks
            let substitutedQuery = queryString;
            params.forEach((param, index) => {
                substitutedQuery = substitutedQuery.replace(`$${index + 1}`, String(param));
            });
            return this.db.execute(sql.raw(substitutedQuery));
        } else {
            return this.db.execute(sql.raw(queryString));
        }
    }
}