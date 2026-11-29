import * as Updates from 'expo-updates';
import { Component, type ReactNode, useSyncExternalStore } from 'react';
import { Platform, View } from 'react-native';

import { EmptyScreen } from '@/components/empty-state';
import { Text } from '@/components/text';
import { clearCrash, crashLine, getCrash, subscribeCrash } from '@/lib/crash-guard';

// 앱이 꺼지는 대신 보이는 화면 (2026-11-29, src/lib/crash-guard.ts).
// 빈 화면과 오류 화면은 EmptyState 하나로 그린다(docs/design.md "화면 검수 2"). 아래 작은 회색 글은 원인을 찾는 데 쓰는 오류 한 줄이다
function reopen(retry: () => void) {
  // 앱은 JS를 처음부터 다시 불러온다(하던 판과 기록은 서버에 있어 그대로다). 웹이나 업데이트가 꺼진 개발 판은 화면만 다시 그린다
  if (Platform.OS !== 'web' && Updates.isEnabled) {
    Updates.reloadAsync().catch(retry);
    return;
  }
  retry();
}

export function CrashScreen({ error, onRetry }: { error: Error | null; onRetry: () => void }) {
  const line = crashLine(error);
  return (
    <View className="absolute inset-0 bg-background">
      <EmptyScreen title="잠깐 문제가 생겼어요" icon="refresh" action={{ label: '다시 열기', onPress: () => reopen(onRetry) }}>
        {line ? (
          <Text selectable className="text-center text-sm text-muted">
            {line}
          </Text>
        ) : null}
      </EmptyScreen>
    </View>
  );
}

// 화면을 그리다 난 오류를 잡는다. 잡지 않으면 앱 전체가 꺼진다
export class CrashBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  componentDidCatch(error: unknown) {
    console.error('[crash-boundary] 화면 오류', error);
  }

  render() {
    return (
      <>
        {this.state.error ? null : this.props.children}
        <CrashOverlay boundaryError={this.state.error} onRetry={() => this.setState({ error: null })} />
      </>
    );
  }
}

// 화면 오류(boundaryError)나 누르기·타이머에서 난 오류(전역 처리기)가 있으면 맨 위에 덮는다
function CrashOverlay({ boundaryError, onRetry }: { boundaryError: Error | null; onRetry: () => void }) {
  const globalError = useSyncExternalStore(subscribeCrash, getCrash, getCrash);
  const error = boundaryError ?? globalError;
  if (!error) return null;
  return (
    <CrashScreen
      error={error}
      onRetry={() => {
        clearCrash();
        onRetry();
      }}
    />
  );
}
