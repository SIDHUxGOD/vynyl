import '@workspace/api-client-react';

declare module '@workspace/api-client-react' {
  interface Track {
    _ytVideoId?: string;
    _artistBrowseId?: string | null;
  }
}