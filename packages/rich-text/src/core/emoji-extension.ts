import Emoji, { emojis, type EmojiItem } from '@tiptap/extension-emoji'

export { emojis, type EmojiItem }

/** Markdown 직렬화 포함 Emoji extension */
export const RichTextEmoji = Emoji.configure({
  emojis,
  enableEmoticons: true,
  forceFallbackImages: false,
}).extend({
  renderMarkdown: (node, _helpers) => {
    const name = (node.attrs as { name?: string } | undefined)?.name ?? ''
    const item = emojis.find(emoji => emoji.name === name)
    if (item?.emoji) {
      return item.emoji
    }
    if (name) {
      return `:${name}:`
    }
    return ''
  },
})

export function findEmojiByName(name: string): EmojiItem | undefined {
  return emojis.find(emoji => emoji.name === name)
}
