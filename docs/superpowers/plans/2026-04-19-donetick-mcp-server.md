# DoneTick MCP Server Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a TypeScript MCP server with Streamable HTTP transport that wraps the DoneTick eAPI at `donetick.buildwithaldren.com`, deployable on a VPS via Docker.

**Architecture:** Express server listens on `POST /mcp` for MCP protocol messages. A thin `donetick.ts` client handles all DoneTick API calls using `secretkey` auth. Tools are stateless — each request creates its own McpServer + transport instance. Docker Compose handles VPS deployment.

**Tech Stack:** TypeScript 5, `@modelcontextprotocol/sdk` ^1.12, Zod ^3, Express ^4, dotenv ^16, Vitest ^1, Docker

---

## File Map

```
src/
  index.ts          - Express server: /mcp (POST) and /health (GET)
  donetick.ts       - DoneTick API client (thin fetch wrapper, reads env vars)
  tools.ts          - MCP tool definitions registered onto McpServer
  donetick.test.ts  - Unit tests for API client
package.json
tsconfig.json
.env.example
Dockerfile
docker-compose.yml
.dockerignore
```

---

## Task 1: Project Scaffold

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `.env.example`

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "donetick-mcp",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "build": "tsc",
    "start": "node dist/index.js",
    "dev": "tsx src/index.ts",
    "test": "vitest run"
  },
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.12.0",
    "dotenv": "^16.4.5",
    "express": "^4.19.2",
    "zod": "^3.23.8"
  },
  "devDependencies": {
    "@types/express": "^4.17.21",
    "@types/node": "^20.12.7",
    "tsx": "^4.8.2",
    "typescript": "^5.4.5",
    "vitest": "^1.5.3"
  }
}
```

- [ ] **Step 2: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  },
  "include": ["src"],
  "exclude": ["src/**/*.test.ts"]
}
```

- [ ] **Step 3: Create `.env.example`**

```
DONETICK_BASE_URL=https://donetick.buildwithaldren.com
DONETICK_API_KEY=your_access_token_here
PORT=3456
```

- [ ] **Step 4: Install dependencies**

Run: `npm install`
Expected: `node_modules/` created, no errors.

- [ ] **Step 5: Commit**

```bash
git init
git add package.json tsconfig.json .env.example
git commit -m "chore: project scaffold"
```

---

## Task 2: DoneTick API Client (TDD)

**Files:**
- Create: `src/donetick.test.ts`
- Create: `src/donetick.ts`

- [ ] **Step 1: Write failing tests — create `src/donetick.test.ts`**

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';

beforeEach(() => {
  process.env.DONETICK_BASE_URL = 'https://test.example.com';
  process.env.DONETICK_API_KEY = 'test-key';
  vi.restoreAllMocks();
});

describe('donetick client', () => {
  it('listChores calls GET /eapi/v1/chore with secretkey header', async () => {
    const { donetick } = await import('./donetick.js');
    const spy = vi.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => [{ id: 1, name: 'Clean kitchen' }],
    } as Response);

    const result = await donetick.listChores();

    expect(spy).toHaveBeenCalledWith(
      'https://test.example.com/eapi/v1/chore',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ secretkey: 'test-key' }),
      })
    );
    expect(result).toEqual([{ id: 1, name: 'Clean kitchen' }]);
  });

  it('listChores throws on non-ok response', async () => {
    const { donetick } = await import('./donetick.js');
    vi.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => 'Unauthorized',
    } as Response);

    await expect(donetick.listChores()).rejects.toThrow('DoneTick API error: 401 Unauthorized');
  });

  it('createChore calls POST /eapi/v1/chore with body', async () => {
    const { donetick } = await import('./donetick.js');
    const created = { id: 2, name: 'Wash dishes' };
    const spy = vi.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => created,
    } as Response);

    const result = await donetick.createChore({ name: 'Wash dishes' });

    expect(spy).toHaveBeenCalledWith(
      'https://test.example.com/eapi/v1/chore',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ name: 'Wash dishes' }),
      })
    );
    expect(result).toEqual(created);
  });

  it('completeChore calls POST /eapi/v1/chore/:id/complete', async () => {
    const { donetick } = await import('./donetick.js');
    const spy = vi.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({}),
    } as Response);

    await donetick.completeChore(42);

    expect(spy).toHaveBeenCalledWith(
      'https://test.example.com/eapi/v1/chore/42/complete',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('updateChore calls PUT /eapi/v1/chore/:id with partial body', async () => {
    const { donetick } = await import('./donetick.js');
    const spy = vi.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ id: 5, name: 'Updated' }),
    } as Response);

    await donetick.updateChore(5, { name: 'Updated' });

    expect(spy).toHaveBeenCalledWith(
      'https://test.example.com/eapi/v1/chore/5',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ name: 'Updated' }),
      })
    );
  });

  it('deleteChore calls DELETE /eapi/v1/chore/:id', async () => {
    const { donetick } = await import('./donetick.js');
    const spy = vi.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({}),
    } as Response);

    await donetick.deleteChore(5);

    expect(spy).toHaveBeenCalledWith(
      'https://test.example.com/eapi/v1/chore/5',
      expect.objectContaining({ method: 'DELETE' })
    );
  });

  it('listCircleMembers calls GET /eapi/v1/circle/members', async () => {
    const { donetick } = await import('./donetick.js');
    const spy = vi.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => [{ userId: 1, displayName: 'Alice', role: 'admin' }],
    } as Response);

    const result = await donetick.listCircleMembers();

    expect(spy).toHaveBeenCalledWith(
      'https://test.example.com/eapi/v1/circle/members',
      expect.objectContaining({ method: 'GET' })
    );
    expect(result).toEqual([{ userId: 1, displayName: 'Alice', role: 'admin' }]);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test`
Expected: FAIL — "Cannot find module './donetick.js'"

- [ ] **Step 3: Implement `src/donetick.ts`**

```typescript
export type Chore = {
  id: number;
  name: string;
  description?: string;
  dueDate: string | null;
  assignedTo: number | null;
  priority: number;
  status?: string;
  frequencyType?: string;
};

export type CircleMember = {
  userId: number;
  displayName: string;
  role: string;
};

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${process.env.DONETICK_BASE_URL}${path}`, {
    method,
    headers: {
      secretkey: process.env.DONETICK_API_KEY!,
      'Content-Type': 'application/json',
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`DoneTick API error: ${res.status} ${await res.text()}`);
  return res.json() as T;
}

export const donetick = {
  listChores: () =>
    request<Chore[]>('GET', '/eapi/v1/chore'),
  createChore: (data: { name: string; description?: string; dueDate?: string; assignedTo?: number; priority?: number }) =>
    request<Chore>('POST', '/eapi/v1/chore', data),
  completeChore: (id: number) =>
    request<unknown>('POST', `/eapi/v1/chore/${id}/complete`),
  updateChore: (id: number, data: Partial<{ name: string; description: string; dueDate: string; assignedTo: number; priority: number }>) =>
    request<Chore>('PUT', `/eapi/v1/chore/${id}`, data),
  deleteChore: (id: number) =>
    request<unknown>('DELETE', `/eapi/v1/chore/${id}`),
  listCircleMembers: () =>
    request<CircleMember[]>('GET', '/eapi/v1/circle/members'),
};
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test`
Expected: All 7 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/donetick.ts src/donetick.test.ts
git commit -m "feat: DoneTick API client with unit tests"
```

---

## Task 3: MCP Tool Definitions

**Files:**
- Create: `src/tools.ts`

- [ ] **Step 1: Create `src/tools.ts`**

```typescript
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { donetick } from './donetick.js';

function ok(text: string) {
  return { content: [{ type: 'text' as const, text }] };
}

function err(msg: string) {
  return { content: [{ type: 'text' as const, text: msg }], isError: true as const };
}

export function registerTools(server: McpServer): void {
  server.tool(
    'list_chores',
    'List all chores from DoneTick. Returns id, name, dueDate, priority, and assignedTo for each chore.',
    {},
    async () => {
      try {
        return ok(JSON.stringify(await donetick.listChores(), null, 2));
      } catch (e: any) {
        return err(e.message);
      }
    }
  );

  server.tool(
    'get_chore',
    'Get details of a specific chore by its numeric ID.',
    { id: z.number().int().positive().describe('The chore ID') },
    async ({ id }) => {
      try {
        const chores = await donetick.listChores();
        const chore = chores.find(c => c.id === id);
        if (!chore) return err(`No chore found with id ${id}`);
        return ok(JSON.stringify(chore, null, 2));
      } catch (e: any) {
        return err(e.message);
      }
    }
  );

  server.tool(
    'create_chore',
    'Create a new chore in DoneTick. Returns the created chore with its assigned ID.',
    {
      name: z.string().min(1).describe('Name of the chore'),
      description: z.string().optional().describe('Optional description'),
      dueDate: z.string().optional().describe('Due date in ISO 8601 format, e.g. 2025-01-15T00:00:00Z'),
      assignedTo: z.number().int().optional().describe('User ID to assign to — use list_circle_members to look up IDs'),
      priority: z.number().int().min(0).max(3).optional().describe('Priority: 0=none, 1=low, 2=medium, 3=high'),
    },
    async (params) => {
      try {
        return ok(JSON.stringify(await donetick.createChore(params), null, 2));
      } catch (e: any) {
        return err(e.message);
      }
    }
  );

  server.tool(
    'complete_chore',
    'Mark a chore as completed. Requires DoneTick Plus membership.',
    { id: z.number().int().positive().describe('The chore ID to mark as complete') },
    async ({ id }) => {
      try {
        await donetick.completeChore(id);
        return ok(`Chore ${id} marked as complete.`);
      } catch (e: any) {
        return err(e.message);
      }
    }
  );

  server.tool(
    'update_chore',
    'Update fields on an existing chore. Only provide fields you want to change. Requires DoneTick Plus.',
    {
      id: z.number().int().positive().describe('The chore ID to update'),
      name: z.string().optional().describe('New name'),
      description: z.string().optional().describe('New description'),
      dueDate: z.string().optional().describe('New due date in ISO 8601 format'),
      assignedTo: z.number().int().optional().describe('New assignee user ID'),
      priority: z.number().int().min(0).max(3).optional().describe('New priority: 0=none, 1=low, 2=medium, 3=high'),
    },
    async ({ id, ...updates }) => {
      try {
        return ok(JSON.stringify(await donetick.updateChore(id, updates), null, 2));
      } catch (e: any) {
        return err(e.message);
      }
    }
  );

  server.tool(
    'delete_chore',
    'Permanently delete a chore. Only the chore creator can delete it.',
    { id: z.number().int().positive().describe('The chore ID to delete') },
    async ({ id }) => {
      try {
        await donetick.deleteChore(id);
        return ok(`Chore ${id} deleted successfully.`);
      } catch (e: any) {
        return err(e.message);
      }
    }
  );

  server.tool(
    'list_circle_members',
    'List all members in your DoneTick circle. Use this to find user IDs for assigning chores.',
    {},
    async () => {
      try {
        return ok(JSON.stringify(await donetick.listCircleMembers(), null, 2));
      } catch (e: any) {
        return err(e.message);
      }
    }
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add src/tools.ts
git commit -m "feat: register 7 MCP tools for DoneTick"
```

---

## Task 4: HTTP Server Entry Point

**Files:**
- Create: `src/index.ts`

- [ ] **Step 1: Create `src/index.ts`**

```typescript
import 'dotenv/config';
import express from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { registerTools } from './tools.js';

const app = express();
app.use(express.json());

app.post('/mcp', async (req, res) => {
  const server = new McpServer({ name: 'donetick-mcp', version: '1.0.0' });
  registerTools(server);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

const port = Number(process.env.PORT ?? 3456);
app.listen(port, () => {
  console.log(`DoneTick MCP server listening on port ${port}`);
});
```

- [ ] **Step 2: Create `.env` for local testing**

```bash
cp .env.example .env
# Edit .env and fill in your actual DONETICK_API_KEY
```

- [ ] **Step 3: Run dev server**

Run: `npm run dev`
Expected: "DoneTick MCP server listening on port 3456"

- [ ] **Step 4: Smoke test health endpoint**

Run (in a second terminal): `curl http://localhost:3456/health`
Expected: `{"ok":true}`

- [ ] **Step 5: Commit**

```bash
git add src/index.ts
git commit -m "feat: HTTP server with /mcp and /health endpoints"
```

---

## Task 5: Docker Setup

**Files:**
- Create: `Dockerfile`
- Create: `.dockerignore`
- Create: `docker-compose.yml`

- [ ] **Step 1: Create `Dockerfile`**

```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src/ ./src/
RUN npm run build

FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=builder /app/dist ./dist
ENV NODE_ENV=production
EXPOSE 3456
CMD ["node", "dist/index.js"]
```

- [ ] **Step 2: Create `.dockerignore`**

```
node_modules
dist
.env
*.test.ts
```

- [ ] **Step 3: Create `docker-compose.yml`**

```yaml
services:
  donetick-mcp:
    build: .
    ports:
      - "3456:3456"
    environment:
      DONETICK_BASE_URL: https://donetick.buildwithaldren.com
      DONETICK_API_KEY: ${DONETICK_API_KEY}
      PORT: 3456
    restart: unless-stopped
```

- [ ] **Step 4: Build and run with Docker**

Run: `docker compose up --build`
Expected: Container starts, then:

```bash
curl http://localhost:3456/health
# {"ok":true}
```

- [ ] **Step 5: Commit**

```bash
git add Dockerfile .dockerignore docker-compose.yml
git commit -m "chore: Docker setup for VPS deployment"
```

---

## Task 6: VPS Deployment

- [ ] **Step 1: Push code to VPS**

Option A — copy directly:
```bash
scp -r . user@your-vps-ip:/opt/donetick-mcp/
```

Option B — use Git:
```bash
# On local: push to a repo
git remote add origin <your-repo-url>
git push -u origin main

# On VPS:
git clone <your-repo-url> /opt/donetick-mcp
```

- [ ] **Step 2: Create `.env` on VPS**

SSH into VPS, then:
```bash
cd /opt/donetick-mcp
echo "DONETICK_API_KEY=your_actual_token_here" > .env
```

- [ ] **Step 3: Start the container on VPS**

```bash
cd /opt/donetick-mcp
docker compose up -d --build
```
Expected: Container running in background.

- [ ] **Step 4: Verify it's live**

```bash
curl http://localhost:3456/health
# {"ok":true}
```

- [ ] **Step 5: Configure your MCP client**

In Claude Desktop — edit `%APPDATA%\Claude\claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "donetick": {
      "url": "http://your-vps-ip:3456/mcp"
    }
  }
}
```

If your VPS has Nginx/Traefik reverse-proxying the port to a subdomain (e.g. `mcp.buildwithaldren.com`), use that URL instead.

- [ ] **Step 6: End-to-end smoke test**

Restart Claude Desktop, then ask:
> "List my DoneTick chores"

Expected: Claude calls `list_chores` and returns your actual chores from `donetick.buildwithaldren.com`.
