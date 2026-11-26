/**
 * All Devvit client effects go through this module, so the local preview
 * (tools/vite.preview.config.ts) can swap in a browser mock.
 * API: @devvit/web/client (effects/web-view-mode, login-prompt, show-toast).
 */
export {
  context,
  exitExpandedMode,
  getWebViewMode,
  navigateTo,
  requestExpandedMode,
  showLoginPrompt,
  showToast,
} from '@devvit/web/client';
