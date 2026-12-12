/** Vercel Cron sends "Authorization: Bearer <CRON_SECRET>". Anything else is refused. */
export const cronAllowed = (req: Request) => Boolean(process.env.CRON_SECRET) && req.headers.get("authorization") === `Bearer ${process.env.CRON_SECRET}`;
