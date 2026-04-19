import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('donetick client', () => {
  beforeEach(() => {
    process.env.DONETICK_BASE_URL = 'https://test.example.com';
    process.env.DONETICK_API_KEY = 'test-key';
    vi.restoreAllMocks();
    vi.resetModules();
  });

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

  it('throws when DONETICK_API_KEY is missing', async () => {
    vi.resetModules();
    delete process.env.DONETICK_API_KEY;
    const { donetick } = await import('./donetick.js');
    await expect(donetick.listChores()).rejects.toThrow('Missing DONETICK_API_KEY environment variable');
  });
});
