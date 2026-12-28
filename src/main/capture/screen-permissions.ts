/**
 * macOS Screen Recording permission (TCC) handling.
 *
 * The consent dialog can only be triggered by Chromium itself: the first
 * desktopCapturer.getSources() call registers the app with TCC and makes
 * macOS show its Screen Recording prompt (Electron's askForMediaAccess
 * covers only microphone/camera — passing 'screen' rejects). Without a
 * proactive warm-up the user first meets the prompt mid-capture, where the
 * popup is hidden and the selection appears to silently do nothing.
 *
 * Statuses (systemPreferences.getMediaAccessStatus('screen')):
 *  - 'not-determined' → the dialog has never been shown: warm up now.
 *  - 'granted' | 'unknown' → nothing to do.
 *  - 'denied' | 'restricted' → macOS never re-prompts from the app; the
 *    capture-time gate shows the System Settings instructions instead.
 */

export type ScreenPermissionAction = 'warm-up' | 'proceed' | 'blocked'

export function screenPermissionAction(status: string): ScreenPermissionAction {
  if (status === 'not-determined') return 'warm-up'
  if (status === 'denied' || status === 'restricted') return 'blocked'
  return 'proceed'
}

export interface ScreenPermissionDeps {
  platform: NodeJS.Platform
  getStatus(): string
  /** Warms up desktopCapturer so TCC shows its consent dialog. */
  warmUp(): Promise<unknown>
  onOutcome?(result: { action: ScreenPermissionAction; status: string; warmUpFailed: boolean }): void
}

/**
 * First-launch prompt: on macOS with undetermined status, make the warm-up
 * desktopCapturer call that triggers the consent dialog. Fire-and-forget
 * safe — never throws, and startup never waits on the system dialog.
 */
export async function ensureScreenRecordingPermission(deps: ScreenPermissionDeps): Promise<void> {
  try {
    if (deps.platform !== 'darwin') return
    if (screenPermissionAction(deps.getStatus()) !== 'warm-up') return
    let warmUpFailed = false
    try {
      await deps.warmUp()
    } catch {
      // getSources rejects while consent is pending or was just denied; the
      // goal was triggering the prompt, so swallow and report the status.
      warmUpFailed = true
    }
    const finalStatus = deps.getStatus()
    deps.onOutcome?.({ action: screenPermissionAction(finalStatus), status: finalStatus, warmUpFailed })
  } catch {
    // The never-throw contract covers every injected dependency too — a
    // throwing getStatus or onOutcome callback must not crash startup.
  }
}
