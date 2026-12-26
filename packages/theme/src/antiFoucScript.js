/**
 * Generates an inline anti-FOUC boot script for Next.js `_document` or HTML `<head>`.
 */
export function buildThemeBootScript({
  storagePrefix = 'locklab',
  defaultTheme = 'system',
  defaultStyle = 'auto',
  defaultPalette = 'iris'
} = {}) {
  const cfg = JSON.stringify({ storagePrefix, defaultTheme, defaultStyle, defaultPalette });
  return `(function(){try{var c=${cfg};var r=document.documentElement;var ua=navigator.userAgent||'';var t=localStorage.getItem(c.storagePrefix+'_theme')||c.defaultTheme;var s=localStorage.getItem(c.storagePrefix+'_style')||c.defaultStyle;var p=localStorage.getItem(c.storagePrefix+'_palette')||(/Android/i.test(ua)?'system':c.defaultPalette);var d=t==='dark'||(t==='system'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);r.classList.toggle('dark',d);r.classList.toggle('light',!d);r.style.colorScheme=d?'dark':'light';var es=(s==='glass'||s==='material'||s==='metro')?s:(/iPad|iPhone|iPod|Macintosh/.test(ua)?'glass':(/Windows NT/.test(ua)?'metro':'material'));r.classList.remove('style-glass','style-material','style-metro');r.classList.add('style-'+es);r.classList.add('palette-'+p);}catch(e){}})();`;
}
