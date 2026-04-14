import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';

// ── Types ─────────────────────────────────────────────────────────────────────

type FeedbackPayload = {
    feedbackId: string;
    rating: number;
    comment: string | null;
    type: 'bug' | 'praise' | 'suggestion' | 'general';
    version: string;
    os: string;
    arch: string;
    nodeVersion: string;
    sessionCount: number | null;
    factCount: number | null;
    instanceId: string;
    milestoneContext: string | null;
    submittedAt: string;
};

// ── Supabase client ───────────────────────────────────────────────────────────

function getSupabase() {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_KEY;
    if (!url || !key) {
        throw new Error('SUPABASE_URL and SUPABASE_SERVICE_KEY must be set');
    }
    return createClient(url, key, {
        auth: { persistSession: false },
    });
}

// ── Validation ────────────────────────────────────────────────────────────────

const VALID_TYPES = new Set(['bug', 'praise', 'suggestion', 'general']);

function validate(body: unknown): FeedbackPayload {
    if (!body || typeof body !== 'object') {
        throw new ValidationError('Body must be a JSON object');
    }
    const b = body as Record<string, unknown>;

    if (typeof b.feedbackId !== 'string' || b.feedbackId.length < 8) {
        throw new ValidationError('feedbackId must be a non-empty string');
    }
    if (typeof b.rating !== 'number' || b.rating < 1 || b.rating > 5) {
        throw new ValidationError('rating must be a number between 1 and 5');
    }
    if (b.comment !== null && typeof b.comment !== 'string') {
        throw new ValidationError('comment must be a string or null');
    }
    if (typeof b.type !== 'string' || !VALID_TYPES.has(b.type)) {
        throw new ValidationError('type must be bug|praise|suggestion|general');
    }
    if (typeof b.instanceId !== 'string' || b.instanceId.length < 8) {
        throw new ValidationError('instanceId must be a non-empty string');
    }
    if (typeof b.submittedAt !== 'string') {
        throw new ValidationError('submittedAt must be an ISO timestamp string');
    }

    return {
        feedbackId: b.feedbackId as string,
        rating: b.rating as number,
        comment: (b.comment ?? null) as string | null,
        type: b.type as FeedbackPayload['type'],
        version: typeof b.version === 'string' ? b.version : 'unknown',
        os: typeof b.os === 'string' ? b.os : 'unknown',
        arch: typeof b.arch === 'string' ? b.arch : 'unknown',
        nodeVersion: typeof b.nodeVersion === 'string' ? b.nodeVersion : 'unknown',
        sessionCount: typeof b.sessionCount === 'number' ? b.sessionCount : null,
        factCount: typeof b.factCount === 'number' ? b.factCount : null,
        instanceId: b.instanceId as string,
        milestoneContext: typeof b.milestoneContext === 'string' ? b.milestoneContext : null,
        submittedAt: b.submittedAt as string,
    };
}

class ValidationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'ValidationError';
    }
}

// ── Handler ───────────────────────────────────────────────────────────────────

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
    // CORS preflight
    if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
    }

    if (req.method !== 'POST') {
        res.status(405).json({ ok: false, error: 'Method not allowed' });
        return;
    }

    let payload: FeedbackPayload;
    try {
        payload = validate(req.body);
    } catch (err) {
        const msg = err instanceof ValidationError ? err.message : 'Invalid request body';
        res.status(400).json({ ok: false, error: msg });
        return;
    }

    try {
        const supabase = getSupabase();
        const { error } = await supabase.from('feedback').insert({
            feedback_id: payload.feedbackId,
            rating: payload.rating,
            comment: payload.comment,
            type: payload.type,
            version: payload.version,
            os: payload.os,
            arch: payload.arch,
            node_version: payload.nodeVersion,
            session_count: payload.sessionCount,
            fact_count: payload.factCount,
            instance_id: payload.instanceId,
            milestone_context: payload.milestoneContext,
            submitted_at: payload.submittedAt,
        });

        if (error) {
            // Log server-side, return generic error to client
            console.error('Supabase insert error:', error);
            res.status(500).json({ ok: false, error: 'Failed to save feedback' });
            return;
        }

        res.status(200).json({ ok: true });
    } catch (err) {
        console.error('Handler error:', err);
        res.status(500).json({ ok: false, error: 'Internal server error' });
    }
}
