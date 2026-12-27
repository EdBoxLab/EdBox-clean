jest.mock('@/lib/supabase/client', () => ({ supabase: {} }));

import { generateFeedBatch, persistFeedItems, trackInteraction } from '../feedService';

const reply = (status: number, body?: unknown) => ({ ok: status < 400, status, json: async () => { if (body === undefined) throw new Error('no body'); return body; } });
const stored = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null');
const items: any[] = [{ type: 'fact', title: 'One' }];

beforeEach(() => {
  localStorage.clear();
  ['log', 'error', 'warn'].forEach((level) => jest.spyOn(console, level as 'log').mockImplementation(() => undefined));
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('getting the feed', () => {
  it('sends what they have seen and returns the new items', async () => {
    global.fetch = jest.fn().mockResolvedValue(reply(200, items));
    expect(await generateFeedBatch(['space'], [], [], [], ['Old'])).toEqual(items);
    expect(JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body)).toMatchObject({ interests: ['space'], seenTitles: ['Old'] });
  });

  it('tries again when the server is busy', async () => {
    jest.useFakeTimers();
    global.fetch = jest.fn().mockResolvedValueOnce(reply(503)).mockResolvedValue(reply(200, items));
    const feed = generateFeedBatch([]);
    await jest.advanceTimersByTimeAsync(1000);
    expect(await feed).toEqual(items);
  });

  it('gives up straight away when they are signed out', async () => {
    global.fetch = jest.fn().mockResolvedValue(reply(401, { error: 'Unauthorized' }));
    await expect(generateFeedBatch([])).rejects.toThrow('Unauthorized');
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
});

describe('remembering on this device', () => {
  it('adds to what is there, and keeps people apart', async () => {
    await persistFeedItems(items, 'u1');
    await persistFeedItems(items, 'u1');
    await persistFeedItems(items);
    expect([stored('feed_items_u1').length, stored('feed_items_anonymous').length]).toEqual([2, 1]);
  });

  it('keeps only the latest 100 interactions', async () => {
    for (let i = 0; i < 105; i++) await trackInteraction('u1', `item-${i}`, 'like');
    expect(stored('interactions_u1')).toHaveLength(100);
    expect(stored('interactions_u1')[0].itemId).toBe('item-5');
  });

  it('does not crash when storage is broken', async () => {
    localStorage.setItem('interactions_u1', '{broken');
    expect(await trackInteraction('u1', 'item', 'save')).toBe(false);
    localStorage.setItem('feed_items_u1', '{broken');
    await expect(persistFeedItems(items, 'u1')).resolves.toBeUndefined();
  });
});
