import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { GetPromptResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { id } from './tools/shared.js';

function userMessage(text: string): GetPromptResult {
    return { messages: [{ role: 'user', content: { type: 'text', text } }] };
}

export function registerPrompts(server: McpServer) {
    server.registerPrompt('track_job_application', {
        description: 'Record an application you have already submitted.',
        argsSchema: { title: z.string().min(1).max(200).describe('Company and role') },
    }, ({ title }) => userMessage(
        `Help me record my application for ${JSON.stringify(title)}. Check my existing opportunities to avoid duplicates. Ask for missing details instead of guessing, then use create_opportunity or update_opportunity as appropriate. Do not submit a new application.`,
    ));

    server.registerPrompt('prepare_for_interview', {
        description: 'Build an interview study plan from a tracked internship and its preparation notes.',
        argsSchema: { opportunityId: id },
    }, ({ opportunityId }) => userMessage(
        `Help me prepare for the interview for opportunity ${opportunityId}. Read the opportunity, interview rounds, and existing interview prep. Suggest practice questions, technical topics, and STAR stories tailored to the next round. Ask before saving new prep notes.`,
    ));

    server.registerPrompt('weekly_career_review', {
        description: 'Summarize recent applications, upcoming interviews, and learning activity.',
    }, () => userMessage(
        'Review my past week using workspace analytics, tracked opportunities, upcoming interview rounds, and learning activity. Separate completed actions from next steps, call out deadlines, and do not modify my records.',
    ));
}
