import { subscribeGroupMembers, subscribeMySessions } from './groups';
import { openChannel, uniqueTopic } from './realtime';
import { subscribeSession } from './sessions';

// @supabase/realtime-js 2.118과 같게 움직이는 가짜 클라이언트.
// 같은 이름의 채널이 남아 있으면 그 채널을 돌려주고, 구독한 채널에 .on()을 붙이면 오류를 던진다.
// 채널은 removeChannel이 끝난 뒤(비동기)에야 목록에서 빠진다
function fakeRealtime() {
  type Chan = { topic: string; subscribed: boolean; ons: number; on: (...a: unknown[]) => Chan; subscribe: () => Chan };
  const channels: Chan[] = [];
  const client = {
    channel: jest.fn((name: string) => {
      const topic = `realtime:${name}`;
      const found = channels.find((c) => c.topic === topic);
      if (found) return found;
      const chan: Chan = {
        topic,
        subscribed: false,
        ons: 0,
        on() {
          if (chan.subscribed) throw new Error(`cannot add \`postgres_changes\` callbacks for ${topic} after \`subscribe()\`.`);
          chan.ons += 1;
          return chan;
        },
        subscribe() {
          chan.subscribed = true;
          return chan;
        },
      };
      channels.push(chan);
      return chan;
    }),
    removeChannel: jest.fn(async (chan: Chan) => {
      await Promise.resolve();
      const i = channels.indexOf(chan);
      if (i >= 0) channels.splice(i, 1);
      return 'ok' as const;
    }),
  };
  return { client: client as any, channels };
}

describe('실시간 구독이 앱을 끄지 않는다 (2026-11-30)', () => {
  beforeEach(() => jest.spyOn(console, 'warn').mockImplementation(() => undefined));
  afterEach(() => jest.restoreAllMocks());

  it('가짜 클라이언트는 실제처럼 같은 이름을 두 번 구독하면 오류를 던진다', () => {
    const { client } = fakeRealtime();
    client.channel('my-sessions').on('postgres_changes', {}, () => undefined).subscribe();
    expect(() => client.channel('my-sessions').on('postgres_changes', {}, () => undefined)).toThrow(
      /cannot add `postgres_changes` callbacks for realtime:my-sessions/
    );
  });

  it('홈이 둘 생겨도(탭이 하나 더 생기는 이동) 내 판 구독이 부딪치지 않는다', () => {
    const { client, channels } = fakeRealtime();
    const close1 = subscribeMySessions(() => undefined, client);
    const close2 = subscribeMySessions(() => undefined, client);
    expect(channels).toHaveLength(2);
    expect(new Set(channels.map((c) => c.topic)).size).toBe(2);
    expect(channels.every((c) => c.subscribed && c.ons === 1)).toBe(true);
    close1();
    close2();
  });

  it('닫자마자 다시 열어도(화면이 바로 다시 그려짐) 오류가 없다', () => {
    const { client } = fakeRealtime();
    const close = subscribeMySessions(() => undefined, client);
    close();
    expect(() => subscribeMySessions(() => undefined, client)).not.toThrow();
  });

  it('같은 모임 화면, 같은 판 화면이 둘 떠도 부딪치지 않는다', () => {
    const { client, channels } = fakeRealtime();
    subscribeGroupMembers('g1', () => undefined, client);
    subscribeGroupMembers('g1', () => undefined, client);
    subscribeSession('s1', () => undefined, client);
    subscribeSession('s1', () => undefined, client);
    expect(channels).toHaveLength(4);
    expect(channels.filter((c) => c.topic.startsWith('realtime:group:g1:'))).toHaveLength(2);
    expect(channels.filter((c) => c.topic.startsWith('realtime:session:s1:'))).toHaveLength(2);
    // 모임은 두 표(멤버, 판), 판은 네 가지 변경을 받는다
    expect(channels.map((c) => c.ons)).toEqual([2, 2, 4, 4]);
  });

  it('닫으면 그 채널만 지운다', async () => {
    const { client, channels } = fakeRealtime();
    const close1 = subscribeMySessions(() => undefined, client);
    subscribeMySessions(() => undefined, client);
    close1();
    close1();
    await Promise.resolve();
    await Promise.resolve();
    expect(client.removeChannel).toHaveBeenCalledTimes(1);
    expect(channels).toHaveLength(1);
  });

  it('구독이 오류를 던져도 화면 쪽으로 오류가 나가지 않는다', () => {
    const { client } = fakeRealtime();
    const close = openChannel(client, 'x', () => {
      throw new Error('boom');
    });
    expect(console.warn).toHaveBeenCalled();
    expect(() => close()).not.toThrow();
  });

  it('removeChannel이 실패해도 닫기는 조용히 끝난다', async () => {
    const { client } = fakeRealtime();
    client.removeChannel.mockImplementationOnce(async () => {
      throw new Error('socket closed');
    });
    const close = subscribeMySessions(() => undefined, client);
    expect(() => close()).not.toThrow();
    await Promise.resolve();
  });

  it('이름은 부를 때마다 달라진다', () => {
    const a = uniqueTopic('my-sessions');
    const b = uniqueTopic('my-sessions');
    expect(a).not.toBe(b);
    expect(a.startsWith('my-sessions:')).toBe(true);
  });
});
