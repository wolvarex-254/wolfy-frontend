// Bundled fallback copy of the bot command registry.
// Used when no backend URL is configured, or GET /api/commands fails.
// Shape matches the backend response: an array of
// { category, name, usage, description, example }.
// `name` is the command word without prefix; `usage` shows the
// full form with the default "." prefix.
export const COMMAND_CATEGORIES = ['Group', 'Owner', 'Automation', 'Media & Utilities']

export const COMMANDS = [
  // ---- Group ----
  { category: 'Group', name: 'menu', usage: '.menu', description: 'Show the bot menu with every command grouped by category.', example: '.menu' },
  { category: 'Group', name: 'help', usage: '.help [command]', description: 'Show help for one command, or the full command list when no command is given.', example: '.help tagall' },
  { category: 'Group', name: 'groupinfo', usage: '.groupinfo', description: 'Show this group\'s name, description, member count and creation date.', example: '.groupinfo' },
  { category: 'Group', name: 'tagall', usage: '.tagall [message]', description: 'Mention every member of the group, with an optional message.', example: '.tagall Meeting at 8pm' },
  { category: 'Group', name: 'hidetag', usage: '.hidetag [message]', description: 'Mention every member of the group without showing the tags in the message.', example: '.hidetag Please read the pinned message' },
  { category: 'Group', name: 'link', usage: '.link', description: 'Get this group\'s invite link.', example: '.link' },
  { category: 'Group', name: 'revoke', usage: '.revoke', description: 'Reset this group\'s invite link so the old link stops working.', example: '.revoke' },
  { category: 'Group', name: 'setdesc', usage: '.setdesc [text]', description: 'Change this group\'s description.', example: '.setdesc Official group for Wolfy users' },
  { category: 'Group', name: 'add', usage: '.add [number]', description: 'Add a member to the group by phone number.', example: '.add 254712345678' },
  { category: 'Group', name: 'kick', usage: '.kick [@user]', description: 'Remove a member from the group.', example: '.kick @254712345678' },
  { category: 'Group', name: 'promote', usage: '.promote [@user]', description: 'Make a member a group admin.', example: '.promote @254712345678' },
  { category: 'Group', name: 'demote', usage: '.demote [@user]', description: 'Remove admin rights from a group admin.', example: '.demote @254712345678' },
  { category: 'Group', name: 'mute', usage: '.mute', description: 'Close the group so only admins can send messages.', example: '.mute' },
  { category: 'Group', name: 'unmute', usage: '.unmute', description: 'Open the group so every member can send messages again.', example: '.unmute' },
  { category: 'Group', name: 'welcome', usage: '.welcome on|off', description: 'Turn the welcome message for new members on or off.', example: '.welcome on' },
  { category: 'Group', name: 'antilink', usage: '.antilink on|off', description: 'Turn automatic deletion of group invite links on or off.', example: '.antilink on' },
  { category: 'Group', name: 'warn', usage: '.warn [@user]', description: 'Give a member a warning. Reaching the warn limit removes them from the group.', example: '.warn @254712345678' },
  { category: 'Group', name: 'setwarn', usage: '.setwarn [count]', description: 'Set how many warnings a member gets before being removed.', example: '.setwarn 3' },

  // ---- Owner ----
  { category: 'Owner', name: 'setbotname', usage: '.setbotname [name]', description: 'Change the bot\'s display name.', example: '.setbotname Wolfy' },
  { category: 'Owner', name: 'setprefix', usage: '.setprefix [symbol]', description: 'Change the character that starts every command.', example: '.setprefix !' },
  { category: 'Owner', name: 'mode', usage: '.mode public|private|self', description: 'Switch who the bot answers: everyone, only the owner, or only in groups.', example: '.mode private' },
  { category: 'Owner', name: 'restart', usage: '.restart', description: 'Restart the bot process.', example: '.restart' },
  { category: 'Owner', name: 'block', usage: '.block [@user]', description: 'Block a user so the bot ignores their messages.', example: '.block @254712345678' },
  { category: 'Owner', name: 'unblock', usage: '.unblock [@user]', description: 'Unblock a user so the bot answers them again.', example: '.unblock @254712345678' },
  { category: 'Owner', name: 'alive', usage: '.alive', description: 'Check that the bot is running and see its uptime.', example: '.alive' },
  { category: 'Owner', name: 'ping', usage: '.ping', description: 'Measure the bot\'s response time.', example: '.ping' },

  // ---- Automation ----
  { category: 'Automation', name: 'autoread', usage: '.autoread on|off', description: 'Turn automatic blue ticks (marking messages as read) on or off.', example: '.autoread on' },
  { category: 'Automation', name: 'autotyping', usage: '.autotyping on|off', description: 'Turn the automatic typing indicator on or off.', example: '.autotyping on' },
  { category: 'Automation', name: 'autoreact', usage: '.autoreact on|off', description: 'Turn automatic emoji reactions to incoming messages on or off.', example: '.autoreact on' },
  { category: 'Automation', name: 'autobio', usage: '.autobio on|off', description: 'Turn automatic rotation of the bot\'s WhatsApp bio on or off.', example: '.autobio on' },

  // ---- Media & Utilities ----
  { category: 'Media & Utilities', name: 'tosticker', usage: '.tosticker', description: 'Turn a replied-to image or short video into a sticker.', example: '.tosticker' },
  { category: 'Media & Utilities', name: 'toimage', usage: '.toimage', description: 'Turn a replied-to sticker back into an image.', example: '.toimage' },
  { category: 'Media & Utilities', name: 'toaudio', usage: '.toaudio', description: 'Turn a replied-to video into an audio file.', example: '.toaudio' },
  { category: 'Media & Utilities', name: 'tts', usage: '.tts [text]', description: 'Turn text into a voice note.', example: '.tts Hello, this is Wolfy' },
  { category: 'Media & Utilities', name: 'qr', usage: '.qr [text]', description: 'Generate a QR code for a link or any text.', example: '.qr https://wolfy.example.com' },
  { category: 'Media & Utilities', name: 'sticker', usage: '.sticker [pack]', description: 'Send a sticker from a sticker pack.', example: '.sticker wolfy' },
  { category: 'Media & Utilities', name: 'ping', usage: '.ping', description: 'Measure the bot\'s response time.', example: '.ping' },
  { category: 'Media & Utilities', name: 'time', usage: '.time', description: 'Show the current date and time.', example: '.time' },
  { category: 'Media & Utilities', name: 'alive', usage: '.alive', description: 'Check that the bot is running and see its uptime.', example: '.alive' }
]

export default COMMANDS
