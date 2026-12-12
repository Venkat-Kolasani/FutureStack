# FutureTracker MCP server

The server lets an agent read and update a FutureTracker workspace through the existing REST API. It does not search job boards or submit applications; an agent can use other integrations for those steps and record the outcomes here.

## Local setup

1. Apply the PAT migration and deploy the matching backend before connecting an agent. With a Clerk session, call `POST /api/v1/api-keys` with a name and optional `expiresInDays`, and save the returned token in your secret store.
2. Use Node.js 22 or newer. Inside `mcp-server/`, run `npm ci` and `npm run build`.
3. Register the server with your MCP client using the stdio command `node` and the absolute path to `mcp-server/dist/index.js` as its argument. Set `FUTURESTACK_API_KEY` in the server process environment and, for a deployed API, set `FUTURESTACK_API_URL` to its HTTPS base ending in `/api/v1`. The default API base is `http://localhost:3001/api/v1`.

This command/argument pair works with stdio MCP clients such as Claude Code, Codex CLI, Cursor, Windsurf, and Claude Desktop. For example, in a shell that already has the two environment variables set:

```sh
claude mcp add futuretracker -- node /absolute/path/to/mcp-server/dist/index.js
codex mcp add futuretracker -- node /absolute/path/to/mcp-server/dist/index.js
```

For clients that launch a separate desktop process, configure the environment through the client's local MCP settings or use a local wrapper backed by your secret store. Don't commit a client configuration containing a token.

## Streamable HTTP

Run `npm run start:http` after building (or set `MCP_TRANSPORT=http`). Connect to `http://127.0.0.1:3002/mcp`; `MCP_PORT` overrides the port and `GET /health` checks the MCP process, not backend readiness. Send `Authorization: Bearer <PAT>` or `X-API-Key: <PAT>` on every request. Without a header the server uses `FUTURESTACK_API_KEY`, if set. This is a loopback-only, stateless HTTP transport for non-browser clients, not a hosted OAuth endpoint. Don't expose it through a public proxy or use a fallback key on a machine shared with untrusted clients.

## Capabilities and limitations

- Track opportunities and interview rounds; manage hackathon collaboration, interview prep, learning progress, document metadata and assignments, notifications, sharing, and AI settings. The API has no standalone team deletion or member/individual interview-prep item read endpoints; team and prep reads include their child records. Binary file uploads still use the app.
- Resources provide identity, the first page of opportunities, analytics, and a 30-day upcoming interview range. Use the opportunity list tool and its cursor for subsequent pages.
- The prompts help record an application, prepare for an interview, or review a week of career activity.
- PATs inherit their owner's access. They cannot manage other PATs. Confirm destructive writes and sharing before running them, and enter AI provider credentials in the dashboard rather than chat. Rotate by replacing the token in the MCP client and then revoking the old token; restart a stdio client after changing its environment.

Run `npm run typecheck`, `npm run build`, and `npm test` before changing the package.
