import { DatabaseService } from '../integrations/drizzle/drizzle.orm';
import { Sandbox, NewSandbox, sandboxes } from '../db/schema';

export class SandboxesService extends DatabaseService<Sandbox> {
    constructor() {
        super(sandboxes);
    }

    /**
     * Create a new sandbox
     */
    async create(sandbox: NewSandbox): Promise<Sandbox> {
        return await super.create(sandbox);
    }

    /**
     * Find existing sandbox for a session
     * Each session should only have ONE sandbox
     */
    async findBySessionId(sessionId: string): Promise<Sandbox | null> {
        const results = await this.find({
            where: {
                sessionId: { $eq: sessionId }
            },
            limit: 1
        });
        return results.length > 0 ? results[0] : null;
    }

    /**
     * Get existing sandbox or create new one for a session
     * Ensures only one sandbox per session
     */
    async getOrCreateForSession(sandboxData: NewSandbox): Promise<Sandbox> {
        // Check if sandbox already exists for this session
        const existing = await this.findBySessionId(sandboxData.sessionId);
        
        if (existing) {
            // Update lastActivityAt if needed
            if (sandboxData.lastActivityAt) {
                return await this.update(existing.id, {
                    lastActivityAt: sandboxData.lastActivityAt,
                    status: sandboxData.status || existing.status,
                }) || existing;
            }
            return existing;
        }

        // Create new sandbox if none exists
        return await this.create(sandboxData);
    }

    /**
     * Update sandbox status
     */
    async updateStatus(sandboxId: string, status: string): Promise<Sandbox | null> {
        return await this.update(sandboxId, { status });
    }

    /**
     * Update last activity timestamp
     */
    async updateLastActivity(sandboxId: string, lastActivityAt: Date): Promise<Sandbox | null> {
        return await this.update(sandboxId, { lastActivityAt });
    }
}

