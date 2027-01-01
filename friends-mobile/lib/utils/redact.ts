/** Drizzle errors list every bound value after "params:"; none of it may reach a log or Sentry. */
export const redactQueryParams = (text: string): string =>
  text.replace(/((?:Failed query:[\s\S]*?)?(?:\bparams:|"params":))[\s\S]*/, '$1 [removed]');
