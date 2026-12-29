/**
 * The parameters of a story that opens an overlay. On a Docs page it draws in its own frame, so a
 * popover or an open listbox covers that frame and not the page around it (docs/STORYBOOK.md).
 */
export const OVERLAY_STORY = { docs: { story: { inline: false, height: '420px' } } } as const
