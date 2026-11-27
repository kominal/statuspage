const DEFAULT_RECORD_RETENTION_DAYS = 90;

/** How long status records are kept (`RECORD_RETENTION_DAYS`, 90 by default). */
export function getRecordRetentionDays(): number {
  const days = Number(process.env.RECORD_RETENTION_DAYS);
  return Number.isFinite(days) && days >= 1 ? Math.floor(days) : DEFAULT_RECORD_RETENTION_DAYS;
}

/** Prefix of the status mail's subject, usually the name of the server the status page runs on. */
export function getName(): string | undefined {
  return process.env.NAME?.trim() ? process.env.NAME.trim() : undefined;
}

export function getMailSettings(): { sender: string } | undefined {
  const { MAIL_CONNECTION_STRING, MAIL_SENDER } = process.env;
  return MAIL_CONNECTION_STRING?.trim() && MAIL_SENDER?.trim() ? { sender: MAIL_SENDER.trim() } : undefined;
}
