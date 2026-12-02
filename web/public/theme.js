(() => {
  let preference = 'system';
  try {
    const saved = localStorage.getItem('video-collection-theme');
    if (saved === 'light' || saved === 'dark') preference = saved;
  } catch {}
  const theme = preference === 'system'
    ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : preference;
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.themePreference = preference;
  document.documentElement.style.colorScheme = theme;
  document.documentElement.style.backgroundColor = theme === 'dark' ? '#141a23' : '#eff3f8';
  window.desktopTheme?.setPreference(preference);
})();
