/**
 * Browser stand-in for @devvit/web/client, used only by `npm run preview:local`.
 * Never bundled into the Devvit build.
 */
const params = new URLSearchParams(location.search);

export const context = {
  username: params.get('user') === 'out' ? undefined : 'preview_driver',
};

const toastEl = () => {
  let el = document.getElementById('mock-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'mock-toast';
    el.setAttribute('role', 'status');
    el.style.cssText =
      'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#fff3d6;color:#14213d;padding:10px 16px;border-radius:12px;font:600 14px Poppins,sans-serif;z-index:99;box-shadow:0 4px 0 #e8124f';
    document.body.appendChild(el);
  }
  return el;
};

export const showToast = (t: string | { text: string }) => {
  const el = toastEl();
  el.textContent = typeof t === 'string' ? t : t.text;
  el.style.display = 'block';
  setTimeout(() => (el.style.display = 'none'), 2200);
};

export const showLoginPrompt = () =>
  showToast('(preview) Reddit login prompt would open');

export const requestExpandedMode = (_e: MouseEvent, entry: string) => {
  location.href = `/${entry}.html${location.search}`;
};

export const exitExpandedMode = () => {
  location.href = `/splash.html${location.search}`;
};

export const getWebViewMode = () =>
  location.pathname.includes('game') ? 'expanded' : 'inline';

export const navigateTo = (url: string) =>
  showToast(`(preview) navigate to ${url}`);
