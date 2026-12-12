import { z } from 'zod';
import { empty, id, isoDate, note, optionalUrl, patch, route, title, type ToolContext } from './shared.js';

const key = z.object({ id });
const fields = z.object({
    name: title, type: z.enum(['resume', 'cover_letter', 'portfolio', 'other']),
    file_url: optionalUrl(1000), version: z.string().trim().min(1).max(50).optional(),
    notes: note(2000), is_external: z.boolean().optional(),
});
const updates = fields.extend({
    ats_score: z.number().int().min(0).max(100).optional(),
    ats_analyzed_at: isoDate.optional(),
    ats_analysis: z.union([z.record(z.string(), z.json()), z.string().trim().min(1).max(10000)]).optional(),
});
const path = ({ id }: { id: string }) => `/documents/${id}`;
const checkPath = (input: z.infer<typeof key>) => `${path(input)}/ai-check`;

export function registerDocuments(ctx: ToolContext) {
    route(ctx, 'list_documents', 'List documents in the vault.', empty, 'GET', '/documents');
    route(ctx, 'get_document', 'Get a document’s metadata and access URL.', key, 'GET', path);
    route(ctx, 'list_documents_by_opportunity', 'List documents assigned to an opportunity.',
        z.object({ opportunityId: id }), 'GET', ({ opportunityId }) => `/documents/by-opportunity/${opportunityId}`);
    route(ctx, 'create_document', 'Add a document record, optionally with an external file URL; does not upload a file.',
        fields, 'POST', '/documents', (body) => ({ body }));
    route(ctx, 'update_document', 'Update document metadata or ATS analysis.',
        key.extend({ changes: patch(updates) }), 'PATCH', path, ({ changes }) => ({ body: changes }));
    route(ctx, 'delete_document', 'Delete a document from the vault.', key, 'DELETE', path);
    route(ctx, 'assign_document', 'Link a document to an opportunity.',
        key.extend({ opportunity_id: id }), 'POST', (input) => `${path(input)}/assign`, ({ opportunity_id }) => ({ body: { opportunity_id } }));
    route(ctx, 'unassign_document', 'Remove the link between a document and an opportunity.',
        key.extend({ opportunityId: id }), 'DELETE', (input) => `${path(input)}/unassign/${input.opportunityId}`, undefined, { destructive: true });
    route(ctx, 'get_ai_resume_check', 'Get the most recent AI analysis of an owned resume.', key, 'GET', checkPath);
    route(ctx, 'run_ai_resume_check', 'Run an AI check on an owned resume. This can use your AI provider quota.',
        key, 'POST', checkPath, undefined, { openWorld: true });
}
