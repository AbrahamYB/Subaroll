// Stands in for the Rust backend so the real interface files can load in the renderer.
(() => {
  const clip = {
    width: 1920, height: 1080, duration: 58, fps: '24/1', bitRate: 20000000, isHdr: false, bitDepth: 8,
    audioStreams: [{ language: 'eng', title: '' }],
  };
  const answers = {
    tool_status: { ok: true, platform: 'macos', videoEncoder: 'h264_videotoolbox', autoVideoEncoder10bit: 'hevc_videotoolbox', availableVideoEncoders: ['videotoolbox'], availableAv1Encoders: [], appleBurnAvailable: true },
    burn_quality_profile: { encoder: 'h264_videotoolbox', values: Array.from({ length: 41 }, (_, i) => `CQ ${Math.min(95, 60 + i)}`), hint: '' },
    probe: clip,
    discover_subtitles: [],
    inspect_subtitle: { lastCueSeconds: 52 },
    render_preview: { frame: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', fontCount: 0, subtitleError: null },
    check_for_update: { installedVersion: '1.4.0', update: null },
    plan_compression: { videoBitrate: 1, outputHeight: 1080, usesCpu: false },
  };
  window.__TAURI__ = {
    core: { invoke: async name => structuredClone(answers[name] ?? null), convertFileSrc: path => path },
    event: { listen: async () => () => {} },
  };
  localStorage.clear();
})();
