import { describe, expect, it, vi } from 'vitest'
import { ensureScreenRecordingPermission, screenPermissionAction } from '../src/main/capture/screen-permissions'

describe('screenPermissionAction', () => {
  it('maps the five TCC statuses', () => {
    expect(screenPermissionAction('not-determined')).toBe('warm-up')
    expect(screenPermissionAction('granted')).toBe('proceed')
    expect(screenPermissionAction('unknown')).toBe('proceed')
    expect(screenPermissionAction('denied')).toBe('blocked')
    expect(screenPermissionAction('restricted')).toBe('blocked')
  })

  it('treats anything unexpected as proceed (never dead-end capture)', () => {
    expect(screenPermissionAction('')).toBe('proceed')
    expect(screenPermissionAction('weird-future-status')).toBe('proceed')
  })
})

describe('ensureScreenRecordingPermission', () => {
  const baseDeps = { getStatus: () => 'granted', warmUp: vi.fn(async () => []) }

  it('is a no-op off macOS', async () => {
    const getStatus = vi.fn(() => 'not-determined')
    const warmUp = vi.fn(async () => [])
    await ensureScreenRecordingPermission({ ...baseDeps, platform: 'win32', getStatus, warmUp })
    await ensureScreenRecordingPermission({ ...baseDeps, platform: 'linux', getStatus, warmUp })
    expect(getStatus).not.toHaveBeenCalled()
    expect(warmUp).not.toHaveBeenCalled()
  })

  it('warms up exactly once on not-determined and reports the final status', async () => {
    const getStatus = vi.fn(() => 'not-determined')
    const warmUp = vi.fn(async () => [])
    const onOutcome = vi.fn()
    await ensureScreenRecordingPermission({ platform: 'darwin', getStatus, warmUp, onOutcome })
    expect(warmUp).toHaveBeenCalledTimes(1)
    // The status stays not-determined until the user answers the dialog, so
    // the outcome echoes that (diagnostics hook, not a gate).
    expect(onOutcome).toHaveBeenCalledWith({ action: 'warm-up', status: 'not-determined', warmUpFailed: false })
  })

  it('does not warm up when already granted or denied', async () => {
    for (const status of ['granted', 'denied', 'unknown', 'restricted']) {
      const warmUp = vi.fn(async () => [])
      await ensureScreenRecordingPermission({ platform: 'darwin', getStatus: () => status, warmUp })
      expect(warmUp).not.toHaveBeenCalled()
    }
  })

  it('swallows a warm-up rejection and still reports (the prompt was the point)', async () => {
    const getStatus = vi.fn(() => 'not-determined')
    const warmUp = vi.fn(async () => {
      throw new Error('consent pending')
    })
    const onOutcome = vi.fn()
    await expect(
      ensureScreenRecordingPermission({ platform: 'darwin', getStatus, warmUp, onOutcome })
    ).resolves.toBeUndefined()
    expect(onOutcome).toHaveBeenCalledWith({ action: 'warm-up', status: 'not-determined', warmUpFailed: true })
  })

  it('reports blocked when the status flips to denied after the warm-up', async () => {
    let status = 'not-determined'
    const onOutcome = vi.fn()
    await ensureScreenRecordingPermission({
      platform: 'darwin',
      getStatus: () => status,
      warmUp: async () => {
        status = 'denied'
      },
      onOutcome
    })
    expect(onOutcome).toHaveBeenCalledWith({ action: 'blocked', status: 'denied', warmUpFailed: false })
  })

  it('never rejects even when injected dependencies throw', async () => {
    // getStatus throwing on the pre-check…
    await expect(
      ensureScreenRecordingPermission({
        platform: 'darwin',
        getStatus: () => {
          throw new Error('tcc exploded')
        },
        warmUp: vi.fn(async () => [])
      })
    ).resolves.toBeUndefined()

    // …and onOutcome throwing must be swallowed too (never-throw contract).
    const warmUp = vi.fn(async () => [])
    await expect(
      ensureScreenRecordingPermission({
        platform: 'darwin',
        getStatus: () => 'granted',
        warmUp,
        onOutcome: () => {
          throw new Error('callback bug')
        }
      })
    ).resolves.toBeUndefined()
    expect(warmUp).not.toHaveBeenCalled()
  })
})
