import { chromium } from 'playwright'

// Use a fresh browser profile for each suite. An installed Chrome can exercise
// native GPU drivers when benchmarking a machine with hardware acceleration.
export function launchGameBrowser() {
  return chromium.launch(
    process.env.VEILFALL_CHROME
      ? {
          channel: 'chrome',
          args: ['--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])],
        }
      : { args: ['--enable-unsafe-swiftshader'] },
  )
}
