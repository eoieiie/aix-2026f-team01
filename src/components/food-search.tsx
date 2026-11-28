import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/text';

import { CandidateShopLine } from '@/components/candidate-shop-line';
import { FoodThumb } from '@/components/food-thumb';
import { foodTint, TINT_BG } from '@/constants/food-tint';
import { Icon } from '@/components/icon';
import { TextField } from '@/components/text-field';
import { FOOD_NAME_MAX, FOOD_SEARCH_LIMIT } from '@/constants';
import { type Food, searchFoods, stickyPicks } from '@/hooks/use-session';
import { todayPick, useShops } from '@/hooks/use-shops';

type FoodSearchProps = {
  foods: Food[];
  myPicks?: Food[];
  // 이미 후보에 올라간 음식. 검색 목록에서 빠진다 (4-9)
  excludeIds: number[];
  onPick: (food: Food) => void;
  // 누를 때 읽어 주는 동작 이름. 못 먹는 것 화면(4-7)은 "못 먹는 것에 추가"
  pickLabel?: string;
  disabled?: boolean;
  error?: string | null;
  // 있으면 목록에 없는 이름을 그대로 올리는 줄이 생긴다 (4-9 직접 적기). 못 먹는 것 화면은 없다
  onCustom?: (name: string) => void;
};

// 음식 이름 일부를 치면 최대 6개를 보여주고, 누르면 후보로 올린다 (4-9). 못 먹는 것 화면에서도 쓴다 (4-7)
export function FoodSearch({
  foods,
  myPicks = [],
  excludeIds,
  onPick,
  pickLabel = '후보로 올리기',
  disabled,
  error,
  onCustom,
}: FoodSearchProps) {
  const [query, setQuery] = useState('');
  const typed = query.trim();
  const freshPicks = myPicks.filter((food) => !excludeIds.includes(food.id));
  // 오늘은 이거 (2026-11-29 병주 "광고마냥, 내 취향에 맞춰서, 내가 검색할 때 고르는 목록에 오늘은 이거 추천").
  // 내 추천 첫 메뉴를 큰 카드로 맨 위에 두고, 찾는 중에도 남긴다. 메뉴는 내 기록으로만 고른다(광고로 바꾸지 않는다).
  // 그 메뉴를 파는 학교 앞 가게 한 줄은 투표 화면과 같다(쿠폰 가게면 "광고"). 나머지 추천은 찾는 중에는 숨긴다
  // 카드 메뉴는 학교 앞에서 파는 첫 추천(todayPick). 가게 목록을 읽은 뒤 한 번 정하면, 그 메뉴가 후보에 오르기 전까지 이 화면에서 바꾸지 않는다
  // (다른 사람이 후보를 올리면 서버 추천이 다시 섞이기 때문)
  const { shops, isLoading: shopsLoading } = useShops();
  const [stuck, setStuck] = useState<Food | null>(null);
  // 가게 목록을 다 읽은 뒤에(못 읽었으면 그대로) 카드와 작은 칸을 한 번에 그린다. 먼저 그렸다가 바꾸면 판이 열리자마자 카드가 한 번 바뀐다
  const ready = !shopsLoading;
  const kept = ready && stuck && !excludeIds.includes(stuck.id) ? stuck : null;
  const today = ready ? kept ?? todayPick(freshPicks, shops) : null;
  if (ready && today?.id !== stuck?.id) setStuck(today);
  const [stuckTiles, setStuckTiles] = useState<Food[]>([]);
  const tiles = ready ? stickyPicks(stuckTiles, freshPicks, [...excludeIds, ...(today ? [today.id] : [])], 2) : [];
  if (ready && freshPicks.length > 0 && tiles.map((f) => f.id).join(',') !== stuckTiles.map((f) => f.id).join(',')) setStuckTiles(tiles);
  const visiblePicks = typed ? [] : tiles;
  const shownIds = [...(today ? [today.id] : []), ...visiblePicks.map((food) => food.id)];
  const results = searchFoods(foods, query, [...excludeIds, ...shownIds], FOOD_SEARCH_LIMIT);
  // 적은 이름과 똑같은 음식이 목록에 없을 때만 "올리기" 줄을 보인다
  const canCustom = !!onCustom && typed.length > 0 && !foods.some((f) => f.name === typed);

  return (
    <View className="gap-2">
      {today ? (
        <View className="mb-4 gap-2">
          <Text className="text-base font-semibold text-text" accessibilityRole="header">오늘은 이거</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`오늘은 이거, ${today.name} ${pickLabel}`}
            disabled={disabled}
            onPress={() => {
              onPick(today);
              setQuery('');
            }}
            className={`flex-row items-center gap-3 rounded-3xl p-4 active:opacity-80 disabled:opacity-50 ${TINT_BG[foodTint(today.id)]}`}>
            <FoodThumb foodId={today.id} size="lg" />
            <View className="flex-1 gap-1">
              <Text className="text-xl font-bold tracking-tight text-text">{today.name}</Text>
              <CandidateShopLine foodName={today.name} />
            </View>
            <View className="h-11 w-11 items-center justify-center rounded-full bg-background">
              <Icon name="plus" size={20} />
            </View>
          </Pressable>
          {visiblePicks.length > 0 ? (
          <View className="flex-row gap-2">
            {visiblePicks.map((food) => (
              <Pressable
                key={food.id}
                accessibilityRole="button"
                accessibilityLabel={`${food.name} ${pickLabel}`}
                disabled={disabled}
                onPress={() => onPick(food)}
                className="min-w-0 flex-1 items-center gap-2 rounded-xl bg-surface p-3 active:opacity-70 disabled:opacity-50">
                <FoodThumb foodId={food.id} size="sm" />
                <Text className="text-center text-sm font-semibold text-text">
                  {food.name}
                </Text>
              </Pressable>
            ))}
            {Array.from({ length: 2 - visiblePicks.length }, (_, i) => (
              <View key={i} className="flex-1" />
            ))}
          </View>
          ) : null}
        </View>
      ) : null}
      <TextField
        value={query}
        onChangeText={setQuery}
        maxLength={FOOD_NAME_MAX}
        placeholder="음식 찾기 (예: 찌개, 국수)"
        error={error}
        showCount={false}
        // 엔터를 누르면 이름이 같은 음식, 하나뿐인 결과, 아니면 직접 적기 순으로 올린다. 검색칸에 이름만 적고 끝내는 사람이 있었다 (#44 인터뷰 3)
        onSubmitEditing={() => {
          if (disabled || typed.length === 0) return;
          const exact = results.find((f) => f.name === typed);
          const pick = exact ?? (results.length === 1 ? results[0] : undefined);
          if (pick) onPick(pick);
          else if (canCustom) onCustom?.(typed);
          else return;
          setQuery('');
        }}
      />
      {/* 고르기 칸은 글 길이와 상관없이 같은 크기로 두 칸씩 (docs/design.md 4절 "같은 역할은 같은 크기") */}
      <View className="flex-row flex-wrap justify-between gap-y-2">
        {results.map((food) => (
          <Pressable
            key={food.id}
            accessibilityRole="button"
            accessibilityLabel={`${food.name} ${pickLabel}`}
            disabled={disabled}
            onPress={() => {
              onPick(food);
              setQuery('');
            }}
            className="min-h-14 w-[49%] flex-row items-center gap-2 rounded-xl bg-surface py-2 pl-2 pr-3 active:opacity-70 disabled:opacity-50">
            <FoodThumb foodId={food.id} size="xs" />
            <Text className="flex-1 text-base font-semibold text-text">
              {food.name}
            </Text>
          </Pressable>
        ))}
        {canCustom ? (
          // 목록에 없는 메뉴: 적은 이름 그대로 올린다. 고르기 칸과 같은 높이, 한 줄을 다 쓴다
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${typed} 직접 올리기`}
            disabled={disabled}
            onPress={() => {
              onCustom?.(typed);
              setQuery('');
            }}
            className="min-h-14 w-full flex-row items-center gap-2 rounded-xl bg-ink py-2 pl-4 pr-4 active:opacity-80 disabled:opacity-50">
            <Icon name="plus" size={20} color="on-ink" />
            {/* 검정 면에 흰 글자. 주황은 아래 "투표 시작" 하나에만 쓴다. "올리기" 글은 더하기 아이콘으로 대신한다 */}
            <Text className="flex-1 text-xl font-bold text-on-ink">
              {typed}
            </Text>
          </Pressable>
        ) : results.length === 0 ? (
          <Text className="text-sm text-muted">찾는 음식이 없어요</Text>
        ) : null}
      </View>
    </View>
  );
}
