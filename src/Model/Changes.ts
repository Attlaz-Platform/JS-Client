/**
 * The fields `Editable` of a record, each optional, for an update that sends only what changed.
 * Those in `Clearable` also take `null`, which clears them. A whole record is refused through its
 * `id`: that would send, and so overwrite, every field.
 */
export type Changes<T, Editable extends keyof T, Clearable extends Editable = never> =
    {[Field in Editable]?: T[Field] | (Field extends Clearable ? null : never)} & {id?: never};
