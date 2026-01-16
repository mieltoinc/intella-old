import { DatabaseService } from '../integrations/drizzle/drizzle.orm';
import { Session, NewSession, sessions } from '../db/schema';

export class SessionsService extends DatabaseService<Session> {
    constructor() {
        super(sessions);
    }

    /**
     * Create a new session
     * Uses parent class create method which handles insert and returning
     */
    async create(session: NewSession): Promise<Session> {
        return await super.create(session);
    }

    /**
     * Generate a title from the first user message content
     */
    generateTitle(firstMessageText: string): string {
        // Extract first 100 characters or first sentence
        const maxLength = 100;
        let title = firstMessageText.trim();
        
        // Try to get first sentence
        const firstSentenceMatch = title.match(/^[^.!?]+[.!?]/);
        if (firstSentenceMatch) {
            title = firstSentenceMatch[0].trim();
        }
        
        // Truncate if too long
        if (title.length > maxLength) {
            title = title.substring(0, maxLength).trim() + '...';
        }
        
        // Fallback if empty
        if (!title) {
            title = 'New Session';
        }
        
        return title;
    }

    /**
     * Generate a URL-friendly slug from a title
     * @param title - The title to generate slug from
     * @param sessionId - Optional session ID to append last 6 characters
     */
    generateSlug(title: string, sessionId?: string): string {
        // Import slugify dynamically if needed, or use a simple implementation
        // For now, using a simple slug generation
        let slug = title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-') // Replace non-alphanumeric with hyphens
            .replace(/^-+|-+$/g, '') // Remove leading/trailing hyphens
            .substring(0, 100) || 'session';

        // Append last 6 characters of session ID if provided
        if (sessionId) {
            const sessionIdSuffix = sessionId.slice(-6);
            slug = `${slug}-${sessionIdSuffix}`;
        }

        return slug;
    }

    /**
     * Update session with automatic slug regeneration when title changes
     */
    async update(id: string, data: Partial<Session>): Promise<Session | null> {
        // If title is being updated, regenerate slug
        if (data.title !== undefined) {
            const session = await this.findOne({ where: { id: { $eq: id } } });
            if (session) {
                // Generate new slug from title with session ID suffix
                data.slug = this.generateSlug(data.title, id);
            }
        }

        // Call parent update method
        return await super.update(id, data);
    }
}