# docflow check

export된 함수, 클래스, 인터페이스, 타입에서 `@public` JSDoc 태그가 없거나 `@param`/`@property`/`@returns` 태그가 누락된 것들을 찾아서 알려줘요.

## 예제

### 기본 사용법

현재 워크스페이스의 모든 패키지에서 JSDoc이 누락된 export들을 검사해요.

```bash
docflow check
```

### 특정 엔트리 포인트만 검사

설정 파일에서 검사할 엔트리 포인트를 지정한 경우에 사용되는 필드에요.

```javascript
export default {
  commands: {
    check: {
      entryPoints: ["packages/core/src/index.ts"],
    },
  },
};
```

## 내부 동작

한 번에 모든 API를 문서화하는 것은 어려워요. 점진적으로 문서화를 진행하면서 놓친 부분이 있는지 확인할 때 사용하는 명령어예요.

`check` 커맨드는 각 패키지의 export된 선언들을 검사해서 다음 항목들을 리포트해요.

- `@public` 태그가 없는 선언
- 함수에서 `@param` 태그가 누락되거나 불필요한 `@param` 태그가 있는 선언
- 인터페이스, 타입 별칭, 객체 리터럴에서 `@property` 태그가 누락되거나 불필요한 `@property` 태그가 있는 선언
- `@returns` 태그가 누락된 함수

### 검사 대상

다음 선언 타입을 검사해요.

- **함수 선언** (`function`, 화살표 함수, 함수 표현식): `@param`, `@returns` 태그를 검증해요.
- **인터페이스** (`interface`): 프로퍼티와 메서드에 대한 `@property` 태그를 검증해요.
- **타입 별칭** (`type`): 객체 타입 리터럴의 프로퍼티와 메서드에 대한 `@property` 태그를 검증해요.
- **객체 리터럴** (`const obj = { ... }`): 프로퍼티와 메서드에 대한 `@property` 태그를 검증해요.

#### JSDoc 쓰는 법

- **구조 분해 파라미터**: 프로퍼티를 하나씩 적거나, 객체에 이름을 붙여 적어요.

  ```ts
  // 하나씩
  /**
   * @public
   * @param baseUrl - 기본 URL
   */
  export function request({ baseUrl }: Options) {}

  // 한 객체로
  /**
   * @public
   * @param options - 옵션
   * @param options.baseUrl - 기본 URL
   */
  export function request({ baseUrl }: Options) {}
  ```

  나머지 요소(`{ baseUrl, ...rest }`)는 거기에 담기는 프로퍼티를 적어요. 패키지에서 온 타입처럼 타입에서 프로퍼티를 알 수 없으면 나머지 요소 자체를 적어요(`@param rest`).

- **이름을 알 수 없는 타입**: 타입에 확실히 없는 이름만 `unused`로 알려요.

  ```ts
  interface User {
    id: string;
  }

  // 알려요: `User`에는 `nickname`이 없어요
  /**
   * @public
   * @param user - 인사할 사용자
   * @param user.id - 사용자 번호
   * @param user.nickname - 별명
   */
  export function greetUser(user: User): void {}

  // 알리지 않아요: 호출하는 쪽이 `nickname`이 있는 값을 넘길 수 있어요
  /**
   * @public
   * @param user - 인사할 사용자
   * @param user.id - 사용자 번호
   * @param user.nickname - 별명
   */
  export function greetAnyone<T extends User>(user: T): void {}
  ```

  첫 번째 함수에서만 `unused @param 'user.nickname'`이 나와요. `Record<string, string>`처럼 아무 이름이나 받는 타입이나, `unknown`처럼 속성을 알 수 없는 타입도 알리지 않아요.

- **오버로드 함수**: 어느 선언에든 JSDoc 하나만 쓰면 돼요. 파라미터는 구현부의 이름으로 적어요. 구현부는 몸체가 있는 마지막 선언이에요. 모든 오버로드를 받기 때문에 모든 오버로드의 파라미터를 갖고 있어요.

  ```ts
  /**
   * @public
   * @param dateOrTimestamp - 날짜, 또는 밀리초 단위 시각
   * @returns 형식을 맞춘 날짜
   */
  export function formatDate(date: Date): string;
  export function formatDate(timestamp: number): string;
  export function formatDate(dateOrTimestamp: Date | number): string {
    // ...
  }
  ```

  첫 번째 오버로드의 이름(`date`)으로 적으면 `missing @param for 'dateOrTimestamp'`와 `unused @param 'date'`가 나와요.

- **자기 주석이 있는 멤버**: 인터페이스나 객체 타입의 멤버 바로 위에 JSDoc이 있으면 `@property` 태그가 없어도 돼요. 생성된 문서의 시그니처에 그 주석이 함께 나와요.

  ```ts
  /**
   * @public
   */
  export interface FetchOptions {
    /** 요청을 보낼 주소예요. */
    url: string;
    /** 기다릴 최대 시간(ms)이에요. */
    timeoutMs?: number;
  }
  ```

  `@signature`를 쓰면 코드 대신 직접 적은 시그니처가 문서에 나와서 멤버 주석이 보이지 않아요. 이때는 `@property` 태그가 필요해요.

- **반환값이 없는 함수**: 반환 타입이 `void`, `undefined`, `never`, `Promise<void>`이면 `@returns` 태그가 없어도 돼요.

  ```ts
  /**
   * @public
   * @param message - 남길 메시지
   */
  export function log(message: string): void {}
  ```

#### 알리지 않는 것

- 다른 객체를 펼쳐서 넣은 프로퍼티(`{ ...shared }`)와, 이름을 계산해서 정하는 프로퍼티(`{ [key]: value }`)의 누락
- 라이브러리나 기본 타입(`Response`, `AbortSignal`, 배열)의 프로퍼티
- entry point에서 함께 내보내는 타입의 프로퍼티. 그 타입 쪽에서 알려요.
- 코드에는 직접 적혀 있지 않지만 실제 타입에는 있는 프로퍼티의 설명. 예를 들어 상속받은 프로퍼티예요.

### 내부 동작 과정

`docflow check` 명령어가 실행될 때 내부적으로 진행되는 절차는 다음과 같아요.

1. **설정 파일 로드**: `docflow.config.js` 파일에서 프로젝트 설정을 읽어와요.
2. **워크스페이스 패키지 탐색**: 설정된 include/exclude 패턴에 따라 대상 패키지들을 찾아요.
3. **각 패키지별 처리**:
   - TypeScript 설정을 로드하고 소스 파일들을 파싱해요.
   - 엔트리 포인트 파일들만 필터링해요. (기본값은 package.json의 main, module, exports 필드에요.)
   - export되는 선언들만 추출해서 barrel re-export는 제외시켜요.
   - `@public` JSDoc 태그가 없는 선언들을 찾아서 리포트해요.
   - `@public` 태그가 있는 선언들에 대해 `@param`, `@property`와 `@returns` 태그를 검증해요.

### 출력 예시

다음과 같은 형태로 검사 결과를 보여줘요.

```bash
npx docflow check
📝 core processing...
❌ core has missing JSDoc:
  - packages/core/index.ts:fetchData - missing @public
  - packages/core/utils.ts:processData - missing @param for 'input'
  - packages/core/utils.ts:processData - missing @returns
  - packages/core/types.ts:Config - missing @property for 'host'

📝 math processing...
✅ math has JSDoc for all exports
```

- ✅ 모든 export에 `@public` 태그가 있고, `@param`/`@property`/`@returns` 검증을 통과한 경우
- ❌ 문제가 있는 export가 있는 경우, 파일 경로·심볼명·에러 메시지를 표시해요
- ⚠️ 수준이 `"warn"`인 규칙에 걸린 경우예요. 종료 코드는 바뀌지 않아요. [`rules`](#rules) 옵션을 참고하세요.

```bash
⚠️ core has JSDoc warnings:
  - packages/core/utils.ts:processData - missing @example
```

### 에러 타입

| 에러                             | 설명                                                                                     |
| -------------------------------- | ---------------------------------------------------------------------------------------- |
| `missing @public`                | `@public` 태그가 없어요. `@deprecated`가 붙은 선언에도 필요해요.                         |
| `missing @param for '<name>'`    | 코드에 존재하는 함수 파라미터에 대한 `@param` 태그가 없어요.                             |
| `unused @param '<name>'`         | 코드에 존재하지 않는 함수 파라미터에 대한 `@param` 태그가 있어요.                        |
| `missing @property for '<name>'` | 코드에 존재하는 프로퍼티에 대한 `@property` 태그가 없어요.                               |
| `unused @property '<name>'`      | 코드에 존재하지 않는 프로퍼티에 대한 `@property` 태그가 있어요.                          |
| `missing @returns`               | 함수에 `@returns` 태그가 없어요. `@return`도 같은 태그로 읽어요.                         |
| `missing @example`               | `@public` 함수에 `@example` 태그가 없어요. 설명 안의 코드 블록은 태그를 대신하지 않아요. |

## 설정 옵션

### entryPoints

- **타입**: `string[]`
- **기본값**: package.json의 main, module, exports에서 자동 감지
- **설명**: 검사할 엔트리 포인트 파일들이에요. 지정하지 않으면 package.json에서 자동으로 찾아요.

### rules

- **타입**: `{ [규칙]: "off" | "warn" | "error" }`
- **설명**: 규칙마다 수준을 정해요. `check`를 단계적으로 도입할 때 써요.
  - `"off"`: 알리지 않아요.
  - `"warn"`: ⚠️ 로 표시해요. 종료 코드는 바뀌지 않아요.
  - `"error"`: ❌ 로 표시하고, 종료 코드 1로 끝나요.

| 규칙       | 기본값    | 알리는 내용                                |
| ---------- | --------- | ------------------------------------------ |
| `public`   | `"error"` | `missing @public`                          |
| `param`    | `"error"` | `missing @param`, `unused @param`          |
| `property` | `"error"` | `missing @property`, `unused @property`    |
| `returns`  | `"error"` | `missing @returns`                         |
| `example`  | `"warn"`  | `missing @example` (`@public` 함수만 검사) |

다른 규칙은 `@public`이 있는 선언만 검사해요. `public: "off"`로 두면 `@public`이 없는 선언은 아무것도 검사하지 않아요.

```javascript
// check를 단계적으로 도입할 때: 처음에는 @public 누락을 경고로만 알려요
export default {
  commands: {
    check: {
      rules: {
        public: "warn",
      },
    },
  },
};
```
