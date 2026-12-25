const ALLOWED_FONT_HOSTS = new Set(['fonts.gstatic.com'])
const FONT_FETCH_TIMEOUT_MS = 5_000

export async function loadGoogleFont(font: string, text: string) {
  const url = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font)}:wght@600&text=${encodeURIComponent(
    text.slice(0, 160),
  )}&display=swap`

  const cssRes = await fetch(url, {
    signal: AbortSignal.timeout(FONT_FETCH_TIMEOUT_MS),
    headers: {
      // Use older Firefox UA to get TTF instead of WOFF2
      'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64; rv:27.0) Gecko/20100101 Firefox/27.0',
    },
  })
  if (!cssRes.ok) {
    throw new Error(`Failed to load Google Font CSS (${cssRes.status})`)
  }
  const css = await cssRes.text()

  // Match any font URL, regardless of format
  const fontUrl = css.match(/src: url\((.+?)\)/)?.[1]

  if (!fontUrl) {
    throw new Error(`Failed to extract font URL from CSS`)
  }

  const parsedFontUrl = new URL(fontUrl)
  if (parsedFontUrl.protocol !== 'https:' || !ALLOWED_FONT_HOSTS.has(parsedFontUrl.hostname)) {
    throw new Error(`Refusing to fetch font from untrusted host: ${parsedFontUrl.hostname}`)
  }

  const res = await fetch(parsedFontUrl, { signal: AbortSignal.timeout(FONT_FETCH_TIMEOUT_MS) })
  if (!res.ok) {
    throw new Error(`Failed to load font (${res.status})`)
  }

  return res.arrayBuffer()
}
