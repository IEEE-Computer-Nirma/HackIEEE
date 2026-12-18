/**
 * One-time script to register /verify and /sync slash commands in your Discord server.
 *
 * Usage:
 *   node --env-file=.env.local scripts/register-discord-commands.mjs
 */

const appId = process.env.DISCORD_APP_ID?.trim();
const botToken = process.env.DISCORD_BOT_TOKEN?.trim();
const guildId = process.env.DISCORD_GUILD_ID?.trim();

if (!appId || !botToken || !guildId) {
  console.error(
    "Missing required env vars: DISCORD_APP_ID, DISCORD_BOT_TOKEN, DISCORD_GUILD_ID"
  );
  process.exit(1);
}

const commands = [
  {
    name: "verify",
    description: "Verify your HackIEEE 2027 registration using a one-time code from /portal",
    options: [
      {
        name: "code",
        description: "8-character verification code from your HackIEEE portal",
        type: 3, // STRING
        required: true,
      },
    ],
  },
  {
    name: "sync",
    description: "Re-sync your HackIEEE team leader and track roles from /portal",
  },
];

const url = `https://discord.com/api/v10/applications/${encodeURIComponent(appId)}/guilds/${encodeURIComponent(guildId)}/commands`;

const res = await fetch(url, {
  method: "PUT",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bot ${botToken}`,
  },
  body: JSON.stringify(commands),
});

if (!res.ok) {
  const text = await res.text();
  console.error(`Failed to register commands (${res.status}):`, text);
  process.exit(1);
}

const registered = await res.json();
console.log(
  `Registered ${registered.length} guild slash commands:`,
  registered.map((c) => `/${c.name}`).join(", ")
);
