/**
 * Normalizes accelerator modifier tokens per platform for registration and
 * display. Electron accepts both `Super` and `Command` on macOS (both mean
 * ⌘), but `Command` has no effect on Windows/Linux, and `Super` reads as
 * "Windows key" in the UI. Recordings now store the platform-native token;
 * this also upgrades settings written by older builds (and fixes the latent
 * case of a mac-written `Command+X` landing on a Windows machine).
 *
 * `CmdOrControl`/`CommandOrControl` are left untouched — they already adapt.
 */
export function acceleratorForPlatform(accelerator: string, isMac: boolean): string {
  if (isMac) {
    return accelerator.replace(/\b(Super|Meta|Cmd)\b/gi, 'Command')
  }
  return accelerator.replace(/\b(Super|Meta|Command|Cmd)\b/gi, 'Super')
}
