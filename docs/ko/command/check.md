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
- `@returns` 태그가 누락되거나 실제 반환 타입과 일치하지 않는 함수

### 검사 대상

다음 선언 타입을 검사해요.

- **함수 선언** (`function`, 화살표 함수, 함수 표현식): `@param`, `@returns` 태그를 검증해요.
- **인터페이스** (`interface`): 프로퍼티와 메서드에 대한 `@property` 태그를 검증해요.
- **타입 별칭** (`type`): 객체 타입 리터럴의 프로퍼티에 대한 `@property` 태그를 검증해요.
- **객체 리터럴** (`const obj = { ... }`): 프로퍼티에 대한 `@property` 태그를 검증해요.

함수는 이렇게 읽어요.

- **오버로드 함수**: 함수 하나로 검사해요. JSDoc은 어느 선언에 있어도 돼요. 파라미터는 구현부와 비교해요. 구현부에는 모든 오버로드의 파라미터가 들어 있어요. 반환 타입은 선언 중 하나의 반환 타입과 같으면 올바른 것으로 봐요.
- **구조 분해 파라미터**: 속성 이름으로 하나씩 적거나(`@param baseUrl`), 객체에 이름을 붙여 한 객체로 적으면 돼요(`@param options`, `@param options.baseUrl`). 설명이 하나도 없으면 속성마다 누락으로 알려요. 나머지 요소(`{ baseUrl, ...rest }`)는 타입을 보고 거기에 담기는 속성을 찾아서 그 속성들을 요구해요. 패키지에서 온 타입처럼 속성을 알 수 없을 때는 나머지 요소 자체의 설명(`@param rest`)을 요구해요.
- **프로젝트 밖의 타입**: 파라미터의 속성은 그 타입을 프로젝트가 선언했을 때만 요구해요. 라이브러리 타입이나 `Response`, `AbortSignal`, 배열 같은 기본 타입의 속성은 요구하지 않아요.
- **따로 검사하는 타입**: 파라미터나 속성의 타입이 패키지가 entry point에서 내보내는 타입이면, 그 타입의 속성을 다시 요구하지 않아요. 속성 설명은 타입 쪽에 쓰고, 빠져 있으면 `check`가 타입 쪽에서 알려요. 내보내지 않는 타입은 쓰는 곳에서 속성을 요구해요.
- **안 쓰는 이름**: 문서에 적은 이름은 실제 타입에 없을 때만 '안 쓰는 것'으로 알려요. 상속받은 속성(`extends`)이나 교차 · 유틸리티 타입(`A & B`, `Omit<A, "x">`)의 속성을 적은 것은 인정해요. 타입이 `any`로 풀릴 때도 인정해요.
- **반환값이 없는 함수**: 반환 타입이 `void`, `undefined`, `never`, `Promise<void>`인 함수는 `@returns` 태그가 없어도 돼요. 그 밖의 함수는 컴포넌트를 포함해 모두 필요해요.
- **반환 타입**: 코드의 반환 타입에 `any`가 있으면 `@returns` 타입을 비교하지 않아요. `check`는 의존성의 타입을 읽지 않아서, 패키지에서 온 타입은 `any`로 보여요.

멤버의 주석이 생성된 문서에 이미 나오는 경우에는 `@property` 태그가 없어도 돼요.

- **인터페이스와 타입 별칭**: 멤버 바로 위에 JSDoc이 있는 경우예요. `build`가 시그니처에 그 주석을 함께 내보내요. 선언에 `@signature` 태그가 있으면 코드의 시그니처를 대신하기 때문에 해당하지 않아요.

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
| `Expected <type>, got <type>`    | `@returns` 태그의 타입이 실제 반환 타입과 일치하지 않아요.                               |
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

| 규칙          | 기본값    | 알리는 내용                                |
| ------------- | --------- | ------------------------------------------ |
| `public`      | `"error"` | `missing @public`                          |
| `param`       | `"error"` | `missing @param`, `unused @param`          |
| `property`    | `"error"` | `missing @property`, `unused @property`    |
| `returns`     | `"error"` | `missing @returns`                         |
| `returnsType` | `"warn"`  | `Expected <type>, got <type>`              |
| `example`     | `"warn"`  | `missing @example` (`@public` 함수만 검사) |

```javascript
export default {
  commands: {
    check: {
      rules: {
        public: "warn",
        returnsType: "off",
        example: "error",
      },
    },
  },
};
```
