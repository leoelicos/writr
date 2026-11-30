/**
 * Every new notebook starts with these notes, a nod to the 2022 original's
 * "Note 1 (Example)" / "Note 2 (Example)" seed rows, but useful.
 */
export const welcomeNotes: readonly { title: string; body: string; pinned: boolean }[] = [
  {
    title: 'Welcome to Writr 👋',
    pinned: true,
    body: [
      'Writr is a calm place for memos, lecture notes and to-dos.',
      '',
      '• Everything saves as you type. Watch the status next to the title.',
      '• Pin the notes you need most so they stay on top.',
      '• Search finds words in titles and note text.',
      '• Delete is forgiving: you get an Undo.',
      '',
      'Edit or delete this note whenever you like.',
    ].join('\n'),
  },
  {
    title: 'Open your notes on another device',
    pinned: false,
    body: [
      'There is no account to make. Your notebook has a private sync code instead.',
      '',
      '1. Open Sync in the top bar to see your code.',
      '2. On your other device, open Writr, choose Sync and enter the code.',
      '',
      'Anyone with the code can read and edit these notes, so keep it to yourself.',
    ].join('\n'),
  },
  {
    title: 'Study checklist (example)',
    pinned: false,
    body: [
      '[ ] Re-read chapter 4',
      '[ ] Summarise the lecture in five bullet points',
      '[ ] Write three questions for the tutorial',
      '',
      'Tip: Ctrl+S (or ⌘S) saves straight away.',
    ].join('\n'),
  },
];
