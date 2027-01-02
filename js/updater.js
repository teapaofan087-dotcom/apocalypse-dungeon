(function (global) {
  'use strict';

  const XLY = (global.XLY = global.XLY || {});

  const DEFAULT_VERSION = '3.3.2';
  const DEFAULT_BUILD_ID = '20270102p';

  const otaState = {
    initialized: false,
    checking: false,
    applying: false,
    supported: false,
    platform: 'web',
    currentVersion: DEFAULT_VERSION,
    currentBuildId: DEFAULT_BUILD_ID,
    bundledVersion: DEFAULT_VERSION,
    hasHotUpdate: false,
    hasUpdate: false,
    remoteVersion: null,
    remoteBuildId: null,
    notes: '',
    changedCount: 0,
    downloadBytes: 0,
    statusText: ''
  };

  function $(id) {
    return typeof document !== 'undefined' ? document.getElementById(id) : null;
  }

  function formatBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n <= 0) return '0 KB';
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  function getAndroidPlugin() {
    try {
      const cap = global.Capacitor;
      if (cap && cap.Plugins && cap.Plugins.HotUpdate) {
        return cap.Plugins.HotUpdate;
      }
    } catch (_) {}
    return null;
  }

  function isHttpOrigin() {
    try {
      const loc = global.location;
      return Boolean(loc && (loc.protocol === 'http:' || loc.protocol === 'https:'));
    } catch (_) {
      return false;
    }
  }

  async function fetchJson(url, opts) {
    if (typeof global.fetch !== 'function') throw new Error('fetch_unavailable');
    const resp = await global.fetch(url, Object.assign({ cache: 'no-store' }, opts || {}));
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok && !data.error) data.error = `http_${resp.status}`;
    return data;
  }

  async function getStatus() {
    const androidPlugin = getAndroidPlugin();
    if (androidPlugin && typeof androidPlugin.getStatus === 'function') {
      const res = await androidPlugin.getStatus();
      applyStatusSnapshot(res);
      return otaState;
    }

    if (isHttpOrigin()) {
      try {
        const res = await fetchJson('/api/ota/status');
        if (res && res.supported) {
          applyStatusSnapshot(res);
          return otaState;
        }
      } catch (_) {
        // Static web host (e.g., GitHub Pages) has no /api/ota/status endpoint
      }
      try {
        const m = await fetchJson(`./version.json?t=${Date.now()}`);
        if (m && m.version) {
          otaState.platform = 'web';
          otaState.supported = false;
          otaState.currentVersion = m.version;
          otaState.currentBuildId = m.buildId || DEFAULT_BUILD_ID;
        }
      } catch (_) {}
    }

    renderUi();
    return otaState;
  }

  function applyStatusSnapshot(res) {
    if (!res || typeof res !== 'object') return;
    if (res.supported !== undefined) otaState.supported = Boolean(res.supported);
    if (res.platform) otaState.platform = String(res.platform);
    if (res.currentVersion) otaState.currentVersion = String(res.currentVersion);
    if (res.currentBuildId) otaState.currentBuildId = String(res.currentBuildId);
    if (res.bundledVersion) otaState.bundledVersion = String(res.bundledVersion);
    if (res.hasHotUpdate !== undefined) otaState.hasHotUpdate = Boolean(res.hasHotUpdate);
    renderUi();
  }

  async function checkForUpdate(opts) {
    const silent = Boolean(opts && opts.silent);
    if (otaState.checking || otaState.applying) return otaState;
    otaState.checking = true;
    if (!silent) {
      otaState.statusText = '正在检查最新版本…';
      renderUi();
    }

    try {
      const androidPlugin = getAndroidPlugin();
      let res = null;
      if (androidPlugin && typeof androidPlugin.checkUpdate === 'function') {
        res = await androidPlugin.checkUpdate();
      } else if (otaState.supported && otaState.platform === 'desktop') {
        res = await fetchJson('/api/ota/check');
      } else if (isHttpOrigin()) {
        const remote = await fetchJson(`./version.json?t=${Date.now()}`);
        if (remote && remote.buildId) {
          const isNewer = String(remote.buildId) !== String(otaState.currentBuildId) && String(remote.buildId) > String(otaState.currentBuildId);
          res = {
            ok: true,
            supported: false,
            platform: 'web',
            currentVersion: otaState.currentVersion,
            currentBuildId: otaState.currentBuildId,
            hasUpdate: isNewer,
            remoteVersion: remote.version || otaState.currentVersion,
            remoteBuildId: remote.buildId,
            notes: remote.notes || '',
            changedCount: isNewer ? (remote.files ? remote.files.length : 1) : 0,
            downloadBytes: 0
          };
        }
      }

      if (res && res.ok) {
        applyStatusSnapshot(res);
        otaState.hasUpdate = Boolean(res.hasUpdate);
        otaState.remoteVersion = res.remoteVersion || null;
        otaState.remoteBuildId = res.remoteBuildId || null;
        otaState.notes = res.notes || '';
        otaState.changedCount = Number(res.changedCount || 0);
        otaState.downloadBytes = Number(res.downloadBytes || 0);

        if (otaState.hasUpdate) {
          const sizeStr = otaState.downloadBytes > 0 ? ` · ${formatBytes(otaState.downloadBytes)}` : '';
          const countStr = otaState.changedCount > 0 ? `（增量 ${otaState.changedCount} 个文件${sizeStr}）` : '';
          otaState.statusText = `✨ 发现新版 v${otaState.remoteVersion}${countStr}`;
          if (!silent && XLY.UI && XLY.UI.showPickupBanner) {
            XLY.UI.showPickupBanner('HOT UPDATE READY', `✨ 发现新版 v${otaState.remoteVersion}`, otaState.notes || '点击标题栏「立即热更新」无需重装秒升新版！', 'epic');
          }
        } else if (!silent) {
          otaState.statusText = `✅ 已是最新 v${otaState.currentVersion}`;
        }
      } else if (!silent) {
        otaState.statusText = '当前离线或无法连接更新源，可继续畅玩本地版';
      }
    } catch (_) {
      if (!silent) {
        otaState.statusText = '当前离线或无法连接更新源，可继续畅玩本地版';
      }
    } finally {
      otaState.checking = false;
      renderUi();
    }
    return otaState;
  }

  async function applyUpdate() {
    if (otaState.applying) return { ok: false, error: 'busy' };
    if (!otaState.supported) {
      // On web browsers, reload with cache-busting query string
      if (otaState.remoteBuildId && global.location) {
        try {
          const u = new URL(global.location.href);
          u.searchParams.set('v', otaState.remoteBuildId);
          global.location.href = u.toString();
          return { ok: true };
        } catch (_) {
          global.location.reload();
          return { ok: true };
        }
      }
      if (global.location) global.location.reload();
      return { ok: true };
    }

    otaState.applying = true;
    otaState.statusText = '⚡ 正在增量下载并校验 SHA-256…';
    renderUi();

    try {
      const androidPlugin = getAndroidPlugin();
      let res = null;
      if (androidPlugin && typeof androidPlugin.applyUpdate === 'function') {
        res = await androidPlugin.applyUpdate();
      } else if (otaState.platform === 'desktop') {
        res = await fetchJson('/api/ota/apply', { method: 'POST' });
      }

      if (res && res.ok) {
        otaState.hasUpdate = false;
        otaState.hasHotUpdate = true;
        otaState.currentVersion = res.version || otaState.remoteVersion || otaState.currentVersion;
        otaState.currentBuildId = res.buildId || otaState.remoteBuildId || otaState.currentBuildId;
        otaState.statusText = `✅ 热更新至 v${otaState.currentVersion} 成功，正在刷新进入新版…`;
        renderUi();
        if (!res.autoReloaded && global.location) {
          setTimeout(() => global.location.reload(), 450);
        }
        return res;
      }

      otaState.statusText = `热更新失败（${(res && res.error) || '网络异常'}），已保持当前版本不受影响`;
      return res || { ok: false };
    } catch (err) {
      otaState.statusText = `热更新异常（${(err && err.message) || '请稍后重试'}），原版本安全无损`;
      return { ok: false, error: (err && err.message) || 'apply_error' };
    } finally {
      otaState.applying = false;
      renderUi();
    }
  }

  async function resetToBundled() {
    if (!otaState.supported || otaState.applying) return { ok: false };
    otaState.applying = true;
    otaState.statusText = '正在还原内置原始版本…';
    renderUi();
    try {
      const androidPlugin = getAndroidPlugin();
      let res = null;
      if (androidPlugin && typeof androidPlugin.resetUpdate === 'function') {
        res = await androidPlugin.resetUpdate();
      } else if (otaState.platform === 'desktop') {
        res = await fetchJson('/api/ota/reset', { method: 'POST' });
      }
      if (res && res.ok) {
        otaState.hasHotUpdate = false;
        otaState.hasUpdate = false;
        otaState.statusText = '已还原内置版本，正在重新加载…';
        renderUi();
        if (!res.autoReloaded && global.location) {
          setTimeout(() => global.location.reload(), 350);
        }
        return res;
      }
      otaState.statusText = '还原失败，请稍后重试';
      return res || { ok: false };
    } catch (_) {
      otaState.statusText = '还原失败，请稍后重试';
      return { ok: false };
    } finally {
      otaState.applying = false;
      renderUi();
    }
  }

  function renderUi() {
    const platTag = otaState.platform === 'desktop'
      ? 'EXE 热更新'
      : (otaState.platform === 'android' ? 'APK 热更新' : '在线版');
    const hotSuffix = otaState.hasHotUpdate ? ' · 已热更' : '';
    const verLabel = `v${otaState.currentVersion} (${platTag}${hotSuffix})`;

    const titleBadge = $('ota-ver-badge');
    if (titleBadge) titleBadge.textContent = verLabel;

    const titleStatus = $('ota-status-text');
    if (titleStatus) {
      titleStatus.textContent = otaState.statusText || '';
      titleStatus.classList.toggle('hidden', !otaState.statusText);
      titleStatus.classList.toggle('ota-has-update', Boolean(otaState.hasUpdate));
    }

    const btnCheck = $('btn-ota-check');
    if (btnCheck) {
      btnCheck.disabled = otaState.checking || otaState.applying;
      btnCheck.textContent = otaState.checking ? '检查中…' : '🔄 检查更新';
    }

    const btnApply = $('btn-ota-apply');
    if (btnApply) {
      btnApply.classList.toggle('hidden', !otaState.hasUpdate);
      btnApply.disabled = otaState.applying;
      btnApply.textContent = otaState.applying
        ? '⚡ 更新中…'
        : (otaState.supported ? `⚡ 立即热更新 v${otaState.remoteVersion || ''}` : '🔄 刷新新版');
    }

    const btnReset = $('btn-ota-reset');
    if (btnReset) {
      btnReset.classList.toggle('hidden', !(otaState.supported && otaState.hasHotUpdate));
      btnReset.disabled = otaState.applying;
    }

    // Mirror state into Profile modal section
    const profVer = $('profile-ota-ver');
    if (profVer) profVer.textContent = `${verLabel} · Build ${otaState.currentBuildId}`;
    const profStatus = $('profile-ota-status');
    if (profStatus) {
      profStatus.textContent = otaState.statusText || (otaState.supported ? '支持应用内增量热更新，存档 100% 保留。' : '网页端刷新即可同步最新版本。');
    }
    const pCheck = $('btn-profile-ota-check');
    if (pCheck) {
      pCheck.disabled = otaState.checking || otaState.applying;
      pCheck.textContent = otaState.checking ? '检查中…' : '🔄 检查热更新';
    }
    const pApply = $('btn-profile-ota-apply');
    if (pApply) {
      pApply.classList.toggle('hidden', !otaState.hasUpdate);
      pApply.disabled = otaState.applying;
      pApply.textContent = otaState.applying ? '⚡ 更新中…' : '⚡ 立即热更新';
    }
    const pReset = $('btn-profile-ota-reset');
    if (pReset) {
      pReset.classList.toggle('hidden', !(otaState.supported && otaState.hasHotUpdate));
      pReset.disabled = otaState.applying;
    }
  }

  function bindUi() {
    const bind = (id, fn) => {
      const el = $(id);
      if (el && !el.dataset.otaBound) {
        el.dataset.otaBound = '1';
        el.addEventListener('click', () => {
          if (XLY.Audio && XLY.Audio.playUiClick) XLY.Audio.playUiClick();
          fn();
        });
      }
    };
    bind('btn-ota-check', () => checkForUpdate({ silent: false }));
    bind('btn-ota-apply', () => applyUpdate());
    bind('btn-ota-reset', () => resetToBundled());
    bind('btn-profile-ota-check', () => checkForUpdate({ silent: false }));
    bind('btn-profile-ota-apply', () => applyUpdate());
    bind('btn-profile-ota-reset', () => resetToBundled());
  }

  function init() {
    if (otaState.initialized) return;
    otaState.initialized = true;
    bindUi();
    renderUi();
    getStatus().then(() => {
      // Silent background check shortly after boot (gracefully quiet when offline)
      setTimeout(() => {
        checkForUpdate({ silent: true });
      }, 1800);
    }).catch(() => {});
  }

  XLY.Updater = {
    getState: () => ({ ...otaState }),
    formatBytes,
    getStatus,
    checkForUpdate,
    applyUpdate,
    resetToBundled,
    renderUi,
    init
  };
})(globalThis);
