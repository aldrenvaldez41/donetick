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
  const baseUrl = process.env.DONETICK_BASE_URL;
  const apiKey = process.env.DONETICK_API_KEY;
  if (!baseUrl) throw new Error('Missing DONETICK_BASE_URL environment variable');
  if (!apiKey) throw new Error('Missing DONETICK_API_KEY environment variable');
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      secretkey: apiKey,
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
