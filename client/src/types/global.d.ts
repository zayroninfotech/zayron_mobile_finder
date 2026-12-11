// Google Identity Services (GIS) Type Declarations
// https://developers.google.com/identity/gsi/web/reference/js-reference

interface GoogleAccountsId {
  initialize(config: GoogleIdConfiguration): void;
  renderButton(
    parent: HTMLElement,
    options: GoogleButtonConfiguration,
  ): void;
  prompt(
    momentListener?: PromptMomentNotification,
    options?: PromptOptions,
  ): void;
  cancel(): void;
  disableAutoSelect(): void;
  storeCredential(credential: Credential, callback: () => void): void;
  revoke(hint: string, callback: () => void): void;
}

interface GoogleIdConfiguration {
  client_id: string;
  auto_select?: boolean;
  callback?: (response: CredentialResponse) => void;
  login_uri?: string;
  native_callback?: (response: CredentialResponse) => void;
  cancel_on_tap_outside?: boolean;
  prompt_parent_id?: string;
  nonce?: string;
  context?: "signin" | "signup" | "use";
  state_cookie_domain?: string;
  ux_mode?: "popup" | "redirect";
  allowed_parent_origin?: string | string[];
  intermediate_iframe_close_callback?: () => void;
  itp_support?: boolean;
  use_fedcm_for_prompt?: boolean;
  auto_prompt?: boolean;
  fedcm_prompt_mode?: "browser_default" | "force_prompt";
}

interface GoogleButtonConfiguration {
  type?: "standard" | "icon" | "icon_only";
  theme?: "outline" | "filled_blue" | "filled_black";
  size?: "large" | "medium" | "small";
  text?: "signin_with" | "signup_with" | "continue_with" | "signin" | "continue" | "signup";
  shape?: "rectangular" | "pill" | "circle" | "square";
  logo_alignment?: "left" | "center";
  width?: string | number;
  locale?: string;
  click_listener?: () => void;
}

interface CredentialResponse {
  credential: string;
  select_by: string;
  client_id: string;
}

interface PromptMomentNotification {
  isDisplayMoment: () => boolean;
  isDisplayed: () => boolean;
  isNotDisplayed: () => boolean;
  getNotDisplayedReason: () =>
    | "browser_not_supported"
    | "invalid_client"
    | "missing_client_id"
    | "opt_out_or_no_session"
    | "secure_http_required"
    | "suppressed_by_user"
    | "unregistered_origin"
    | "unknown_reason";
  isSkippedMoment: () => boolean;
  getSkippedReason: () =>
    | "auto_cancel"
    | "user_cancel"
    | "tap_outside"
    | "issuer_cancel"
    | "flow_restarted";
  isDismissedMoment: () => boolean;
  getDismissedReason: () =>
    | "credential_returned"
    | "cancel_called"
    | "flow_restarted";
  getMomentType: () => "display" | "skipped" | "dismissed";
}

interface PromptOptions {
  auto_select?: boolean;
  cancel_on_tap_outside?: boolean;
}

interface Credential {
  type: "password" | "federated";
  id: string;
  password?: string;
  provider?: string;
  token?: string;
}

interface Window {
  google?: {
    accounts: {
      id: GoogleAccountsId;
      oauth2: {
        initTokenClient: (config: TokenClientConfig) => TokenClient;
        initCodeClient: (config: CodeClientConfig) => CodeClient;
      };
    };
  };
}

interface TokenClientConfig {
  client_id: string;
  scope: string | string[];
  callback: (response: TokenResponse) => void;
  error_callback?: (error: TokenError) => void;
  access_type?: "online" | "offline";
  prompt?: "consent" | "select_account" | "";
  enable_granular_consent?: boolean;
  enable_serial_consent?: boolean;
  state?: string;
  ux_mode?: "popup" | "redirect";
  redirect_uri?: string;
  include_granted_scopes?: boolean;
  login_hint?: string;
  hd?: string;
}

interface TokenClient {
  requestAccessToken(options?: { prompt?: string }): void;
}

interface TokenResponse {
  access_token: string;
  expires_in: number;
  hd?: string;
  prompt?: string;
  token_type: string;
  scope: string;
  state?: string;
  error?: string;
  error_description?: string;
  error_uri?: string;
}

interface TokenError {
  error: string;
  error_description?: string;
  error_uri?: string;
}

interface CodeClientConfig {
  client_id: string;
  scope: string | string[];
  callback: (response: CodeResponse) => void;
  error_callback?: (error: TokenError) => void;
  access_type?: "online" | "offline";
  prompt?: "consent" | "select_account" | "";
  enable_granular_consent?: boolean;
  enable_serial_consent?: boolean;
  state?: string;
  ux_mode?: "popup" | "redirect";
  redirect_uri?: string;
  include_granted_scopes?: boolean;
  login_hint?: string;
  hd?: string;
}

interface CodeClient {
  requestCode(options?: { prompt?: string }): void;
}

interface CodeResponse {
  code: string;
  scope: string;
  state?: string;
  error?: string;
  error_description?: string;
  error_uri?: string;
}