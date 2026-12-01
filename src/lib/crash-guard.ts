// 처리 안 된 오류로 앱이 꺼지지 않게 막는다 (2026-11-29).
// 병주 폰(밥비티아이 1.0.0 (9))에서 앱이 도중에 꺼졌다. 기기 기록(app-2026-11-29-161452.ips)은 JS 오류를 처리하지 못해 앱을 끈 것이다(RCTExceptionsManager reportFatal).
// 앱은 이런 오류가 나면 바로 꺼진다. 대신 "다시 열기" 화면을 띄우고, 무슨 오류였는지 화면에 작게 남겨 다음에 원인을 찾는다.
// 화면을 그리다 난 오류는 CrashBoundary가 잡고, 누르기나 타이머에서 난 오류는 여기 전역 처리기가 잡는다. 웹과 개발 모드는 원래대로 둔다.

type Listener = () => void;

type ErrorUtilsLike = {
  getGlobalHandler: () => ((error: unknown, isFatal?: boolean) => void) | undefined;
  setGlobalHandler: (handler: (error: unknown, isFatal?: boolean) => void) => void;
};

let lastError: Error | null = null;
const listeners = new Set<Listener>();

function toError(e: unknown): Error {
  return e instanceof Error ? e : new Error(String(e));
}

export function getCrash(): Error | null {
  return lastError;
}

export function setCrash(e: unknown) {
  lastError = toError(e);
  listeners.forEach((l) => l());
}

export function clearCrash() {
  lastError = null;
  listeners.forEach((l) => l());
}

export function subscribeCrash(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// 화면에 남길 오류 한 줄. 너무 길면 앞부분만
export function crashLine(e: Error | null, max = 160): string {
  if (!e) return '';
  const text = `${e.name && e.name !== 'Error' ? `${e.name}: ` : ''}${e.message || '알 수 없는 오류'}`.replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

let installed = false;

// 앱(웹 아님)의 배포판에서만 부른다. 꺼지는 오류(isFatal)는 화면으로 돌리고, 나머지는 원래 처리기에 맡긴다
export function installCrashGuard(errorUtils: ErrorUtilsLike | undefined) {
  if (installed || !errorUtils?.getGlobalHandler || !errorUtils?.setGlobalHandler) return false;
  installed = true;
  const original = errorUtils.getGlobalHandler();
  errorUtils.setGlobalHandler((error, isFatal) => {
    if (isFatal) {
      console.error('[crash-guard] 꺼질 뻔한 오류', error);
      setCrash(error);
      return;
    }
    original?.(error, isFatal);
  });
  return true;
}

// 시험용
export function resetCrashGuardForTest() {
  installed = false;
  lastError = null;
  listeners.clear();
}
