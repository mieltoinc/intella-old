import { DatabaseService } from '../integrations/drizzle/drizzle.orm';
import { Segment, NewSegment, segments } from '../db/schema';

export class SegmentsService extends DatabaseService<Segment> {
    constructor() {
        super(segments);
    }

    /**
     * Create a new segment
     */
    async create(segment: NewSegment): Promise<Segment> {
        return await super.create(segment);
    }

    /**
     * Create multiple segments in a single transaction
     */
    async createMany(segmentsToCreate: NewSegment[]): Promise<Segment[]> {
        return await super.createMany(segmentsToCreate);
    }

    /**
     * Find segments by session ID
     */
    async findBySessionId(sessionId: string): Promise<Segment[]> {
        return await this.find({
            where: {
                sessionId: { $eq: sessionId }
            }
        });
    }

    /**
     * Find segments by session ID with ordering
     */
    async findBySessionIdOrdered(sessionId: string,  orderBy: 'asc' | 'desc' = 'asc'): Promise<Segment[]> {
        console.log('findBySessionIdOrdered', sessionId, orderBy);
        return await this.find({
            where: {
                sessionId: { $eq: sessionId }
            },
            orderBy: {
                column: 'createdAt',
                direction: orderBy
            }
        });
    }
}

