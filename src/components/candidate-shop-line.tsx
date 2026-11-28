import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable } from 'react-native';

import { AdBadge } from '@/components/ad-badge';
import { CouncilBadge } from '@/components/council-benefit';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { useCouncilBenefits } from '@/hooks/use-council-benefits';
import { candidateShop, shortShopName, useShops } from '@/hooks/use-shops';

// 투표 화면 후보 카드의 가게 한 줄 (4-21, 2026-11-28 병주 "투표 시에 투표 화면에서도 추천하는 식당이 나오면 좋겠어").
// 아래 추천 칸은 후보를 다 지나야 보여서, 고르는 자리에서 그 메뉴를 파는 학교 앞 가게 한 곳과 가게 수를 보인다.
// 쿠폰 가게는 이름 바로 옆에 "광고"(공정위 추천·보증 심사지침), 내 학생회 제휴는 줄 끝에 "OO 제휴".
// 누르면 가게 탭을 그 메뉴 이름으로 찾은 채 연다(결과의 "더 보기"와 같은 목록). 보이기만 하고 투표와 룰렛 확률은 그대로다
export function CandidateShopLine({ foodName }: { foodName: string }) {
  const router = useRouter();
  const { shops } = useShops();
  const { benefits } = useCouncilBenefits();
  const hit = useMemo(() => {
    const councilIds = new Set(benefits.flatMap((b) => (b.restaurant_id == null ? [] : [b.restaurant_id])));
    return candidateShop(shops, foodName, councilIds);
  }, [shops, benefits, foodName]);
  if (!hit) return null;
  const name = shortShopName(hit.shop.name);
  const colleges = [...new Set(benefits.filter((b) => b.restaurant_id === hit.shop.id).map((b) => b.college))];
  const more = hit.count - 1;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${foodName} 파는 학교 앞 가게 ${hit.count}곳 보기`}
      hitSlop={8}
      onPress={() => router.push({ pathname: '/shops', params: { q: foodName, at: String(Date.now()) } } as any)}
      className="flex-row flex-wrap items-center gap-2 self-start active:opacity-70">
      <Icon name="shop" size={16} color="muted" />
      <Text className="text-sm text-muted">{name}</Text>
      {hit.shop.partner ? <AdBadge /> : null}
      {more > 0 ? <Text className="text-sm text-muted">{`외 ${more}곳`}</Text> : null}
      {/* 학생회 표시는 돈 관계가 없어 맨 뒤에 둔다. 줄이 넘치면 이것만 다음 줄로 간다 */}
      {colleges.map((c) => (
        <CouncilBadge key={c} college={c} inline />
      ))}
    </Pressable>
  );
}
