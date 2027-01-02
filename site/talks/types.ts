export interface Turn {
  ask: string;
  say: string;
  lead?: string;
  scene?: string;
  sceneTitle?: string;
  lesson?: { title: string; content: string };
}

export interface Talk {
  slug: string;
  turns: Turn[];
  quiz: { ask: string; lead: string; say: string; options: { text: string; say: string; correct?: boolean }[] };
}
