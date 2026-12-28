# FutureTracker MCP server

The server lets an agent read and update a FutureTracker workspace through the existing REST API. It does not search job boards or submit applications; an agent can use other integrations for those steps and record the outcomes here.

## Local setup

1. Apply the PAT migration and deploy the matching backend before connecting an agent. With a Clerk session, call `POST /api/v1/api-keys` with a name and optional `expiresInDays`, and save the returned token in your secret store.
2. Use Node.js 22.12 or newer. Inside `mcp-server/`, run `npm ci` and `npm run build`.
3. Register the server with your MCP client using the stdio command `node` and the absolute path to `mcp-server/dist/index.js` as its argument. Set `FUTURESTACK_API_KEY` in the server process environment and, for a deployed API, set `FUTURESTACK_API_URL` to its HTTPS base ending in `/api/v1`. The default API base is `http://localhost:3001/api/v1`.

This command/argument pair works with stdio MCP clients such as Claude Code, Codex CLI, Cursor, Windsurf, and Claude Desktop. For example, in a shell that already has the two environment variables set:

```sh
claude mcp add futuretracker -- node /absolute/path/to/mcp-server/dist/index.js
codex mcp add futuretracker -- node /absolute/path/to/mcp-server/dist/index.js
```

For clients that launch a separate desktop process, configure the environment through the client's local MCP settings or use a local wrapper backed by your secret store. Don't commit a client configuration containing a token.

## Streamable HTTP

Run `npm run start:http` after building (or set `MCP_TRANSPORT=http`). Connect to `http://127.0.0.1:3002/mcp`; `MCP_PORT` overrides the port and `GET /health` checks the MCP process, not backend readiness. Send `Authorization: Bearer <PAT>` or `X-API-Key: <PAT>` on every request. Missing credentials return 401; `FUTURESTACK_API_KEY` in the server environment is for stdio only. This is a loopback-only, stateless HTTP transport for non-browser clients, not a hosted OAuth endpoint. Don't expose it through a public proxy.

## Capabilities and limitations

- Track opportunities and interview rounds; manage hackathon collaboration, interview prep, learning progress, document metadata and assignments, notifications, sharing, and AI settings. The API has no standalone team deletion or member/individual interview-prep item read endpoints; team and prep reads include their child records. Binary file uploads still use the app.
- Resources provide identity, the first page of opportunities, analytics, and a 30-day upcoming interview range. Use the opportunity list tool and its cursor for subsequent pages.
- The prompts help record an application, prepare for an interview, or review a week of career activity.
- PATs inherit their owner's access. They cannot manage other PATs. Confirm sharing before creating a link, and enter AI provider credentials in the dashboard rather than chat. Rotate by replacing the token in the MCP client and then revoking the old token; restart a stdio client after changing its environment.

## Working with an agent

- Start with `get_workspace_snapshot` for identity, compact analytics, the next 14 days of pending interviews, and five recent opportunities.
- Use `find_opportunities` with `query` and optional `status` and `category` to search title, description, link, and notes across pages.
- Use `track_application` to record an application, not submit it. With `updateIfExists: true`, it only updates a normalized URL match or an explicit `opportunityId`. Same-title postings with distinct URLs are separate applications. For a title-only match, verify the candidate and supply its ID to update it. Concurrent calls can still race.
- Tools publish MCP annotations so clients can distinguish reads, writes, and destructive actions. For any `delete_*` tool, `revoke_share_link`, or `unassign_document`, review the target and get approval before retrying with `confirm: true`. Otherwise the tool returns `confirmation_required` without calling the API.
- Set `FUTURESTACK_READ_ONLY=true` in the MCP server environment for a review-only session. Reads work normally; writes return `read_only_mode` without calling the API. This does not limit the underlying PAT outside MCP.

The TypeScript SDK v2 serves the 2026-07-28 MCP revision over both transports, with compatibility for older handshake-based clients. Run `npm run typecheck`, then `npm run build && npm test`.
