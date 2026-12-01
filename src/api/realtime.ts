import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';

// 실시간 구독을 여는 곳은 여기 한 군데 (2026-11-30).
// supabase-js(@supabase/realtime-js 2.118)는 같은 이름의 채널이 남아 있으면 새로 만들지 않고 그 채널을 돌려준다.
// 이미 구독한 채널에 .on()을 다시 붙이면 "cannot add `postgres_changes` callbacks ... after `subscribe()`." 오류를 던진다.
// 홈 탭이 하나 더 생기는 이동(프로필의 "내 네 글자 만들기"를 마친 뒤 홈 탭, 모임의 "홈으로", 결과 화면의 "가게 더 보기" 뒤 홈 탭)에서
// 두 번째 홈이 'my-sessions'를 다시 구독하다 이 오류가 났고, 앱이 꺼졌다(밥비티아이 1.0.0 (9), 기기 기록 4건).
// 그래서 구독마다 이름 끝에 번호를 붙여 늘 새 채널을 쓰고, 구독이 실패해도 화면은 그대로 둔다.

export type RealtimeClientLike = Pick<SupabaseClient, 'channel' | 'removeChannel'>;

let seq = 0;

// 'my-sessions' -> 'my-sessions:1', 'my-sessions:2' ... 같은 이름이 두 번 나오지 않는다
export function uniqueTopic(base: string): string {
  seq += 1;
  return `${base}:${seq}`;
}

// bind로 받을 변경을 붙이고 구독한다. 돌려주는 함수를 부르면 구독을 닫는다(화면이 사라질 때)
export function openChannel(
  client: RealtimeClientLike,
  base: string,
  bind: (channel: RealtimeChannel) => RealtimeChannel
): () => void {
  let channel: RealtimeChannel | null = null;
  try {
    channel = client.channel(uniqueTopic(base));
    bind(channel).subscribe();
  } catch (e) {
    console.warn('[realtime] 구독하지 못했다', base, e);
  }
  let closed = false;
  return () => {
    if (closed || !channel) return;
    closed = true;
    try {
      Promise.resolve(client.removeChannel(channel)).catch(() => undefined);
    } catch {
      // 이미 닫힌 채널은 그대로 둔다
    }
  };
}
