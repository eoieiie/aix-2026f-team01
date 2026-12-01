import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { MY_PICKS_FETCH } from '@/constants';

import {
  addCandidate,
  addCustomCandidate,
  addCustomFoodTag,
  castVote,
  confirmCustomFood,
  getFoodHintsWithPicks,
  getMyFoodPicks,
  getSession,
  getVoteCounts,
  joinSession,
  listFoods,
  openVoting,
  removeCandidate,
  setAnyOk,
  setExpectedCount,
  setPitch,
  spinRoulette,
  subscribeSession,
} from '@/api/sessions';
import { useAnonymousAuth } from '@/hooks/use-anonymous-auth';

export type {
  CantEat,
  FoodHint,
  Candidate,
  Food,
  Participant,
  SessionStatus,
  SessionView,
  VoteCount,
} from '@/api/sessions';
export {
  rouletteSlices,
  searchFoods,
  stickyPicks,
  sessionErrorMessage,
  SessionError,
  votingReady,
  eatenNote,
  groupFavorites,
  quickFillPicks,
} from '@/api/sessions';

const sessionKey = (id: string) => ['session', id] as const;

// 판 화면의 데이터. 들어오면 참여자가 되고(4-8), 다른 기기의 변경은 실시간으로 받아 통째로 다시 읽는다
export function useSession(sessionId: string) {
  const queryClient = useQueryClient();

  const join = useQuery({
    queryKey: ['session-join', sessionId],
    queryFn: () => joinSession(sessionId),
    enabled: !!sessionId,
    retry: false,
    staleTime: Infinity,
  });

  const session = useQuery({
    queryKey: sessionKey(sessionId),
    queryFn: () => getSession(sessionId),
    enabled: join.isSuccess,
    retry: false,
    // 실시간 신호를 놓쳐도 4초마다 한 번은 맞춘다. 40명 부하 시험(11/21)에서 신호 일부가 빠져 10초는 시연에 길었다
    refetchInterval: 4_000,
  });

  useEffect(() => {
    if (!join.isSuccess) return;
    return subscribeSession(sessionId, () => {
      queryClient.invalidateQueries({ queryKey: sessionKey(sessionId) });
    });
  }, [join.isSuccess, queryClient, sessionId]);

  const error = join.error ?? session.error;
  return {
    // 판이 닫혀 다시 읽기에 실패해도, 전에 읽은 모임으로 돌아갈 수 있게 마지막 값을 같이 준다
    lastGroupId: session.data?.groupId ?? null,
    session: session.error ? undefined : session.data,
    isLoading: join.isPending || (join.isSuccess && session.isPending),
    error,
    retry: () => (join.isError ? join.refetch() : session.refetch()),
  };
}

// 음식 목록은 판이 바뀌어도 같으므로 한 번만 읽는다
export function useFoods() {
  const query = useQuery({ queryKey: ['foods'], queryFn: () => listFoods(), staleTime: Infinity });
  return { foods: query.data ?? [], isLoading: query.isPending };
}

// 4-20 음식마다 못 먹는 사람이 있는지, 이 모임이 언제 먹었는지. 사람이 들어오거나 못 먹는 것이 바뀌면 다시 읽는다.
// 4-27 판 참여자 취향으로 서버가 고른 채우기 순서도 같이 온다(취향 자체는 오지 않는다).
// 못 불러오면 빈 목록이고 판은 그대로 진행한다
export function useFoodHints(sessionId: string, key: string) {
  const query = useQuery({
    queryKey: ['session-food-hints', sessionId, key],
    queryFn: () => getFoodHintsWithPicks(sessionId),
    enabled: !!sessionId,
    retry: false,
    staleTime: 60_000,
    // 사람이 들어와 다시 읽는 동안 이전 목록을 그대로 둔다. 비었다가 다시 채워지며 목록이 출렁이지 않게 (2026-11-29)
    placeholderData: (prev) => prev,
  });
  return query.data ?? [];
}

// 같은 판이라도 다른 계정의 추천은 캐시에서 재사용하지 않는다.
export function useMyFoodPicks(sessionId: string, key: string) {
  const { userId } = useAnonymousAuth();
  const query = useQuery({
    queryKey: ['my-food-picks', userId, sessionId, key],
    queryFn: () => getMyFoodPicks(sessionId, undefined, MY_PICKS_FETCH),
    enabled: !!userId && !!sessionId,
    retry: false,
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });
  return query.data ?? [];
}

// 끝난 판에서만 표 수를 받는다. 결과가 나오기 전에는 부르지 않는다 (4-12)
export function useVoteCounts(sessionId: string, done: boolean) {
  const query = useQuery({
    queryKey: ['session-counts', sessionId],
    queryFn: () => getVoteCounts(sessionId),
    enabled: done,
    staleTime: Infinity,
  });
  return { counts: query.data, error: query.error };
}

// 판에서 누르는 버튼들. 성공하면 판을 다시 읽어 내 화면도 바로 바뀐다
export function useSessionActions(sessionId: string) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: sessionKey(sessionId) });

  const add = useMutation({
    mutationFn: (foodId: number) => addCandidate(sessionId, foodId),
    onSettled: refresh,
  });
  const addCustom = useMutation({
    mutationFn: (name: string) => addCustomCandidate(sessionId, name),
    onSettled: refresh,
  });
  const pitch = useMutation({
    mutationFn: ({ foodId, text }: { foodId: number; text: string }) =>
      setPitch(sessionId, foodId, text),
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: (foodId: number) => removeCandidate(sessionId, foodId),
    onSettled: refresh,
  });
  const open = useMutation({ mutationFn: () => openVoting(sessionId), onSettled: refresh });
  const vote = useMutation({
    mutationFn: (foodId: number) => castVote(sessionId, foodId),
    onSettled: refresh,
  });
  const spin = useMutation({ mutationFn: () => spinRoulette(sessionId), onSettled: refresh });
  const anyOk = useMutation({ mutationFn: () => setAnyOk(sessionId), onSettled: refresh });
  const headcount = useMutation({
    mutationFn: (count: number) => setExpectedCount(sessionId, count),
    onSettled: refresh,
  });

  // 0044 사람 확인: 맞아요와 재료 더하기 (빼기는 없다)
  const confirmAi = useMutation({
    mutationFn: (foodId: number) => confirmCustomFood(sessionId, foodId),
    onSettled: refresh,
  });
  const addTag = useMutation({
    mutationFn: ({ foodId, tag }: { foodId: number; tag: string }) => addCustomFoodTag(sessionId, foodId, tag),
    onSettled: refresh,
  });

  return { add, addCustom, pitch, remove, open, vote, spin, headcount, anyOk, confirmAi, addTag };
}
