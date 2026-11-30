/**
 * 운영자 권한표 (정리문서 7장) — 역할 4개 × 기능 10개
 *
 * 권한 검사는 서버에서 이 표로만 합니다. (CLAUDE.md 규칙 3)
 * 표 자체는 @meets/shared에 있어서 운영 화면의 메뉴도 같은 표를 씁니다.
 */
export {
  ADMIN_FUNCTIONS,
  ADMIN_ROLES,
  isAllowed,
  PERMISSION_TABLE,
  type Access,
  type AdminAction,
  type AdminFunction,
  type AdminRoleName,
} from '@meets/shared';
