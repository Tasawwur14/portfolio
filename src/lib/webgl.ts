let supported: boolean | undefined;

/** Some browsers and older devices have 3D graphics turned off. Only call this in the browser. */
export function hasWebGL(): boolean {
  if (supported === undefined) {
    const context = document.createElement('canvas').getContext('webgl2');
    supported = context !== null;
    context?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return supported;
}
