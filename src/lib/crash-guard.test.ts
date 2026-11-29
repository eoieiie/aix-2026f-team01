import { clearCrash, crashLine, getCrash, installCrashGuard, resetCrashGuardForTest, setCrash, subscribeCrash } from './crash-guard';

function fakeErrorUtils() {
  let handler: ((e: unknown, fatal?: boolean) => void) | undefined = jest.fn();
  const original = handler;
  return {
    original,
    api: {
      getGlobalHandler: () => handler,
      setGlobalHandler: (h: (e: unknown, fatal?: boolean) => void) => {
        handler = h;
      },
    },
    fire: (e: unknown, fatal?: boolean) => handler?.(e, fatal),
  };
}

describe('앱 꺼짐 막기', () => {
  beforeEach(() => {
    resetCrashGuardForTest();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('꺼지는 오류는 앱을 끄지 않고 화면에 넘긴다', () => {
    const eu = fakeErrorUtils();
    expect(installCrashGuard(eu.api)).toBe(true);
    const seen = jest.fn();
    subscribeCrash(seen);
    eu.fire(new TypeError("undefined is not an object (evaluating 'a.b')"), true);
    expect(eu.original).not.toHaveBeenCalled();
    expect(getCrash()?.message).toContain('undefined is not an object');
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('꺼지지 않는 오류는 원래 처리기에 그대로 맡긴다', () => {
    const eu = fakeErrorUtils();
    installCrashGuard(eu.api);
    const err = new Error('경고');
    eu.fire(err, false);
    expect(eu.original).toHaveBeenCalledWith(err, false);
    expect(getCrash()).toBeNull();
  });

  it('한 번만 설치한다. 처리기가 없는 환경에서는 아무것도 하지 않는다', () => {
    const eu = fakeErrorUtils();
    expect(installCrashGuard(eu.api)).toBe(true);
    expect(installCrashGuard(eu.api)).toBe(false);
    resetCrashGuardForTest();
    expect(installCrashGuard(undefined)).toBe(false);
  });

  it('다시 시도하면 오류를 지운다. 문자열 오류도 Error로 바꿔 둔다', () => {
    setCrash('문자열 오류');
    expect(getCrash()).toBeInstanceOf(Error);
    clearCrash();
    expect(getCrash()).toBeNull();
  });

  it('화면에 남기는 오류 한 줄은 종류와 문구를 붙이고, 길면 줄인다', () => {
    expect(crashLine(new TypeError('a is undefined'))).toBe('TypeError: a is undefined');
    expect(crashLine(new Error('그냥 오류'))).toBe('그냥 오류');
    expect(crashLine(new Error('가'.repeat(300)), 10)).toBe(`${'가'.repeat(10)}…`);
    expect(crashLine(null)).toBe('');
  });
});
