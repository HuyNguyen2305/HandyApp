export type VideoLink = {
  provider: 'youtube' | 'vimeo' | 'direct';
  id?: string;
  src?: string;
  startSeconds?: number;
  original: string;
};
