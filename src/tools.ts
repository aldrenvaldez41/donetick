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
