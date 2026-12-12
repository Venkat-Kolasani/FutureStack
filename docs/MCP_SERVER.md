# FutureTracker MCP: platform map, architecture, and rollout

FutureTracker MCP gives coding agents access to the same career workspace as the website. It is a TypeScript adapter over the Express REST API, not another database client. The current release uses personal access tokens (PATs) and runs locally; hosted OAuth is a separate rollout.

## Platform capability map

All paths below are relative to `/api/v1`. The 13 domain rows contain **74 tools**; the identity tool and three composite helpers bring the total to **78**. Each tool has a Zod input schema and returns JSON as MCP text content. API failures are marked `isError` and include the HTTP status and backend response, including field-level validation details when available.

| API surface | REST coverage | MCP tools |
| --- | --- | --- |
| Opportunities — `/opportunities` | List with cursor, get, create, update (PATCH; PUT is an alias), delete | `list_opportunities`, `get_opportunity`, `create_opportunity`, `update_opportunity`, `delete_opportunity` |
| Opportunity rounds — `/opportunities/:opportunityId/rounds` | List, create, update, delete internship rounds | `list_rounds`, `create_round`, `update_round`, `delete_round` |
| Upcoming rounds — `/opportunities/rounds/upcoming` | List scheduled pending internship rounds in a date range | `list_upcoming_rounds` |
| Hackathons — `/hackathons` | Team get/create/update; member create/update/delete; idea CRUD and vote/unvote; task and checklist CRUD; create/accept invites. Team read includes members; no team DELETE endpoint. Voting uses PUT; the POST alias is not a separate tool. | `get_hackathon_team`, `create_hackathon_team`, `update_hackathon_team`, `create_hackathon_member`, `update_hackathon_member`, `delete_hackathon_member`, `list_hackathon_ideas`, `create_hackathon_idea`, `update_hackathon_idea`, `delete_hackathon_idea`, `vote_hackathon_idea`, `unvote_hackathon_idea`, `list_hackathon_tasks`, `create_hackathon_task`, `update_hackathon_task`, `delete_hackathon_task`, `list_hackathon_checklist`, `create_hackathon_checklist_item`, `update_hackathon_checklist_item`, `delete_hackathon_checklist_item`, `create_hackathon_invite`, `accept_hackathon_invite` |
| Interview prep — `/interview-prep/:opportunityId` | Workspace get/upsert; questions, topics, and behavioral stories create/update/delete. Workspace read returns child records; no standalone child reads or parent DELETE. | `get_interview_prep`, `upsert_interview_prep`, `create_interview_question`, `update_interview_question`, `delete_interview_question`, `create_interview_topic`, `update_interview_topic`, `delete_interview_topic`, `create_behavioral_story`, `update_behavioral_story`, `delete_behavioral_story` |
| Progress — `/progress` | Learning track and log CRUD, log lists by date/track, and heatmap | `list_progress_tracks`, `create_progress_track`, `update_progress_track`, `delete_progress_track`, `get_progress_heatmap`, `get_progress_logs_by_date`, `get_progress_logs_by_track`, `create_progress_log`, `update_progress_log`, `delete_progress_log` |
| Documents — `/documents` | Metadata and external URLs; list/get/by opportunity, create, update, delete, assign/unassign. Binary multipart upload stays in the app/API. | `list_documents`, `get_document`, `list_documents_by_opportunity`, `create_document`, `update_document`, `delete_document`, `assign_document`, `unassign_document` |
| AI resume checker — `/documents/:id/ai-check` | Read latest result or run analysis on an eligible owned resume; backend feature and quota restrictions apply | `get_ai_resume_check`, `run_ai_resume_check` |
| Analytics — `/analytics` | Read workspace analytics | `get_analytics` |
| Share links — `/share-links` | List, create, revoke snapshot links. Public viewing/passcode verification is not a tool. | `list_share_links`, `create_share_link`, `revoke_share_link` |
| Notifications — `/notifications` | List and mark read | `list_notifications`, `mark_notification_read` |
| Notification preferences — `/notification-preferences` | Get or update deadline-email preference | `get_notification_preferences`, `update_notification_preferences` |
| AI settings — `/ai-settings` | Get, update, or delete provider settings. Enter provider secrets in the dashboard rather than agent chat. | `get_ai_settings`, `update_ai_settings`, `delete_ai_settings` |
| Identity (supporting route) — `/me` | Read the current connection's identity | `get_me` |

| Agent helper | When to use it |
| --- | --- |
| `get_workspace_snapshot` | Start a session with identity, compact analytics, pending interviews through the next 14 days (UTC), and the five newest opportunities, fetched in parallel. |
| `find_opportunities` | Search title, description, link, and notes case-insensitively across pages. Pass `query`, optional `status` or `category`, and optionally `limit` (default 25). |
| `track_application` | Record an application with the same fields as `create_opportunity`. A normalized posting URL match returns the existing record; set `updateIfExists: true` to update it. Same-title postings with distinct URLs create separate records. If a URL is missing, a title match alone never updates a record; verify the candidate and retry with its `opportunityId` and `updateIfExists: true`. |

Search and duplicate detection use ordinary paginated reads and count against the backend rate limit. Duplicate detection is best effort, not an atomic database constraint: concurrent calls can still create duplicates.

| MCP resource | Contents |
| --- | --- |
| `futuretracker://me` | Authenticated identity |
| `futuretracker://opportunities` | First page; use the list tool and `nextCursor` to continue |
| `futuretracker://analytics` | Current workspace statistics |
| `futuretracker://upcoming-rounds` | Scheduled pending interviews from today through 30 days ahead, UTC |

| MCP prompt | Purpose |
| --- | --- |
| `track_job_application` | Record an already-submitted application; check for duplicates first |
| `prepare_for_interview` | Turn an opportunity and its interview prep into a study plan |
| `weekly_career_review` | Review applications, interviews, and learning activity without making changes |

**Out of scope:** binary uploads through MCP, job-board search, application submission, and account/admin or PAT management tools. External search and submission require independently authorized integrations. The MCP server does not run a scheduler or browser automation.

### Tool hints and guardrails

- Every tool publishes official MCP annotations describing whether it reads or writes, whether it is destructive, and, where specified, whether repeating it has the same effect. Clients can use these hints for approvals and planning; the hints do not authorize actions.
- All `delete_*` tools, `revoke_share_link`, and `unassign_document` require `confirm: true`. Without it, they return a `confirmation_required` error with the action and target and make no API request. Review the target and get the user's approval before retrying; the flag itself does not verify approval.
- Set `FUTURESTACK_READ_ONLY=true` in the server environment for review-only sessions. It allows reads but returns a `read_only_mode` error before any mutating tool can call the API, even with confirmation. This setting applies to both transports and does not change the PAT's permissions outside MCP. Mutation tools stay available by default.

## Making MCP viable and maintaining connections

```text
Coding agent -> stdio or Streamable HTTP -> FutureTracker MCP
             -> HTTPS /api/v1 with PAT -> Express auth, validation, ownership -> Supabase
                                                                           -> Realtime event -> Kanban API refetch
```

### Durable authentication

[Clerk browser session JWTs](https://clerk.com/articles/authentication-trends-in-2026-passkeys-ai-agents-and-edge-4) typically expire in about 60 seconds. The browser obtains replacements through Clerk; pasting one JWT into a coding agent does not give that agent the browser's refresh machinery. A FutureTracker `ft_live_` PAT identifies the user across requests without needing an active browser session. It remains valid until its optional expiry or revocation.

Apply [the PAT migration](../supabase/migrations/20261212160000_user_api_keys.sql) and deploy the matching API before onboarding agents. With a verified Clerk session:

| Management endpoint | Purpose |
| --- | --- |
| `POST /api/v1/api-keys` | Send `{"name":"Codex","expiresInDays":30}`; optional expiry. Save the returned `apiKey` immediately; it is shown only here. |
| `GET /api/v1/api-keys` | List metadata (display prefix, expiry, revocation, last use); no raw token or hash. |
| `DELETE /api/v1/api-keys/:id` | Revoke an owned key. Active requests may already be in flight; subsequent authentication fails. |

`user_api_keys` stores a SHA-256 hash of the 32-byte random token, not the raw credential. The Express backend checks the token format before querying the database, rejects missing, expired or revoked keys, and updates usage asynchronously. RLS is enabled and browser roles have no table access. PATs inherit the owner's workspace permissions; `all` is not fine-grained scope enforcement. PAT management and dead-job administration require a Clerk session.

### Transports

| Transport | Use now | Connection behavior |
| --- | --- | --- |
| **stdio** | Default for local coding agents; zero ports to manage | The agent starts `node /absolute/path/to/mcp-server/dist/index.js`. The process gets the PAT from its environment and uses stdout only for MCP protocol messages. Restart it after replacing the PAT. |
| **Streamable HTTP** | Local integration testing and clients that prefer an HTTP URL. This is also the transport for a future hosted service, not a public deployment of this listener. | `npm run start:http` (or `MCP_TRANSPORT=http`) binds to `127.0.0.1`; `MCP_PORT` defaults to 3002. Send `Authorization: Bearer <PAT>` or `X-API-Key: <PAT>` on each request to `/mcp`. Requests are stateless, with a separate backend client per request. Bearer takes precedence; missing credentials return 401, even if the server environment has a PAT. `GET /health` is liveness only. |

The local HTTP listener rejects browser origins. Do not put it behind a public proxy. The MCP process never needs Clerk signing material or Supabase service-role credentials.

Both transports use the official TypeScript SDK v2 to serve the [2026-07-28 MCP revision](https://modelcontextprotocol.io/specification/2026-07-28) and retain compatibility with clients that use the older initialization handshake. Local PATs authenticate requests to the FutureTracker API; this is not a hosted MCP OAuth deployment.

### Reliability and hosted rollout

- **Rotation and revocation:** Use one named key per agent and prefer an expiry. Create the replacement, update the agent's secret, verify with `get_me`, then revoke the old key. If compromised, revoke immediately. Treat 401 as a configuration or key-lifecycle issue rather than retrying repeatedly.
- **Rate limits:** The API allows **60 PAT authentication attempts per minute per IP** before database lookup. Standard authenticated routes allow **100 reads / 20 writes per minute per user**; separate PATs for the same account share those budgets on an API instance. Some routes have different or additional limits (for example, AI runs). On 429 honor `Retry-After`, limit concurrency, and use bounded backoff for transient read failures. After an ambiguous write failure, reread state before retrying to avoid duplicate records.
- **Browser sync:** MCP writes via Express. When Supabase Realtime is configured and its opportunities subscription can receive changes, the [Kanban board](../src/views/StatusBoard.jsx) uses those events to refetch through the authenticated API. The board does not write through its subscription; this is not a sync guarantee for every domain or for browsers without a working Realtime subscription.
- **Roadmap for one-click hosted multi-user MCP:** Deploy an HTTPS MCP resource server with no shared PAT fallback and implement [MCP authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization). Use OAuth 2.1 authorization code with PKCE, protected-resource and authorization-server metadata, consent and user-to-tenant mapping. Validate issuer, audience and scopes per request; keep refresh and revocation with the authorization server. Start with pre-registered clients or Client ID Metadata Documents where supported; add Dynamic Client Registration (DCR) for compatible clients that require it, with registration abuse controls. Add scoped tool grants, per-user quotas, audit events, and a cross-tenant isolation test before opening hosted access. PAT rotation is the current connection maintenance strategy, not OAuth refresh.

## Connecting coding agents

Build first: `cd mcp-server && npm ci && npm run build` using Node 22.12+ for the development toolchain. Replace the absolute paths below with your local Node executable and checkout. Set `FUTURESTACK_API_KEY` in the environment of the process launching your client, using a secret store or local launcher. For stdio, set `FUTURESTACK_API_URL` to the deployed HTTPS API base ending in `/api/v1` if needed; the examples use the local API on port 3001.

For the HTTP examples, start `npm run start:http` in the MCP package. Set the API URL in the **server** environment. HTTP authentication is per request; the server does not use a fallback PAT. Use only one entry for your chosen mode; merge it into your existing config. Run `get_me` after connecting to verify the intended account.

### Claude Code

In [Claude Code's `.mcp.json`](https://code.claude.com/docs/en/mcp), use either entry (showing both for comparison). Claude Code expands `${VAR}` in the config.

```json
{
  "mcpServers": {
    "futuretracker-stdio": {
      "type": "stdio",
      "command": "/absolute/path/to/node",
      "args": ["/absolute/path/to/mcp-server/dist/index.js"],
      "env": {
        "FUTURESTACK_API_KEY": "${FUTURESTACK_API_KEY}",
        "FUTURESTACK_API_URL": "http://localhost:3001/api/v1"
      }
    },
    "futuretracker-http": {
      "type": "http",
      "url": "http://127.0.0.1:3002/mcp",
      "headers": { "Authorization": "Bearer ${FUTURESTACK_API_KEY}" }
    }
  }
}
```

### OpenAI Codex CLI

Add to [`~/.codex/config.toml`](https://developers.openai.com/codex/mcp):

```toml
[mcp_servers.futuretracker_stdio]
command = "/absolute/path/to/node"
args = ["/absolute/path/to/mcp-server/dist/index.js"]
env_vars = ["FUTURESTACK_API_KEY"]
env = { FUTURESTACK_API_URL = "http://localhost:3001/api/v1" }

[mcp_servers.futuretracker_http]
url = "http://127.0.0.1:3002/mcp"
bearer_token_env_var = "FUTURESTACK_API_KEY"
```

### Cursor

Add to [`~/.cursor/mcp.json`](https://cursor.com/docs/context/mcp) (or `.cursor/mcp.json` in the project):

```json
{
  "mcpServers": {
    "futuretracker-stdio": {
      "command": "/absolute/path/to/node",
      "args": ["/absolute/path/to/mcp-server/dist/index.js"],
      "env": {
        "FUTURESTACK_API_KEY": "${env:FUTURESTACK_API_KEY}",
        "FUTURESTACK_API_URL": "http://localhost:3001/api/v1"
      }
    },
    "futuretracker-http": {
      "url": "http://127.0.0.1:3002/mcp",
      "headers": { "Authorization": "Bearer ${env:FUTURESTACK_API_KEY}" }
    }
  }
}
```

### Claude Desktop

In Claude Desktop, open **Settings → Developer → Edit Config** to edit `claude_desktop_config.json`. Stdio can run directly. For HTTP use a local [`mcp-remote` bridge](https://github.com/geelen/mcp-remote): Claude Desktop speaks stdio to the bridge, which speaks Streamable HTTP to the listener. Install a reviewed version locally and replace the bridge path with its absolute executable path. Create the referenced private header file **outside the repository**, readable only by you (for example, permissions `0600` on Unix), containing a single line `X-API-Key: <your PAT>`. The header is not passed in process arguments.

```json
{
  "mcpServers": {
    "futuretracker-stdio": {
      "command": "/absolute/path/to/node",
      "args": ["/absolute/path/to/mcp-server/dist/index.js"],
      "env": {
        "FUTURESTACK_API_KEY": "REPLACE_WITH_PAT_IN_YOUR_PRIVATE_LOCAL_CONFIG",
        "FUTURESTACK_API_URL": "http://localhost:3001/api/v1"
      }
    },
    "futuretracker-http": {
      "command": "/absolute/path/to/mcp-remote",
      "args": [
        "http://127.0.0.1:3002/mcp",
        "--transport", "http-only",
        "--allow-http",
        "--header-file", "/absolute/private/path/futuretracker.headers"
      ]
    }
  }
}
```

For Desktop stdio, a secret-store wrapper is preferable to storing the PAT in the local config; never commit either credential file. Fully quit and reopen Desktop after changing the config. Claude's [cloud-brokered custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) cannot reach this loopback listener.

### Windsurf

Use [Cascade's MCP config](https://docs.devin.ai/windsurf/plugins/cascade/mcp) opened by **Open MCP config file** for your installation (stable Windsurf editor discovery uses `~/.codeium/windsurf/mcp_config.json`).

```json
{
  "mcpServers": {
    "futuretracker-stdio": {
      "command": "/absolute/path/to/node",
      "args": ["/absolute/path/to/mcp-server/dist/index.js"],
      "env": {
        "FUTURESTACK_API_KEY": "${env:FUTURESTACK_API_KEY}",
        "FUTURESTACK_API_URL": "http://localhost:3001/api/v1"
      }
    },
    "futuretracker-http": {
      "serverUrl": "http://127.0.0.1:3002/mcp",
      "headers": { "X-API-Key": "${env:FUTURESTACK_API_KEY}" }
    }
  }
}
```

## Doors this opens: agentic workflows

1. **Autonomous job search, application, and tracking.** An agent uses a separately authorized job-board integration to find postings and applies only under the user's approved criteria and the site's rules. Before submitting or creating a record, page through `list_opportunities` and match the canonical posting URL, company, and role to avoid duplicates. After confirming submission, call `create_opportunity` with the posting URL, applied date, and status. Tailor a resume outside MCP; upload it in the app or use `create_document` for a supported external URL, then link it with `assign_document`. On confirmed interview updates, use `create_round` or `update_round`. Always distinguish drafts or failures from completed submissions.
2. **Interview prep copilot.** Read `futuretracker://upcoming-rounds` or call `list_upcoming_rounds`, then pull the opportunity and existing company research with `get_opportunity` and `get_interview_prep`. Draft likely questions, study topics, and STAR stories based on the user's actual experience. With approval, save the research using `upsert_interview_prep` and add questions, topics, and behavioral stories with their create tools.
3. **Daily progress auto-logger.** A coding agent summarizes agreed commits, practice, and learning from the local workspace. It picks a track with `list_progress_tracks`, checks `get_progress_logs_by_date` to avoid duplicates, and creates or updates the day's log. Review the heatmap over time; do not include credentials, proprietary source, or unrelated personal data in logs.
4. **Hackathon workspace from the IDE.** Read `get_hackathon_team` and the idea/task/checklist lists before a standup. Capture new ideas, vote or unvote as the authenticated user, update tasks as PRs land, and tick checklist items with team agreement. Invite new collaborators only after checking access and expiry; backend membership rules still apply.
5. **Weekly career review and sharing.** Use `weekly_career_review` with analytics, paginated opportunities, upcoming rounds, and the progress heatmap. Turn the results into a short review and next-week plan. If the user wants to share, confirm the exact opportunity IDs and fields, use `create_share_link` with a short expiry and optional passcode, and use `revoke_share_link` when it is no longer needed.
