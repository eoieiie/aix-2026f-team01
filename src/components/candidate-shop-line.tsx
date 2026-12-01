import { useMemo } from 'react';
import { View } from 'react-native';

import { AdBadge } from '@/components/ad-badge';
import { CouncilBadge } from '@/components/council-benefit';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { useCouncilBenefits } from '@/hooks/use-council-benefits';
import { candidateShop, shortShopName, useShops } from '@/hooks/use-shops';

// 투표 화면 후보 카드의 가게 한 줄 (4-21, 2026-11-28 병주 "투표 시에 투표 화면에서도 추천하는 식당이 나오면 좋겠어").
// 아래 추천 칸은 후보를 다 지나야 보여서, 고르는 자리에서 그 메뉴를 파는 학교 앞 가게 한 곳과 가게 수를 보인다.
// 쿠폰 가게는 이름 바로 옆에 "광고"(공정위 추천·보증 심사지침), 내 학생회 제휴는 줄 끝에 "OO 제휴".
// 보이기만 하고 투표와 룰렛 확률은 그대로다. 가게는 아래 "학교 앞 추천" 칸과 가게 탭에서 연다
export function CandidateShopLine({ foodName }: { foodName: string }) {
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
    // 누르지 않는 안내 줄이다. 카드 누름은 투표와 후보 올리기에 쓴다(2026-11-29 혁준 #164 리뷰: 카드 가운데를 누르면 가게 탭이 열림).
    // 아이콘은 이름 덩어리 왼쪽에 두어 이름이 길어도 혼자 한 줄이 되지 않는다
    <View
      accessible
      accessibilityLabel={`${foodName} 파는 학교 앞 가게 ${name}${hit.shop.partner ? ', 광고' : ''}${more > 0 ? `, 외 ${more}곳` : ''}`}
      className="flex-row items-start gap-2">
      <View className="h-5 justify-center">
        <Icon name="shop" size={16} color="muted" />
      </View>
      <View className="flex-1 flex-row flex-wrap items-center gap-x-2 gap-y-1">
        <Text className="shrink text-sm text-muted">{name}</Text>
        {hit.shop.partner ? <AdBadge /> : null}
        {more > 0 ? <Text className="text-sm text-muted">{`외 ${more}곳`}</Text> : null}
        {/* 학생회 표시는 돈 관계가 없어 맨 뒤에 둔다 */}
        {colleges.map((c) => (
          <CouncilBadge key={c} college={c} inline />
        ))}
      </View>
    </View>
  );
}
