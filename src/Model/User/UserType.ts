/** `service` is a service account: used by flows or a server, not by a person. More types may follow. */
export type UserType = 'user' | 'service' | (string & {});
