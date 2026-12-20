export function toggleFullscreen(): void {
  if (document.fullscreenElement !== null) {
    void document.exitFullscreen().catch(reportFailure);
    return;
  }

  void document.documentElement.requestFullscreen?.().catch(reportFailure);
}

const reportFailure = (error: unknown) => {
  console.warn("fullscreen is not available", error);
};
