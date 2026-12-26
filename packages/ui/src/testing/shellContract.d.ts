export function assertLockLabShellContract(options: {
  page: any;
  expect: any;
  AxeBuilder?: any;
  baseUrl: string;
  primaryPath?: string;
  profilePath?: string;
  adminPath?: string;
  expectAdminLink?: boolean;
  storagePrefix?: string;
  styles?: string[];
  themes?: string[];
  checkHorizontalOverflow?: boolean;
  checkMobileHeader?: boolean;
}): Promise<void>;
export default assertLockLabShellContract;
