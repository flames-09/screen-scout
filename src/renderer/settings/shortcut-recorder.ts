/**
 * Converts a browser KeyboardEvent into an Electron accelerator string
 * (e.g. "Shift+R", "Control+Alt+P"). Pure, unit-testable.
 */

export interface AcceleratorResult {
  ok: boolean
  accelerator?: string
  reason?: string
  cancelled?: boolean
}

const MODIFIER_ORDER = ['Command', 'Control', 'Alt', 'Shift', 'Super'] as const

const KEY_ALIASES: Record<string, string> = {
  ' ': 'Space',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  Escape: 'Esc',
  Enter: 'Enter',
  Tab: 'Tab',
  Backspace: 'Backspace',
  Insert: 'Insert',
  Delete: 'Delete',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown'
}

/**
 * Physical-key fallback. On macOS, Option (⌥) is a dead-key modifier:
 * Option+R produces '®' as event.key, which is useless in an accelerator.
 * KeyboardEvent.code identifies the PHYSICAL key, which is exactly what a
 * global hotkey should bind anyway.
 */
const CODE_ALIASES: Record<string, string> = {
  Space: 'Space',
  Minus: '-',
  Equal: '=',
  Backquote: '`',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Semicolon: ';',
  Quote: "'",
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\'
}

function baseFromCode(code: string | undefined): string | null {
  if (!code) return null
  const keyMatch = /^Key([A-Z])$/.exec(code)
  if (keyMatch) return keyMatch[1]
  const digitMatch = /^Digit([0-9])$/.exec(code)
  if (digitMatch) return digitMatch[1]
  return CODE_ALIASES[code] ?? null
}

/**
 * @param isMac selects the platform-correct token for the ⌘/Windows modifier:
 *   macOS accelerators use `Command` (also what Settings should display);
 *   elsewhere the Windows key is `Super`. Both register on their platform.
 */
export function acceleratorFromEvent(
  e: { key: string; code?: string; ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean },
  isMac = false
): AcceleratorResult {
  const raw = e.key
  if (raw === 'Escape') {
    return { ok: false, reason: 'Cancelled.', cancelled: true }
  }
  if (raw === 'Shift' || raw === 'Control' || raw === 'Alt' || raw === 'Meta') {
    return { ok: false, reason: 'Keep holding modifiers, then press a key.' }
  }

  let base: string | null = null
  const fromCode = baseFromCode(e.code)
  if (fromCode) {
    // Prefer the PHYSICAL key whenever it is known: global hotkeys bind
    // virtual keys, and raw characters lie on layouts where Option produces
    // dead-key glyphs (Option+R → '®') or where Shift+Comma reads '<'.
    base = fromCode
  } else if (raw.length === 1 && raw >= '!' && raw <= '~') {
    base = raw.toUpperCase() // printable ASCII letters, digits, punctuation
  } else if (/^F\d{1,2}$/.test(raw)) {
    base = raw
  } else if (KEY_ALIASES[raw]) {
    base = KEY_ALIASES[raw]
  }
  if (!base) {
    return { ok: false, reason: `The "${raw}" key can't be used in a shortcut. Try a letter, digit, or F-key.` }
  }

  // Ctrl/Cmd +/-/0 are reserved: they zoom the assistant popup (main maps
  // them to the persisted zoom). A global shortcut here would consume the
  // combo system-wide and silently kill the zoom keys. Guard the RESOLVED
  // base too: on layouts where the chord yields a dead character (QWERTZ
  // Ctrl+ß), `raw` is the glyph but the code resolves to Minus/Equal.
  if (
    (e.ctrlKey || e.metaKey) &&
    !e.altKey &&
    (['=', '+', '-', '0'].includes(raw) || ['=', '+', '-', '0'].includes(base))
  ) {
    return { ok: false, reason: 'Ctrl +/-/0 zoom the popup. Pick another combo.' }
  }

  const parts: string[] = []
  if (e.ctrlKey) parts.push('Control')
  if (e.altKey) parts.push('Alt')
  if (e.shiftKey) parts.push('Shift')
  if (e.metaKey) parts.push(isMac ? 'Command' : 'Super')

  // Require a modifier (or an F-key) — a bare letter would hijack typing.
  if (parts.length === 0 && !/^F\d+$/.test(base)) {
    return { ok: false, reason: 'Add a modifier such as Shift, Ctrl, or Alt.' }
  }

  const ordered = MODIFIER_ORDER.filter((m) => parts.includes(m))
  const accelerator = [...ordered, base].join('+')
  return { ok: true, accelerator }
}
