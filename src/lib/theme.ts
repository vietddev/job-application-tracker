export const THEME_STORAGE_KEY = "harbor-theme";
export const THEME_COOKIE = "harbor-theme";

/** Runs before paint. Default is dark. localStorage wins, and the cookie mirrors it for the next server render. */
export const themeInitScript = `try{var k=${JSON.stringify(THEME_STORAGE_KEY)};var s=localStorage.getItem(k);var t=s==="light"||s==="dark"?s:"dark";var r=document.documentElement;r.classList.toggle("dark",t==="dark");r.style.colorScheme=t;var secure=location.protocol==="https:"?"; Secure":"";document.cookie=${JSON.stringify(THEME_COOKIE)}+"="+t+"; Path=/; Max-Age=31536000; SameSite=Lax"+secure}catch(e){document.documentElement.classList.add("dark")}`;

export function themeFromCookie(value: string | undefined) {
  return value === "light" ? "light" : "dark";
}
