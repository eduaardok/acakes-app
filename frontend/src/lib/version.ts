// Los pone vite.config.ts al compilar; "" si no se conocen (por ejemplo, en desarrollo).
declare const __VERSION_SITIO__: string;
declare const __REPO_GITHUB__: string;

export const VERSION_SITIO = __VERSION_SITIO__;
export const REPO_GITHUB = __REPO_GITHUB__;
